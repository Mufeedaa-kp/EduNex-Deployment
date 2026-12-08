
import type { Mode } from "@/stores/mode-store";

export type NavItem = {
  label: string;
  href: string;
  icon: string;
  description?: string;
  permission?: [string, string];
  roles?: string[];
  mode?: Mode;
};

const ADMIN = ["super-admin"];
const HOD = ["hod", "super-admin"];
const FACULTY = ["faculty", "super-admin"];

export const NAV: NavItem[] = [
  {
    label: "Overview",
    href: "/dashboard",
    icon: "⌂",
    roles: ["hod"],
  },

  // Shared pages
  // {
  //   label: "Announcements",
  //   href: "/announcements",
  //   icon: "▤",
  //   roles: ["super-admin", "hod", "faculty", "student"],
  //   permission: ["announcement", "view"],
  // },

  // Administration
  {
    label: "Dashboard",
    href: "/principal",
    icon: "\u2302",
    roles: ADMIN,
  },
  {
    label: "Announcements",
    href: "/announcement/principal",
    icon: "▤",
    roles: ADMIN,
    permission: ["announcement", "view"],
  },
  {
    label: "Staff Management",
    href: "/principal/staff",
    icon: "♙",
    roles: ADMIN,
    permission: ["staff", "create"],
  },
  {
    label: "Departments",
    href: "/principal/departments",
    icon: "▦",
    roles: ADMIN,
    permission: ["department", "view"],
  },
  {
    label: "College Students",
    href: "/principal/students",
    icon: "♧",
    roles: ADMIN,
    permission: ["student", "view"],
  },
  {
    label: "Coordinators",
    href: "/principal/coordinators",
    icon: "★",
    roles: ADMIN,
    permission: ["coordinator", "view"],
  },
  {
    label: "Clubs",
    href: "/principal/clubs",
    icon: "◈",
    roles: ADMIN,
    permission: ["club", "view"],
  },
  {
    label: "Subjects",
    href: "/principal/subjects",
    icon: "▤",
    roles: ADMIN,
    permission: ["subject", "view"],
  },
  {
    label: "College Events",
    href: "/principal/events",
    icon: "▣",
    roles: ADMIN,
    permission: ["event", "view"],
  },
  {
    label: "Approvals",
    href: "/principal/approvals",
    icon: "✓",
    roles: ADMIN,
    permission: ["event", "approve"],
  },
  {
    label: "Event Attendance Reports",
    href: "/attendance/principal",
    icon: "✓",
    roles: ADMIN,
    permission: ["attendance", "view"],
  },
  {
  label: "Class Attendance Reports",
  href: "/principal/class-attendance-reports",
  icon: "▤",
  roles: ADMIN,
  permission: ["class_attendance", "report"],
},
  {
    label: "Roles & Permissions",
    href: "/principal/roles",
    icon: "⚙",
    roles: ADMIN,
    permission: ["role", "view"],
  },
  {
    label: "Issues",
    href: "/principal/issues",
    icon: "✉",
    roles: ADMIN,
    permission: ["issue", "view"],
  },
  {
    label: "Lost & Found",
    href: "/principal/lost-found",
    icon: "⌕",
    roles: ADMIN,
    permission: ["lost_found", "view"],
  },
// Head of Department
  {
    label: "Department Overview",
    href: "/hod/dashboard",
    icon: "⌂",
    roles: HOD,
    permission: ["staff", "view"],
  },
  {
    label: "Announcements",
    href: "/announcement/hod",
    icon: "▤",
    roles: HOD,
    permission: ["announcement", "view"],
  },
  {
    label: "Staff Management",
    href: "/hod/staff",
    icon: "\u2659",
    roles: HOD,
    permission: ["staff", "view"],
  },
  {
    label: "Students",
    href: "/hod/students",
    icon: "♧",
    roles: HOD,
    permission: ["student", "view"],
  },
  {
    label: "Clubs",
    href: "/hod/clubs",
    icon: "◈",
    roles: HOD,
    permission: ["club", "view"],
  },
  {
    label: "Attendance Reports",
    href: "/attendance/hod",
    icon: "✓",
    roles: HOD,
    permission: ["attendance", "view"],
  },
  {
    label: "Class Attendance Reports",
    href: "/hod/attendance-reports",
    icon: "▤",
    roles: HOD,
    permission: ["class_attendance", "report"],
  },
  {
    label: "Event Approvals",
    href: "/hod/approvals",
    icon: "✓",
    roles: HOD,
    permission: ["event", "approve"],
  },
  {
    label: "Issues",
    href: "/hod/issues",
    icon: "✉",
    roles: HOD,
    permission: ["issue", "view"],
  },
  {
    label: "Lost & Found",
    href: "/hod/lost-found",
    icon: "⌕",
    roles: HOD,
    permission: ["lost_found", "view"],
  },

  // Faculty / Teacher
  {
    label: "Dashboard",
    href: "/teacher",
    icon: "⌂",
    roles: FACULTY,
  },
  {
    label: "My Class",
    href: "/teacher/classes",
    icon: "▤",
    roles: FACULTY,
  },
  {
    label: "Announcements",
    href: "/announcement/faculty",
    icon: "▤",
    roles: ["faculty"],
    permission: ["announcement", "view"],
  },
  {
    label: "My Students",
    href: "/teacher/students",
    icon: "♙",
    roles: FACULTY,
    permission: ["student", "view"],
  },
  {
    label: "My Subjects",
    href: "/teacher/class-attendance",
    icon: "▤",
    roles: FACULTY,
    permission: ["class_attendance", "mark"],
  },
  {
    label: "Take Attendance",
    href: "/teacher/class-attendance/take",
    icon: "✓",
    roles: FACULTY,
    permission: ["class_attendance", "mark"],
  },
  {
    label: "Study Materials",
    href: "/teacher/study-materials",
    icon: "▤",
    roles: FACULTY,
  },
  {
    label: "Issues",
    href: "/teacher/issues",
    icon: "✉",
    roles: FACULTY,
    permission: ["issue", "view"],
  },
  {
    label: "Lost & Found",
    href: "/teacher/lost-found",
    icon: "⌕",
    roles: FACULTY,
    permission: ["lost_found", "view"],
  },
  {
    label: "Event Attendance Reports",
    href: "/attendance/faculty",
    icon: "✓",
    roles: FACULTY,
    permission: ["attendance", "view"],
  },

  // Student view
  {
    label: "Dashboard",
    href: "/student/dashboard",
    icon: "\u2302",
    roles: ["student"],
    mode: "student",
  },
  {
    label: "Events",
    href: "/student/events",
    icon: "▣",
    roles: ["student"],
    permission: ["event", "view"],
    mode: "student",
  },
  {
    label: "Announcements",
    href: "/announcement/student",
    icon: "▤",
    roles: ["student"],
    permission: ["announcement", "view"],
  },
  {
    label: "Explore Clubs",
    href: "/student",
    icon: "\u25c8",
    roles: ["student"],
    permission: ["club", "view"],
    mode: "student",
  },
  {
    label: "My Memberships",
    href: "/student/my-memberships",
    icon: "\u2667",
    roles: ["student"],
    permission: ["club", "view"],
    mode: "student",
  },
  {
    label: "My Attendance",
    href: "/student/class-attendance",
    icon: "✓",
    roles: ["student"],
    permission: ["class_attendance", "view_own"],
    mode: "student",
  },
  {
    label: "Study Materials",
    href: "/student/study-materials",
    icon: "▤",
    roles: ["student"],
    permission: ["resource", "view"],
    mode: "student",
  },
  {
    label: "Issues",
    href: "/student/issues",
    icon: "✉",
    roles: ["student"],
    permission: ["issue", "view"],
    mode: "student",
  },
  {
    label: "Lost & Found",
    href: "/student/lost-found",
    icon: "⌕",
    roles: ["student"],
    permission: ["lost_found", "view"],
    mode: "student",
  },
  {
    label: "Event Attendance",
    href: "/attendance/student",
    icon: "✓",
    roles: ["student"],
    permission: ["attendance", "view"],
    mode: "student",
  },
  {
    label: "My Profile",
    href: "/student/profile",
    icon: "☺",
    roles: ["student"],
    mode: "student",
  },

  // Coordinator view
  {
    label: "My Clubs",
    href: "/club-coordinator/clubs",
    icon: "◈",
    roles: ["student"],
    permission: ["club", "view"],
    mode: "coordinator",
  },
  {
    label: "Announcements",
    href: "/announcement/coordinator",
    icon: "▤",
    roles: ["student"],
    mode: "coordinator",
    permission: ["announcement", "view"],
  },
  {
    label: "My Club Events",
    href: "/club-coordinator/events",
    icon: "▣",
    roles: ["student"],
    permission: ["event", "view"],
    mode: "coordinator",
  },
  {
    label: "Membership Requests",
    href: "/club-coordinator/membership-requests",
    icon: "♧",
    roles: ["student"],
    // permission: ["club", "update"],
    mode: "coordinator",
  },
  {
    label: "Club Members",
    href: "/club-coordinator/members",
    icon: "♙",
    roles: ["student"],
    // permission: ["club", "update"],
    mode: "coordinator",
  },
  {
    label: "Request Event",
    href: "/club-coordinator/request-event",
    icon: "+",
    roles: ["student"],
    permission: ["event", "create"],
    mode: "coordinator",
  },
  {
    label: "My Profile",
    href: "/club-coordinator/profile",
    icon: "☺",
    roles: ["student"],
    mode: "coordinator",
  },
];

export const isNavVisible = (
  item: NavItem,
  ctx: {
    mode: Mode;
    isSuperAdmin: boolean;
    hasAnyRole: (slugs: string[]) => boolean;
    can: (resource: string, action: string) => boolean;
  },
) => {
  const isSuperAdmin =
    ctx.isSuperAdmin || ctx.hasAnyRole(["super-admin"]);

  if (item.href === "/dashboard" && isSuperAdmin) {
    return false;
  }

  const roleAllowed =
    isSuperAdmin || !item.roles || ctx.hasAnyRole(item.roles);

  const permissionAllowed =
    !item.permission ||
    ctx.can(item.permission[0], item.permission[1]);

  const modeAllowed =
    !item.mode || ctx.mode === item.mode;

  return roleAllowed && permissionAllowed && modeAllowed;
};
