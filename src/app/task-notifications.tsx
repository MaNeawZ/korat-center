"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { AssignedTaskNotification } from "@/lib/project-tasks";

const statusLabels = {
  todo: "To Do",
  in_progress: "In Progress",
  blocked: "Blocked",
  done: "Done",
};

export function TaskNotifications() {
  const [tasks, setTasks] = useState<AssignedTaskNotification[] | null>(null);
  const [error, setError] = useState(false);
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();

  useEffect(() => {
    const controller = new AbortController();
    let pending = false;
    async function refresh() {
      if (pending || document.visibilityState === "hidden") return;
      pending = true;
      try {
        const response = await fetch("/api/task-notifications", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (response.status === 401 || response.status === 403) {
          setTasks([]);
          setError(false);
          return;
        }
        if (!response.ok) throw new Error("Failed to load notifications");
        const data: { tasks: AssignedTaskNotification[] } = await response.json();
        if (!controller.signal.aborted) {
          setTasks(data.tasks);
          setError(false);
        }
      } catch {
        if (!controller.signal.aborted) setError(true);
      } finally {
        pending = false;
      }
    }
    void refresh();
    const interval = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [pathname, search, open]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div className="task-notification-bar">
      <div className="task-notifications" ref={container}>
        <button
          type="button"
          className="task-notification-trigger"
          ref={trigger}
          aria-expanded={open}
          aria-controls="task-notification-list"
          onClick={() => setOpen((value) => !value)}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          แจ้งเตือนงาน
          <span className="task-notification-count" aria-live="polite">
            {error ? "!" : tasks === null ? "…" : tasks.length}
          </span>
        </button>
        {open && (
          <section className="task-notification-panel" id="task-notification-list" aria-label="งานที่ได้รับมอบหมาย">
            <h2>งานที่ได้รับมอบหมาย</h2>
            <p className="task-notification-hint">งานของคุณที่ยังไม่ Done</p>
            {error ? (
              <p role="status">โหลดแจ้งเตือนไม่สำเร็จ กรุณาปิดแล้วเปิดใหม่อีกครั้ง</p>
            ) : tasks === null ? (
              <p role="status">กำลังโหลดแจ้งเตือน…</p>
            ) : tasks.length === 0 ? (
              <p>ไม่มีงานที่รอดำเนินการ</p>
            ) : (
              <ul>
                {tasks.map((task) => (
                  <li key={task.id}>
                    <strong>{task.case_code}</strong>
                    <p>{task.app_projects?.name}</p>
                    <div className="task-notification-meta">
                      <span className={`task-status ${task.status}`}>{statusLabels[task.status]}</span>
                      {task.due_date && <span>กำหนดส่ง {task.due_date}</span>}
                    </div>
                    <Link
                      href={`/dashboard/project-tasks/${task.id}/edit`}
                      className="table-edit-link"
                      prefetch={false}
                      onClick={() => setOpen(false)}
                      aria-label={`ดูรายละเอียดงาน ${task.case_code}`}
                    >
                      ดูรายละเอียด →
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
