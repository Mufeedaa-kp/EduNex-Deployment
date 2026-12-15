"use client";

import { useState } from "react";

import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import Select from "@/components/ui/select";
import { useDepartment } from "@/features/departments/api/department-query";
import type { Department } from "@/features/departments/api/department";
import { retryUnlessAuthError, useCoordinatorAssignments, useCreateCoordinator, useDeactivateCoordinator, useUpdateCoordinator } from "@/features/coordinator/api/coordinator-query";
import { useClubsQuery } from "@/features/clubs/api/club-query";
import type { StudentListItem } from "@/features/students/api/student";
import { useUpdateStudent } from "@/features/students/api/student-query";
import { studentEditSchema } from "@/features/students/validation/student-management-schema";

export default function EditStudentModal({
  student,
  canChangeDepartment,
  canAssignCoordinator,
  departments = [],
  inline = false,
  onClose,
  onUpdated,
}: {
  student: StudentListItem;
  canChangeDepartment: boolean;
  canAssignCoordinator: boolean;
  departments?: Department[];
  inline?: boolean;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [name, setName] = useState(student.name);
  const [admissionNumber, setAdmissionNumber] = useState(student.admissionNumber);
  const [departmentId, setDepartmentId] = useState(String(student.departmentId));
  const [semester, setSemester] = useState(String(student.semester));
  const [phone, setPhone] = useState(student.phone ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const updateMutation = useUpdateStudent(student.id);
  const departmentQuery = useDepartment(canChangeDepartment);
  const selectedDepartmentId = Number(departmentId);
  const selectedDepartmentName =
    departments.find((department) => department.id === selectedDepartmentId)?.name ??
    departmentQuery.data?.find((department) => department.id === selectedDepartmentId)?.name ??
    student.departmentName;

  const clearFieldError = (field: string) => {
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
    updateMutation.reset();
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = studentEditSchema.safeParse({
      name,
      admissionNumber,
      departmentId,
      semester,
      phone,
    });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (typeof field === "string") nextErrors[field] ??= issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    updateMutation.mutate(
      {
        name: parsed.data.name,
        admissionNumber: parsed.data.admissionNumber,
        ...(canChangeDepartment ? { departmentId: Number(parsed.data.departmentId) } : {}),
        semester: Number(parsed.data.semester),
        phone: parsed.data.phone || null,
      },
      { onSuccess: onUpdated },
    );
  };

  return (
    <div className={inline ? "rounded-xl border border-border bg-surface" : "fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"}>
      <section role={inline ? undefined : "dialog"} aria-modal={inline ? undefined : true} aria-labelledby="edit-student-title" className={inline ? "w-full" : "flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-xl"}>
        {!inline && <header className="flex items-center justify-between border-b border-border p-5">
          <div>
            <h2 id="edit-student-title" className="text-xl font-semibold">Edit Student</h2>
            <p className="mt-1 text-sm text-text-muted">Update {student.name}&apos;s student profile.</p>
          </div>
          <Button variant="outline" size="sm" onClick={onClose} aria-label="Close edit student dialog">×</Button>
        </header>}

        <div className={inline ? "space-y-5 p-6" : "space-y-5 overflow-y-auto p-5"}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField label="Student name" error={errors.name}>
              <Input value={name} onChange={(event) => { setName(event.target.value); clearFieldError("name"); }} maxLength={100} disabled={updateMutation.isPending} aria-invalid={!!errors.name} />
            </FormField>
            <FormField label="Admission number" error={errors.admissionNumber}>
              <Input value={admissionNumber} onChange={(event) => { setAdmissionNumber(event.target.value); clearFieldError("admissionNumber"); }} maxLength={30} disabled={updateMutation.isPending} aria-invalid={!!errors.admissionNumber} />
            </FormField>
            {canChangeDepartment && (
              <FormField label="Department" error={errors.departmentId}>
                <Select
                  value={departmentId}
                  onChange={(event) => { setDepartmentId(event.target.value); clearFieldError("departmentId"); }}
                  disabled={departmentQuery.isPending || departmentQuery.isError || updateMutation.isPending}
                  aria-invalid={!!errors.departmentId}
                >
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>{department.name} ({department.code})</option>
                  ))}
                  {(departmentQuery.data ?? []).filter((department) => !departments.some((current) => current.id === department.id)).map((department) => (
                    <option key={department.id} value={department.id}>{department.name} ({department.code})</option>
                  ))}
                </Select>
                {departmentQuery.isError && (
                  <span className="block text-xs font-normal text-red-600">
                    Unable to load departments. {departmentQuery.error instanceof Error ? departmentQuery.error.message : ""}{" "}
                    <button type="button" onClick={() => void departmentQuery.refetch()} className="underline">Try again</button>
                  </span>
                )}
              </FormField>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Semester" error={errors.semester}>
                <Select value={semester} onChange={(event) => { setSemester(event.target.value); clearFieldError("semester"); }} disabled={updateMutation.isPending} aria-invalid={!!errors.semester}>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((item) => <option key={item} value={item}>Semester {item}</option>)}
                </Select>
              </FormField>
              <FormField label="Phone number (optional)" error={errors.phone}>
                <Input type="tel" value={phone} onChange={(event) => { setPhone(event.target.value); clearFieldError("phone"); }} placeholder="Include country code" disabled={updateMutation.isPending} aria-invalid={!!errors.phone} />
              </FormField>
            </div>

            {updateMutation.error && (
              <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {updateMutation.error.message || "Unable to update student."}
              </p>
            )}
            <footer className="flex justify-end gap-3 border-t border-border pt-4">
              <Button variant="outline" onClick={onClose} disabled={updateMutation.isPending}>Cancel</Button>
              <Button type="submit" disabled={updateMutation.isPending || (canChangeDepartment && departmentQuery.isPending)}>
                {updateMutation.isPending ? "Saving..." : "Save changes"}
              </Button>
            </footer>
          </form>

          {canAssignCoordinator && (
            <CoordinatorAssignmentPanel
              key={`${student.id}-${selectedDepartmentId}`}
              student={student}
              departmentId={selectedDepartmentId}
              departmentName={selectedDepartmentName}
            />
          )}
        </div>
      </section>
    </div>
  );
}

function CoordinatorAssignmentPanel({
  student,
  departmentId,
  departmentName,
}: {
  student: StudentListItem;
  departmentId: number;
  departmentName: string;
}) {
  const [clubId, setClubId] = useState("");
  const [selectedClubs, setSelectedClubs] = useState<Record<number, string>>({});
  const [successMessage, setSuccessMessage] = useState("");
  const clubsQuery = useClubsQuery(retryUnlessAuthError);
  const assignmentsQuery = useCoordinatorAssignments({
    search: student.admissionNumber,
    page: 1,
    limit: 100,
  });
  const createMutation = useCreateCoordinator();
  const updateMutation = useUpdateCoordinator();
  const deleteMutation = useDeactivateCoordinator();

  const assignments = (assignmentsQuery.data?.assignments ?? []).filter(
    (assignment) => assignment.studentId === student.id,
  );
  const assignedClubIds = new Set(assignments.map((assignment) => assignment.clubId));
  const availableClubs = (clubsQuery.data ?? []).filter(
    (club) => club.departmentId === departmentId && !assignedClubIds.has(club.id),
  );

  return (
    <section className="space-y-3 rounded-xl border border-border p-4">
      <div>
        <h3 className="font-semibold">Club Coordinator Assignment</h3>
        <p className="mt-1 text-sm text-text-muted">
          Assign this student to a club in {departmentName}.
        </p>
      </div>

      {assignmentsQuery.isPending || clubsQuery.isPending ? (
        <p className="text-sm text-text-muted">Loading clubs and current assignments...</p>
      ) : assignmentsQuery.isError || clubsQuery.isError ? (
        <div role="alert" className="text-sm text-red-600">
          <p>{clubsQuery.isError ? `Unable to load clubs: ${clubsQuery.error instanceof Error ? clubsQuery.error.message : "Please try again."}` : `Unable to load coordinator assignments: ${assignmentsQuery.error instanceof Error ? assignmentsQuery.error.message : "Please try again."}`}</p>
          <button
            type="button"
            onClick={() => { void assignmentsQuery.refetch(); void clubsQuery.refetch(); }}
            className="mt-1 underline"
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          {assignments.length > 0 && (
            <div className="space-y-3">
              <p className="text-sm font-medium">Current assignments</p>
              {assignments.map((assignment) => (
                <div key={assignment.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border p-3">
                  <span className="min-w-32 flex-1 text-sm">{assignment.clubName}</span>
                  <Select
                    value={selectedClubs[assignment.id] ?? String(assignment.clubId)}
                    onChange={(event) => setSelectedClubs((current) => ({ ...current, [assignment.id]: event.target.value }))}
                    className="min-w-40 flex-1"
                    disabled={updateMutation.isPending || deleteMutation.isPending}
                    aria-label={`Change ${student.name}'s club assignment`}
                  >
                    {clubsQuery.data?.filter((club) => club.departmentId === departmentId && (club.id === assignment.clubId || !assignedClubIds.has(club.id))).map((club) => (
                      <option key={club.id} value={club.id}>{club.name}</option>
                    ))}
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={updateMutation.isPending || deleteMutation.isPending || Number(selectedClubs[assignment.id] ?? assignment.clubId) === assignment.clubId}
                  onClick={() => {
                    const nextClubId = Number(selectedClubs[assignment.id]);
                    updateMutation.mutate({ assignmentId: assignment.id, input: { studentId: student.id, clubId: nextClubId } }, {
                      onSuccess: () => { setSuccessMessage("Coordinator assignment updated."); setSelectedClubs((current) => ({ ...current, [assignment.id]: String(nextClubId) })); },
                    });
                  }}
                  >{updateMutation.isPending ? "Saving..." : "Change club"}</Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="border-red-200 text-red-700 hover:bg-red-50"
                    disabled={deleteMutation.isPending || updateMutation.isPending}
                    onClick={() => {
                      if (window.confirm(`Remove ${student.name}'s assignment to ${assignment.clubName}?`)) {
                        deleteMutation.mutate(assignment.id, { onSuccess: () => setSuccessMessage("Coordinator assignment removed.") });
                      }
                    }}
                  >{deleteMutation.isPending ? "Removing..." : "Remove"}</Button>
                </div>
              ))}
            </div>
          )}
          <div className="space-y-2">
            {availableClubs.length > 0 ? (
              <div className="flex flex-wrap items-end gap-3">
              <label className="min-w-56 flex-1 space-y-1.5 text-sm font-medium">
                <span>Club</span>
                <Select value={clubId} onChange={(event) => { setClubId(event.target.value); setSuccessMessage(""); createMutation.reset(); }} disabled={createMutation.isPending}>
                  <option value="">Select a club</option>
                  {availableClubs.map((club) => <option key={club.id} value={club.id}>{club.name}</option>)}
                </Select>
              </label>
              <Button
                type="button"
                disabled={!clubId || createMutation.isPending}
                onClick={() => createMutation.mutate(
                  { studentId: student.id, clubId: Number(clubId) },
                  { onSuccess: () => { setSuccessMessage("Coordinator assigned successfully."); setClubId(""); } },
                )}
              >
                {createMutation.isPending ? "Assigning..." : "Assign coordinator"}
              </Button>
              </div>
            ) : (
              <p className="text-sm text-text-muted">No unassigned clubs are available in the selected department.</p>
            )}
          </div>
          {createMutation.error && (
            <p role="alert" className="text-sm text-red-600">{createMutation.error.message || "Unable to assign coordinator."}</p>
          )}
          {(updateMutation.error || deleteMutation.error) && <p role="alert" className="text-sm text-red-600">{updateMutation.error?.message || deleteMutation.error?.message || "Unable to update coordinator assignments."}</p>}
          {successMessage && <p role="status" className="text-sm text-green-700">{successMessage}</p>}
        </>
      )}
    </section>
  );
}

function FormField({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5 text-sm font-medium">
      <span>{label}</span>
      {children}
      {error && <span className="block text-xs font-normal text-red-600">{error}</span>}
    </label>
  );
}
