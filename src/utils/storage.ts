import { UserProgress, GameTrainerStats, GameRecord } from '../types';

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

const GAME_TRAINER_KEY = 'chess-trainer-game-stats';

export const defaultGameStats: GameTrainerStats = {
  skillLevel: 1,
  wins: 0,
  losses: 0,
  draws: 0,
};

export function loadGameStats(): GameTrainerStats {
  try {
    const raw = localStorage.getItem(GAME_TRAINER_KEY);
    if (!raw) return { ...defaultGameStats };
    return { ...defaultGameStats, ...JSON.parse(raw) };
  } catch {
    return { ...defaultGameStats };
  }
}

export function saveGameStats(stats: GameTrainerStats): void {
  try {
    localStorage.setItem(GAME_TRAINER_KEY, JSON.stringify(stats));
  } catch {}
}

const GAME_HISTORY_KEY = 'chess-trainer-game-history';
const MAX_HISTORY = 50;

export function loadGameHistory(): GameRecord[] {
  try {
    const raw = localStorage.getItem(GAME_HISTORY_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as GameRecord[];
  } catch {
    return [];
  }
}

export function saveGameRecord(record: GameRecord): void {
  try {
    const history = loadGameHistory();
    history.unshift(record);
    if (history.length > MAX_HISTORY) history.length = MAX_HISTORY;
    localStorage.setItem(GAME_HISTORY_KEY, JSON.stringify(history));
  } catch {}
}

export function clearGameHistory(): void {
  localStorage.removeItem(GAME_HISTORY_KEY);
}
