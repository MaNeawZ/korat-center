import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { requirePageAccess } from "@/lib/page-access";
import { getInterview } from "@/lib/interview-data";
import { InterviewForm } from "../interview-form";

export default async function EditInterviewPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireUser();
  await requirePageAccess(actor, "interviews");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const record = await getInterview(id);
  if (!record) notFound();
  return <InterviewForm key={id} id={id} initial={record.document} initialRevision={record.revision} />;
}
