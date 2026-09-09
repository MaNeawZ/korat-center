import type { Metadata } from "next";
import Link from "next/link";
import { getPortfolioProjects } from "@/lib/portfolio";
import { WORKSPACE_USERNAME } from "@/lib/access";
import { ProjectCarousel } from "./project-carousel";
import "./portfolio.css";
import "./portfolio-redesign.css";

export const metadata: Metadata = { title: "Developer Portfolio", description: "ผลงานการพัฒนาเว็บไซต์และซอฟต์แวร์" };

export default async function Portfolio() {
  const result = await getPortfolioProjects()
    .then(projects => ({ projects, failed: false }))
    .catch(() => ({ projects: [], failed: true }));
  const technologies = [...new Set(result.projects.flatMap(project => project.technologies.split(",").map(value => value.trim()).filter(Boolean)))];
  return <main className="portfolio" id="top">
    <nav className="portfolio-nav" aria-label="Portfolio navigation">
      <Link href="/portfolio" className="portfolio-logo">{WORKSPACE_USERNAME}<span>.dev</span></Link>
      <div><span className="portfolio-nav-note">INDEPENDENT DEVELOPER</span><a href="#projects">สำรวจผลงาน ↗</a></div>
    </nav>
    <header className="portfolio-hero">
      <div className="portfolio-hero-copy"><p className="portfolio-kicker">● CODE. CREATE. KEEP GOING.</p>
        <h1>Ideas into<br /><span>interfaces.</span></h1>
        <p className="portfolio-intro">เปลี่ยนไอเดียให้เป็นประสบการณ์บนหน้าจอ<br />รวมผลงานเว็บไซต์และซอฟต์แวร์ที่ผมลงมือสร้าง</p>
        <a className="portfolio-button" href="#projects">สำรวจผลงาน <span aria-hidden="true">↗</span></a>
        <div className="portfolio-hero-caption">DESIGNED TO WORK. / BUILT TO FEEL RIGHT.</div>
      </div>
      <div className="portfolio-art" aria-hidden="true"><div className="portfolio-art-grid" /><div className="portfolio-orbit orbit-one" /><div className="portfolio-orbit orbit-two" /><div className="portfolio-sphere"><span>&lt;/&gt;</span></div><div className="portfolio-art-label">CREATIVE MIND.<br />DEVELOPER SOUL.</div><div className="portfolio-code-note"><span>01 / THE PROCESS</span><code>idea → code → experience</code><i>Always a work in progress_</i></div><span className="portfolio-art-cross">✳</span></div>
    </header>
    <div className="portfolio-stack" aria-label="เทคโนโลยีในผลงาน"><span>{technologies.length ? "BUILT WITH" : "THE MINDSET"}</span><div>{(technologies.length ? technologies : ["Curiosity", "Creativity", "Code", "Continuous learning"]).map(technology => <span key={technology}>{technology}<i aria-hidden="true">✳</i></span>)}</div></div>
    <section id="projects" className="portfolio-projects">
      <div className="portfolio-section-heading"><div><p className="portfolio-kicker">THE PROJECT ARCHIVE</p><h2>Selected <em>work.</em><sup>{String(result.projects.length).padStart(2, "0")}</sup></h2></div><p>ทุกโปรเจกต์คืออีกหนึ่งไอเดีย<br />ที่ได้ออกมาใช้งานจริง</p></div>
      {result.failed ? <div className="portfolio-empty" role="status">ยังไม่สามารถโหลดผลงานได้ กรุณาลองใหม่อีกครั้ง</div> : result.projects.length === 0 ? <div className="portfolio-empty"><span>&lt;/&gt;</span><h3>พื้นที่สำหรับไอเดียชิ้นต่อไป</h3><p>กำลังเตรียมผลงานมาให้ชม แล้วพบกันเร็ว ๆ นี้</p></div> : <div className="portfolio-grid">{result.projects.map((project, index) => <article className="portfolio-card" key={project.id}>
        <div className="portfolio-card-media">{project.images.length ? <ProjectCarousel images={project.images} title={project.title} /> : <div className="portfolio-project-placeholder" aria-label="ยังไม่มีรูปภาพ"><span aria-hidden="true">&lt;/&gt;</span><small>{project.title}</small></div>}</div>
        <div className="portfolio-card-body"><div className="portfolio-card-top"><span>PROJECT / {String(index + 1).padStart(2, "0")}</span><b aria-hidden="true">↗</b></div><h3>{project.title}</h3><p className="portfolio-description">{project.description}</p><div className="portfolio-tags">{project.technologies.split(",").map(s => s.trim()).filter(Boolean).map((tag, i) => <span key={`${tag}-${i}`}>{tag}</span>)}</div>
        <div className="portfolio-links">{project.demo_url && <a href={project.demo_url} target="_blank" rel="noopener noreferrer">ดูเว็บไซต์ ↗</a>}{project.source_url && <a href={project.source_url} target="_blank" rel="noopener noreferrer">Source code ↗</a>}</div>
        </div>
      </article>)}</div>}
    </section>
    <section className="portfolio-outro"><p className="portfolio-kicker">STILL LEARNING. ALWAYS BUILDING.</p><h2>There’s always<br /><em>something next.</em></h2><a href="#top" aria-label="กลับด้านบน">↑</a></section>
    <footer className="portfolio-footer"><span>{WORKSPACE_USERNAME}.dev</span><span>Made of curiosity. Written in code.</span><a href="#top">BACK TO TOP ↗</a></footer>
  </main>;
}
