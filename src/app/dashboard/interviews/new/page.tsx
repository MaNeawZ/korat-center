import { randomUUID } from "node:crypto";
import { requireUser } from "@/lib/auth";
import { requirePageAccess } from "@/lib/page-access";
import { newInterview } from "@/lib/interviews";
import { InterviewForm } from "../interview-form";

export default async function NewInterviewPage() {
  const actor = await requireUser();
  await requirePageAccess(actor, "interviews");
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
  const id = randomUUID();
  return <InterviewForm key={id} id={id} initial={newInterview(actor.name, today)} initialRevision={null} />;
}
