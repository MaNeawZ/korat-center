"use client";

import { useMemo, useState } from "react";
import { ProjectTaskModal } from "@/app/project-task-modal";
import type { ProjectOption } from "@/app/project-task-form";
import { deleteProjectTask } from "@/app/project-task-actions";
import { ProjectTaskDeleteButton } from "@/app/project-task-delete-button";
import type { ProjectTask } from "@/lib/project-tasks";

type SortKey =
  | "case_code"
  | "work_type"
  | "priority"
  | "assignee"
  | "status"
  | "start_date"
  | "due_date"
  | "images";
const PAGE_SIZE = 10;
const priorityLabels = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};
const workTypeLabels = {
  feature: "Feature",
  fix_code: "Fix Code",
  edit_data: "Edit Data",
  optimize: "Optimize",
  etc: "Etc",
  defect: "Defect",
};
const priorityRank = { low: 1, medium: 2, high: 3, urgent: 4 };
const statusLabels = {
  todo: "To Do",
  in_progress: "In Progress",
  blocked: "Blocked",
  done: "Done",
};
const statusRank = { todo: 1, in_progress: 2, blocked: 3, done: 4 };
const collator = new Intl.Collator("th", {
  numeric: true,
  sensitivity: "base",
});

function assigneeNames(task: ProjectTask) {
  return task.assignees.map((assignee) => assignee.app_users?.name ?? `#${assignee.user_id}`).join(", ") || "รอผู้รับผิดชอบ";
}

function isAssignedTo(task: ProjectTask, userId: number) {
  return task.assignees.some((assignee) => assignee.user_id === userId);
}

function discordAppUrl(webUrl: string) {
  const match = webUrl.match(
    /^https:\/\/discord\.com\/channels\/([^/]+)\/([^/]+)\/([^/]+)$/,
  );
  return match
    ? `discord://-/channels/${match[1]}/${match[2]}/${match[3]}`
    : webUrl;
}

export function ProjectTaskDataTable({
  tasks,
  currentUserId,
  canEditAll,
  projects,
}: {
  tasks: ProjectTask[];
  currentUserId: number;
  canEditAll: boolean;
  projects: ProjectOption[];
}) {
  const [activeTask, setActiveTask] = useState<{ task: ProjectTask; mode: "edit" | "close" } | null>(null);
  const [notice, setNotice] = useState<{ message: string; warning: boolean } | null>(null);
  const [query, setQuery] = useState("");
  const [onlyMine, setOnlyMine] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("case_code");
  const [direction, setDirection] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const rows = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("th");
    const filtered = tasks.filter((task) =>
      (!onlyMine || isAssignedTo(task, currentUserId)) &&
      [
        task.case_code,
        workTypeLabels[task.work_type],
        priorityLabels[task.priority],
        assigneeNames(task),
        statusLabels[task.status],
        task.start_date ?? "",
        task.due_date ?? "",
        task.note ?? "",
        task.additional_details ?? "",
        task.images_b64.some((value) =>
          value.startsWith("https://discord.com/channels/"),
        )
          ? "รายละเอียด Discord"
          : `${task.images_b64.length} รูป`,
      ]
        .join(" ")
        .toLocaleLowerCase("th")
        .includes(needle),
    );
    return filtered.sort((a, b) => {
      const value = (task: ProjectTask): string | number => {
        if (sortKey === "priority") return priorityRank[task.priority];
        if (sortKey === "assignee")
          return assigneeNames(task);
        if (sortKey === "status") return statusRank[task.status];
        if (sortKey === "images") return task.images_b64.length;
        return task[sortKey] ?? "";
      };
      const left = value(a),
        right = value(b);
      const result =
        typeof left === "number" && typeof right === "number"
          ? left - right
          : collator.compare(String(left), String(right));
      return direction === "asc" ? result : -result;
    });
  }, [tasks, query, sortKey, direction, onlyMine, currentUserId]);
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const visibleRows = rows.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );
  const sort = (key: SortKey) => {
    setPage(1);
    if (sortKey === key)
      setDirection((value) => (value === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setDirection("asc");
    }
  };
  const heading = (key: SortKey, label: string) => (
    <button type="button" onClick={() => sort(key)}>
      {label}
      <span aria-hidden="true">
        {sortKey === key ? (direction === "asc" ? " ↑" : " ↓") : " ↕"}
      </span>
    </button>
  );

  return (
    <div className="data-table-panel">
      {notice && <p role={notice.warning ? "alert" : "status"} className="task-table-notice">{notice.message}</p>}
      <div className="data-table-toolbar">
        <button
          type="button"
          className={`button${onlyMine ? "" : " secondary"}`}
          aria-pressed={onlyMine}
          onClick={() => {
            setOnlyMine((value) => !value);
            setPage(1);
          }}
        >
          {onlyMine ? "✓ งานของฉัน" : "งานของฉัน"}
        </button>
        <label className="table-search">
          <span className="sr-only">ค้นหางานในโปรเจกต์</span>
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="ค้นหางาน ผู้รับผิดชอบ สถานะ วันที่ หมายเหตุ หรือเพิ่มเติม..."
          />
        </label>
      </div>
      <div className="data-table-scroll">
        <table className="employee-table project-task-table">
          <thead>
            <tr>
              <th>{heading("case_code", "งาน / เคส")}</th>
              <th>{heading("work_type", "ประเภทงาน")}</th>
              <th>{heading("priority", "Priority")}</th>
              <th>{heading("assignee", "ผู้รับผิดชอบ")}</th>
              <th>{heading("status", "สถานะ")}</th>
              <th>{heading("start_date", "เริ่มวันที่")}</th>
              <th>{heading("due_date", "สิ้นสุดวันที่")}</th>
              <th>{heading("images", "รายละเอียด")}</th>
              <th>จัดการ</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.length ? (
              visibleRows.map((task) => {
                const discordMessageUrl = task.images_b64.find((value) =>
                  value.startsWith("https://discord.com/channels/"),
                );
                const legacyImages = task.images_b64.filter((value) =>
                  value.startsWith("data:image/"),
                );
                return (
                <tr key={task.id}>
                  <td>
                    <strong className="employee-id">{task.case_code}</strong>
                  </td>
                  <td>{workTypeLabels[task.work_type]}</td>
                  <td>
                    <span className={`task-priority ${task.priority}`}>
                      {priorityLabels[task.priority]}
                    </span>
                  </td>
                  <td>{assigneeNames(task)}</td>
                  <td>
                    <span className={`task-status ${task.status}`}>
                      {statusLabels[task.status]}
                    </span>
                  </td>
                  <td>{task.start_date || "—"}</td>
                  <td>{task.due_date || "—"}</td>
                  <td>
                    <div className="task-table-images">
                      {discordMessageUrl ? (
                        <div className="discord-detail-actions">
                          <a
                            className="table-edit-link discord-detail-link"
                            href={discordAppUrl(discordMessageUrl)}
                          >
                            ดูรายละเอียดในแอป
                          </a>
                          <a
                            className="discord-web-fallback"
                            href={discordMessageUrl}
                            target="_blank"
                            rel="noreferrer"
                            title="เปิดผ่านเว็บ"
                          >
                            เว็บ ↗
                          </a>
                        </div>
                      ) : legacyImages.length ? (
                        <>
                      {legacyImages.slice(0, 3).map((image, index) => (
                        <a href={image} target="_blank" key={index}>
                          <img src={image} alt={`รูป ${index + 1}`} />
                        </a>
                      ))}
                      {legacyImages.length > 3 && (
                        <span>+{legacyImages.length - 3}</span>
                      )}
                        </>
                      ) : (
                        "—"
                      )}
                    </div>
                  </td>
                  <td>
                    <div className="task-row-actions">
                      {(canEditAll || isAssignedTo(task, currentUserId)) && (
                        <button
                          type="button"
                          className="table-edit-link"
                          aria-label={`แก้ไขเคส ${task.case_code}`}
                          aria-haspopup="dialog"
                          onClick={() => setActiveTask({ task, mode: "edit" })}
                        >
                          แก้ไข
                        </button>
                      )}
                      {(canEditAll || isAssignedTo(task, currentUserId)) && task.status !== "done" && (
                        <button type="button" className="table-edit-link task-close-button"
                          aria-label={`ปิดเคส ${task.case_code}`} aria-haspopup="dialog"
                          onClick={() => setActiveTask({ task, mode: "close" })}>ปิดเคส</button>
                      )}
                      {(canEditAll || isAssignedTo(task, currentUserId)) && (
                        <ProjectTaskDeleteButton
                          action={deleteProjectTask.bind(null, task.id)}
                        />
                      )}
                    </div>
                  </td>
                </tr>
                );
              })
            ) : (
              <tr>
                <td className="table-empty" colSpan={9}>
                  ไม่พบงานที่ตรงกับการค้นหา
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <footer className="table-pagination">
        <span>
          แสดง {rows.length ? (safePage - 1) * PAGE_SIZE + 1 : 0}–
          {Math.min(safePage * PAGE_SIZE, rows.length)} จาก {rows.length} รายการ
        </span>
        <div>
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
          >
            ก่อนหน้า
          </button>
          <span>
            หน้า {safePage} / {pageCount}
          </span>
          <button
            type="button"
            disabled={safePage >= pageCount}
            onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
          >
            ถัดไป
          </button>
        </div>
      </footer>
      {activeTask && <ProjectTaskModal task={activeTask.task} mode={activeTask.mode} projects={projects}
        onClose={() => setActiveTask(null)}
        onSaved={(message, warning) => { setNotice({ message, warning }); setActiveTask(null); }} />}
    </div>
  );
}
