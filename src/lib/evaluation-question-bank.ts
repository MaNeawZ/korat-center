import type { EvaluationRound } from "./evaluation-questions";

export const evaluationQuestionGroupIds = [
  "dev-7-1", "dev-7-2", "dev-7-3", "dev-7-4", "dev-7-5", "dev-7-6", "dev-15-1", "dev-15-2",
  "dev-30-1", "dev-30-2", "dev-90-1", "dev-90-2", "dev-common",
] as const;
export type EvaluationQuestionGroupId = (typeof evaluationQuestionGroupIds)[number];

export const evaluationQuestionGroups: {
  id: EvaluationQuestionGroupId;
  round: EvaluationRound | null;
  title: string;
  description?: string;
}[] = [
  { id: "dev-7-1", round: 7, title: "เทคนิคอล — Node.js" },
  { id: "dev-7-2", round: 7, title: "สภาพแวดล้อม" },
  { id: "dev-7-3", round: 7, title: "Local Storage & Cookie", description: "วัดความเข้าใจการจัดเก็บข้อมูลฝั่ง Client" },
  { id: "dev-7-4", round: 7, title: "JWT & Authentication", description: "วัดความเข้าใจ Login, Token และการจัดการสิทธิ์" },
  { id: "dev-7-5", round: 7, title: "Node.js & Express.js", description: "วัดความเข้าใจการพัฒนา Backend API" },
  { id: "dev-7-6", round: 7, title: "สถานการณ์จริง (Scenario)", description: "วัดการคิดวิเคราะห์และแก้ปัญหา" },
  { id: "dev-15-1", round: 15, title: "เทคนิคอล — Vue.js" },
  { id: "dev-15-2", round: 15, title: "สภาพแวดล้อม" },
  { id: "dev-30-1", round: 30, title: "เทคนิคอล — Go" },
  { id: "dev-30-2", round: 30, title: "สภาพแวดล้อม" },
  { id: "dev-90-1", round: 90, title: "Technical Growth" },
  { id: "dev-90-2", round: 90, title: "Problem Solving" },
  {
    id: "dev-common", round: null, title: "คำถามที่ควรถามทุกรอบ",
    description: "ใช้คำถามชุดเดิมเพื่อเปรียบเทียบพัฒนาการระหว่าง 7 → 15 → 30 → 90 วัน",
  },
];

export type EvaluationBankQuestion = {
  id: string;
  group_id: EvaluationQuestionGroupId;
  text: string;
  guidance: string;
  sort_order: number;
  revision: string;
};

export type EvaluationQuestionBank = {
  questions: EvaluationBankQuestion[];
  available: boolean;
  message?: string;
};

export type EvaluationQuestionResult = { success: boolean; message: string };
