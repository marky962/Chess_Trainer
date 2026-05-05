import { UserProgress } from '../types';

const STORAGE_KEY = 'chess-trainer-progress';

export const defaultProgress: UserProgress = {
  puzzlesAttempted: 0,
  puzzlesCorrect: 0,
  currentStreak: 0,
  bestStreak: 0,
  completedPuzzles: [],
  completedOpenings: [],
  completedEndgames: [],
  lastUpdated: new Date().toISOString(),
};

export function loadProgress(): UserProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...defaultProgress };
    return { ...defaultProgress, ...JSON.parse(raw) };
  } catch {
    return { ...defaultProgress };
  }
}

export function saveProgress(progress: UserProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...progress, lastUpdated: new Date().toISOString() }));
  } catch {
    // localStorage might be unavailable
  }
}

export function resetProgress(): void {
  localStorage.removeItem(STORAGE_KEY);
}
