import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { WORKSPACE_USERNAME } from "@/lib/access";
import type { PortfolioProject } from "@/lib/portfolio";

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);
}

/** Adapt the copy before the original scene boots; keep the verified source untouched. */
export async function buildPortfolioDocument(projects: PortfolioProject[], failed: boolean) {
  let html = await readFile(path.join(process.cwd(), "public/landing-pages/kage.html"), "utf8");
  const name = escapeHtml(WORKSPACE_USERNAME);
  const technologies = new Set(projects.flatMap(project => project.technologies.split(",").map(tag => tag.trim().toLowerCase()).filter(Boolean)));
  function replace(pattern: string | RegExp, replacement: string) {
    if (typeof pattern === "string" ? !html.includes(pattern) : !pattern.test(html)) {
      throw new Error(`The registered Kage source has changed: ${String(pattern)}`);
    }
    html = html.replace(pattern, () => replacement);
  }

  replace('<html lang="en">', '<html lang="th">');
  replace("</head>", '<link rel="stylesheet" href="/landing-pages/portfolio-scene.css">\n</head>');
  // Explicit local URLs also work during a browser's speculative srcDoc preload.
  html = html.replaceAll("secret-pathways-assets/", "/landing-pages/secret-pathways-assets/");
  replace(/<title>[\s\S]*?<\/title>/, `<title>${name} — Developer Portfolio</title>`);
  replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="ผลงานเว็บไซต์และซอฟต์แวร์ของ maneawz — จากไอเดียสู่ประสบการณ์ที่ใช้งานได้จริง">');
  replace('<b>KAGE</b><i>HIDDEN REALMS OF KYOTO</i>', `<b>${name.toUpperCase()}</b><i>DEVELOPER PORTFOLIO</i>`);
  replace('<div class="pre-jp jp">影の道</div>', `<div class="pre-jp">${name.toUpperCase()}</div>`);
  replace("Raising the mountain temple", "Entering the portfolio");
  replace("Chapter 00 — The Hidden Gate", "Independent developer — Selected works");
  replace("<span>Where stillness</span>", "<span>Ideas into code.</span>");
  replace("<span>reveals the</span>", "<span>Details into</span>");
  replace("<span>unseen.</span>", "<span>experiences.</span>");
  replace(/<p class="hero-sub body" data-rv="up">[\s\S]*?<\/p>/, `<p class="hero-sub body" data-rv="up">สวัสดี ผม ${name} นักพัฒนาที่เปลี่ยนไอเดียให้เป็นเว็บไซต์และซอฟต์แวร์ที่ใช้งานได้จริง</p>`);
  replace("Scroll to enter", "Scroll to discover");
  replace('<div class="word-fb" aria-hidden="true">KAGE</div>', `<div class="word-fb" aria-hidden="true">${name.toUpperCase()}</div>`);
  replace("const word = 'KAGE', gl = [];", `const word = '${WORKSPACE_USERNAME.toUpperCase()}', gl = [];`);
  replace("const fill = narrow ? .96 : 1.00;", "const fill = narrow ? .90 : .94;");
  replace('<span class="v jp">影の道</span>', '<span class="v">CODE · CREATE · REPEAT</span>');

  const navigation = [
    ["Temples", "伽藍", "About", "THE DEVELOPER"],
    ["Gardens", "庭園", "Selected work", "THE COLLECTION"],
    ["Rituals", "神事", "All projects", "EXPLORE THE WORK"],
    ["Afterlight", "残光", "What’s next", "KEEP CREATING"],
  ];
  for (const [original, alternate, label, hover] of navigation) {
    replace(`<span>${original}</span><span class="alt">${alternate}</span>`, `<span>${label}</span><span class="alt">${hover}</span>`);
  }
  replace('aria-label="Menu"', 'aria-label="เปิดเมนู Portfolio"');
  const chapters = [
    ["gate", "The developer", "คนเบื้องหลังไอเดียและโค้ด"],
    ["pathways", "Selected work", "บางส่วนของสิ่งที่ผมลงมือสร้าง"],
    ["lessons", "The projects", "สำรวจผลงานและเทคโนโลยีที่ใช้"],
    ["eternity", "Still creating", "เรียนรู้ ทดลอง และสร้างสิ่งต่อไป"],
  ];
  html = html.replace(/<div class="chip" data-chip="(\d)"[^>]*>[\s\S]*?<\/p><\/span><\/div>/g, (_, value: string) => {
    const index = Number(value);
    const [target, title, description] = chapters[index];
    return `<a class="chip" href="#${target}" data-chip="${index}" data-rv="up" data-cursor><span class="num">0${index + 1}</span><span class="tx"><b>${title}</b><p>${description}</p></span></a>`;
  });
  replace('aria-label="Preview: Sanmon, before the bell"', 'aria-label="สำรวจผลงานที่คัดสรร"');
  replace('<b class="jp">山門</b><i>Sanmon — before the bell</i>', '<b>WORK</b><i>A closer look</i>');

  replace('<b>01</b> — The Sanmon', '<b>01</b> — The Developer');
  replace('<span class="k jp">山門</span>', '<span class="k">ABOUT</span>');
  replace("Charred cypress, worn stone, one gate left open.", "Thoughtful code. Purposeful experiences.");
  replace(/<p class="lead" data-rv="up">[\s\S]*?<\/p>/, `<p class="lead" data-rv="up">ผม ${name} ชอบเริ่มต้นจากคำถามเล็ก ๆ ว่า เราจะทำให้สิ่งนี้ใช้งานง่ายขึ้นได้อย่างไร แล้วค่อย ๆ เปลี่ยนคำตอบนั้นให้เป็นระบบที่ทำงานได้จริง</p>`);
  replace(/<p class="body" data-rv="up">Climb[\s\S]*?<\/p>/, '<p class="body" data-rv="up">ผลงานที่นี่รวมเว็บไซต์ เครื่องมือ และซอฟต์แวร์ที่ผมได้ลงมือพัฒนา แต่ละโปรเจกต์คือโอกาสในการแก้ปัญหา ลองวิธีใหม่ และใส่ใจรายละเอียดให้มากกว่าเดิม</p>');
  replace("Cross the threshold", "Explore selected work");
  replace(/<div class="gate-stats" data-rv="up">[\s\S]*?\n  <\/div>/, `<div class="gate-stats" data-rv="up"><div><b>${failed ? "—" : String(projects.length).padStart(2, "0")}</b><span>Projects</span></div><div><b>${failed ? "—" : String(technologies.size).padStart(2, "0")}</b><span>Technologies</span></div><div><b>Web</b><span>Development</span></div><div><b>∞</b><span>Curiosity</span></div></div>`);
  replace('<b>02</b> — Still Gardens', '<b>02</b> — Selected Work');
  replace('<span class="k jp">庭園</span>', '<span class="k">THE COLLECTION</span>');

  const previewNames = ["Approach", "Lanterns", "Moonwater"];
  const previewSubtitles = ["参道", "灯籠", "月影"];
  const previewMeta = ["The long climb", "Lantern court", "The wet court"];
  for (let index = 0; index < 3; index++) {
    const project = projects[index];
    const title = project?.title ?? ["Ideas into reality", "Built with intention", "Always evolving"][index];
    replace(`<b>${previewNames[index]}</b><span class="jp">${previewSubtitles[index]}</span>`, `<b>${escapeHtml(title)}</b><span>${String(index + 1).padStart(2, "0")}</span>`);
    replace(previewMeta[index], escapeHtml(project?.technologies || "Creative development"));
  }
  // Retain the authored cloth and live camera viewports, adding keyboard-operable links.
  html = html.replace(/(<article class="card"[^>]*>)/g, '$1<a class="portfolio-preview-link" href="#lessons" aria-label="ดูรายละเอียดผลงาน"></a>');
  replace('<b>03</b> — Sacred Craft', '<b>03</b> — The Project Archive');
  replace('<span class="k jp">手業</span>', '<span class="k">ALL PROJECTS</span>');
  replace("Five chapters. Ninety minutes. One quiet mind.", "Real projects. Every detail has a purpose.");
  replace(/<p class="body-lg" data-rv="up">Each chapter[\s\S]*?<\/p>/, '<p class="body-lg" data-rv="up">เปิดแต่ละโปรเจกต์เพื่อดูแนวคิด รายละเอียด ภาพตัวอย่าง และเทคโนโลยีที่ใช้ พร้อมลิงก์เว็บไซต์และ Source code</p>');
  replace(/<div class="cur" id="cur">[\s\S]*?\n  <\/div>\n<\/section>/, '<div id="portfolio-projects" class="portfolio-projects" aria-label="ผลงานทั้งหมด"><p role="status">กำลังเตรียมผลงาน…</p></div>\n</section>');

  replace("Chapter 04 — Afterlight", "Chapter 04 — Always a work in progress");
  replace('<h2 class="display" data-rv="up">Afterlight</h2>', '<h2 class="display" data-rv="up">Keep<br>creating.</h2>');
  replace(/<p class="body-lg" data-rv="up">The gate[\s\S]*?<\/p>/, '<p class="body-lg" data-rv="up">ยังมีไอเดียให้ทดลอง ปัญหาให้แก้ และสิ่งใหม่ให้เรียนรู้เสมอ แล้วพบกันในโปรเจกต์ถัดไป</p>');
  replace("Begin the walk", "Back to the beginning");
  replace(/<p>A five-chapter night walk[\s\S]*?<\/p>/, `<p>${name} — เว็บไซต์ ซอฟต์แวร์ และไอเดียที่ถูกพัฒนาด้วยความตั้งใจ ตั้งแต่ภาพรวมจนถึงรายละเอียดเล็ก ๆ</p>`);
  const footerCopies = [
    ["<h4>Chapters</h4>", "<h4>Explore</h4>"], [">The Sanmon</a>", ">About</a>"], [">Still Gardens</a>", ">Selected work</a>"], [">Sacred Craft</a>", ">All projects</a>"], [">Afterlight</a>", ">What’s next</a>"],
    ["<h4>Practice</h4>", "<h4>The mindset</h4>"], [">Borrowed scenery</a>", ">Understand</a>"], [">Lantern light</a>", ">Design</a>"], [">Charred cypress</a>", ">Develop</a>"], [">Raked gravel</a>", ">Improve</a>"],
    ["<h4>Elsewhere</h4>", "<h4>This portfolio</h4>"], [">Journal</a>", ">Back to top</a>"], [">Field notes</a>", ">The beginning</a>"], [">Colophon</a>", ">Made with curiosity</a>"],
    ["© 2026 Kage — Kage no Michi", `${name} — Developer Portfolio`], ["静けさは一つの技である", "Always learning. Always building."], ["WebGL · Onest · Kyoto", "Scene by ThreeUI · Built with Next.js"],
  ];
  for (const [original, copy] of footerCopies) replace(original, copy);
  return html;
}
