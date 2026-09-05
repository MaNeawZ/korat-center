"use client";

import { useActionState } from "react";
import { saveProject } from "./actions";
import type { PortfolioProject } from "@/lib/portfolio";

export function ProjectForm({ project }: { project?: PortfolioProject }) {
  const [state, action, pending] = useActionState(saveProject.bind(null, project?.id ?? null), {});
  return <form action={action} className="portfolio-form">
    <label>ชื่อโปรเจกต์<input name="title" required maxLength={120} defaultValue={project?.title} placeholder="ชื่อผลงานของคุณ" /></label>
    <label>รายละเอียด<textarea name="description" required maxLength={5000} rows={5} defaultValue={project?.description} placeholder="โปรเจกต์นี้แก้ปัญหาอะไร และคุณพัฒนาส่วนไหนบ้าง" /></label>
    <label>เทคโนโลยีที่ใช้<input name="technologies" maxLength={300} defaultValue={project?.technologies} placeholder="Next.js, TypeScript, Supabase" /><small>คั่นแต่ละเทคโนโลยีด้วยเครื่องหมายจุลภาค (,)</small></label>
    <label>ลิงก์เว็บไซต์ / Demo<input name="demo_url" type="url" maxLength={2000} defaultValue={project?.demo_url} placeholder="https://…" /></label>
    <label>ลิงก์ Source code<input name="source_url" type="url" maxLength={2000} defaultValue={project?.source_url} placeholder="https://github.com/…" /></label>
    {!project && <small>บันทึกโปรเจกต์ก่อน แล้วแนบรูปได้จากรายการผลงานด้านล่างโดยไม่จำกัดจำนวน</small>}
    <div aria-live="polite">{state.error && <p role="alert" className="portfolio-error">{state.error}</p>}{state.success && <p className="portfolio-success">{state.success}</p>}</div>
    <button type="submit" className="portfolio-button" disabled={pending}>{pending ? "กำลังบันทึก…" : project ? "บันทึกการแก้ไข" : "เพิ่มโปรเจกต์"}</button>
  </form>;
}
