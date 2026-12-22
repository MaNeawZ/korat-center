"use client";
import { PendingButton } from "@/app/pending-button";

import Link from "next/link";
import { useRef, useState } from "react";
import { evaluationPositions } from "@/lib/evaluation-positions";
import type { EvaluationRound } from "@/lib/evaluation-questions";
import { evaluationQuestionGroups, type EvaluationBankQuestion, type EvaluationQuestionBank } from "@/lib/evaluation-question-bank";
import { EvaluationQuestionEditor, type QuestionEditorSelection } from "./evaluation-question-editor";
import type { EmployeeEvaluation } from "@/lib/evaluations";
import styles from "./evaluation-form.module.css";

type Props = {
  action: (formData: FormData) => Promise<void>;
  today: string;
  editing?: EmployeeEvaluation;
  questionBank: EvaluationQuestionBank;
  canManageQuestions: boolean;
};

function getAddedQuestions(details: string) {
  const prefix = "คำถาม:";
  return new Set(
    details.split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.startsWith(prefix))
      .map((line) => line.slice(prefix.length).trim()),
  );
}

export function EvaluationForm({ action, today, editing, questionBank, canManageQuestions }: Props) {
  const [round, setRound] = useState<EvaluationRound>(editing?.evaluation_round ?? 7);
  const [position, setPosition] = useState(editing?.employee_position ?? "");
  const [questionError, setQuestionError] = useState("");
  const [addedQuestions, setAddedQuestions] = useState(() => getAddedQuestions(editing?.evaluation_details ?? ""));
  const [insertedQuestions, setInsertedQuestions] = useState<Record<string, string>>({});
  const [managingQuestions, setManagingQuestions] = useState(false);
  const [questionSelection, setQuestionSelection] = useState<QuestionEditorSelection | null>(null);
  const [questionNotice, setQuestionNotice] = useState("");
  const detailsRef = useRef<HTMLTextAreaElement>(null);
  const questionGroups = evaluationQuestionGroups
    .filter((group) => group.round === round || group.round === null)
    .map((group) => ({ ...group, questions: questionBank.questions.filter((question) => question.group_id === group.id) }));

  function isAdded(question: EvaluationBankQuestion) {
    return addedQuestions.has(question.text) || addedQuestions.has(insertedQuestions[question.id]);
  }

  function addQuestion(question: EvaluationBankQuestion) {
    const details = detailsRef.current;
    if (!details) return;
    const existing = getAddedQuestions(details.value);
    if (existing.has(question.text) || existing.has(insertedQuestions[question.id])) return;

    const separator = !details.value || details.value.endsWith("\n\n")
      ? ""
      : details.value.endsWith("\n") ? "\n" : "\n\n";
    const addition = `${separator}คำถาม: ${question.text}\nคำตอบ: `;
    if (details.value.length + addition.length > details.maxLength) {
      setQuestionError("เพิ่มคำถามไม่ได้ เพราะรายละเอียดจะเกิน 20,000 ตัวอักษร กรุณาลดข้อความก่อน");
      details.focus();
      return;
    }

    setQuestionError("");
    details.setRangeText(addition, details.value.length, details.value.length, "end");
    setAddedQuestions(getAddedQuestions(details.value));
    setInsertedQuestions((current) => ({ ...current, [question.id]: question.text }));
    details.focus();
    details.scrollTop = details.scrollHeight;
  }

  return (
    <>
      <form
        action={action}
        className="work-form"
        onReset={() => {
          setRound(editing?.evaluation_round ?? 7);
          setPosition(editing?.employee_position ?? "");
          setQuestionError("");
          setAddedQuestions(getAddedQuestions(editing?.evaluation_details ?? ""));
          setInsertedQuestions({});
        }}
      >
        <label>
          รอบประเมิน
          <select
            name="evaluation_round"
            value={round}
            onChange={(event) => setRound(Number(event.target.value) as EvaluationRound)}
          >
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
          <select
            name="employee_position"
            required
            value={position}
            onChange={(event) => setPosition(event.target.value)}
          >
            <option value="" disabled>เลือกตำแหน่ง</option>
            {evaluationPositions.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label>
        {position === "Dev" && (
          <section className={`span-2 ${styles.questions}`} aria-labelledby="dev-questions-heading">
            <div className={styles.heading}>
              <h3 id="dev-questions-heading" aria-live="polite">คำถามสำหรับ Dev · รอบ {round} วัน</h3>
              <span className={`round-badge round-${round}`}>
                {questionGroups.reduce((count, group) => count + group.questions.length, 0)} ข้อ
              </span>
              {canManageQuestions && (
                <button type="button" className={styles.manageButton} onClick={() => setManagingQuestions((value) => !value)}>
                  {managingQuestions ? "เสร็จสิ้นการจัดการ" : "จัดการคำถาม"}
                </button>
              )}
            </div>
            <p className={styles.description}>คลิกคำถามเพื่อเพิ่มลงในรายละเอียดการประเมินและพิมพ์คำตอบต่อได้ทันที กดชื่อหมวดเพื่อเปิดหรือพับคำถาม</p>
            {questionBank.message && <p className={styles.bankMessage} role="status">{questionBank.message}</p>}
            {questionNotice && <p className={styles.notice} role="status">{questionNotice}</p>}
            {questionGroups.map((group, index) => (
              <details className={styles.group} key={`${round}-${group.id}`} open={index === 0}>
                <summary>
                  {group.title} <span className={styles.count}>({group.questions.length} ข้อ)</span>
                </summary>
                {group.description && <p className={styles.groupDescription}>{group.description}</p>}
                {canManageQuestions && managingQuestions && (
                  <button type="button" className={styles.manageButton} onClick={() => {
                    setQuestionNotice("");
                    setQuestionSelection({ mode: "create", groupId: group.id });
                  }}>+ เพิ่มคำถามในหมวดนี้</button>
                )}
                {group.questions.length === 0 && <p className={styles.description}>ยังไม่มีคำถามในหมวดนี้</p>}
                <ol className={styles.list}>
                  {group.questions.map((question) => (
                    <li key={question.id}>
                      <div className={styles.questionRow}>
                        <button
                          type="button"
                          className={styles.questionButton}
                          disabled={isAdded(question)}
                          onClick={() => addQuestion(question)}
                          title={isAdded(question) ? "เพิ่มคำถามนี้แล้ว" : "เพิ่มคำถามในรายละเอียดการประเมิน"}
                        >
                          {question.text}
                          {isAdded(question) && <span className={styles.added}>เพิ่มแล้ว</span>}
                        </button>
                        {canManageQuestions && managingQuestions && (
                          <div className={styles.questionActions}>
                            <button type="button" className={styles.manageButton} aria-label={`แก้ไขคำถาม ${question.text}`} onClick={() => {
                              setQuestionNotice("");
                              setQuestionSelection({ mode: "edit", groupId: group.id, question });
                            }}>แก้ไข</button>
                            <button type="button" className={styles.removeButton} aria-label={`ลบคำถาม ${question.text}`} onClick={() => {
                              setQuestionNotice("");
                              setQuestionSelection({ mode: "delete", groupId: group.id, question });
                            }}>ลบ</button>
                          </div>
                      )}
                      </div>
                      {question.guidance && <p className={styles.guidance}>{question.guidance}</p>}
                    </li>
                  ))}
                </ol>
              </details>
            ))}
          </section>
        )}
        <label className="span-2">
          รายละเอียดการประเมิน
          <textarea
            ref={detailsRef}
            name="evaluation_details"
            defaultValue={editing?.evaluation_details}
            onChange={(event) => {
              setQuestionError("");
              setAddedQuestions(getAddedQuestions(event.currentTarget.value));
            }}
            aria-describedby={questionError ? "evaluation-question-error" : undefined}
            required
            rows={8}
            maxLength={20000}
            placeholder="บันทึกหัวข้อที่พูดคุย ผลงาน จุดแข็ง เรื่องที่ต้องพัฒนา และสิ่งที่ตกลงร่วมกัน..."
          />
          {questionError && <span id="evaluation-question-error" className={styles.error} role="alert">{questionError}</span>}
        </label>
        <PendingButton className="button primary">
          {editing ? "บันทึกการแก้ไข" : "บันทึกผลประเมิน"}
        </PendingButton>
        {editing && (
          <Link className="button" href="/dashboard/evaluations#evaluation-history">
            ยกเลิก
          </Link>
        )}
      </form>
      {canManageQuestions && questionSelection && (
        <EvaluationQuestionEditor
          selection={questionSelection}
          onClose={() => setQuestionSelection(null)}
          onSaved={(message) => { setQuestionSelection(null); setQuestionNotice(message); }}
        />
      )}
    </>
  );
}
