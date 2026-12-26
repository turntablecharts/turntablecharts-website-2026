import TTCRequest from 'lib/axios';
import { QuizLeaderboardEntry, QuizQuestion, QuizResult, QuizSubmission } from './types';

export const getQuizQuestions = async () => {
  const response = await TTCRequest.get<QuizQuestion[]>('/api/quiz/questions');
  return response.data;
};

export const submitQuizAnswers = async (submission: QuizSubmission) => {
  const response = await TTCRequest.post<QuizResult>('/api/quiz/answers', submission);
  return response.data;
};

export const getQuizLeaderboard = async () => {
  const response = await TTCRequest.get<QuizLeaderboardEntry[]>('/api/quiz/leaderboard');
  return response.data;
};
