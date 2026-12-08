"use client";

import { useAccess } from "@/lib/navigation/access";

import type { IssueBox } from "./api/issues-query";
import type { IssuePortal } from "./portal";

export interface IssueUiAccess {
  isReady: boolean;
  canCreate: boolean;
  canRespond: boolean;
  canViewDepartment: boolean;
  canViewAll: boolean;
  allowedBoxes: IssueBox[];
  defaultBox: IssueBox;
}

export function useIssueUiAccess(portal: IssuePortal): IssueUiAccess {
  void portal;
  const { can, isPending } = useAccess();

  const canRespond = can("issue", "respond");
  const canCreate = can("issue", "create");
  const canViewDepartment = can("issue", "view_department");
  const canViewAll = can("issue", "view_all");

  const allowedBoxes: IssueBox[] = [];
  if (canRespond) allowedBoxes.push("received");
  if (canCreate) allowedBoxes.push("sent");
  if (canViewDepartment) allowedBoxes.push("department");
  if (canViewAll) allowedBoxes.push("all");

  const defaultBox: IssueBox = allowedBoxes.includes("received")
    ? "received"
    : allowedBoxes[0] ?? "sent";

  return {
    isReady: !isPending,
    canCreate,
    canRespond,
    canViewDepartment,
    canViewAll,
    allowedBoxes: allowedBoxes.length ? allowedBoxes : ["received"],
    defaultBox,
  };
}