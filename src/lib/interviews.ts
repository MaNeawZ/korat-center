import { z } from "zod";
import { interviewCategories, interviewRoles, latestInterviewVersion, questionsForRole, questionMaxScore, type InterviewQuestion, type InterviewRole, type InterviewVersion } from "./interview-questions";
import type { InterviewQuestionSet } from "./interview-question-sets";

export const decisionLabels = {
  pending: "รอสรุปผล", pass: "ผ่าน", hold: "สัมภาษณ์เพิ่มเติม", reject: "ไม่ผ่าน",
} as const;
export type InterviewDecision = keyof typeof decisionLabels;
export type InterviewAnswer = {
  score: number | null;
  skipped: boolean;
  note: string;
  hint: "none" | "partial" | "applied" | "not_yet";
  hintNote: string;
};
export const emptyAnswer = (): InterviewAnswer => ({ score: null, skipped: false, note: "", hint: "none", hintNote: "" });

const boundedText = (max: number) => z.string().trim().max(max);
export const interviewBaseSchema = z.object({
  version: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  questionSetId: z.uuid().optional(),
  candidateName: boundedText(150).min(1, "กรุณาระบุชื่อผู้สมัคร"),
  candidateCode: boundedText(60),
  contact: boundedText(200),
  education: boundedText(300),
  portfolio: boundedText(500).refine((v) => !v || /^https?:\/\/\S+$/i.test(v), "ลิงก์ผลงานต้องขึ้นต้นด้วย https:// หรือ http://"),
  role: z.enum(interviewRoles),
  interviewDate: z.iso.date(),
  interviewTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  interviewer: boundedText(150).min(1, "กรุณาระบุชื่อผู้สัมภาษณ์"),
  panel: boundedText(500),
  answers: z.record(z.string().max(60), z.object({
    score: z.number().int().min(0).max(20).nullable(),
    skipped: z.boolean(), note: boundedText(3000),
    hint: z.enum(["none", "partial", "applied", "not_yet"]), hintNote: boundedText(1500),
  })),
  strengths: boundedText(3000),
  concerns: boundedText(3000),
  developmentPlan: boundedText(3000),
  candidateQuestions: boundedText(2000),
  decision: z.enum(["pending", "pass", "hold", "reject"]),
  decisionReason: boundedText(3000),
});

export function createInterviewSchema(snapshot?: InterviewQuestion[]) {
  return interviewBaseSchema.superRefine((value, ctx) => {
  if (value.version === 3 && (!value.questionSetId || !snapshot?.length)) {
    ctx.addIssue({ code: "custom", message: "ไม่พบชุดคำถามสำหรับการสัมภาษณ์นี้ กรุณาเปิดหน้าใหม่" });
    return;
  }
  const questions = value.version === 3 ? snapshot! : questionsForRole(value.role, value.version);
  const allowed = new Map(questions.map((q) => [q.id, q]));
  for (const [id, answer] of Object.entries(value.answers)) {
    const question = allowed.get(id);
    if (!question || (answer.score !== null && answer.score > questionMaxScore(question)) || (answer.skipped && answer.score !== null)) {
      ctx.addIssue({ code: "custom", path: ["answers", id], message: "คะแนนหรือคำถามไม่ตรงกับสายงาน" });
    }
    if (answer.skipped && !answer.note) ctx.addIssue({ code: "custom", path: ["answers", id], message: "กรุณาระบุเหตุผลของข้อที่ข้าม" });
  }
  if (value.decision !== "pending") {
    const summary = summarizeInterview(value.role, value.answers, value.version, snapshot);
    if (!summary.ready) ctx.addIssue({ code: "custom", path: ["decision"], message: "ก่อนสรุปผล ให้ประเมินหรือข้ามทุกข้อ ให้คะแนนอย่างน้อยครึ่งหนึ่งของแต่ละหมวด และตอบข้อพื้นฐานที่กำหนด" });
    if (value.decisionReason.length < 10) ctx.addIssue({ code: "custom", path: ["decisionReason"], message: "กรุณาให้เหตุผลประกอบผลสัมภาษณ์อย่างน้อย 10 ตัวอักษร" });
    for (const category of interviewCategories) {
      if (![...allowed.values()].some((q) => q.category === category.id && value.answers[q.id]?.score != null && value.answers[q.id]?.note.trim())) {
        ctx.addIssue({ code: "custom", path: ["answers"], message: `กรุณาจดหลักฐานอย่างน้อยหนึ่งข้อในหมวด ${category.label}` });
      }
    }
  }
  });
}
export const interviewSchema = createInterviewSchema();
export type InterviewInput = z.infer<typeof interviewBaseSchema>;
export type InterviewRecord = {
  id: string; revision: string; document: InterviewInput; created_by: number | null;
  updated_at: string; created_at: string;
  question_snapshot?: InterviewQuestion[];
};
export type InterviewListItem = {
  id: string; candidate_name: string; candidate_code: string; role: InterviewRole;
  interview_date: string; interviewer: string; decision: InterviewDecision; score: number | null;
};
export type InterviewSaveResult = { success: false; message: string } | { success: true; revision: string; message: string };

export function newInterview(interviewer: string, date: string, set?: InterviewQuestionSet): InterviewInput {
  return { version: set ? 3 : latestInterviewVersion, ...(set ? { questionSetId: set.id } : {}), candidateName: "", candidateCode: "", contact: "", education: "", portfolio: "", role: set?.role ?? "frontend", interviewDate: date, interviewTime: "09:00", interviewer, panel: "", answers: {}, strengths: "", concerns: "", developmentPlan: "", candidateQuestions: "", decision: "pending", decisionReason: "" };
}

export function summarizeInterview(role: InterviewRole, answers: Record<string, InterviewAnswer>, version: InterviewVersion | 3 = latestInterviewVersion, snapshot?: InterviewQuestion[]) {
  const questions = version === 3 ? snapshot ?? [] : questionsForRole(role, version);
  const scored = questions.filter((q) => !answers[q.id]?.skipped && answers[q.id]?.score != null).length;
  const skipped = questions.filter((q) => answers[q.id]?.skipped).length;
  const categories = interviewCategories.map((category) => {
    const all = questions.filter((q) => q.category === category.id);
    const active = all.filter((q) => !answers[q.id]?.skipped);
    const max = active.reduce((sum, q) => sum + questionMaxScore(q), 0);
    const earned = active.reduce((sum, q) => sum + (answers[q.id]?.score ?? 0), 0);
    const count = active.filter((q) => answers[q.id]?.score != null).length;
    return { ...category, earned, max, count, total: all.length, weighted: max ? earned / max * category.weight : 0, coverage: all.length > 0 && count >= Math.ceil(all.length / 2) };
  });
  const essentials = questions.filter((q) => q.essential);
  const essentialComplete = essentials.every((q) => !answers[q.id]?.skipped && answers[q.id]?.score != null);
  const basics = essentials.filter((q) => q.category !== "mindset");
  const basicsMet = basics.length > 0 && basics.every((q) => (answers[q.id]?.score ?? 0) / questionMaxScore(q) >= 0.5 && !answers[q.id]?.skipped);
  const ready = scored + skipped === questions.length && categories.every((c) => c.coverage) && essentialComplete;
  const total = categories.reduce((sum, category) => sum + category.weighted, 0);
  const technical = categories.filter((c) => ["fundamentals", "technical"].includes(c.id)).reduce((sum, c) => sum + c.weighted, 0);
  const potential = total - technical;
  let guidance = "ยังประเมินไม่ครบ";
  if (ready) {
    if (!basicsMet) guidance = "ควรตรวจพื้นฐานเพิ่มเติมก่อนตัดสินใจ";
    else if (total >= 80) guidance = "พื้นฐานและศักยภาพอยู่ในเกณฑ์สูง";
    else if (total >= 70) guidance = "น่าสนใจ พร้อมระบุเรื่องที่ต้องฝึกเพิ่ม";
    else if (total >= 60) guidance = "ควรพิจารณาศักยภาพและแผนพัฒนาเพิ่มเติม";
    else guidance = "ควรทบทวนช่องว่างทักษะและหลักฐานเพิ่มเติม";
  }
  return { total, technical, potential, categories, scored, skipped, count: questions.length, ready, basicsMet, essentialComplete, guidance };
}
