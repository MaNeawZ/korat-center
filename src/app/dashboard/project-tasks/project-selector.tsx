"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition, type ReactNode } from "react";

export function ProjectSelector({ projectId, children }: { projectId: number; children: ReactNode }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [selected, select] = useOptimistic(projectId);

  return (
    <div className="task-project-selector">
      {pending && <span role="status" className="route-loading"><i className="busy-spinner" aria-hidden="true" />กำลังโหลด…</span>}
      <select
        name="project"
        aria-label="เลือกโปรเจกต์เพื่อแสดงรายการงาน"
        value={selected}
        disabled={pending}
        onChange={(event) => {
          const id = Number(event.currentTarget.value);
          start(() => {
            select(id);
            router.push(`?project=${id}`, { scroll: false });
          });
        }}
      >
        {children}
      </select>
    </div>
  );
}
