"use client";

import { startTransition, useEffect, useRef, useState } from "react";
import { buildScrumBoard, type ScrumMember, type ScrumRecord } from "@/lib/scrum";
import { saveScrumRecord } from "./actions";
import styles from "./scrum.module.css";

function formatDate(date: string) {
  return new Intl.DateTimeFormat("th-TH", { dateStyle: "full", timeZone: "Asia/Bangkok" })
    .format(new Date(`${date}T00:00:00+07:00`));
}

function ScrumModal({ member, record, projectId, projectName, date, onClose, onSaved }: {
  member: ScrumMember; record?: ScrumRecord; projectId: number; projectName: string; date: string;
  onClose: () => void; onSaved: (message: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const busy = useRef(false);
  const [id] = useState(() => record?.id ?? crypto.randomUUID());
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const modal = dialog.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modal?.showModal();
    return () => { modal?.close(); document.body.style.overflow = previousOverflow; };
  }, []);
  return (
    <dialog ref={dialog} className={styles.modal} aria-labelledby="scrum-modal-title"
      onCancel={(event) => { event.preventDefault(); if (!busy.current) onClose(); }}>
      <header className={styles.modalHeader}>
        <div><p className="eyebrow">{projectName}</p><h2 id="scrum-modal-title">{record ? "แก้ไข Scrum" : "บันทึก Scrum"} · {member.name}</h2>
          <p>{formatDate(date)}</p></div>
        <button type="button" className="button secondary" aria-label="ปิดหน้าต่าง" onClick={onClose} disabled={pending}>×</button>
      </header>
      <form aria-busy={pending} onSubmit={(event) => {
        event.preventDefault();
        if (busy.current) return;
        const values = Object.fromEntries(new FormData(event.currentTarget));
        busy.current = true; setPending(true); setError("");
        startTransition(async () => {
          try {
            const result = await saveScrumRecord({ id, revision: record?.revision ?? null },
              { ...values, project_id: projectId, user_id: member.id, scrum_date: date });
            if (result.success) onSaved(result.message);
            else setError(result.message);
          } catch { setError("เชื่อมต่อไม่สำเร็จ ข้อมูลที่กรอกยังอยู่ กรุณาลองอีกครั้ง"); }
          finally { busy.current = false; setPending(false); }
        });
      }}>
        <fieldset className={styles.fields} disabled={pending}>
          <legend className="sr-only">รายละเอียด Scrum</legend>
          <label>ทำอะไรไปแล้ว<textarea name="completed" rows={4} maxLength={10000} defaultValue={record?.completed}
            placeholder="งานที่ทำตั้งแต่ Scrum ครั้งก่อน พร้อมความคืบหน้า" required /></label>
          <label>จะทำอะไรต่อ<textarea name="planned" rows={4} maxLength={10000} defaultValue={record?.planned}
            placeholder="แผนงานถัดไป หรือเป้าหมายของวันนี้" required /></label>
          <label>ติดปัญหาอะไร<textarea name="blockers" rows={3} maxLength={10000} defaultValue={record?.blockers}
            placeholder="ปัญหาหรือสิ่งที่ต้องการความช่วยเหลือ ถ้าไม่มีให้เว้นว่าง" /></label>
          <label>สรุปการพูดคุย / สิ่งที่ตกลงกัน<textarea name="discussion_note" rows={3} maxLength={10000}
            defaultValue={record?.discussion_note} placeholder="แนวทางแก้ปัญหา หรือสิ่งที่ทีมตกลงกัน (ถ้ามี)" /></label>
        </fieldset>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <footer className={styles.modalFooter}><span role="status" aria-live="polite">{pending ? "กำลังบันทึก…" : ""}</span>
          <button type="button" className="button secondary" disabled={pending} onClick={onClose}>ยกเลิก</button>
          <button type="submit" className="button primary" disabled={pending}>{pending ? "กำลังบันทึก…" : "บันทึก Scrum"}</button>
        </footer>
      </form>
    </dialog>
  );
}

export function ScrumBoard({ projectId, projectName, date, members, records, currentUserId, canLead }: {
  projectId: number; projectName: string; date: string; members: ScrumMember[]; records: ScrumRecord[];
  currentUserId: number; canLead: boolean;
}) {
  const [editing, setEditing] = useState<{ member: ScrumMember; record?: ScrumRecord } | null>(null);
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const board = buildScrumBoard(members, records);
  const current = board.filter((member) => member.current);
  const submitted = current.filter((member) => member.record).length;
  const blocked = current.filter((member) => member.record?.blockers.trim()).length;
  const needle = search.trim().toLocaleLowerCase("th");
  const visible = board.filter((member) => {
    if (filter === "missing" && member.record) return false;
    if (filter === "submitted" && !member.record) return false;
    if (filter === "blocked" && !member.record?.blockers.trim()) return false;
    return [member.name, member.record?.completed, member.record?.planned, member.record?.blockers, member.record?.discussion_note]
      .filter(Boolean).join(" ").toLocaleLowerCase("th").includes(needle);
  });
  return (
    <section>
      <div className="history-heading"><div><p className="eyebrow">{formatDate(date)}</p><h2>{projectName}</h2></div></div>
      <div className={styles.summary}>
        <div><strong>{submitted} / {members.length}</strong><span>สมาชิกที่บันทึกแล้ว</span></div>
        <div><strong>{members.length - submitted}</strong><span>ยังไม่ได้บันทึก</span></div>
        <div><strong>{blocked}</strong><span>มีปัญหาต้องช่วย</span></div>
      </div>
      {notice && <p className={styles.notice} role="status">{notice}</p>}
      <div className={styles.toolbar}>
        <label><span className="sr-only">ค้นหา Scrum</span><input type="search" value={search}
          placeholder="ค้นหาสมาชิก งาน หรือปัญหา…" onChange={(event) => setSearch(event.target.value)} /></label>
        <label><span className="sr-only">กรองสถานะ Scrum</span><select value={filter} onChange={(event) => setFilter(event.target.value)}>
          <option value="">ทุกคน</option><option value="missing">ยังไม่ได้บันทึก</option>
          <option value="submitted">บันทึกแล้ว</option><option value="blocked">ติดปัญหา</option>
        </select></label>
      </div>
      <div className={styles.board}>
        {visible.map((member) => <article key={member.id} className={`panel ${styles.card}`}>
          <header className={styles.cardHeader}><div><h3>{member.name}</h3>
            {!member.current && <small>ไม่ได้เป็นสมาชิกโปรเจกต์แล้ว</small>}</div>
            <span className={`${styles.badge} ${member.record?.blockers.trim() ? styles.blocked : ""}`}>
              {!member.record ? "ยังไม่ได้บันทึก" : member.record.blockers.trim() ? "ติดปัญหา" : "บันทึกแล้ว"}
            </span></header>
          {member.record ? <div className={styles.content}>
            <section><h4>ทำไปแล้ว</h4><p>{member.record.completed}</p></section>
            <section><h4>ทำต่อ</h4><p>{member.record.planned}</p></section>
            <section className={member.record.blockers.trim() ? styles.blockerNote : undefined}><h4>ปัญหา / ขอความช่วยเหลือ</h4>
              <p>{member.record.blockers || "ไม่มีปัญหาที่บันทึกไว้"}</p></section>
            {member.record.discussion_note && <section><h4>สรุปการพูดคุย</h4><p>{member.record.discussion_note}</p></section>}
          </div> : <p className={styles.hint}>รอบันทึกงาน แผนถัดไป และปัญหาของวันนี้</p>}
          <footer className={styles.cardFooter}>
            {member.record && <small>แก้ไขล่าสุด {new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", dateStyle: "short", timeStyle: "short" }).format(new Date(member.record.updated_at))}</small>}
            {member.current && (canLead || member.id === currentUserId) && <button type="button" className="button secondary"
              aria-haspopup="dialog" aria-label={`${member.record ? "แก้ไข" : "บันทึก"} Scrum ของ ${member.name}`}
              onClick={() => setEditing({ member, record: member.record })}>{member.record ? "แก้ไข Scrum" : "บันทึก Scrum"}</button>}
          </footer>
        </article>)}
      </div>
      {!visible.length && <div className="panel empty-state"><b>{!members.length && !records.length ? "โปรเจกต์นี้ยังไม่มีสมาชิก" : "ไม่พบ Scrum ที่ตรงกับการค้นหา"}</b>
        {!members.length && !records.length && <p>ให้ผู้ดูแลเพิ่มสมาชิกในโปรเจกต์ก่อนเริ่ม Scrum</p>}</div>}
      {editing && <ScrumModal member={editing.member} record={editing.record} projectId={projectId} projectName={projectName} date={date}
        onClose={() => setEditing(null)} onSaved={(message) => { setNotice(message); setEditing(null); }} />}
    </section>
  );
}
