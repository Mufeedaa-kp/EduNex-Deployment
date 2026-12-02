"use client";

import { useState } from "react";
import Image from "next/image";

import {
  getLostFoundErrorMessage,
  useSubmitClaimMutation,
  type VerificationQuestionView,
} from "../api/lost-found-query";

const MAX_PHOTOS = 3;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIZE = 5 * 1024 * 1024;

interface ClaimFormProps {
  itemId: number;
  questions: VerificationQuestionView[];
  onSubmitted?: () => void;
}

export default function ClaimForm({
  itemId,
  questions,
  onSubmitted,
  studentStyle = false,
}: ClaimFormProps & { studentStyle?: boolean }) {
  const submitClaim = useSubmitClaimMutation();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);

  const onPhotosChange = (files: FileList | null) => {
    const selected = Array.from(files ?? []);
    if (selected.length < 1) {
      setPhotos([]);
      return;
    }
    if (selected.length > MAX_PHOTOS) {
      setError(`You can attach at most ${MAX_PHOTOS} photos.`);
      return;
    }
    if (selected.some((file) => !ALLOWED_TYPES.includes(file.type) || file.size > MAX_SIZE)) {
      setError("Use JPG, PNG or WEBP photos of 5 MB or smaller.");
      return;
    }
    setError(null);
    setPhotos(selected);
  };

  const removePhoto = (index: number) => {
    setPhotos((current) => current.filter((_, i) => i !== index));
  };

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (photos.length < 1) {
      setError("Please attach at least one photo as proof.");
      return;
    }

    try {
      await submitClaim.mutateAsync({
        id: itemId,
        input: {
          answers: questions.map((question) => ({
            id: question.id,
            answer: answers[question.id] ?? "",
          })),
          photos,
        },
      });
      setAnswers({});
      setPhotos([]);
      onSubmitted?.();
    } catch (mutationError) {
      setError(getLostFoundErrorMessage(mutationError));
    }
  };

  return (
    <form
      onSubmit={onSubmit}
      className={`space-y-4 border border-border bg-surface p-5 ${studentStyle ? "rounded-3xl" : "rounded-2xl"}`}
    >
      <div>
        <h3 className="font-semibold text-text">Claim this item</h3>
        <p className="mt-1 text-sm text-text-muted">
          Answer the finder&apos;s questions and upload proof. Your answers are never shown alongside the expected answers.
        </p>
      </div>

      {questions.map((question) => (
        <label key={question.id} className="block space-y-2">
          <span className="text-sm font-medium text-text">{question.prompt}</span>
          <input
            required
            maxLength={200}
            value={answers[question.id] ?? ""}
            onChange={(event) =>
              setAnswers((current) => ({ ...current, [question.id]: event.target.value }))
            }
            className="min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-text"
          />
        </label>
      ))}

      <div className="space-y-2">
        <label className="block space-y-2">
          <span className="text-sm font-medium text-text">Proof photos (1-3)</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={(event) => onPhotosChange(event.target.files)}
            className="w-full text-sm text-text-muted"
          />
        </label>
        <p className="text-xs text-text-muted">Upload a photo that proves the item is yours (e.g. a picture of it, a bill or a receipt).</p>
        {photos.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {photos.map((photo, index) => (
              <div key={`${photo.name}-${index}`} className="relative">
                <Image src={URL.createObjectURL(photo)} alt={`Proof ${index + 1}`} width={160} height={120} unoptimized className="h-24 w-full rounded-lg border border-border object-cover" />
                <button type="button" onClick={() => removePhoto(index)} className="absolute right-1 top-1 rounded bg-background/90 px-1.5 py-0.5 text-xs text-text">Remove</button>
              </div>
            ))}
          </div>
        )}
      </div>

      {error && <p className="text-sm text-red-600" role="alert">{error}</p>}

      <button
        type="submit"
        disabled={submitClaim.isPending}
        className="min-h-11 w-full rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60 sm:w-auto"
      >
        {submitClaim.isPending ? "Submitting..." : "Submit claim"}
      </button>
    </form>
  );
}
