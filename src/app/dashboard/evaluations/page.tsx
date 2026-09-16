import Link from "next/link";
import { notFound } from "next/navigation";
import { createEvaluation, deleteEvaluation, updateEvaluation } from "@/app/evaluation-actions";
import { canAccessHr } from "@/lib/access";
import { EvaluationDeleteButton } from "@/app/evaluation-delete-button";
import { Notification } from "@/app/notification";
import { requireUser } from "@/lib/auth";
import { getEvaluations } from "@/lib/evaluations";
import { evaluationPositions } from "@/lib/evaluation-positions";
import { requirePageAccess } from "@/lib/page-access";
type Props = { searchParams: Promise<{ success?: string; error?: string; edit?: string }> };
export const dynamic = "force-dynamic";
export default async function Evaluations({ searchParams }: Props) {
  const actor = await requireUser();
  await requirePageAccess(actor, "evaluations");
  const messages = await searchParams,
    evaluations = await getEvaluations();
  const today = new Date().toISOString().slice(0, 10);
  const canEdit = canAccessHr(actor.role, actor.username);
  const editing = messages.edit
    ? evaluations.find((item) => String(item.id) === messages.edit)
    : undefined;
  if (messages.edit && (!canEdit || !editing)) notFound();
  return (
    <main className="shell">
      <Notification {...messages} />
      <header className="page-head">
        <p className="eyebrow">NEW EMPLOYEE CHECK-IN</p>
        <h1>ประเมินพนักงานใหม่</h1>
        <p className="subtitle">
          บันทึกการพูดคุยและติดตามพัฒนาการในรอบ 7, 15, 30 และ 90 วัน
        </p>
      </header>
      <section id="evaluation-form" className="panel dark-panel evaluation-form-panel">
        <div className="section-heading">
          <span>{editing ? "EDIT" : "NEW"}</span>
          <div>
            <h2>{editing ? "แก้ไขผลการประเมิน" : "บันทึกผลการประเมิน"}</h2>
            <p>กรอกข้อมูลรอบประเมินและรายละเอียดจากการพูดคุย</p>
          </div>
        </div>
        <form
          key={editing?.id ?? "new"}
          action={editing ? updateEvaluation.bind(null, editing.id) : createEvaluation}
          className="work-form"
        >
          <label>
            รอบประเมิน
            <select name="evaluation_round" defaultValue={editing?.evaluation_round ?? "7"}>
              <option value="7">7 วัน</option>
              <option value="15">15 วัน</option>
              <option value="30">30 วัน</option>
              <option value="90">90 วัน</option>
            </select>
          </label>
          <label>
            วันที่ประเมิน
            <input
              name="evaluation_date"
              type="date"
              required
              defaultValue={editing?.evaluation_date ?? today}
            />
          </label>
          <label>
            เวลาประเมิน
            <input name="evaluation_time" type="time" required defaultValue={editing?.evaluation_time.slice(0, 5)} />
          </label>
          <label>
            รหัสพนักงาน
            <input
              name="employee_code"
              defaultValue={editing?.employee_code}
              required
              maxLength={50}
              placeholder="เช่น EMP-001"
            />
          </label>
          <label>
            ชื่อพนักงานที่ถูกประเมิน
            <input
              name="employee_name"
              defaultValue={editing?.employee_name}
              required
              maxLength={150}
              placeholder="ชื่อ–นามสกุล"
            />
          </label>
          <label>
            ตำแหน่ง
            <select name="employee_position" required defaultValue={editing?.employee_position ?? ""}>
              <option value="" disabled>เลือกตำแหน่ง</option>
              {evaluationPositions.map((position) => (
                <option key={position} value={position}>{position}</option>
              ))}
            </select>
          </label>
          <label className="span-2">
            รายละเอียดการประเมิน
            <textarea
              name="evaluation_details"
              defaultValue={editing?.evaluation_details}
              required
              rows={8}
              maxLength={20000}
              placeholder="บันทึกหัวข้อที่พูดคุย ผลงาน จุดแข็ง เรื่องที่ต้องพัฒนา และสิ่งที่ตกลงร่วมกัน..."
            />
          </label>
          <button className="button primary" type="submit">
            {editing ? "บันทึกการแก้ไข" : "บันทึกผลประเมิน"}
          </button>
          {editing && (
            <Link className="button" href={`/dashboard/evaluations#evaluation-${editing.id}`}>
              ยกเลิก
            </Link>
          )}
        </form>
      </section>
      <section className="evaluation-history">
        <div className="history-heading">
          <div>
            <p className="eyebrow">HISTORY</p>
            <h2>ประวัติการประเมิน</h2>
          </div>
          <span>{evaluations.length} รายการ</span>
        </div>
        {evaluations.length === 0 ? (
          <div className="panel empty-state">
            <b>ยังไม่มีผลการประเมิน</b>
            <p>รายการที่บันทึกจะแสดงตามลำดับวันที่ล่าสุด</p>
          </div>
        ) : (
          <div className="evaluation-grid">
            {evaluations.map((item) => (
              <article id={`evaluation-${item.id}`} className="panel evaluation-card" key={item.id}>
                <div className="evaluation-card-top">
                  <span
                    className={`round-badge round-${item.evaluation_round}`}
                  >
                    {item.evaluation_round} วัน
                  </span>
                  <div className="actions">
                    {canEdit && (
                      <Link className="button" href={`/dashboard/evaluations?edit=${item.id}#evaluation-form`}>
                        แก้ไข
                      </Link>
                    )}
                    <EvaluationDeleteButton
                      action={deleteEvaluation.bind(null, item.id)}
                    />
                  </div>
                </div>
                <h3>{item.employee_name}</h3>
                <p className="employee-code">{item.employee_code}</p>
                <dl>
                  <div>
                    <dt>ตำแหน่ง</dt>
                    <dd>{item.employee_position ?? "ยังไม่ระบุ"}</dd>
                  </div>
                  <div>
                    <dt>วันที่ประเมิน</dt>
                    <dd>
                      {new Intl.DateTimeFormat("th-TH", {
                        dateStyle: "medium",
                      }).format(new Date(`${item.evaluation_date}T00:00:00`))}
                    </dd>
                  </div>
                  <div>
                    <dt>เวลา</dt>
                    <dd>{item.evaluation_time.slice(0, 5)} น.</dd>
                  </div>
                </dl>
                <p className="evaluation-detail">{item.evaluation_details}</p>
                <small>ผู้ประเมิน: {item.app_users?.name ?? "—"}</small>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
