"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { KageLandingPage } from "@designcodeio/threeui";
import "@designcodeio/threeui/style.css";
import type { PortfolioProject } from "@/lib/portfolio";
import { ProjectCarousel } from "./project-carousel";
import styles from "./portfolio.module.css";

function PortfolioProjects({ projects, failed }: { projects: PortfolioProject[]; failed: boolean }) {
  if (failed) return <div className="portfolio-empty" role="status"><h3>โหลดผลงานไม่สำเร็จ</h3><p>กรุณาลองโหลดหน้าใหม่อีกครั้ง</p><button type="button" onClick={() => window.location.reload()}>ลองอีกครั้ง ↗</button></div>;
  if (!projects.length) return <div className="portfolio-empty"><h3>ไอเดียชิ้นต่อไป กำลังเป็นรูปเป็นร่าง</h3><p>กำลังเตรียมผลงานมาให้ชม แล้วพบกันเร็ว ๆ นี้</p></div>;
  return <div className="portfolio-archive">{projects.map((project, index) => (
    <details className="portfolio-project" key={project.id}>
      <summary>
        <span className="portfolio-project-number">{String(index + 1).padStart(2, "0")}</span>
        <span className="portfolio-project-title">{project.title}</span>
        <span className="portfolio-project-stack">{project.technologies.split(",").map(tag => tag.trim()).filter(Boolean).slice(0, 3).join(" / ")}</span>
        <span className="portfolio-project-toggle" aria-hidden="true">+</span>
      </summary>
      <div className="portfolio-project-content">
        <div className="portfolio-project-copy">
          <span className="portfolio-project-label">THE PROJECT / {String(index + 1).padStart(2, "0")}</span>
          <h3>{project.title}</h3>
          <p>{project.description}</p>
          <div className="portfolio-project-tags">{[...new Set(project.technologies.split(",").map(tag => tag.trim()).filter(Boolean))].map(tag => <span key={tag}>{tag}</span>)}</div>
          <div className="portfolio-project-links">
            {project.demo_url && <a href={project.demo_url} target="_blank" rel="noopener noreferrer">เปิดเว็บไซต์ <span aria-hidden="true">↗</span><span className="portfolio-sr-only"> (เปิดในแท็บใหม่)</span></a>}
            {project.source_url && <a href={project.source_url} target="_blank" rel="noopener noreferrer">Source code <span aria-hidden="true">↗</span><span className="portfolio-sr-only"> (เปิดในแท็บใหม่)</span></a>}
          </div>
        </div>
        <div className="portfolio-project-gallery">{project.images.length ? <ProjectCarousel images={project.images} title={project.title} /> : <div className="portfolio-no-image"><span aria-hidden="true">&lt;/&gt;</span><span>ยังไม่มีภาพตัวอย่าง</span></div>}</div>
      </div>
    </details>
  ))}</div>;
}

export function PortfolioScene({ document, projects, failed }: { document: string; projects: PortfolioProject[]; failed: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const [mount, setMount] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const frame = host.current?.querySelector("iframe");
    if (!frame) return;
    frame.title = "maneawz — Interactive developer portfolio";
    const attach = () => {
      const target = frame.contentDocument?.getElementById("portfolio-projects");
      if (target) {
        target.querySelector(":scope > p[role='status']")?.remove();
        setMount(target);
      }
    };
    frame.addEventListener("load", attach);
    const initial = requestAnimationFrame(attach);
    return () => { frame.removeEventListener("load", attach); cancelAnimationFrame(initial); };
  }, [document]);

  useEffect(() => {
    const view = mount?.ownerDocument.defaultView;
    if (!mount || !view) return;
    let resize = 0;
    // Re-measure the original camera chapters when an accordion or image changes height.
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(resize);
      resize = requestAnimationFrame(() => view.dispatchEvent(new Event("resize")));
    });
    observer.observe(mount);
    return () => { observer.disconnect(); cancelAnimationFrame(resize); };
  }, [mount]);

  return <div className={styles.frame} ref={host}>
    <KageLandingPage
      srcDoc={document}
      headingFont="onest"
      bodyFont="onest"
      headingWeight="400"
      bodyWeight="300"
      primaryColor="#e0231c"
      headingSize={46}
      bodySize={17}
      headingLetterSpacing={-0.012}
    />
    {mount && createPortal(<PortfolioProjects projects={projects} failed={failed} />, mount)}
  </div>;
}
