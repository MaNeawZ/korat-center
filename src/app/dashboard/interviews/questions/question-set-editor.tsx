"use client";

import { useEffect, useState, useTransition, type FormEvent } from "react";
import { interviewCategories, interviewRoles, questionMaxScore, roleLabels, type InterviewCategory, type InterviewQuestion, type InterviewRole } from "@/lib/interview-questions";
import type { InterviewQuestionSet } from "@/lib/interview-question-sets";
import { saveInterviewQuestionSet } from "./actions";
import styles from "../interviews.module.css";
import editor from "./question-set-editor.module.css";

export function QuestionSetEditor({ initialSets }: { initialSets: InterviewQuestionSet[] }) {
  const [sets, setSets] = useState(initialSets);
  const [drafts, setDrafts] = useState(() => Object.fromEntries(initialSets.map((set) => [set.role, set.questions])) as Record<InterviewRole, InterviewQuestion[]>);
  const [role, setRole] = useState<InterviewRole>("frontend");
  const [category, setCategory] = useState<InterviewCategory | "">("");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  const changed = (key: InterviewRole) => JSON.stringify(drafts[key]) !== JSON.stringify(sets.find((set) => set.role === key)?.questions);
  const dirty = interviewRoles.some(changed);
  const questions = drafts[role];
  const filtered = questions.filter((q) => (!category || q.category === category) && q.title.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const selected = questions.find((q) => q.id === selectedId) ?? filtered[0];
  const peers = selected ? questions.filter((q) => q.category === selected.category) : [];
  const peerIndex = peers.findIndex((q) => q.id === selected?.id);

  useEffect(() => {
    if (!dirty) return;
    const leave = (event: BeforeUnloadEvent) => event.preventDefault();
    const navigate = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (link && !link.target && !link.hasAttribute("download") && !window.confirm("มีชุดคำถามที่ยังไม่บันทึก ต้องการออกจากหน้านี้หรือไม่?")) event.preventDefault();
    };
    window.addEventListener("beforeunload", leave);
    document.addEventListener("click", navigate, true);
    return () => { window.removeEventListener("beforeunload", leave); document.removeEventListener("click", navigate, true); };
  }, [dirty]);

  function update(patch: Partial<InterviewQuestion>) {
    if (!selected) return;
    setSelectedId(selected.id);
    setDrafts((current) => ({ ...current, [role]: current[role].map((q) => q.id === selected.id ? { ...q, ...patch } : q) }));
    setMessage(null);
  }
  function add() {
    const question: InterviewQuestion = { id: crypto.randomUUID(), category: category || "technical", title: "", evaluates: "", answer: "", followUp: "", criteria: [""], maxScore: 5, essential: false, advanced: false };
    setDrafts((current) => ({ ...current, [role]: [...current[role], question] }));
    setSearch(""); setSelectedId(question.id); setMessage(null);
  }
  function remove() {
    if (!selected || !window.confirm(`นำคำถาม “${selected.title || "คำถามใหม่"}” ออกจากชุด ${roleLabels[role]}? ผลสัมภาษณ์เดิมยังเก็บคำถามไว้`)) return;
    setDrafts((current) => ({ ...current, [role]: current[role].filter((q) => q.id !== selected.id) }));
    setSelectedId(""); setMessage(null);
  }
  function move(direction: -1 | 1) {
    const other = peers[peerIndex + direction];
    if (!selected || !other) return;
    setSelectedId(selected.id);
    const next = [...questions];
    const a = next.findIndex((q) => q.id === selected.id), b = next.findIndex((q) => q.id === other.id);
    [next[a], next[b]] = [next[b], next[a]];
    setDrafts((current) => ({ ...current, [role]: next })); setMessage(null);
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const savingRole = role;
    const savedSet = sets.find((set) => set.role === savingRole)!;
    const payload = questions.map((q) => ({ ...q, criteria: q.criteria.map((line) => line.trim()).filter(Boolean) }));
    startTransition(async () => {
      try {
        const result = await saveInterviewQuestionSet({ role: savingRole, revision: savedSet.id, questions: payload });
        if (!result.success) { setMessage({ text: result.message, error: true }); return; }
        setSets((current) => current.map((set) => set.role === savingRole ? result.set : set));
        setDrafts((current) => ({ ...current, [savingRole]: result.set.questions }));
        setMessage({ text: `บันทึกชุด ${roleLabels[savingRole]} แล้ว การสัมภาษณ์ใหม่จะใช้คำถามและคะแนนชุดนี้`, error: false });
      } catch { setMessage({ text: "เชื่อมต่อไม่สำเร็จ ข้อมูลที่แก้ยังอยู่ กรุณาลองอีกครั้ง", error: true }); }
    });
  }

  return <form onSubmit={submit}>
    <fieldset disabled={pending} className={styles.fieldset}>
      <div className={`${styles.rolePicker} ${editor.roles}`}><div>{interviewRoles.map((key) => <button type="button" key={key} aria-pressed={role === key} className={role === key ? styles.roleActive : ""} onClick={() => { setRole(key); setCategory(""); setSearch(""); setSelectedId(""); }}><strong>{roleLabels[key]}{changed(key) ? " •" : ""}</strong><small>{drafts[key].length} คำถาม · คะแนนดิบ {drafts[key].reduce((sum, q) => sum + questionMaxScore(q), 0)}</small><small>{changed(key) ? "มีการแก้ไขที่ยังไม่บันทึก" : "ชุดคำถามแยกเฉพาะสายนี้"}</small></button>)}</div></div>
      <div className={styles.tip}>กำลังแก้ชุด <strong>{roleLabels[role]}</strong> ทุกคำถามในหน้านี้ใช้กับสายนี้เท่านั้น รวมถึงคำถามพื้นฐานและพฤติกรรมที่คัดลอกมาเป็นค่าเริ่มต้น คะแนนเต็มรายข้อปรับได้ 1–20 คะแนน และถ่วงน้ำหนักรวมเป็น 100 คะแนนเมื่อประเมิน</div>
      <div className={editor.weights}>{interviewCategories.map((c) => <div key={c.id}><strong>{c.weight}<small> คะแนน</small></strong><span>{c.label}</span></div>)}</div>
      <div className={editor.workspace}>
        <section className={`${styles.card} ${editor.listPanel}`} aria-label="รายการคำถาม">
          <div className={styles.sectionHead}><h2>คำถาม {roleLabels[role]}</h2><button type="button" onClick={add} className={styles.secondary} disabled={questions.length >= 150}>+ เพิ่ม</button></div>
          <label>ค้นหาคำถาม<input value={search} onChange={(event) => { setSearch(event.target.value); setSelectedId(""); }} placeholder="พิมพ์คำในคำถาม..." /></label>
          <label>หมวดคำถาม<select value={category} onChange={(event) => { setCategory(event.target.value as InterviewCategory | ""); setSelectedId(""); }}><option value="">ทุกหมวด</option>{interviewCategories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
          <div className={editor.questionList}>{filtered.map((q) => <button key={q.id} type="button" className={selected?.id === q.id ? editor.active : ""} aria-pressed={selected?.id === q.id} onClick={() => setSelectedId(q.id)}><span>{q.title || "คำถามใหม่ (ยังไม่ได้กรอก)"}</span><small>{interviewCategories.find((c) => c.id === q.category)?.label} · {questionMaxScore(q)} คะแนน{q.essential ? " · ข้อหลัก" : ""}</small></button>)}{!filtered.length && <p className={styles.small}>ไม่พบคำถามในตัวกรองนี้ ลองเปลี่ยนหมวดหรือเพิ่มคำถาม</p>}</div>
        </section>
        <section className={styles.card} aria-label="แก้ไขคำถาม">
          {selected ? <>
            <div className={styles.sectionHead}><div><span className={styles.kicker}>{roleLabels[role]} / QUESTION EDITOR</span><h2>แก้ไขคำถาม</h2></div><span className={styles.badge}>เต็ม {questionMaxScore(selected)} คะแนน</span></div>
            <div className={editor.fields}>
              <label>คำถาม *<textarea rows={3} maxLength={1000} required value={selected.title} onChange={(e) => update({ title: e.target.value })} placeholder="คำถามที่จะใช้ระหว่างสัมภาษณ์" /></label>
              <div className={editor.twoColumns}><label>หมวด *<select value={selected.category} onChange={(e) => { const next = e.target.value as InterviewCategory; update({ category: next, essential: ["fundamentals", "problem", "mindset"].includes(next) && selected.essential }); setCategory(""); }}>{interviewCategories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label><label>คะแนนเต็มข้อนี้ *<input type="number" required min={1} max={20} step={1} value={selected.maxScore ?? selected.criteria.length} onChange={(e) => update({ maxScore: Number(e.target.value) })} /></label></div>
              <label>ต้องการวัดอะไร *<input required maxLength={500} value={selected.evaluates} onChange={(e) => update({ evaluates: e.target.value })} placeholder="เช่น ความเข้าใจ JavaScript และ data flow" /></label>
              <label>แนวคำตอบ *<textarea rows={5} maxLength={4000} required value={selected.answer} onChange={(e) => update({ answer: e.target.value })} /></label>
              <label>คำถามต่อยอด<textarea rows={3} maxLength={2000} value={selected.followUp} onChange={(e) => update({ followUp: e.target.value })} /></label>
              <label>เกณฑ์ประกอบคะแนน * (หนึ่งเกณฑ์ต่อบรรทัด)<textarea rows={5} required value={selected.criteria.join("\n")} onChange={(e) => update({ criteria: e.target.value.split("\n") })} placeholder="อธิบายแนวคิดได้\nยกตัวอย่างการใช้งานได้\nอธิบายข้อแลกเปลี่ยนได้" /></label>
              <p className={styles.small}>เกณฑ์เป็นแนวทางสำหรับช่วง 0–{questionMaxScore(selected)} คะแนน: ไม่พบเกณฑ์ = 0, ทำได้บางส่วน = คะแนนระหว่างทาง, ครบเกณฑ์ = คะแนนเต็ม การเพิ่มคะแนนเต็มทำให้ข้อนี้มีน้ำหนักมากขึ้นภายในหมวดเดียวกัน</p>
              <label className={editor.check}><input type="checkbox" checked={!!selected.essential} disabled={!["fundamentals", "problem", "mindset"].includes(selected.category)} onChange={(e) => update({ essential: e.target.checked })} />ข้อหลักที่ต้องประเมิน (ข้ามไม่ได้)</label>
              <label className={editor.check}><input type="checkbox" checked={!!selected.advanced} onChange={(e) => update({ advanced: e.target.checked })} />คำถามท้าทาย</label>
              <div className={editor.controls}><button type="button" className={styles.secondary} disabled={peerIndex <= 0} onClick={() => move(-1)}>↑ เลื่อนขึ้นในหมวด</button><button type="button" className={styles.secondary} disabled={peerIndex >= peers.length - 1} onClick={() => move(1)}>↓ เลื่อนลงในหมวด</button><button type="button" className={styles.danger} onClick={remove}>นำคำถามออก</button></div>
            </div>
          </> : <div className={styles.empty}><h2>เลือกคำถามเพื่อแก้ไข</h2><p>เลือกจากรายการหรือกดเพิ่มคำถาม</p></div>}
        </section>
      </div>
      <p className={styles.small}>ต้องมีคำถามอย่างน้อยหนึ่งข้อทุกหมวด และมีข้อหลักอย่างน้อยหนึ่งข้อในหมวดพื้นฐาน การแก้ปัญหา และการเรียนรู้ เพื่อให้ประเมินและคำนวณคะแนนครบทุกด้าน</p>
      <div className={styles.saveBar}><div><strong>{roleLabels[role]} · {changed(role) ? "มีการแก้ไขที่ยังไม่บันทึก" : "บันทึกแล้ว"}</strong><small>การบันทึกมีผลกับชุดคำถามสายที่เลือก ผลสัมภาษณ์เดิมยังใช้ชุดเดิม</small></div><button type="submit" disabled={!changed(role)} className={styles.primary}>{pending ? "กำลังบันทึก..." : `บันทึกชุด ${roleLabels[role]}`}</button></div>
    </fieldset>
    {message && <div role={message.error ? "alert" : "status"} className={`${styles.toast} ${message.error ? styles.toastError : ""}`}>{message.text}<button type="button" aria-label="ปิดข้อความ" onClick={() => setMessage(null)}>×</button></div>}
  </form>;
}
