"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createEvaluationQuestion, deleteEvaluationQuestion, updateEvaluationQuestion } from "./evaluation-question-actions";
import { evaluationQuestionGroups, type EvaluationBankQuestion, type EvaluationQuestionGroupId } from "@/lib/evaluation-question-bank";
import styles from "./evaluation-question-editor.module.css";

export type QuestionEditorSelection = {
  groupId: EvaluationQuestionGroupId;
} & ({ mode: "create"; question?: never } | { mode: "edit" | "delete"; question: EvaluationBankQuestion });

export function EvaluationQuestionEditor({ selection, onClose, onSaved }: {
  selection: QuestionEditorSelection;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const saving = useRef(false);
  const [text, setText] = useState(selection.question?.text ?? "");
  const [guidance, setGuidance] = useState(selection.question?.guidance ?? "");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const group = evaluationQuestionGroups.find((item) => item.id === selection.groupId)!;
  const deleting = selection.mode === "delete";
  const title = deleting ? "ลบคำถาม" : selection.mode === "edit" ? "แก้ไขคำถาม" : "เพิ่มคำถาม";

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  function submit() {
    if (saving.current) return;
    saving.current = true;
    setError("");
    startTransition(async () => {
      try {
        const result = selection.mode === "delete"
          ? await deleteEvaluationQuestion({ id: selection.question.id, revision: selection.question.revision })
          : selection.mode === "edit"
            ? await updateEvaluationQuestion({
              id: selection.question.id, revision: selection.question.revision,
              groupId: selection.groupId, text, guidance,
            })
            : await createEvaluationQuestion({ groupId: selection.groupId, text, guidance });
        if (result.success) onSaved(result.message);
        else setError(result.message);
      } catch {
        setError("เชื่อมต่อไม่สำเร็จ กรุณาลองใหม่ ข้อมูลที่กรอกยังอยู่");
      } finally {
        saving.current = false;
      }
    });
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="question-editor-title"
      onCancel={(event) => { if (saving.current) event.preventDefault(); }}
      onClose={(event) => { if (!event.currentTarget.open) onClose(); }}
    >
      <header className={styles.header}>
        <h2 id="question-editor-title">{title}</h2>
        <button type="button" className={styles.close} disabled={pending} aria-label="ปิดหน้าต่างจัดการคำถาม" onClick={() => dialogRef.current?.close()}>×</button>
      </header>
      <p className={styles.scope}>
        Dev · {group.round ? `รอบ ${group.round} วัน` : "ทุกรอบประเมิน"} · {group.title}
      </p>
      <p className={styles.description}>
        {group.round === null
          ? "การเปลี่ยนคำถามในหมวดนี้ใช้ร่วมกันในรอบ 7, 15, 30 และ 90 วัน"
          : "การเปลี่ยนแปลงนี้จะใช้กับชุดคำถามของผู้ประเมินทุกคน"}
      </p>
      <form onSubmit={(event) => { event.preventDefault(); submit(); }}>
        <fieldset disabled={pending} className={styles.fields}>
          {deleting ? (
            <>
              <p className={styles.question}>{selection.question.text}</p>
              <p className={styles.description}>ยืนยันลบคำถามนี้ออกจากชุดคำถาม? ข้อความในรายละเอียดการประเมินที่มีอยู่จะยังอยู่ตามเดิม</p>
            </>
          ) : (
            <>
              <label>
                คำถาม
                <textarea className={styles.input} autoFocus required maxLength={1000} rows={3} value={text} onChange={(event) => setText(event.target.value)} />
              </label>
              <label>
                แนวคำตอบ / หมายเหตุสำหรับผู้ประเมิน (ไม่บังคับ)
                <textarea className={styles.input} maxLength={2000} rows={3} value={guidance} onChange={(event) => setGuidance(event.target.value)} />
              </label>
            </>
          )}
          {error && <p className={styles.error} role="alert">{error}</p>}
          <div className={styles.actions}>
            <button type="button" className="button secondary" autoFocus={deleting} onClick={() => dialogRef.current?.close()}>ยกเลิก</button>
            <button type="submit" className={`button ${deleting ? "danger" : "primary"}`}>
              {pending ? "กำลังบันทึก..." : deleting ? "ยืนยันลบคำถาม" : "บันทึกคำถาม"}
            </button>
          </div>
        </fieldset>
      </form>
    </dialog>
  );
}
