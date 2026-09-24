import { z } from "zod";
import { interviewCategories, interviewRoles, type InterviewQuestion, type InterviewRole } from "./interview-questions";

export type InterviewQuestionSet = { id: string; role: InterviewRole; questions: InterviewQuestion[] };
const text = (max: number) => z.string().trim().min(1).max(max);
export const editableQuestionSchema = z.object({
  id: text(60).regex(/^[a-zA-Z0-9_-]+$/),
  category: z.enum(["project", "fundamentals", "technical", "problem", "mindset", "teamwork"]),
  title: text(1000), evaluates: text(500), answer: text(4000), followUp: z.string().trim().max(2000),
  criteria: z.array(text(500)).min(1).max(20),
  maxScore: z.number().int().min(1).max(20),
  essential: z.boolean().default(false), advanced: z.boolean().default(false),
}).strict();
export const questionListSchema = z.array(editableQuestionSchema).min(6).max(150).superRefine((questions, ctx) => {
  if (new Set(questions.map((q) => q.id)).size !== questions.length) ctx.addIssue({ code: "custom", message: "รหัสคำถามซ้ำ กรุณาตรวจรายการ" });
  const titles = questions.map((q) => q.title.replace(/\s+/g, " ").toLocaleLowerCase());
  if (new Set(titles).size !== titles.length) ctx.addIssue({ code: "custom", message: "มีคำถามชื่อซ้ำในชุดนี้ กรุณาแก้ไขหรือนำออก" });
  for (const category of interviewCategories) {
    if (!questions.some((q) => q.category === category.id)) ctx.addIssue({ code: "custom", message: `ต้องมีคำถามอย่างน้อย 1 ข้อในหมวด ${category.label}` });
  }
  for (const category of ["fundamentals", "problem", "mindset"] as const) {
    if (!questions.some((q) => q.category === category && q.essential)) ctx.addIssue({ code: "custom", message: `เลือกข้อหลักอย่างน้อย 1 ข้อในหมวด ${interviewCategories.find((c) => c.id === category)!.label}` });
  }
  if (questions.some((q) => q.essential && !["fundamentals", "problem", "mindset"].includes(q.category))) {
    ctx.addIssue({ code: "custom", message: "ข้อหลักใช้ในหมวดพื้นฐาน การแก้ปัญหา หรือการเรียนรู้เท่านั้น" });
  }
});
export const questionSetSchema = z.object({ id: z.uuid(), role: z.enum(interviewRoles), questions: questionListSchema });
export const saveQuestionSetSchema = z.object({ role: z.enum(interviewRoles), revision: z.uuid(), questions: questionListSchema });
export type QuestionSetSaveResult = { success: true; set: InterviewQuestionSet } | { success: false; message: string };
