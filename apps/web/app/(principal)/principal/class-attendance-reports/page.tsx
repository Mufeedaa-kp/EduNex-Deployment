"use client";

import { ClassAttendanceReportsPage } from "@/features/attendance-reports/components/class-attendance-reports-page";

export default function PrincipalClassAttendanceReportsPage() {
  return (
    <ClassAttendanceReportsPage
      showDepartmentFilter
      description="Monitor class attendance across all departments."
    />
  );
}
