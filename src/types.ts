export interface ProblemItem {
  q: string;
  hint: string;
  answerInfo: string;
}

export interface StageData {
  stage: number;
  title: string;
  summary: string;
  problems: ProblemItem[];
}

export interface EvaluationResponse {
  isCorrect: boolean;
  feedback: string;
}

export type DrawingTool = 'pen' | 'eraser';

export type AppScreen = 'start' | 'study' | 'completion';
