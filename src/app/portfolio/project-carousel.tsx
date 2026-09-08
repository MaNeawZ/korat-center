"use client";

import { useId, useRef, useState } from "react";
import type { PortfolioProject } from "@/lib/portfolio";
import "./project-carousel.css";

export function ProjectCarousel({ images, title }: {
  images: PortfolioProject["images"];
  title: string;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [active, setActive] = useState(0);
  const [expanded, setExpanded] = useState(0);
  if (!images.length) return null;

  function goTo(index: number) {
    const element = viewport.current;
    if (!element) return;
    const next = Math.max(0, Math.min(images.length - 1, index));
    element.scrollTo({
      left: next * element.clientWidth,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  return <section className="project-carousel" aria-label={`รูปภาพ ${title}`} aria-roledescription="carousel">
    <div className="project-carousel-viewport" id={id} ref={viewport} tabIndex={0}
      aria-label="เลื่อนดูรูปด้วยปุ่มลูกศรซ้ายและขวา"
      onScroll={event => {
        const element = event.currentTarget;
        if (element.clientWidth) setActive(Math.round(element.scrollLeft / element.clientWidth));
      }}
      onKeyDown={event => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        goTo(event.key === "Home" ? 0 : event.key === "End" ? images.length - 1 : active + (event.key === "ArrowRight" ? 1 : -1));
      }}>
      {images.map((image, index) => <div className="project-carousel-slide" key={image.id}
        role="group" aria-roledescription="slide" aria-label={`${index + 1} จาก ${images.length}`}>
        <button type="button" className="project-carousel-expand" tabIndex={index === active ? 0 : -1}
          onClick={() => { setExpanded(index); dialog.current?.showModal(); }}
          aria-label={`ขยายรูป ${title} รูปที่ ${index + 1}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img style={{ filter: `blur(${image.blur_level}px)` }} src={image.url} alt={`${title} — รูปที่ ${index + 1}`} loading="lazy" draggable={false} />
        </button>
      </div>)}
    </div>
    <div className="project-carousel-controls">
      {images.length > 1 && <button type="button" aria-label="รูปก่อนหน้า" aria-controls={id} disabled={active === 0} onClick={() => goTo(active - 1)}>←</button>}
      <span aria-live="polite" aria-atomic="true">{active + 1} / {images.length}</span>
      {images.length > 1 && <button type="button" aria-label="รูปถัดไป" aria-controls={id} disabled={active >= images.length - 1} onClick={() => goTo(active + 1)}>→</button>}
    </div>
    <dialog ref={dialog} className="project-lightbox" aria-label={`รูปขนาดใหญ่ ${title}`}
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}
      onKeyDown={event => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          setExpanded(current => Math.max(0, Math.min(images.length - 1, current + (event.key === "ArrowRight" ? 1 : -1))));
        }
      }}>
      <div className="project-lightbox-content">
        <header><span>{title}</span><button type="button" autoFocus aria-label="ปิดรูปขนาดใหญ่" onClick={() => dialog.current?.close()}>×</button></header>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img style={{ filter: `blur(${images[expanded].blur_level}px)` }} src={images[expanded].url} alt={`${title} — รูปที่ ${expanded + 1}`} />
        <div className="project-carousel-controls">
          {images.length > 1 && <button type="button" aria-label="รูปก่อนหน้า" disabled={expanded === 0} onClick={() => setExpanded(current => current - 1)}>←</button>}
          <span aria-live="polite" aria-atomic="true">{expanded + 1} / {images.length}</span>
          {images.length > 1 && <button type="button" aria-label="รูปถัดไป" disabled={expanded === images.length - 1} onClick={() => setExpanded(current => current + 1)}>→</button>}
        </div>
      </div>
    </dialog>
  </section>;
}
