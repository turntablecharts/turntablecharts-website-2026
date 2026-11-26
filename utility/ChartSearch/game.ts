import { ChartItem, ChartsByCategoryResponse } from 'utility/ChartsApi/types';
import { normalizeAnswer } from 'utility/Crossword/generator';

export const ROUND_SECONDS = 210;
export const PLAY_SECONDS = 180;
const SIZE = 5;

export type ChartAnswer = {
  answer: string;
  display: string;
  clue: string;
};

export type ChartSearchPuzzle = {
  tiles: string[];
  answers: ChartAnswer[];
  bonus: ChartAnswer;
};

const hash = (value: string) => {
  let result = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    result = Math.imul(result ^ value.charCodeAt(i), 16777619);
  }
  return result >>> 0;
};

const randomFrom = (seed: number) => {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
};

const shuffle = <T,>(values: T[], random: () => number): T[] => {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

const neighbours = (index: number) => {
  const row = Math.floor(index / SIZE);
  const col = index % SIZE;
  const result: number[] = [];
  for (let r = Math.max(0, row - 1); r <= Math.min(SIZE - 1, row + 1); r += 1) {
    for (let c = Math.max(0, col - 1); c <= Math.min(SIZE - 1, col + 1); c += 1) {
      if (r !== row || c !== col) result.push(r * SIZE + c);
    }
  }
  return result;
};

export const isAdjacent = (first: number, second: number) => neighbours(first).includes(second);

export const findPath = (tiles: string[], answer: string): number[] | null => {
  const search = (index: number, offset: number, path: number[]): number[] | null => {
    if (path.includes(index) || tiles[index] !== answer[offset]) return null;
    const next = [...path, index];
    if (offset === answer.length - 1) return next;
    for (const neighbour of neighbours(index)) {
      const found = search(neighbour, offset + 1, next);
      if (found) return found;
    }
    return null;
  };
  for (let index = 0; index < tiles.length; index += 1) {
    const found = search(index, 0, []);
    if (found) return found;
  }
  return null;
};

export const getChartAnswers = (chart: ChartsByCategoryResponse): ChartAnswer[] => {
  const answers = new Map<string, ChartAnswer>();
  const add = (value: string, clue: string) => {
    const answer = normalizeAnswer(value);
    if (answer.length >= 4 && answer.length <= 15 && !answers.has(answer)) {
      answers.set(answer, { answer, display: value.trim(), clue });
    }
  };
  [...chart.chartItems].sort((a, b) => a.rank - b.rank).forEach((item: ChartItem) => {
    add(item.title, `Song at No. ${item.rank}, performed by ${item.artiste}.`);
    item.artiste.split(/\s*,\s*|\s*&\s*|\s+and\s+|\s+feat\.?\s+|\s+ft\.?\s+|\s+with\s+/i)
      .forEach((artist) => add(artist, `Artiste on “${item.title}” at No. ${item.rank}.`));
  });
  return Array.from(answers.values());
};

export const generateChartSearch = (chart: ChartsByCategoryResponse, round: number): ChartSearchPuzzle | null => {
  const candidates = getChartAnswers(chart);
  if (!candidates.length) return null;
  const random = randomFrom(hash(`${chart.id}:${chart.weekNumber}:${round}`));
  const tiles = Array<string>(SIZE * SIZE).fill('');

  const place = (word: string): boolean => {
    let attempts = 0;
    const search = (index: number, offset: number, path: number[]): number[] | null => {
      attempts += 1;
      if (attempts > 2500 || path.includes(index) || (tiles[index] && tiles[index] !== word[offset])) return null;
      const next = [...path, index];
      if (offset === word.length - 1) return next;
      for (const neighbour of shuffle(neighbours(index), random)) {
        const found = search(neighbour, offset + 1, next);
        if (found) return found;
      }
      return null;
    };
    for (const index of shuffle(tiles.map((_, i) => i), random)) {
      const path = search(index, 0, []);
      if (path) {
        path.forEach((position, offset) => { tiles[position] = word[offset]; });
        return true;
      }
      if (attempts > 2500) break;
    }
    return false;
  };

  const ordered = shuffle(candidates, random).sort((a, b) => a.answer.length - b.answer.length);
  let placed = 0;
  for (const candidate of ordered) {
    if (place(candidate.answer)) placed += 1;
    if (placed >= 8) break;
  }
  const filler = 'EEEEEEEEAAAAAAIIIIIOOOOONNNNRRRRTTTTSSSSLLLDDU';
  tiles.forEach((tile, index) => {
    if (!tile) tiles[index] = filler[Math.floor(random() * filler.length)];
  });
  const answers = candidates.filter((candidate) => findPath(tiles, candidate.answer));
  if (!answers.length) return null;
  return { tiles, answers, bonus: answers[Math.floor(random() * answers.length)] };
};

export const scoreWord = (length: number) => {
  if (length >= 11) return 60;
  return [0, 0, 0, 0, 1, 2, 4, 8, 15, 25, 40][length] ?? 0;
};
