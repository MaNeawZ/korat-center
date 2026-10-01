export const pageCatalog = [
  { key: "users", label: "สมาชิกทีม", href: "/dashboard", icon: "TM" },
  {
    key: "projects",
    label: "โปรเจกต์",
    href: "/dashboard/projects",
    icon: "PJ",
  },
  {
    key: "project_tasks",
    label: "งานในโปรเจกต์",
    href: "/dashboard/project-tasks",
    icon: "TK",
  },
  {
    key: "scrum",
    label: "Scrum ทีม",
    href: "/dashboard/scrum",
    icon: "SC",
  },
  {
    key: "private_log",
    label: "บันทึกส่วนตัว",
    href: "/dashboard/my-log",
    icon: "MY",
  },
  {
    key: "interviews",
    label: "สัมภาษณ์ Junior Dev",
    href: "/dashboard/interviews",
    icon: "IV",
  },
  {
    key: "evaluations",
    label: "ประเมินพนักงาน",
    href: "/dashboard/evaluations",
    icon: "EV",
  },
  {
    key: "employees",
    label: "ข้อมูลพนักงาน",
    href: "/dashboard/employees",
    icon: "EM",
  },
  {
    key: "black_room",
    label: "ห้องดำ",
    href: "/dashboard/black-room",
    icon: "BR",
  },
  {
    key: "seating",
    label: "ผังที่นั่ง",
    href: "/dashboard/seating",
    icon: "ST",
  },
  {
    key: "resigned_employees",
    label: "ข้อมูลพนักงานที่ลาออก",
    href: "/dashboard/resigned-employees",
    icon: "RS",
  },
  {
    key: "resignations",
    label: "พนักงานลาออก",
    href: "/dashboard/resignations",
    icon: "EX",
  },
  {
    key: "leave_dashboard",
    label: "ภาพรวมการลา",
    href: "/dashboard/leave-records",
    icon: "LV",
  },
  {
    key: "top_sick_leave",
    label: "Top การลาป่วย",
    href: "/dashboard/leave-records/top-sick",
    icon: "10",
  },
  {
    key: "employee_leave_history",
    label: "ประวัติการลารายคน",
    href: "/dashboard/leave-records/employee",
    icon: "ID",
  },
  {
    key: "leave_import",
    label: "อัปโหลดข้อมูลการลา",
    href: "/dashboard/leave-records/import",
    icon: "CSV",
  },
] as const;

export type PageKey = (typeof pageCatalog)[number]["key"];
export const pageKeys = pageCatalog.map((page) => page.key);
