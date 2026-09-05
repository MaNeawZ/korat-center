import type { Metadata } from "next";
import Link from "next/link";
import { getPortfolioProjects } from "@/lib/portfolio";
import { WORKSPACE_USERNAME } from "@/lib/access";
import "./project-images.css";
import "./portfolio.css";

export const metadata: Metadata = { title: "Developer Portfolio", description: "ผลงานการพัฒนาเว็บไซต์และซอฟต์แวร์" };

export default async function Portfolio() {
  const result = await getPortfolioProjects()
    .then(projects => ({ projects, failed: false }))
    .catch(() => ({ projects: [], failed: true }));
  return <main className="portfolio">
    <nav className="portfolio-nav" aria-label="Portfolio navigation">
      <Link href="/portfolio" className="portfolio-logo">{WORKSPACE_USERNAME}<span>.dev</span></Link>
      <div><a href="#projects">ผลงาน</a></div>
    </nav>
    <header className="portfolio-hero">
      <div><p className="portfolio-kicker">HELLO, WORLD. I’M A DEVELOPER.</p>
        <h1>เขียนโค้ดให้ไอเดีย<br /><span>กลายเป็นจริง.</span></h1>
        <p className="portfolio-intro">พื้นที่รวบรวมผลงานการพัฒนาเว็บไซต์และซอฟต์แวร์ของผม<br />จากแนวคิด สู่ประสบการณ์ที่ใช้งานได้จริง</p>
        <a className="portfolio-button" href="#projects">ดูผลงานของผม ↓</a>
      </div>
      <div className="portfolio-terminal" aria-hidden="true"><div className="portfolio-terminal-bar"><i /><i /><i /><span>developer.ts</span></div><pre><span>const</span>{' developer = {\n  name: "'}{WORKSPACE_USERNAME}{'",\n  focus: "Build useful things",\n  mindset: "Always learning"\n};\n\n'}<span>while</span>{' (ideas.length) {\n  learn();\n  build();\n  improve();\n}'}</pre><div className="portfolio-terminal-footer">&gt; turning ideas into code <span>▌</span></div></div>
    </header>
    <section id="projects" className="portfolio-projects">
      <div className="portfolio-section-heading"><div><p className="portfolio-kicker">SELECTED WORK</p><h2>ผลงานของผม<span> / {String(result.projects.length).padStart(2, "0")}</span></h2></div></div>
      {result.failed ? <div className="portfolio-empty" role="status">ยังไม่สามารถโหลดผลงานได้ กรุณาลองใหม่อีกครั้ง</div> : result.projects.length === 0 ? <div className="portfolio-empty"><span>&lt;/&gt;</span><h3>พื้นที่สำหรับไอเดียชิ้นต่อไป</h3><p>กำลังเตรียมผลงานมาให้ชม แล้วพบกันเร็ว ๆ นี้</p></div> : <div className="portfolio-grid">{result.projects.map((project, index) => <article className="portfolio-card" key={project.id}>
        <div className="portfolio-card-top"><span>PROJECT / {String(index + 1).padStart(2, "0")}</span><b aria-hidden="true">↗</b></div><h3>{project.title}</h3><p className="portfolio-description">{project.description}</p><div className="portfolio-tags">{project.technologies.split(",").map(s => s.trim()).filter(Boolean).map((tag, i) => <span key={`${tag}-${i}`}>{tag}</span>)}</div>
        <div className="portfolio-links">{project.demo_url && <a href={project.demo_url} target="_blank" rel="noopener noreferrer">ดูเว็บไซต์ ↗</a>}{project.source_url && <a href={project.source_url} target="_blank" rel="noopener noreferrer">Source code ↗</a>}</div>
        {project.images.length > 0 && <div className="portfolio-images"><div className="portfolio-images-grid">
          {project.images.map((image, imageIndex) => <figure key={image.id}>
            <a href={image.url} target="_blank" rel="noopener noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.url} alt={`${project.title} — รูปที่ ${imageIndex + 1}`} loading="lazy" />
            </a>
          </figure>)}
        </div></div>}
      </article>)}</div>}
    </section>
    <footer className="portfolio-footer"><span>{WORKSPACE_USERNAME}.dev</span><span>Built with curiosity &amp; code.</span></footer>
  </main>;
}
