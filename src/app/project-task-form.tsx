"use client";

import { startTransition, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import Swal from "sweetalert2";
import { ProjectTaskFilePicker } from "@/app/project-task-file-picker";

export type ProjectOption = {
  id: number;
  name: string;
  members: { id: number; name: string }[];
};
type InitialTask = {
  projectId: number;
  caseCode: string;
  workType: string;
  priority: string;
  assigneeIds: number[];
  status: string;
  startDate: string;
  dueDate: string;
  note: string;
  additionalDetails: string;
};

function TaskSubmit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const modal = dialog.current;
    if (pending) modal?.showModal();
    else modal?.close();
    return () => modal?.close();
  }, [pending]);

  return (
    <>
      <button className="button primary" type="submit" disabled={pending}>
        {pending ? "กำลังบันทึก…" : label}
      </button>
      <dialog
        ref={dialog}
        className="task-saving-dialog"
        aria-labelledby="task-saving-title"
        aria-describedby="task-saving-description"
        onCancel={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if (event.key === "Escape") event.preventDefault();
        }}
      >
        <div role="status" aria-live="polite">
          <span className="task-saving-spinner" aria-hidden="true" />
          <h2 id="task-saving-title">กำลังบันทึกงาน</h2>
          <p id="task-saving-description">กำลังบันทึกข้อมูลและส่งแจ้งเตือนไป Discord กรุณารอสักครู่</p>
        </div>
      </dialog>
    </>
  );
}

export function ProjectTaskForm({
  projects,
  action,
  initial,
  submitLabel = "เพิ่มงาน",
  inline = false,
  onPendingChange,
}: {
  projects: ProjectOption[];
  action: (formData: FormData) => Promise<void>;
  initial?: InitialTask;
  submitLabel?: string;
  inline?: boolean;
  onPendingChange?: (pending: boolean) => void;
}) {
  const [inlinePending, setInlinePending] = useState(false);
  const [inlineError, setInlineError] = useState("");
  const [projectId, setProjectId] = useState(
    initial?.projectId ?? 0,
  );
  const [assigneeIds, setAssigneeIds] = useState<number[]>(initial?.assigneeIds ?? []);
  const project = projects.find((item) => item.id === projectId);
  const busy = useRef(false);
  const confirmed = useRef(false);

  return (
    <form
      action={async (formData) => {
        try {
          await action(formData);
        } finally {
          busy.current = false;
        }
      }}
      className="work-form project-task-form"
      inert={inlinePending}
      aria-busy={inlinePending}
      onSubmit={async (event) => {
        if (inline) {
          event.preventDefault();
          if (busy.current) return;
          const formData = new FormData(event.currentTarget);
          busy.current = true;
          setInlineError("");
          setInlinePending(true);
          onPendingChange?.(true);
          startTransition(async () => {
            try {
              await action(formData);
            } catch (error) {
              setInlineError(error instanceof Error ? error.message : "บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง");
            } finally {
              busy.current = false;
              setInlinePending(false);
              onPendingChange?.(false);
            }
          });
          return;
        }
        if (confirmed.current) {
          confirmed.current = false;
          return;
        }
        event.preventDefault();
        if (busy.current) return;
        busy.current = true;
        const form = event.currentTarget;
        const result = await Swal.fire({
          icon: "question",
          title: `ยืนยัน${submitLabel}?`,
          text: `บันทึกงานในโปรเจกต์ ${project?.name ?? ""} และส่งแจ้งเตือนไป Discord`,
          showCancelButton: true,
          confirmButtonText: "ยืนยันบันทึก",
          cancelButtonText: "ยกเลิก",
          confirmButtonColor: "#1f6b48",
          customClass: { popup: "app-swal" },
        });
        if (result.isConfirmed && form.isConnected && form.reportValidity()) {
          confirmed.current = true;
          form.requestSubmit();
        } else {
          busy.current = false;
        }
      }}
    >
      <label>
        โปรเจกต์
        <select
          name="project_id"
          value={projectId || ""}
          onChange={(event) => {
            const nextProjectId = Number(event.target.value);
            setProjectId(nextProjectId);
            setAssigneeIds([]);
          }}
          required
        >
          <option value="">เลือกโปรเจกต์</option>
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
        <select name="work_type" defaultValue={initial?.workType ?? ""} required>
          <option value="">เลือกประเภทงาน</option>
          <option value="feature">Feature</option>
          <option value="fix_code">Fix Code</option>
          <option value="edit_data">Edit Data</option>
          <option value="optimize">Optimize</option>
          <option value="etc">Etc</option>
          <option value="defect">Defect</option>
        </select>
      </label>
      <label>
        Priority
        <select name="priority" defaultValue={initial?.priority ?? ""} required>
          <option value="">เลือก Priority</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>
      </label>
      <fieldset className="task-assignee-picker">
        <legend>ผู้รับผิดชอบ (เลือกได้หลายคน)</legend>
        <p>{assigneeIds.length ? `เลือกแล้ว ${assigneeIds.length} คน` : "รอผู้รับผิดชอบ — ยังไม่ได้เลือกใคร"}</p>
        <div className="task-assignee-options">
          {project?.members.map((member) => (
            <label key={member.id}>
              <input
                type="checkbox"
                name="assignee_ids"
                value={member.id}
                checked={assigneeIds.includes(member.id)}
                onChange={(event) => setAssigneeIds((ids) => event.target.checked
                  ? [...ids, member.id]
                  : ids.filter((id) => id !== member.id))}
              />
              {member.name}
            </label>
          ))}
          {!project && <p>เลือกโปรเจกต์เพื่อแสดงรายชื่อสมาชิก</p>}
          {project && !project.members.length && <p>โปรเจกต์นี้ยังไม่มีสมาชิก</p>}
        </div>
        {assigneeIds.length > 0 && (
          <button type="button" className="button secondary" onClick={() => setAssigneeIds([])}>
            ล้างการเลือก / รอผู้รับผิดชอบ
          </button>
        )}
      </fieldset>
      <label>
        สถานะ
        <select name="status" defaultValue={initial?.status ?? ""} required>
          <option value="">เลือกสถานะ</option>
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
      <label className="span-2">
        เพิ่มเติม
        <textarea
          name="additional_details"
          rows={4}
          maxLength={10000}
          defaultValue={initial?.additionalDetails}
          placeholder="บันทึกรายละเอียดการแก้เคส"
        />
      </label>
      <ProjectTaskFilePicker />
      {inline ? (
        <div className="span-2" aria-busy={inlinePending}>
          {inlineError && <p role="alert">{inlineError}</p>}
          <button className="button primary" type="submit" disabled={inlinePending}>
            {inlinePending ? "กำลังบันทึกและแจ้ง Discord…" : submitLabel}
          </button>
        </div>
      ) : <TaskSubmit label={submitLabel} />}
    </form>
  );
}
