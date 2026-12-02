"use client";

import Link from "next/link";
import Image from "next/image";

import { Skeleton } from "@/components/ui/skeleton";

import {
  getLostFoundErrorMessage,
  useMyClaimsQuery,
  useWithdrawClaimMutation,
} from "../api/lost-found-query";
import { lostFoundHref, type LostFoundPortal } from "../portal";
import {
  LOST_FOUND_CLAIM_STATUS_LABELS,
  formatLostFoundDateTime,
  lostFoundClaimStatusBadgeClass,
} from "../utils/lost-found-ui";

export default function ClaimList({ portal, studentStyle = false }: { portal: LostFoundPortal; studentStyle?: boolean }) {
  const { data, isLoading, isError } = useMyClaimsQuery();
  const withdraw = useWithdrawClaimMutation();

  if (isLoading) {
    return (
      <div className="space-y-3" aria-busy="true" role="status" aria-label="Loading claims">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className={`border border-border bg-surface p-4 ${studentStyle ? "rounded-3xl" : "rounded-2xl"}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-2">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-3 w-32" />
              </div>
              <Skeleton shape="badge" className="h-6 w-20" />
            </div>
            <Skeleton className="mt-3 h-4 w-3/4" />
          </div>
        ))}
      </div>
    );
  }
  if (isError) {
    return (
      <p className="text-sm text-red-600" role="alert">
        {getLostFoundErrorMessage(isError)}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {data?.length === 0 && (
        <p className="text-sm text-text-muted">You have not made any claims.</p>
      )}

      {data?.map((claim) => (
        <div
          key={claim.id}
          className={`border border-border bg-surface p-4 ${studentStyle ? "rounded-3xl shadow-subtle" : "rounded-2xl"}`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <Link
                href={lostFoundHref(portal, claim.itemId)}
                className="font-semibold text-text hover:underline"
              >
                {claim.item.title}
              </Link>
              <p className="mt-1 text-xs text-text-muted">
                Submitted {formatLostFoundDateTime(claim.createdAt)}
              </p>
            </div>
            <span
              className={`rounded-full border px-2 py-0.5 text-xs ${lostFoundClaimStatusBadgeClass(claim.status)}`}
            >
              {LOST_FOUND_CLAIM_STATUS_LABELS[claim.status]}
            </span>
          </div>

          {claim.decisionNote && (
            <p className="mt-3 text-sm text-text-muted">
              {claim.decisionNote}
            </p>
          )}

          {claim.photos.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {claim.photos.map((photo, index) => (
                <Image key={photo.publicId ?? `${claim.id}-${index}`} src={photo.url} alt={`Your proof ${index + 1}`} width={96} height={72} unoptimized className="h-16 w-20 rounded-lg border border-border object-cover" />
              ))}
            </div>
          )}

          {claim.status === "pending" && (
            <button
              type="button"
              disabled={withdraw.isPending}
              onClick={() => withdraw.mutate({ id: claim.id, itemId: claim.itemId })}
              className="mt-3 min-h-11 w-full rounded-xl border border-border px-3 py-1.5 text-sm text-text disabled:opacity-60 sm:w-auto"
            >
              Withdraw claim
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
