"use client";

import { startTransition, useEffect, useRef, useState } from "react";
import { closeProjectTaskInline, updateProjectTaskInline } from "@/app/project-task-actions";
import { ProjectTaskForm, type ProjectOption } from "@/app/project-task-form";
import type { ProjectTask } from "@/lib/project-tasks";

export function ProjectTaskModal({ task, mode, projects, onClose, onSaved }: {
  task: ProjectTask;
  mode: "edit" | "close";
  projects: ProjectOption[];
  onClose: () => void;
  onSaved: (message: string, warning: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const modal = dialog.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modal?.showModal();
    return () => {
      modal?.close();
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const save = async (formData: FormData) => {
    const result = mode === "edit"
      ? await updateProjectTaskInline(task.id, formData)
      : await closeProjectTaskInline(task.id, formData);
    if (!result.saved) throw new Error(result.error);
    onSaved(result.warning || (mode === "close" ? "ปิดเคสเรียบร้อยแล้ว" : "แก้ไขงานเรียบร้อยแล้ว"), !!result.warning);
  };

  return (
    <dialog ref={dialog} className="project-task-modal" aria-labelledby="project-task-modal-title"
      onCancel={(event) => { event.preventDefault(); if (!busy.current) onClose(); }}>
      <header className="project-task-modal-header">
        <div>
          <h2 id="project-task-modal-title">{mode === "close" ? "ปิดเคส" : "แก้ไขงาน / เคส"}</h2>
          <p>{task.case_code}</p>
        </div>
        <button type="button" className="button secondary" disabled={pending} onClick={onClose} aria-label="ปิดหน้าต่าง">×</button>
      </header>
      {pending && <p role="status" aria-live="polite">กำลังบันทึกข้อมูลและแจ้งเตือนไป Discord กรุณารอสักครู่</p>}
      {mode === "edit" ? (
        <ProjectTaskForm projects={projects} action={save} inline submitLabel="บันทึกการแก้ไข"
          onPendingChange={(value) => { busy.current = value; setPending(value); }}
          initial={{ projectId: task.project_id, caseCode: task.case_code,
            workType: task.work_type, priority: task.priority,
            assigneeIds: task.assignees.map((assignee) => assignee.user_id), status: task.status,
            startDate: task.start_date ?? "", dueDate: task.due_date ?? "",
            note: task.note ?? "", additionalDetails: task.additional_details ?? "" }} />
      ) : (
        <form className="work-form" aria-busy={pending} onSubmit={(event) => {
          event.preventDefault();
          if (busy.current) return;
          const formData = new FormData(event.currentTarget);
          busy.current = true;
          setPending(true);
          setError("");
          startTransition(async () => {
            try { await save(formData); }
            catch (failure) { setError(failure instanceof Error ? failure.message : "ปิดเคสไม่สำเร็จ กรุณาลองอีกครั้ง"); }
            finally { busy.current = false; setPending(false); }
          });
        }}>
          <p className="span-2">ยืนยันปิดเคสนี้และเปลี่ยนสถานะเป็น Done พร้อมแจ้งเตือนไป Discord</p>
          <label className="span-2">รายละเอียดการแก้เคส
            <textarea name="additional_details" rows={5} maxLength={10000}
              defaultValue={task.additional_details ?? ""} disabled={pending} />
          </label>
          {error && <p className="span-2" role="alert">{error}</p>}
          <button type="submit" className="button primary" disabled={pending}>
            {pending ? "กำลังปิดเคสและแจ้ง Discord…" : "ยืนยันปิดเคส"}
          </button>
        </form>
      )}
      <footer className="project-task-modal-footer">
        <button type="button" className="button secondary" disabled={pending} onClick={onClose}>ยกเลิก</button>
      </footer>
    </dialog>
  );
}
