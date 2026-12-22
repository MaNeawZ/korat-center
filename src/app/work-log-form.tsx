import { PendingButton } from "@/app/pending-button";
import { createWorkLog } from "@/app/work-actions";
import type { Project, WorkLog } from "@/lib/work";

type InitialLog = Pick<
  WorkLog,
  | "title"
  | "work_date"
  | "status"
  | "minutes_spent"
  | "detail"
  | "blocker"
  | "next_plan"
  | "project_id"
>;

export function WorkLogForm({
  projects,
  visibility,
  action = createWorkLog,
  initial,
  submitLabel = "บันทึกงาน",
}: {
  projects: Project[];
  visibility: "team" | "private";
  action?: (formData: FormData) => Promise<void>;
  initial?: InitialLog;
  submitLabel?: string;
}) {
  return (
    <form action={action} className="work-form">
      <input type="hidden" name="visibility" value={visibility} />
      <label className="span-2">
        หัวข้องาน
        <input
          name="title"
          required
          defaultValue={initial?.title}
          placeholder="วันนี้ทำอะไรสำเร็จบ้าง"
        />
      </label>
      {visibility === "team" && (
        <label className="span-2">
          โปรเจกต์
          <select
            name="project_id"
            required
            defaultValue={initial?.project_id ?? ""}
          >
            <option value="">เลือกโปรเจกต์</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        วันที่
        <input
          type="date"
          name="work_date"
          required
          defaultValue={
            initial?.work_date ?? new Date().toISOString().slice(0, 10)
          }
        />
      </label>
      <label>
        สถานะ
        <select name="status" defaultValue={initial?.status ?? "done"}>
          <option value="done">เสร็จแล้ว</option>
          <option value="doing">กำลังทำ</option>
          <option value="blocked">ติดปัญหา</option>
          <option value="todo">ยังไม่เริ่ม</option>
        </select>
      </label>
      <label>
        เวลาที่ใช้ (นาที)
        <input
          type="number"
          name="minutes_spent"
          min="0"
          max="1440"
          defaultValue={initial?.minutes_spent ?? 0}
        />
      </label>
      <label className="span-2">
        รายละเอียด
        <textarea name="detail" rows={4} defaultValue={initial?.detail ?? ""} />
      </label>
      <label>
        ปัญหาที่ติด
        <textarea
          name="blocker"
          rows={3}
          defaultValue={initial?.blocker ?? ""}
        />
      </label>
      <label>
        แผนถัดไป
        <textarea
          name="next_plan"
          rows={3}
          defaultValue={initial?.next_plan ?? ""}
        />
      </label>
      <PendingButton className="button primary">
        {submitLabel}
      </PendingButton>
    </form>
  );
}
