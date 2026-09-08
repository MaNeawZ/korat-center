"use client";

import { useRef, useState } from "react";
import { uploadPortfolioImage, removePortfolioImage, setPortfolioImageBlur } from "./image-actions";
import type { PortfolioProject } from "@/lib/portfolio";
import "./project-images.css";

export function ProjectImages({ projectId, images, title, editable = false }: {
  projectId: number; images: PortfolioProject["images"]; title: string; editable?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [blurDrafts, setBlurDrafts] = useState<Record<string, number>>({});
  const locked = useRef(false);

  async function upload(files: File[]) {
    if (!files.length || locked.current) return;
    locked.current = true;
    setBusy(true);
    const failed: string[] = [];
    try {
      for (const [index, file] of files.entries()) {
        setMessage(`กำลังอัปโหลด ${index + 1} / ${files.length}`);
        if (file.size > 3 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
          failed.push(`${file.name}: ต้องเป็น JPG, PNG หรือ WebP ไม่เกิน 3 MB`);
          continue;
        }
        try {
          const form = new FormData();
          form.set("file", file);
          const result = await uploadPortfolioImage(projectId, form);
          if (result.error) failed.push(`${file.name}: ${result.error}`);
        } catch { failed.push(`${file.name}: การเชื่อมต่อขัดข้อง กรุณาตรวจรูปที่บันทึกแล้วก่อนลองใหม่`); }
      }
      setMessage(`อัปโหลดสำเร็จ ${files.length - failed.length} / ${files.length} รูป${failed.length ? "\n" + failed.join("\n") : ""}`);
    } finally { locked.current = false; setBusy(false); }
  }

  async function remove(id: string) {
    if (locked.current || !window.confirm("นำรูปนี้ออกจากผลงานหรือไม่?")) return;
    locked.current = true;
    setBusy(true);
    try {
      const result = await removePortfolioImage(id);
      setMessage(result.error ?? "นำรูปออกแล้ว");
    } catch { setMessage("นำรูปออกไม่สำเร็จ กรุณาลองใหม่"); }
    finally { locked.current = false; setBusy(false); }
  }

  async function saveBlur(id: string, level: number) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setMessage("กำลังบันทึกการเบลอ…");
    try {
      const result = await setPortfolioImageBlur(id, level);
      setMessage(result.error ?? (level > 0 ? `บันทึกระดับความเบลอ ${level} แล้ว` : "ยกเลิกการเบลอแล้ว"));
      if (!result.error) setBlurDrafts(current => {
        const next = { ...current };
        delete next[id];
        return next;
      });
    } catch { setMessage("บันทึกการเบลอไม่สำเร็จ กรุณาลองใหม่"); }
    finally { locked.current = false; setBusy(false); }
  }

  if (!editable && !images.length) return null;
  return <div className="portfolio-images">
    {editable && <label className="portfolio-images-upload">แนบรูปโปรเจกต์ (ไม่จำกัดจำนวน)
      <small>JPG, PNG, WebP รูปละไม่เกิน 3 MB · รูปจะบันทึกทันทีที่อัปโหลด</small>
      <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy}
        onChange={event => { const files = Array.from(event.target.files ?? []); event.target.value = ""; void upload(files); }} />
    </label>}
    <div className="portfolio-images-grid">{images.map((image, index) => <figure key={image.id}>
      <a href={image.url} target="_blank" rel="noopener noreferrer">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img style={{ filter: `blur(${blurDrafts[image.id] ?? image.blur_level}px)` }} src={image.url} alt={`${title} — รูปที่ ${index + 1}`} loading="lazy" />
      </a>
      {editable && <>
        <label className="portfolio-image-blur-control">ความเบลอ: {blurDrafts[image.id] ?? image.blur_level}
          <input type="range" min={0} max={40} step={1} value={blurDrafts[image.id] ?? image.blur_level} disabled={busy}
            onChange={event => setBlurDrafts(current => ({ ...current, [image.id]: Number(event.target.value) }))}
            aria-label={`ระดับความเบลอรูปที่ ${index + 1}`} />
          <small>0 = ไม่เบลอ · 40 = เบลอมาก</small>
        </label>
        <button type="button" disabled={busy || (blurDrafts[image.id] ?? image.blur_level) === image.blur_level}
          onClick={() => void saveBlur(image.id, blurDrafts[image.id] ?? image.blur_level)}>บันทึกความเบลอ</button>
        <button type="button" disabled={busy} onClick={() => void remove(image.id)} aria-label={`นำรูปที่ ${index + 1} ออก`}>นำรูปออก</button>
      </>}
    </figure>)}</div>
    {editable && <p role="status" className="portfolio-images-status">{message || `${images.length} รูป`}</p>}
  </div>;
}
