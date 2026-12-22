"use client";

import { useState, useTransition } from "react";
import { uploadLeaveRecords, type ImportResult } from "@/app/leave-record-actions";
import styles from "./import.module.css";

export function ImportForm({ ready }: { ready: boolean }) {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [pending, start] = useTransition();
  const invalid = !file ? "" : !file.name.toLowerCase().endsWith(".csv")
    ? "กรุณาเลือกไฟล์นามสกุล .csv" : !file.size ? "ไฟล์นี้ไม่มีข้อมูล"
    : file.size > 5_000_000 ? "ไฟล์ใหญ่เกิน 5 MB กรุณาแบ่งไฟล์แล้วลองอีกครั้ง" : "";
  const error = !ready ? "ยังตรวจสอบข้อมูลการลาไม่ได้ กรุณาโหลดหน้าใหม่อีกครั้ง"
    : invalid || (result && "error" in result ? result.error : "");
  const done = result && "inserted" in result ? result : null;

  return (
    <form className={`panel ${styles.card}`} method="post" onSubmit={(event) => {
      event.preventDefault();
      if (pending || !file || invalid || !ready || done) return;
      const data = new FormData(event.currentTarget);
      setResult(null);
      start(async () => {
        try {
          const response = await uploadLeaveRecords(data);
          setResult(response);
        } catch {
          setResult({ error: "ยังยืนยันผลนำเข้าไม่ได้ กรุณาลองอีกครั้ง ระบบจะข้ามรายการที่บันทึกแล้ว" });
        }
      });
    }}>
      <label className={styles.picker}>
        <input type="file" name="csv_file" accept=".csv,text/csv" required disabled={!ready || pending}
          aria-label="เลือกไฟล์ข้อมูลการลา CSV" onChange={(event) => {
            setFile(event.currentTarget.files?.[0] ?? null);
            setResult(null);
          }} />
        <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4M12 16V3m-5 5 5-5 5 5" />
        </svg>
        <strong>{file?.name || "ลากไฟล์ CSV มาวางที่นี่"}</strong>
        <small>{file && `${(file.size / 1000).toLocaleString("th-TH")} KB · `}ขนาดไม่เกิน 5 MB</small>
        {!pending && <b>{file ? "เปลี่ยนไฟล์" : "เลือกไฟล์จากเครื่อง"}</b>}
      </label>
      <div className={styles.footer}>
        <p>ตรวจรายการซ้ำจากคอลัมน์ <code>reference</code> โดยเก็บข้อมูลเดิมไว้</p>
        <button type="submit" className="button primary" disabled={!ready || pending || !file || !!invalid || !!done}>
          {pending ? <><span className="busy-spinner" aria-hidden="true" /> กำลังนำเข้า…</>
            : done ? "นำเข้าแล้ว" : "อัปโหลดและนำเข้าข้อมูล"}
        </button>
      </div>
      <div role="status" aria-live="polite">
        {pending && <div className={styles.progress}>
          <strong>กำลังอัปโหลดและตรวจสอบรายการลา</strong>
          <progress aria-label="กำลังนำเข้าข้อมูล" />
          เปิดหน้านี้ไว้จนกว่าจะแสดงผลนำเข้า ไฟล์ขนาดใหญ่อาจใช้เวลาสักครู่
        </div>}
        {done && <div className={styles.result}>
          <strong>นำเข้าเสร็จแล้ว</strong>
          <dl>
            {Object.entries({ "เพิ่มใหม่": done.inserted, "มีในระบบแล้ว": done.existing, "ซ้ำในไฟล์": done.duplicates, "ข้อมูลไม่ถูกต้อง": done.invalid })
              .map(([name, count]) => <div key={name}><dt>{name}</dt><dd>{count.toLocaleString("th-TH")}</dd></div>)}
          </dl>
        </div>}
      </div>
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </form>
  );
}
