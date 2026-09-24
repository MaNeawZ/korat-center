"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { interviewCategories, interviewRoles, latestInterviewVersion, questionsForRole, questionMaxScore, roleLabels, type InterviewCategory, type InterviewQuestion, type InterviewRole } from "@/lib/interview-questions";
import type { InterviewQuestionSet } from "@/lib/interview-question-sets";
import { decisionLabels, emptyAnswer, summarizeInterview, type InterviewAnswer, type InterviewInput } from "@/lib/interviews";
import { deleteInterview, saveInterview } from "./actions";
import styles from "./interviews.module.css";

const hintLabels = { none: "ยังไม่ได้ให้คำใบ้", partial: "เข้าใจบางส่วนหลังได้รับคำใบ้", applied: "นำไปใช้หรือคิดต่อได้", not_yet: "ยังต้องช่วยอธิบายเพิ่มเติม" };

export function InterviewForm({ id, initial, initialRevision, questionSets = [], initialQuestions = [] }: { id: string; initial: InterviewInput; initialRevision: string | null; questionSets?: InterviewQuestionSet[]; initialQuestions?: InterviewQuestion[] }) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [revision, setRevision] = useState(initialRevision);
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const [pinnedQuestions, setPinnedQuestions] = useState(initialQuestions);
  const [active, setActive] = useState<InterviewCategory>("project");
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  const questionSection = useRef<HTMLElement>(null);
  const dirty = JSON.stringify(data) !== saved;
  const savedData: InterviewInput = JSON.parse(saved);
  const questions = data.version === 3
    ? data.role === savedData.role ? pinnedQuestions : questionSets.find((set) => set.role === data.role)?.questions ?? []
    : questionsForRole(data.role, data.version);
  const summary = summarizeInterview(data.role, data.answers, data.version, questions);
  const canUpgrade = data.version < latestInterviewVersion && data.decision === "pending" && (!revision || savedData.decision === "pending");
  const needsUpgradeSave = !!revision && data.version !== savedData.version;

  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    const beforeNavigate = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const next = new URL(link.href, window.location.href);
      if (next.pathname === window.location.pathname && next.search === window.location.search) return;
      if (!window.confirm("มีการแก้ไขที่ยังไม่บันทึก ต้องการออกจากหน้านี้หรือไม่?")) event.preventDefault();
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", beforeNavigate, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", beforeNavigate, true);
    };
  }, [dirty]);

  function field<K extends keyof InterviewInput>(key: K, value: InterviewInput[K]) {
    setData((current) => ({ ...current, [key]: value }));
    setMessage(null);
  }
  function answer(id: string, patch: Partial<InterviewAnswer>) {
    setData((current) => ({ ...current, answers: { ...current.answers, [id]: { ...emptyAnswer(), ...current.answers[id], ...patch } } }));
    setMessage(null);
  }
  function changeRole(role: InterviewRole) {
    if (role === data.role) return;
    if (data.version === 3) {
      if (revision && savedData.decision !== "pending") {
        setMessage({ text: "กรุณาบันทึกเป็นฉบับร่างก่อนเปลี่ยนสายงาน", error: true });
        return;
      }
      const setId = role === savedData.role ? savedData.questionSetId : questionSets.find((set) => set.role === role)?.id;
      if (!setId) { setMessage({ text: "ยังโหลดชุดคำถามสายนี้ไม่ได้ กรุณาบันทึกงานแล้วเปิดหน้าใหม่", error: true }); return; }
      if (Object.keys(data.answers).length && !window.confirm("คำถามแต่ละสายแยกกัน การเปลี่ยนสายจะล้างคำตอบและคะแนนที่กรอกในฟอร์มนี้ ต้องการเปลี่ยนหรือไม่?")) return;
      setData((current) => ({ ...current, role, questionSetId: setId, answers: {}, decision: "pending" }));
      setMessage(null);
      return;
    }
    const allowed = new Set(questionsForRole(role, data.version).map((q) => q.id));
    if (questions.some((q) => !allowed.has(q.id) && data.answers[q.id]) && !window.confirm("เปลี่ยนสายงานจะล้างคำตอบของข้อที่ไม่อยู่ในสายใหม่ ส่วนคำตอบที่ใช้ร่วมกันยังอยู่ ต้องการเปลี่ยนหรือไม่?")) return;
    setData((current) => ({ ...current, role, answers: Object.fromEntries(Object.entries(current.answers).filter(([id]) => allowed.has(id))), decision: "pending" }));
    setMessage(null);
  }
  function upgradeQuestions() {
    if (!canUpgrade) return;
    if (!window.confirm("เพิ่มคำถามชุดใหม่ในฉบับร่างนี้? คำตอบเดิมยังอยู่ คะแนนจะคำนวณตามชุดใหม่และต้องประเมินข้อที่เพิ่ม ก่อนสรุปผลให้บันทึกฉบับร่างรุ่นใหม่ก่อน")) return;
    setData((current) => ({ ...current, version: latestInterviewVersion }));
    setMessage({ text: "เพิ่มคำถามแล้ว กรุณาบันทึกฉบับร่าง จากนั้นประเมินข้อใหม่ก่อนสรุปผล", error: false });
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const draft = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "draft";
    const submitted = { ...data, decision: draft ? "pending" as const : data.decision };
    startTransition(async () => {
      try {
        const result = await saveInterview({ id, revision }, submitted);
        setMessage({ text: result.message, error: !result.success });
        if (result.success) {
          setRevision(result.revision); setData(submitted); setSaved(JSON.stringify(submitted)); setPinnedQuestions(questions);
          if (!revision) router.replace(`/dashboard/interviews/${id}`, { scroll: false });
        }
      } catch { setMessage({ text: "บันทึกไม่สำเร็จ ข้อมูลยังอยู่ในฟอร์ม กรุณาลองใหม่", error: true }); }
    });
  }
  function remove() {
    if (!window.confirm(`ยืนยันลบบันทึกสัมภาษณ์ของ ${data.candidateName}? รายการที่ลบแล้วเรียกคืนไม่ได้`)) return;
    startTransition(async () => {
      try {
        const result = await deleteInterview({ id, revision });
        if (result.success) { setSaved(JSON.stringify(data)); router.push("/dashboard/interviews"); }
        else setMessage({ text: result.message, error: true });
      } catch { setMessage({ text: "ลบไม่สำเร็จ กรุณาลองใหม่", error: true }); }
    });
  }

  return <main className={`shell ${styles.page}`}>
    <div className={styles.screenOnly}>
      <div className={styles.sectionHead}><Link className={styles.back} href="/dashboard/interviews">← ประวัติการสัมภาษณ์</Link><Link className={styles.textLink} href="/dashboard/interviews/questions">จัดการคำถามและคะแนน →</Link></div>
      <header className={styles.formHeader}><div><p className="eyebrow">FRESH GRADUATE · INTERVIEW SCORECARD</p><h1>{initialRevision ? "บันทึกการสัมภาษณ์" : "เริ่มสัมภาษณ์ใหม่"}</h1><p>ไม่รู้ไม่เป็นไร · มองหาวิธีคิด การเรียนรู้ และการลงมือทำ</p></div><span className={styles.badge}>ประมาณ 60–80 นาที</span></header>
      <form onSubmit={submit}>
        <fieldset disabled={pending} className={styles.fieldset}>
          <section className={styles.card}>
            <div className={styles.sectionHead}><div><span className={styles.kicker}>01 / CANDIDATE PROFILE</span><h2>ผู้สมัคร & ผู้สัมภาษณ์</h2></div><span className={styles.small}>* ข้อมูลที่จำเป็น</span></div>
            <div className={styles.fields}>
              <label>ชื่อ–นามสกุลผู้สมัคร *<input required maxLength={150} value={data.candidateName} onChange={(e) => field("candidateName", e.target.value)} placeholder="ชื่อผู้สมัคร" /></label>
              <label>รหัสผู้สมัคร<input maxLength={60} value={data.candidateCode} onChange={(e) => field("candidateCode", e.target.value)} placeholder="เช่น JD-001 (ถ้ามี)" /></label>
              <label>อีเมล / ช่องทางติดต่อ<input maxLength={200} value={data.contact} onChange={(e) => field("contact", e.target.value)} placeholder="ช่องทางติดต่อผู้สมัคร" /></label>
              <label>การศึกษา / สาขา<input maxLength={300} value={data.education} onChange={(e) => field("education", e.target.value)} placeholder="มหาวิทยาลัย และสาขาที่จบ" /></label>
              <label>Portfolio / GitHub<input type="url" maxLength={500} value={data.portfolio} onChange={(e) => field("portfolio", e.target.value)} placeholder="https://..." /></label>
              <label>ผู้สัมภาษณ์หลัก *<input required maxLength={150} value={data.interviewer} onChange={(e) => field("interviewer", e.target.value)} /></label>
              <label>วันที่สัมภาษณ์ *<input required type="date" value={data.interviewDate} onChange={(e) => field("interviewDate", e.target.value)} /></label>
              <label>เวลา (ประเทศไทย) *<input required type="time" value={data.interviewTime} onChange={(e) => field("interviewTime", e.target.value)} /></label>
              <label>กรรมการร่วม<input maxLength={500} value={data.panel} onChange={(e) => field("panel", e.target.value)} placeholder="ชื่อกรรมการคนอื่น ๆ (ถ้ามี)" /></label>
            </div>
            <fieldset className={styles.rolePicker}><legend>สายงานที่สมัคร</legend><div>{interviewRoles.map((role) => <button type="button" key={role} aria-pressed={data.role === role} className={data.role === role ? styles.roleActive : ""} onClick={() => changeRole(role)}><span>{role === "frontend" ? "</>" : role === "backend" ? "{ }" : "[ / ]"}</span><strong>{roleLabels[role]}</strong><small>{role === "frontend" ? "HTML · CSS · JavaScript · UI" : role === "backend" ? "API · Database · Security" : "การทำงานตั้งแต่ UI ถึง Database"}</small></button>)}</div></fieldset>
          </section>

          <div className={styles.workspace}>
            <div className={styles.mainColumn}>
              <section className={styles.card} ref={questionSection}>
                <div className={styles.sectionHead}><div><span className={styles.kicker}>02 / INTERVIEW QUESTIONS</span><h2>บทสนทนาที่มีเป้าหมาย</h2></div><span className={styles.badge}>{summary.scored} / {summary.count} ข้อให้คะแนนแล้ว</span></div>
                <div className={styles.tip}>{data.version === 3 ? `ชุดคำถาม ${roleLabels[data.role]} · ให้คะแนนตามคะแนนเต็มที่กำหนดรายข้อ โดยใช้เกณฑ์เป็นแนวทาง` : `ชุดคำถามรุ่น ${data.version} · แต่ละเกณฑ์ที่พบ = 1 คะแนน`} ใช้คำอธิบายที่เทียบเท่ากันได้ เลือกข้ามข้อที่ไม่ได้ถามพร้อมเหตุผล และจดพฤติกรรมจริงอย่างน้อยหนึ่งข้อในแต่ละหมวด{data.version === 3 && <p>รายการนี้ใช้ชุดคำถามที่เลือกตอนเริ่มสัมภาษณ์ การแก้ชุดคำถามหลักจะใช้กับการสัมภาษณ์ใหม่</p>}</div>
                {data.version < latestInterviewVersion && <div className={styles.tip}><p>บันทึกนี้ใช้ชุดคำถามเดิมเพื่อรักษาคะแนนย้อนหลัง หากต้องการเพิ่มคำถามใหม่ ให้บันทึกเป็นฉบับร่างก่อนแล้วกดเพิ่มคำถาม</p>{canUpgrade && <button type="button" className={styles.secondary} onClick={upgradeQuestions}>เพิ่มคำถามชุดใหม่ในฉบับร่างนี้</button>}</div>}
                {needsUpgradeSave && <p className={styles.tip}>กรุณาบันทึกฉบับร่างเพื่อยืนยันชุดคำถามรุ่นใหม่ก่อนสรุปผล</p>}
                <nav className={styles.categoryTabs} aria-label="หมวดคำถาม">{summary.categories.map((category, index) => <button type="button" key={category.id} aria-current={active === category.id ? "step" : undefined} onClick={() => setActive(category.id)}><span>{String(index + 1).padStart(2, "0")}</span>{category.label}<small>{category.count}/{category.total}</small></button>)}</nav>
                {interviewCategories.filter((c) => c.id === active).map((category) => <div key={category.id}>
                  <div className={styles.categoryHeading}><div><h3>{category.label}{active === "technical" ? ` · ${roleLabels[data.role]}` : ""}</h3><p>{category.time} · น้ำหนัก {category.weight} คะแนน</p></div></div>
                  {active === "mindset" && <p className={styles.tip}>ประเมินจากเหตุการณ์ การกระทำ และสิ่งที่ได้เรียนรู้ ให้เวลาคิดหรือยกตัวอย่างจากการเรียนได้ ส่วนนี้เป็นคำถามเชิงพฤติกรรม ไม่ใช่แบบวินิจฉัยบุคลิกภาพหรือสุขภาพจิต</p>}
                  {questions.filter((q) => q.category === active).map((q, index) => {
                    const value = data.answers[q.id] ?? emptyAnswer();
                    return <article className={`${styles.question} ${value.skipped ? styles.skipped : ""}`} key={q.id}>
                      <div className={styles.questionTop}><span className={styles.questionNumber}>{String(index + 1).padStart(2, "0")}</span><div><div className={styles.questionTags}>{q.essential && <span>ข้อหลัก · ต้องประเมิน</span>}{q.advanced && <span>ท้าทาย · ข้ามได้</span>}<span>เต็ม {questionMaxScore(q)} คะแนน</span></div><h4>{q.title}</h4><p>{q.evaluates}</p></div></div>
                      <details className={styles.guide}><summary>แนวคำตอบ · คำถามต่อยอด · เกณฑ์ให้คะแนน</summary><div><strong>แนวทางการตอบ</strong><p>{q.answer}</p><strong>ถามต่อเพื่อดูวิธีคิด</strong><p>{q.followUp}</p><strong>{data.version === 3 ? `เกณฑ์ประกอบคะแนน 0–${questionMaxScore(q)}: ได้ประมาณครึ่งเมื่อทำได้บางส่วน และเต็มเมื่อทำได้ครบ` : "เกณฑ์คะแนน — พบแต่ละข้อให้ 1 คะแนน"}</strong><ul>{q.criteria.map((criterion, i) => <li key={i}>{criterion}</li>)}</ul><p className={styles.small}>0 = หลังถามและให้โอกาสแล้ว ยังไม่พบเกณฑ์ใด · ยังไม่ได้ถามให้เว้นไว้หรือข้าม ไม่ให้ 0 แทน</p></div></details>
                      <div className={styles.scoreRow}><fieldset className={styles.scorePicker} disabled={value.skipped}><legend>คะแนนข้อ {index + 1}</legend><div>{Array.from({ length: questionMaxScore(q) + 1 }, (_, score) => <label key={score} className={value.score === score ? styles.selectedScore : ""}><input type="radio" name={`score-${q.id}`} checked={value.score === score} onChange={() => answer(q.id, { score })} value={score} /><span>{score}</span></label>)}<button type="button" className={styles.clear} onClick={() => answer(q.id, { score: null })}>ล้าง</button></div></fieldset>{!q.essential && <label className={styles.skipControl}><input type="checkbox" checked={value.skipped} onChange={(e) => answer(q.id, { skipped: e.target.checked, score: null })} />ข้ามข้อนี้</label>}</div>
                      <label className={styles.notes}>{value.skipped ? "เหตุผลที่ข้าม *" : "คำตอบ / หลักฐานที่สังเกตได้"}<textarea rows={2} maxLength={3000} value={value.note} onChange={(e) => answer(q.id, { note: e.target.value })} placeholder={value.skipped ? "เช่น เลือกคำถามอื่นในหมวดเดียวกัน / เวลาไม่พอ" : "จดสิ่งที่ผู้สมัครพูด วิธีคิด หรือตัวอย่างที่ใช้ประกอบคะแนน..."} /></label>
                      {!value.skipped && <details className={styles.hint} open={value.hint !== "none" || !!value.hintNote || undefined}><summary>+ บันทึกการเรียนรู้หลังให้คำใบ้</summary><label>หลังอธิบายเพิ่มเติม ผู้สมัครทำอย่างไร?<select value={value.hint} onChange={(e) => answer(q.id, { hint: e.target.value as InterviewAnswer["hint"] })}>{Object.entries(hintLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label><label>คำใบ้ที่ให้ และคำตอบหลังได้รับคำใบ้<textarea rows={2} maxLength={1500} value={value.hintNote} onChange={(e) => answer(q.id, { hintNote: e.target.value })} placeholder="แยกสิ่งที่รู้เดิมกับสิ่งที่เพิ่งเรียนรู้ เพื่อนำไปประกอบคะแนนหมวดการเรียนรู้" /></label><p className={styles.small}>บันทึกนี้ไม่เพิ่มคะแนนอัตโนมัติ กรรมการประเมินตามหลักฐานในแต่ละหมวด</p></details>}
                    </article>;
                  })}
                  <div className={styles.categoryFooter}><span>หมวด {interviewCategories.findIndex((c) => c.id === active) + 1} / {interviewCategories.length}</span>{active !== "teamwork" && <button type="button" className={styles.secondary} onClick={() => { setActive(interviewCategories[interviewCategories.findIndex((c) => c.id === active) + 1].id); questionSection.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>หมวดถัดไป →</button>}</div>
                </div>)}
              </section>
              <section className={styles.card}>
                <div className={styles.sectionHead}><div><span className={styles.kicker}>03 / REFLECTION & DECISION</span><h2>สรุปโดยกรรมการ</h2></div></div>
                <div className={styles.reflections}>
                  <label>จุดแข็งที่มีหลักฐาน<textarea rows={3} maxLength={3000} value={data.strengths} onChange={(e) => field("strengths", e.target.value)} placeholder="เช่น อธิบายกระบวนการ debug เป็นขั้นตอน และลองตรวจสมมติฐานด้วยตัวเอง" /></label>
                  <label>ข้อกังวล / สิ่งที่ต้องตรวจเพิ่ม<textarea rows={3} maxLength={3000} value={data.concerns} onChange={(e) => field("concerns", e.target.value)} placeholder="ระบุทักษะหรือพฤติกรรม พร้อมเหตุการณ์ประกอบ" /></label>
                  <label>แผนพัฒนา / การช่วยเหลือที่ต้องมี<textarea rows={3} maxLength={3000} value={data.developmentPlan} onChange={(e) => field("developmentPlan", e.target.value)} placeholder="ถ้าเทคนิคยังไม่แน่นแต่เรียนรู้ดี จะฝึกเรื่องใด ใครช่วย และวัดผลอย่างไร" /></label>
                  <label>คำถามจากผู้สมัคร / บันทึกเพิ่มเติม<textarea rows={3} maxLength={2000} value={data.candidateQuestions} onChange={(e) => field("candidateQuestions", e.target.value)} placeholder="เผื่อเวลาประมาณ 5 นาทีให้ผู้สมัครถามกลับ" /></label>
                </div>
                <div className={styles.decisionBox}><label>ผลการพิจารณาของกรรมการ<select value={data.decision} onChange={(e) => field("decision", e.target.value as InterviewInput["decision"])}>{Object.entries(decisionLabels).map(([key, label]) => <option key={key} value={key} disabled={key !== "pending" && (!summary.ready || needsUpgradeSave)}>{label}</option>)}</select></label><label>เหตุผลประกอบการตัดสินใจ{data.decision !== "pending" ? " *" : ""}<textarea rows={3} maxLength={3000} value={data.decisionReason} onChange={(e) => field("decisionReason", e.target.value)} placeholder="เชื่อมคะแนนกับหลักฐาน จุดที่ฝึกเพิ่มได้ และความพร้อมของทีมในการดูแล" /></label></div>
                {!summary.ready && <p className={styles.small}>สรุปผลได้เมื่อทุกข้อมีคะแนนหรือเหตุผลที่ข้าม ประเมินอย่างน้อยครึ่งหนึ่งของแต่ละหมวด และให้คะแนนข้อหลักครบ โดยบันทึกฉบับร่างระหว่างทางได้</p>}
              </section>
            </div>
            <aside className={styles.scoreAside}>
              <section className={styles.scoreCard}>
                <span className={styles.kicker}>LIVE SCORECARD</span><h2>ภาพรวมการประเมิน</h2><div className={styles.bigScore}>{summary.scored ? summary.total.toFixed(1) : "—"}<span>/ 100</span></div><p>{summary.ready ? "ประเมินครบตามเกณฑ์" : "คะแนนระหว่างประเมิน · ยังไม่ใช่ผลสรุป"}</p>
                <progress max={summary.count} value={summary.scored + summary.skipped} aria-label="ความคืบหน้าการประเมิน" /><div className={styles.progressLabel}><span>ให้คะแนน {summary.scored} · ข้าม {summary.skipped}</span><span>{summary.count} ข้อ</span></div>
                <div className={styles.scoreSplit}><div><small>ทักษะเทคนิค</small><strong>{summary.technical.toFixed(1)}<span> / 50</span></strong></div><div><small>วิธีคิด & ศักยภาพ</small><strong>{summary.potential.toFixed(1)}<span> / 50</span></strong></div></div>
                <div className={styles.breakdown}>{summary.categories.map((category) => <div key={category.id}><div><span>{category.label}</span><b>{category.weighted.toFixed(1)} <small>/ {category.weight}</small></b></div><progress max={category.weight} value={category.weighted} aria-label={`คะแนน ${category.label}`} /><small>{category.count}/{category.total} ข้อ{!category.coverage ? ` · ต้องให้คะแนนอย่างน้อย ${Math.ceil(category.total / 2)} ข้อ` : ""}</small></div>)}</div>
                <div className={styles.guidance}><strong>{summary.guidance}</strong><p>{summary.ready && !summary.basicsMet ? "ข้อที่กำหนดเป็นข้อหลักในหมวดพื้นฐานและการแก้ปัญหาควรได้อย่างน้อยครึ่งหนึ่งในแต่ละข้อ ตรวจด้วยโจทย์เพิ่มเติมก่อนสรุป" : "ใช้คะแนนร่วมกับหลักฐานและแผนพัฒนา กรรมการเป็นผู้เลือกผลผ่านหรือไม่ผ่าน"}</p></div>
                <details className={styles.scoreGuide}><summary>วิธีคิดคะแนน & แนวทางตีความ</summary><p>แต่ละหมวด = คะแนนที่ได้ ÷ คะแนนเต็มของข้อที่ไม่ข้าม × น้ำหนักหมวด ข้อที่ยังไม่ให้คะแนนยังอยู่ในตัวหาร คะแนนจึงเปลี่ยนระหว่างสัมภาษณ์</p><p>80 ขึ้นไป: พื้นฐานและศักยภาพสูง<br />70–79: น่าสนใจ มีจุดฝึกเพิ่ม<br />60–69: พิจารณาศักยภาพเพิ่มเติม<br />ต่ำกว่า 60: ทบทวนพื้นฐานและหลักฐาน</p><p>Full Stack ใช้ชุดคำถาม end-to-end ของตัวเอง น้ำหนักเท่ากับสายอื่น ไม่ต้องตอบทุกข้อของทั้ง Frontend และ Backend</p></details>
              </section>
              <div className={styles.helpCard}><strong>มองหาคนที่เรียนรู้ต่อได้</strong><p>ให้เวลาคิด → ให้คำใบ้ → ถามให้ลองอธิบายกลับ → จดสิ่งที่เปลี่ยนไป</p><p>ไม่ให้คะแนนจากมหาวิทยาลัย ความมั่นใจ น้ำเสียง หรือคำตอบเปรียบตัวเองเป็นสัตว์</p></div>
            </aside>
          </div>
          <div className={styles.saveBar}>
            <div><strong>{pending ? "กำลังบันทึก..." : dirty ? "มีการแก้ไขที่ยังไม่บันทึก" : revision ? "บันทึกแล้ว" : "บันทึกใหม่"}</strong><small>กดบันทึกเพื่อเก็บข้อมูลเข้าระบบ</small></div>
            <div className={styles.saveActions}><button type="button" className={styles.secondary} onClick={() => window.print()}>พิมพ์ / PDF</button><button type="submit" value="draft" className={styles.secondary}>บันทึกฉบับร่าง</button><button type="submit" value="save" className={styles.primary}>{pending ? "กำลังบันทึก..." : "บันทึกผลสัมภาษณ์"}</button></div>
          </div>
          {revision && <div className={styles.deleteRow}><button type="button" className={styles.danger} onClick={remove}>ลบบันทึกการสัมภาษณ์นี้</button></div>}
        </fieldset>
      </form>
      {message && <div role={message.error ? "alert" : "status"} className={`${styles.toast} ${message.error ? styles.toastError : ""}`}>{message.text}<button type="button" aria-label="ปิดข้อความ" onClick={() => setMessage(null)}>×</button></div>}
    </div>
    <div className={styles.printReport}>
      <h1>บันทึกสัมภาษณ์ Junior Developer</h1><h2>{data.candidateName || "ยังไม่ระบุชื่อ"} · {roleLabels[data.role]}</h2><p>รหัส: {data.candidateCode || "—"} · วันที่ {data.interviewDate} เวลา {data.interviewTime} (ประเทศไทย)</p><p>ผู้สัมภาษณ์: {data.interviewer} · กรรมการร่วม: {data.panel || "—"}</p><p>การศึกษา: {data.education || "—"} · ติดต่อ: {data.contact || "—"}</p><p>ผลงาน: {data.portfolio || "—"}</p>
      <p>ผลกรรมการ: {decisionLabels[data.decision]} · คะแนน {summary.total.toFixed(1)}/100 {summary.ready ? "" : "(ยังประเมินไม่ครบ)"}{dirty ? " · มีข้อมูลที่ยังไม่ได้บันทึก" : ""}</p><p>แนวทางประกอบ: {summary.guidance}</p>
      <table><thead><tr><th>หมวด</th><th>คะแนน</th><th>ประเมินแล้ว</th></tr></thead><tbody>{summary.categories.map((c) => <tr key={c.id}><td>{c.label}</td><td>{c.weighted.toFixed(1)} / {c.weight}</td><td>{c.count}/{c.total} ข้อ</td></tr>)}</tbody></table>
      <h3>สรุปและเหตุผล</h3><p>เหตุผล: {data.decisionReason || "—"}</p><p>จุดแข็ง: {data.strengths || "—"}</p><p>ข้อกังวล: {data.concerns || "—"}</p><p>แผนพัฒนา: {data.developmentPlan || "—"}</p><p>คำถามผู้สมัคร: {data.candidateQuestions || "—"}</p>
      {interviewCategories.map((c) => <section key={c.id}><h2>{c.label}</h2>{questions.filter((q) => q.category === c.id).map((q) => { const a = data.answers[q.id]; return <article key={q.id}><h3>{q.title}</h3><p>คะแนน: {a?.skipped ? "ข้าม" : a?.score == null ? "ยังไม่ประเมิน" : `${a.score}/${questionMaxScore(q)}`} · {a?.note || "ไม่มีบันทึก"}</p>{a && (a.hint !== "none" || a.hintNote) && <p>หลังให้คำใบ้: {hintLabels[a.hint]} · {a.hintNote}</p>}</article>; })}</section>)}
      <p>เกณฑ์รุ่น {data.version} · คะแนนเป็นข้อมูลประกอบการตัดสินใจของกรรมการ</p>
    </div>
  </main>;
}
