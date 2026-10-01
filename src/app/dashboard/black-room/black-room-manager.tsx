"use client";

import { startTransition, useEffect, useRef, useState } from "react";
import type { Employee } from "@/lib/employees";
import { meetingKindLabels, meetingStatusLabels, type BlackRoomRecord } from "@/lib/black-room";
import { saveBlackRoomRecord } from "./actions";
import styles from "./black-room.module.css";

function dateLabel(date: string) {
  return new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeZone: "Asia/Bangkok" })
    .format(new Date(`${date}T00:00:00+07:00`));
}

function RecordModal({ record, employees, actorName, today, time, onClose, onSaved }: {
  record?: BlackRoomRecord;
  employees: Employee[];
  actorName: string; today: string; time: string;
  onClose: () => void; onSaved: (message: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [id] = useState(() => record?.id ?? crypto.randomUUID());
  const selectedId = record?.employee_id ?? record?.employee_code ?? "";
  useEffect(() => {
    const modal = dialog.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modal?.showModal();
    return () => { modal?.close(); document.body.style.overflow = previousOverflow; };
  }, []);
  return (
    <dialog ref={dialog} className={styles.modal} aria-labelledby="black-room-title"
      onCancel={(event) => { event.preventDefault(); if (!busy.current) onClose(); }}>
      <header className={styles.modalHeader}>
        <div><p className="eyebrow">ห้องดำ</p>
          <h2 id="black-room-title">{record ? "รายละเอียด / แก้ไขบันทึก" : "บันทึกการพูดคุย"}</h2>
          {record && <p>{record.employee_name} · {record.employee_code}</p>}
        </div>
        <button type="button" className="button secondary" aria-label="ปิดหน้าต่าง" disabled={pending} onClick={onClose}>×</button>
      </header>
      <form onSubmit={(event) => {
        event.preventDefault();
        if (busy.current) return;
        const values = Object.fromEntries(new FormData(event.currentTarget));
        busy.current = true;
        setPending(true);
        setError("");
        startTransition(async () => {
          try {
            const result = await saveBlackRoomRecord({ id, revision: record?.revision ?? null }, values);
            if (result.success) onSaved(result.message);
            else setError(result.message);
          } catch { setError("เชื่อมต่อไม่สำเร็จ ข้อมูลในฟอร์มยังอยู่ กรุณาลองอีกครั้ง"); }
          finally { busy.current = false; setPending(false); }
        });
      }} aria-busy={pending}>
        <fieldset className={`work-form ${styles.fields}`} disabled={pending}>
          <legend className="sr-only">ข้อมูลการพูดคุยกับพนักงาน</legend>
          <label className="span-2">พนักงาน
            <select name="employee_id" defaultValue={selectedId} required>
              <option value="">เลือกพนักงาน</option>
              {selectedId && !employees.some((employee) => employee.id === selectedId) && (
                <option value={selectedId}>{record?.employee_name} · {selectedId} (บันทึกเดิม)</option>
              )}
              {employees.map((employee) => <option key={employee.id} value={employee.id}>
                {employee.id} · {employee.first_name} {employee.last_name}{employee.nick_name ? ` (${employee.nick_name})` : ""}
                {employee.status === "resigned" ? " · ลาออกแล้ว" : ""}
              </option>)}
            </select>
          </label>
          <label>วันที่พูดคุย<input type="date" name="meeting_date" defaultValue={record?.meeting_date ?? today} required /></label>
          <label>เวลาพูดคุย<input type="time" name="meeting_time" defaultValue={record?.meeting_time.slice(0, 5) ?? time} required /></label>
          <label>ประเภท<select name="kind" defaultValue={record?.kind ?? "inquiry"} required>
            {Object.entries(meetingKindLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
          <label>ผู้พูดคุย / ผู้ตักเตือน<input name="conducted_by" maxLength={150} defaultValue={record?.conducted_by ?? actorName} required /></label>
          <label className="span-2">เรื่องที่พูดคุย<input name="topic" maxLength={200} defaultValue={record?.topic} placeholder="เช่น การมาทำงานสาย หรือการปฏิบัติงาน" required /></label>
          <label className="span-2">รายละเอียดการสอบถาม / ตักเตือน<textarea name="details" rows={5} maxLength={20000} defaultValue={record?.details} required /></label>
          <label className="span-2">คำชี้แจงของพนักงาน<textarea name="employee_response" rows={4} maxLength={20000} defaultValue={record?.employee_response} /></label>
          <label className="span-2">ข้อสรุป / ข้อตกลง<textarea name="agreement" rows={4} maxLength={20000} defaultValue={record?.agreement} /></label>
          <label>วันติดตามผล<input type="date" name="follow_up_date" defaultValue={record?.follow_up_date ?? ""} /></label>
          <label>สถานะ<select name="status" defaultValue={record?.status ?? "open"} required>
            {Object.entries(meetingStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
        </fieldset>
        {record && <p className={styles.metadata}>บันทึกครั้งแรก {new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" }).format(new Date(record.created_at))}
          {" · "}แก้ไขล่าสุด {new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" }).format(new Date(record.updated_at))}</p>}
        {error && <p role="alert" className={styles.error}>{error}</p>}
        <footer className={styles.modalFooter}>
          <span role="status" aria-live="polite">{pending ? "กำลังบันทึกข้อมูล…" : ""}</span>
          <button type="button" className="button secondary" disabled={pending} onClick={onClose}>ยกเลิก</button>
          <button type="submit" className="button primary" disabled={pending}>{pending ? "กำลังบันทึก…" : "บันทึก"}</button>
        </footer>
      </form>
    </dialog>
  );
}

export function BlackRoomManager({ records, employees, actorName, today, time }: {
  records: BlackRoomRecord[]; employees: Employee[]; actorName: string; today: string; time: string;
}) {
  const [modal, setModal] = useState<{ record?: BlackRoomRecord } | null>(null);
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const needle = search.trim().toLocaleLowerCase("th");
  const filtered = records.filter((record) => (!kind || record.kind === kind) && (!status || record.status === status) &&
    [record.employee_code, record.employee_name, record.employee_position, record.topic, record.conducted_by,
      record.details, record.employee_response, record.agreement].join(" ").toLocaleLowerCase("th").includes(needle));
  const pageCount = Math.max(1, Math.ceil(filtered.length / 10));
  const safePage = Math.min(page, pageCount);
  const rows = filtered.slice((safePage - 1) * 10, safePage * 10);
  return (
    <section>
      <div className="history-heading">
        <div><p className="eyebrow">CONVERSATION HISTORY</p><h2>ประวัติการพูดคุย</h2></div>
        <button type="button" className="button primary" disabled={!employees.length} onClick={() => setModal({})}>+ เพิ่มบันทึก</button>
      </div>
      {!employees.length && <p>ยังไม่มีข้อมูลพนักงาน กรุณาเพิ่มพนักงานก่อนบันทึกการพูดคุย</p>}
      {notice && <p role="status" className={styles.notice}>{notice}</p>}
      <div className="data-table-panel">
        <div className={`data-table-toolbar ${styles.toolbar}`}>
          <label className="table-search"><span className="sr-only">ค้นหาประวัติการพูดคุย</span>
            <input type="search" value={search} placeholder="ค้นหารหัส ชื่อพนักงาน เรื่อง หรือรายละเอียด…"
              onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></label>
          <label>ประเภท<select value={kind} onChange={(event) => { setKind(event.target.value); setPage(1); }}>
            <option value="">ทุกประเภท</option>
            {Object.entries(meetingKindLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
          <label>สถานะ<select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="">ทุกสถานะ</option>
            {Object.entries(meetingStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
        </div>
        <div className="data-table-scroll"><table className={`employee-table ${styles.table}`}>
          <thead><tr><th>วันเวลาพูดคุย</th><th>พนักงาน</th><th>ประเภท</th><th>เรื่องที่พูดคุย</th>
            <th>ผู้พูดคุย</th><th>สถานะ</th><th>ติดตามผล</th><th>จัดการ</th></tr></thead>
          <tbody>{rows.length ? rows.map((record) => <tr key={record.id}>
            <td>{dateLabel(record.meeting_date)}<small className={styles.secondary}>{record.meeting_time.slice(0, 5)} น.</small></td>
            <td><strong>{record.employee_name}</strong><small className={styles.secondary}>{record.employee_code} · {record.employee_position}</small></td>
            <td><span className={`${styles.badge} ${record.kind === "warning" ? styles.warning : ""}`}>{meetingKindLabels[record.kind]}</span></td>
            <td className={styles.topic}>{record.topic}</td><td>{record.conducted_by}</td>
            <td>{meetingStatusLabels[record.status]}</td>
            <td>{record.follow_up_date ? dateLabel(record.follow_up_date) : "—"}</td>
            <td><button type="button" className={`table-edit-link ${styles.editButton}`} aria-haspopup="dialog"
              aria-label={`ดูหรือแก้ไขบันทึก ${record.topic} ของ ${record.employee_name}`}
              onClick={() => setModal({ record })}>ดู / แก้ไข</button></td>
          </tr>) : <tr><td colSpan={8} className="table-empty">{records.length ? "ไม่พบบันทึกที่ตรงกับการค้นหา" : "ยังไม่มีบันทึกการพูดคุย"}</td></tr>}</tbody>
        </table></div>
        <footer className="table-pagination"><span>แสดง {filtered.length ? (safePage - 1) * 10 + 1 : 0}–{Math.min(safePage * 10, filtered.length)} จาก {filtered.length} รายการ</span>
          <div><button type="button" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>ก่อนหน้า</button>
            <span>หน้า {safePage} / {pageCount}</span><button type="button" disabled={safePage >= pageCount} onClick={() => setPage(safePage + 1)}>ถัดไป</button></div>
        </footer>
      </div>
      {modal && <RecordModal record={modal.record} employees={employees} actorName={actorName} today={today} time={time}
        onClose={() => setModal(null)} onSaved={(message) => { setNotice(message); setModal(null); }} />}
    </section>
  );
}
