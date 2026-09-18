import { notFound } from "next/navigation";
import { createEvaluation, updateEvaluation } from "@/app/evaluation-actions";
import { canAccessHr } from "@/lib/access";
import { EvaluationDataTable } from "@/app/evaluation-data-table";
import { EvaluationForm } from "@/app/evaluation-form";
import { Notification } from "@/app/notification";
import { requireUser } from "@/lib/auth";
import { getEvaluations } from "@/lib/evaluations";
import { getEvaluationQuestionBank } from "@/lib/evaluation-question-data";
import { requirePageAccess } from "@/lib/page-access";
type Props = { searchParams: Promise<{ success?: string; error?: string; edit?: string }> };
export const dynamic = "force-dynamic";
export default async function Evaluations({ searchParams }: Props) {
  const actor = await requireUser();
  await requirePageAccess(actor, "evaluations");
  const messages = await searchParams;
  const [evaluations, questionBank] = await Promise.all([getEvaluations(), getEvaluationQuestionBank()]);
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
        <EvaluationForm
          key={editing?.id ?? "new"}
          action={editing ? updateEvaluation.bind(null, editing.id) : createEvaluation}
          today={today}
          editing={editing}
          questionBank={questionBank}
          canManageQuestions={canEdit && questionBank.available}
        />
      </section>
      <section id="evaluation-history" className="evaluation-history">
        <div className="history-heading">
          <div>
            <p className="eyebrow">HISTORY</p>
            <h2>ประวัติการประเมิน</h2>
          </div>
          <span>{evaluations.length} รายการ</span>
        </div>
        <EvaluationDataTable evaluations={evaluations} canEdit={canEdit} />
      </section>
    </main>
  );
}
