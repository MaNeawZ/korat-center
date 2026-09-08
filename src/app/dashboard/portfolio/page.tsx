import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { canEditPortfolio, getPortfolioProjects } from "@/lib/portfolio";
import { ProjectForm } from "@/app/portfolio/project-form";
import { ProjectImages } from "@/app/portfolio/project-images";
import "./portfolio-manager.css";

export const metadata: Metadata = { title: "จัดการ Portfolio | TeamSpace" };

export default async function PortfolioManager() {
  await requireUser();
  if (!(await canEditPortfolio())) redirect("/dashboard/no-access");

  const result = await getPortfolioProjects()
    .then(projects => ({ projects, failed: false }))
    .catch(() => ({ projects: [], failed: true }));

  return (
    <main className="shell portfolio-manager">
      <header className="page-head">
        <p className="eyebrow">DEVELOPER PORTFOLIO</p>
        <h1>จัดการ Portfolio</h1>
        <p className="subtitle">เพิ่มและแก้ไขผลงานที่แสดงบนหน้า Portfolio ของคุณ</p>
        <Link href="/portfolio" className="button secondary">ดูหน้า Portfolio ↗</Link>
      </header>
      {result.failed ? (
        <section className="panel" role="alert">
          <h2>โหลดผลงานไม่สำเร็จ</h2>
          <p>กรุณาลองใหม่อีกครั้ง หากยังไม่ได้ตั้งค่าฐานข้อมูล ให้รัน migration 013_portfolio.sql, 014_portfolio_images.sql, 015_portfolio_image_blur.sql และ 016_portfolio_blur_level.sql ใน Supabase ตามลำดับ</p>
        </section>
      ) : (
        <>
          <section className="panel">
            <h2>เพิ่มโปรเจกต์ใหม่</h2>
            <ProjectForm />
          </section>
          <section aria-labelledby="portfolio-project-list">
            <h2 id="portfolio-project-list">ผลงานทั้งหมด ({result.projects.length})</h2>
            {result.projects.length === 0 ? (
              <p className="panel">ยังไม่มีผลงาน เพิ่มโปรเจกต์แรกได้จากแบบฟอร์มด้านบน</p>
            ) : (
              <div className="project-grid">
                {result.projects.map(project => (
                  <article className="panel" key={project.id}>
                    <h3>{project.title}</h3>
                    <p className="portfolio-manager-description">{project.description}</p>
                    <p className="muted">{project.technologies}</p>
                    <ProjectImages projectId={project.id} images={project.images} title={project.title} editable />
                    <details>
                      <summary>แก้ไขโปรเจกต์</summary>
                      <ProjectForm project={project} />
                    </details>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
