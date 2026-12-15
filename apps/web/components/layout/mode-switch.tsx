"use client";

import { ArrowLeftRight } from "lucide-react";

import { useAccess } from "@/lib/navigation/access";
import Button from "../ui/button";

// Shown only for accounts that are both Student and Club Coordinator.
export function ModeSwitch() {
  const { canSwitchMode, mode, setMode } = useAccess();

  if (!canSwitchMode) return null;

  const next = mode === "student" ? "coordinator" : "student";

  return (
    <Button
      type="button"
      onClick={() => setMode(next)}
      className="rounded-xl bg-primary px-4 text-primary-foreground shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-primary-hover hover:shadow-md"
    >
      <ArrowLeftRight aria-hidden="true" className="h-4 w-4 sm:hidden" />
      <span className="sm:hidden">{mode === "student" ? "Coordinator" : "Student"}</span>
      <span className="hidden sm:inline">
        {mode === "student" ? "Switch to Coordinator" : "Switch to Student"}
      </span>
    </Button>
  );
}