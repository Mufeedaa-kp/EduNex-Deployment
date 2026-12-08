import { Router } from "express";

import { requireAuth } from "../../middleware/auth.middleware.js";
import { rbac, rbacAny } from "../../middleware/rbac.middleware.js";
import validate from "../../middleware/validate.middleware.js";

import {
  addIssueResponseController,
  createIssueController,
  escalateIssueController,
  getIssueByIdController,
  getIssueRecipientsController,
  listIssuesController,
  reopenIssueController,
  resolveIssueController,
  transferIssueController,
  withdrawIssueController,
} from "./issues.controller.js";
import {
  createIssueResponseSchema,
  createIssueSchema,
  escalateIssueSchema,
  issueParamsSchema,
  reopenIssueSchema,
  resolveIssueSchema,
  transferIssueSchema,
  withdrawIssueSchema,
} from "./issues.validation.js";

const issuesRouter = Router();

issuesRouter.get(
  "/recipients",
  requireAuth,
  rbac("issue", "create"),
  getIssueRecipientsController,
);

issuesRouter.post(
  "/",
  requireAuth,
  rbac("issue", "create"),
  validate(createIssueSchema, "body"),
  createIssueController,
);

issuesRouter.get(
  "/",
  requireAuth,
  rbacAny(["issue", "view"], ["issue", "view_department"], ["issue", "view_all"]),
  listIssuesController,
);

issuesRouter.get(
  "/:id",
  requireAuth,
  rbacAny(["issue", "view"], ["issue", "view_department"], ["issue", "view_all"]),
  validate(issueParamsSchema, "params"),
  getIssueByIdController,
);

issuesRouter.post(
  "/:id/responses",
  requireAuth,
  rbacAny(["issue", "view"], ["issue", "respond"]),
  validate(issueParamsSchema, "params"),
  validate(createIssueResponseSchema, "body"),
  addIssueResponseController,
);

issuesRouter.patch(
  "/:id/resolve",
  requireAuth,
  rbac("issue", "resolve"),
  validate(issueParamsSchema, "params"),
  validate(resolveIssueSchema, "body"),
  resolveIssueController,
);

issuesRouter.patch(
  "/:id/withdraw",
  requireAuth,
  rbac("issue", "create"),
  validate(issueParamsSchema, "params"),
  validate(withdrawIssueSchema, "body"),
  withdrawIssueController,
);

issuesRouter.patch(
  "/:id/reopen",
  requireAuth,
  rbac("issue", "create"),
  validate(issueParamsSchema, "params"),
  validate(reopenIssueSchema, "body"),
  reopenIssueController,
);

issuesRouter.patch(
  "/:id/transfer",
  requireAuth,
  rbac("issue", "respond"),
  validate(issueParamsSchema, "params"),
  validate(transferIssueSchema, "body"),
  transferIssueController,
);

issuesRouter.patch(
  "/:id/escalate",
  requireAuth,
  rbac("issue", "create"),
  validate(issueParamsSchema, "params"),
  validate(escalateIssueSchema, "body"),
  escalateIssueController,
);

export default issuesRouter;
