export const evaluationPositions = ["Dev", "UX/UI", "Tester", "BA"] as const;
export type EvaluationPosition = (typeof evaluationPositions)[number];
