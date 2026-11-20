import type { Metadata } from "next";
import { WORKSPACE_USERNAME } from "@/lib/access";
import { getPortfolioProjects } from "@/lib/portfolio";
import { buildPortfolioDocument } from "./kage-document";
import { PortfolioScene } from "./portfolio-scene";
import styles from "./portfolio.module.css";

export const metadata: Metadata = {
  title: `${WORKSPACE_USERNAME} — Developer Portfolio`,
  description: "จากไอเดียสู่ประสบการณ์ที่ใช้งานได้จริง สำรวจผลงานเว็บไซต์และซอฟต์แวร์ของ maneawz",
};

export default async function Portfolio() {
  const result = await getPortfolioProjects()
    .then(projects => ({ projects, failed: false }))
    .catch(() => ({ projects: [], failed: true }));
  const document = await buildPortfolioDocument(result.projects, result.failed);

  return <main className={styles.portfolio} aria-label={`Developer Portfolio ของ ${WORKSPACE_USERNAME}`}>
    <PortfolioScene document={document} projects={result.projects} failed={result.failed} />
  </main>;
}
