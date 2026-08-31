"use client";

import { useState } from "react";
import { MultiImagePicker } from "@/app/multi-image-picker";

type ProjectOption = {
  id: number;
  name: string;
  members: { id: number; name: string }[];
};
type InitialTask = {
  projectId: number;
  caseCode: string;
  workType: string;
  priority: string;
  assigneeId: number;
  status: string;
  startDate: string;
  dueDate: string;
  note: string;
  images: string[];
};

export function ProjectTaskForm({
  projects,
  action,
  initial,
  submitLabel = "เพิ่มงาน",
}: {
  projects: ProjectOption[];
  action: (formData: FormData) => Promise<void>;
  initial?: InitialTask;
  submitLabel?: string;
}) {
  const [projectId, setProjectId] = useState(
    initial?.projectId ?? projects[0]?.id ?? 0,
  );
  const [assigneeId, setAssigneeId] = useState(
    initial?.assigneeId ?? projects[0]?.members[0]?.id ?? 0,
  );
  const project = projects.find((item) => item.id === projectId);

  return (
    <form action={action} className="work-form project-task-form">
      <label>
        โปรเจกต์
        <select
          name="project_id"
          value={projectId}
          onChange={(event) => {
            const nextProjectId = Number(event.target.value);
            setProjectId(nextProjectId);
            setAssigneeId(
              projects.find((item) => item.id === nextProjectId)?.members[0]
                ?.id ?? 0,
            );
          }}
          required
        >
          {projects.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        งาน / เคส
        <input
          name="case_code"
          required
          maxLength={100}
          defaultValue={initial?.caseCode}
          placeholder="เช่น tk00001372"
        />
      </label>
      <label>
        ประเภทงาน
        <select name="work_type" defaultValue={initial?.workType ?? "feature"}>
          <option value="feature">Feature</option>
          <option value="fix_code">Fix Code</option>
          <option value="edit_data">Edit Data</option>
          <option value="optimize">Optimize</option>
          <option value="etc">Etc</option>
        </select>
      </label>
      <label>
        Priority
        <select name="priority" defaultValue={initial?.priority ?? "medium"}>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>
      </label>
      <label>
        ผู้รับผิดชอบ
        <select
          name="assignee_id"
          value={assigneeId || ""}
          onChange={(event) => setAssigneeId(Number(event.target.value))}
          required
        >
          <option value="">เลือกผู้รับผิดชอบ</option>
          {project?.members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        สถานะ
        <select name="status" defaultValue={initial?.status ?? "todo"}>
          <option value="todo">To Do</option>
          <option value="in_progress">In Progress</option>
          <option value="blocked">Blocked</option>
          <option value="done">Done</option>
        </select>
      </label>
      <label>
        เริ่มวันที่
        <input
          name="start_date"
          type="date"
          defaultValue={initial?.startDate}
        />
      </label>
      <label>
        สิ้นสุดวันที่
        <input name="due_date" type="date" defaultValue={initial?.dueDate} />
      </label>
      <label className="span-2">
        หมายเหตุ
        <textarea
          name="note"
          rows={4}
          maxLength={10000}
          defaultValue={initial?.note}
        />
      </label>
      <MultiImagePicker defaultValue={initial?.images} />
      <button className="button primary" type="submit">
        {submitLabel}
      </button>
    </form>
  );
}
