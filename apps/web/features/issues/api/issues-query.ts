import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";

import { api } from "@/lib/axios";

import type {
  IssueBox,
  IssueCategory,
  IssueDetail,
  IssueListItem,
  IssuePagination,
  IssuePriority,
  IssueRecipientsResult,
  IssueResponseItem,
  IssueStatus,
} from "./issues.types";

export type {
  IssueBox,
  IssueCategory,
  IssueDetail,
  IssueListItem,
  IssuePagination,
  IssuePriority,
  IssueRecipient,
  IssueRecipientGroup,
  IssueRecipientsResult,
  IssueResponseItem,
  IssueResponseKind,
  IssueStatus,
} from "./issues.types";

export interface IssueListParams {
  box: IssueBox;
  status?: IssueStatus;
  search?: string;
  page: number;
  limit: number;
}

export interface CreateIssueInput {
  title: string;
  description: string;
  category: IssueCategory;
  priority: IssuePriority;
  recipientId: string;
}

export interface ReplyIssueInput {
  body: string;
}

export interface ResolveIssueInput {
  status: "resolved" | "rejected";
  note?: string;
}

export interface ReopenIssueInput { reason: string }
export interface TransferIssueInput { recipientId: string; note?: string }
export interface EscalateIssueInput { recipientId: string; reason: string }

interface ApiResponse<T> {
  success: boolean;
  data: T;
}

interface IssueListResponse {
  issues: IssueListItem[];
  pagination: IssuePagination;
}

interface IssueThreadResponse {
  issue: IssueDetail;
  responses: IssueResponseItem[];
}

export const issuesApi = {
  getRecipients: async (): Promise<IssueRecipientsResult> => {
    const response = await api.get<ApiResponse<IssueRecipientsResult>>("/issues/recipients");
    return response.data.data;
  },
  create: async (input: CreateIssueInput): Promise<IssueDetail> => {
    const response = await api.post<ApiResponse<{ issue: IssueDetail }>>("/issues", input);
    return response.data.data.issue;
  },
  list: async (params: IssueListParams): Promise<IssueListResponse> => {
    const response = await api.get<ApiResponse<IssueListResponse>>("/issues", { params });
    return response.data.data;
  },
  getById: async (id: number): Promise<IssueThreadResponse> => {
    const response = await api.get<ApiResponse<IssueThreadResponse>>(`/issues/${id}`);
    return response.data.data;
  },
  reply: async (id: number, input: ReplyIssueInput): Promise<IssueResponseItem> => {
    const response = await api.post<ApiResponse<{ response: IssueResponseItem }>>(
      `/issues/${id}/responses`,
      input,
    );
    return response.data.data.response;
  },
  resolve: async (id: number, input: ResolveIssueInput): Promise<IssueDetail> => {
    const response = await api.patch<ApiResponse<{ issue: IssueDetail }>>(
      `/issues/${id}/resolve`,
      input,
    );
    return response.data.data.issue;
  },
  withdraw: async (id: number): Promise<IssueDetail> => {
    const response = await api.patch<ApiResponse<{ issue: IssueDetail }>>(`/issues/${id}/withdraw`, {});
    return response.data.data.issue;
  },
  reopen: async (id: number, input: ReopenIssueInput): Promise<IssueDetail> => {
    const response = await api.patch<ApiResponse<{ issue: IssueDetail }>>(`/issues/${id}/reopen`, input);
    return response.data.data.issue;
  },
  transfer: async (id: number, input: TransferIssueInput): Promise<IssueDetail> => {
    const response = await api.patch<ApiResponse<{ issue: IssueDetail }>>(`/issues/${id}/transfer`, input);
    return response.data.data.issue;
  },
  escalate: async (id: number, input: EscalateIssueInput): Promise<IssueDetail> => {
    const response = await api.patch<ApiResponse<{ issue: IssueDetail }>>(`/issues/${id}/escalate`, input);
    return response.data.data.issue;
  },
};

export const issueKeys = {
  all: ["issues"] as const,
  recipients: () => [...issueKeys.all, "recipients"] as const,
  lists: () => [...issueKeys.all, "list"] as const,
  list: (params: IssueListParams) => [...issueKeys.lists(), params] as const,
  details: () => [...issueKeys.all, "detail"] as const,
  detail: (id: number) => [...issueKeys.details(), id] as const,
};

export function useIssueRecipientsQuery() {
  return useQuery({ queryKey: issueKeys.recipients(), queryFn: issuesApi.getRecipients, retry: false });
}

export function useIssuesQuery(params: IssueListParams) {
  return useQuery({ queryKey: issueKeys.list(params), queryFn: () => issuesApi.list(params), retry: false });
}

export function useIssueQuery(id: number) {
  return useQuery({
    queryKey: issueKeys.detail(id),
    queryFn: () => issuesApi.getById(id),
    enabled: Number.isFinite(id) && id > 0,
    retry: false,
  });
}

function useIssueMutation<TVariables, TResult>(
  fn: (variables: TVariables) => Promise<TResult>,
  getId?: (variables: TVariables) => number | undefined,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (_data, variables) => {
      const id = getId?.(variables);
      if (id) void queryClient.invalidateQueries({ queryKey: issueKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: issueKeys.lists() });
    },
  });
}

export function useCreateIssueMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: issuesApi.create,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: issueKeys.lists() }),
  });
}

export function useReplyIssueMutation() {
  return useIssueMutation(({ id, input }: { id: number; input: ReplyIssueInput }) => issuesApi.reply(id, input), (v) => v.id);
}
export function useResolveIssueMutation() {
  return useIssueMutation(({ id, input }: { id: number; input: ResolveIssueInput }) => issuesApi.resolve(id, input), (v) => v.id);
}
export function useWithdrawIssueMutation() {
  return useIssueMutation(({ id }: { id: number }) => issuesApi.withdraw(id), (v) => v.id);
}
export function useReopenIssueMutation() {
  return useIssueMutation(({ id, input }: { id: number; input: ReopenIssueInput }) => issuesApi.reopen(id, input), (v) => v.id);
}
export function useTransferIssueMutation() {
  return useIssueMutation(({ id, input }: { id: number; input: TransferIssueInput }) => issuesApi.transfer(id, input), (v) => v.id);
}
export function useEscalateIssueMutation() {
  return useIssueMutation(({ id, input }: { id: number; input: EscalateIssueInput }) => issuesApi.escalate(id, input), (v) => v.id);
}

export function getIssueErrorMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  if (isAxiosError(error)) {
    const message = (error.response?.data as { message?: string } | undefined)?.message;
    if (typeof message === "string" && message) return message;
  }
  return error instanceof Error ? error.message : fallback;
}