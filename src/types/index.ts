export type TrainingMode = 'dashboard' | 'tactics' | 'openings' | 'endgames' | 'review' | 'fullgame';

export type Difficulty = 'beginner' | 'intermediate' | 'advanced';

export type PuzzleTheme =
  | 'fork'
  | 'pin'
  | 'skewer'
  | 'mate-in-one'
  | 'mate-in-two'
  | 'discovered-attack'
  | 'double-check'
  | 'back-rank-mate';

export interface Puzzle {
  id: string;
  fen: string;
  moves: string[]; // correct move sequence in UCI format e.g. ["e2e4", "e7e5"]
  theme: PuzzleTheme;
  difficulty: Difficulty;
  description: string;
  playerToMove: 'w' | 'b';
}

export interface Opening {
  id: string;
  name: string;
  moves: string[]; // SAN move list e.g. ["e4", "e5", "Nf3"]
  description: string;
  explanation: string;
}

export interface EndgameExercise {
  id: string;
  name: string;
  fen: string;
  goal: string;
  explanation: string;
  hints: string[]; // progressive strategic hints shown one at a time
  difficulty: Difficulty;
  playerToMove: 'w' | 'b';
}

export interface UserProgress {
  puzzlesAttempted: number;
  puzzlesCorrect: number;
  currentStreak: number;
  bestStreak: number;
  completedPuzzles: string[];
  completedOpenings: string[];
  completedEndgames: string[];
  lastUpdated: string;
}

export interface GameTrainerStats {
  skillLevel: number; // 1–5, adaptive current level
  wins: number;
  losses: number;
  draws: number;
}

export type MistakeType =
  | 'hung_piece'
  | 'missed_tactic'
  | 'missed_mate'
  | 'opening_mistake'
  | 'endgame_mistake'
  | 'positional';

export type GamePhase = 'opening' | 'middlegame' | 'endgame';

export interface MistakeRecord {
  type: MistakeType;
  severity: 'blunder' | 'mistake' | 'inaccuracy';
  phase: GamePhase;
  moveNumber: number;
}

export interface GameRecord {
  id: string;
  date: number;
  result: 'win' | 'loss' | 'draw';
  playerColor: 'w' | 'b';
  accuracy: number | null;
  totalMoves: number;
  mistakes: MistakeRecord[];
  phaseAccuracy: {
    opening: number | null;
    middlegame: number | null;
    endgame: number | null;
  };
}
