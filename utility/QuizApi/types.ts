export type QuizOption = 'A' | 'B' | 'C' | 'D';

export interface QuizQuestion {
  id: number;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
}

export interface QuizAnswer {
  questionId: number;
  selectedOption: QuizOption;
  timeTakenMs: number;
}

export interface QuizSubmission {
  playerName: string;
  answers: QuizAnswer[];
}

export interface QuizResult {
  rank: number;
  playerName: string;
  correctAnswers: number;
  totalAnswers: number;
  totalTimeMs: number;
}

export interface QuizLeaderboardEntry {
  rank: number;
  playerName: string;
  correctAnswers: number;
  totalTimeMs: number;
}
