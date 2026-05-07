import { Chess } from 'chess.js';
import type { MistakeType, GamePhase } from '../types';

const PIECE_VALUES: Record<string, number> = {
  p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000,
};

// PST tables: index = (rank-1)*8+file where rank1=0..rank8=7, fileA=0..fileH=7
const PST: Record<string, number[]> = {
  p: [
     0,  0,  0,  0,  0,  0,  0,  0,
     5, 10, 10,-20,-20, 10, 10,  5,
     5, -5,-10,  0,  0,-10, -5,  5,
     0,  0,  0, 20, 20,  0,  0,  0,
     5,  5, 10, 25, 25, 10,  5,  5,
    10, 10, 20, 30, 30, 20, 10, 10,
    50, 50, 50, 50, 50, 50, 50, 50,
     0,  0,  0,  0,  0,  0,  0,  0,
  ],
  n: [
    -50,-40,-30,-30,-30,-30,-40,-50,
    -40,-20,  0,  5,  5,  0,-20,-40,
    -30,  5, 10, 15, 15, 10,  5,-30,
    -30,  0, 15, 20, 20, 15,  0,-30,
    -30,  5, 15, 20, 20, 15,  5,-30,
    -30,  0, 10, 15, 15, 10,  0,-30,
    -40,-20,  0,  0,  0,  0,-20,-40,
    -50,-40,-30,-30,-30,-30,-40,-50,
  ],
  b: [
    -20,-10,-10,-10,-10,-10,-10,-20,
    -10,  5,  0,  0,  0,  0,  5,-10,
    -10, 10, 10, 10, 10, 10, 10,-10,
    -10,  0, 10, 10, 10, 10,  0,-10,
    -10,  5,  5, 10, 10,  5,  5,-10,
    -10,  0,  5, 10, 10,  5,  0,-10,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -20,-10,-10,-10,-10,-10,-10,-20,
  ],
  r: [
     0,  0,  0,  5,  5,  0,  0,  0,
    -5,-10,-10,-10,-10,-10,-10, -5,
    -5,-10,-10,-10,-10,-10,-10, -5,
    -5,-10,-10,-10,-10,-10,-10, -5,
    -5,-10,-10,-10,-10,-10,-10, -5,
    -5,-10,-10,-10,-10,-10,-10, -5,
     5, 10, 10, 10, 10, 10, 10,  5,
     0,  0,  0,  0,  0,  0,  0,  0,
  ],
  q: [
    -20,-10,-10, -5, -5,-10,-10,-20,
    -10,  0,  5,  0,  0,  0,  0,-10,
    -10,  5,  5,  5,  5,  5,  0,-10,
     -5,  0,  5,  5,  5,  5,  0, -5,
      0,  0,  5,  5,  5,  5,  0, -5,
    -10,  0,  5,  5,  5,  5,  0,-10,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -20,-10,-10, -5, -5,-10,-10,-20,
  ],
  k: [
     20, 30, 10,  0,  0, 10, 30, 20,
     20, 20,  0,  0,  0,  0, 20, 20,
    -10,-20,-20,-20,-20,-20,-20,-10,
    -20,-30,-30,-40,-40,-30,-30,-20,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
  ],
};

function sqToIdx(sq: string): number {
  return (parseInt(sq[1]) - 1) * 8 + (sq.charCodeAt(0) - 97);
}

function mirrorIdx(idx: number): number {
  return (7 - Math.floor(idx / 8)) * 8 + (idx % 8);
}

function pstVal(piece: { type: string; color: string }, sq: string): number {
  const tbl = PST[piece.type];
  if (!tbl) return 0;
  const idx = sqToIdx(sq);
  return piece.color === 'w' ? tbl[idx] : tbl[mirrorIdx(idx)];
}

// ── Personality System ────────────────────────────────────────────────────────

export type AIPersonality = 'aggressive' | 'positional' | 'solid' | 'tactical';

export const PERSONALITY_NAMES: Record<AIPersonality, string> = {
  aggressive: 'Aggressive',
  positional: 'Positional',
  solid: 'Solid',
  tactical: 'Tactical',
};

export const PERSONALITY_DESCRIPTIONS: Record<AIPersonality, string> = {
  aggressive: 'Attacks relentlessly, sacrifices safety for initiative',
  positional: 'Builds pawn structure and long-term piece coordination',
  solid: 'Defends carefully, prioritises king safety above all',
  tactical: 'Hunts captures and sharp combinations',
};

export const PERSONALITY_COLORS: Record<AIPersonality, string> = {
  aggressive: '#ef4444',
  positional: '#3b82f6',
  solid: '#22c55e',
  tactical: '#f59e0b',
};

export function getRandomPersonality(): AIPersonality {
  const list: AIPersonality[] = ['aggressive', 'positional', 'solid', 'tactical'];
  return list[Math.floor(Math.random() * list.length)];
}

interface EvalWeights {
  pst: number;
  kingSafety: number;
  pawnStructure: number;
}

const PERSONALITY_WEIGHTS: Record<AIPersonality, EvalWeights> = {
  aggressive: { pst: 1.6, kingSafety: 0.2, pawnStructure: 0.5 },
  positional:  { pst: 1.1, kingSafety: 1.0, pawnStructure: 1.7 },
  solid:       { pst: 0.8, kingSafety: 1.9, pawnStructure: 1.3 },
  tactical:    { pst: 1.0, kingSafety: 0.4, pawnStructure: 0.7 },
};

const NEUTRAL_WEIGHTS: EvalWeights = { pst: 1.0, kingSafety: 1.0, pawnStructure: 1.0 };

// Noise added to final move scores (centipawns) — keeps play from being deterministic
const PERSONALITY_NOISE: Record<AIPersonality, number> = {
  aggressive: 22,
  positional: 10,
  solid: 7,
  tactical: 28,
};

// ── Opening Book ──────────────────────────────────────────────────────────────
// Keys are space-joined SAN history; values are weighted candidate next moves.

const OPENING_BOOK: Record<string, string[]> = {
  // First moves (white)
  '': ['e4', 'e4', 'e4', 'd4', 'd4', 'Nf3', 'c4'],

  // After 1.e4
  'e4': ['e5', 'e5', 'c5', 'c5', 'e6', 'c6', 'd5', 'Nf6'],
  // After 1.d4
  'd4': ['d5', 'd5', 'Nf6', 'Nf6', 'e6', 'f5'],
  // After 1.Nf3
  'Nf3': ['d5', 'Nf6', 'c5', 'e6'],
  // After 1.c4
  'c4': ['e5', 'c5', 'Nf6', 'e6'],

  // Open game
  'e4 e5': ['Nf3', 'Nf3', 'Nf3', 'Bc4', 'Nc3', 'f4'],
  'e4 e5 Nf3': ['Nc6', 'Nc6', 'Nf6', 'f5', 'Nc6'],
  'e4 e5 Bc4': ['Nf6', 'Bc5', 'Nc6', 'Be7'],
  'e4 e5 Nc3': ['Nf6', 'Bc5', 'Nc6'],
  'e4 e5 f4':  ['exf4', 'd5', 'Bc5'],       // King's Gambit

  // 1.e4 e5 2.Nf3 ...
  'e4 e5 Nf3 Nc6': ['Bb5', 'Bc4', 'Bc4', 'Nc3', 'd4'],
  'e4 e5 Nf3 Nf6': ['Nxe5', 'Nc3', 'Bc4'],

  // Ruy Lopez
  'e4 e5 Nf3 Nc6 Bb5':    ['a6', 'Nf6', 'Bc5', 'd6'],
  'e4 e5 Nf3 Nc6 Bb5 a6': ['Ba4', 'Bxc6'],
  'e4 e5 Nf3 Nc6 Bb5 a6 Ba4': ['Nf6', 'b5', 'd6'],
  'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6': ['O-O', 'Nc3', 'Qe2'],

  // Italian
  'e4 e5 Nf3 Nc6 Bc4':       ['Bc5', 'Nf6', 'Be7'],
  'e4 e5 Nf3 Nc6 Bc4 Bc5':   ['c3', 'Nc3', 'O-O'],
  'e4 e5 Nf3 Nc6 Bc4 Nf6':   ['Ng5', 'd3', 'O-O'],

  // Sicilian
  'e4 c5': ['Nf3', 'Nf3', 'Nc3', 'c3'],
  'e4 c5 Nf3': ['d6', 'Nc6', 'e6'],
  'e4 c5 Nf3 d6': ['d4', 'Bb5+', 'Nc3'],
  'e4 c5 Nf3 Nc6': ['d4', 'Bb5', 'Nc3'],
  'e4 c5 Nf3 e6': ['d4', 'Nc3', 'Bb5'],

  // French
  'e4 e6': ['d4', 'd4', 'Nf3'],
  'e4 e6 d4': ['d5', 'd5', 'Nf6'],
  'e4 e6 d4 d5': ['Nc3', 'Nd2', 'e5', 'exd5'],

  // Caro-Kann
  'e4 c6': ['d4', 'd4', 'Nc3'],
  'e4 c6 d4': ['d5'],
  'e4 c6 d4 d5': ['Nc3', 'exd5', 'e5'],

  // Scandinavian
  'e4 d5': ['exd5', 'Nc3', 'e5'],
  'e4 d5 exd5': ['Qxd5', 'Nf6'],

  // Pirc / Modern
  'e4 Nf6': ['e5', 'Nc3', 'd3'],
  'e4 d6': ['d4', 'Nf3', 'Nc3'],

  // Queen's Gambit
  'd4 d5':     ['c4', 'c4', 'Nf3', 'Nc3'],
  'd4 d5 c4':  ['e6', 'c6', 'dxc4', 'e5'],
  'd4 d5 c4 e6':  ['Nc3', 'Nf3', 'Bg5'],   // QGD
  'd4 d5 c4 c6':  ['Nf3', 'Nc3', 'cxd5'],  // Slav
  'd4 d5 c4 dxc4': ['Nf3', 'e3', 'Nc3'],   // QGA

  // Indian defenses
  'd4 Nf6':     ['c4', 'c4', 'Nf3', 'Bg5'],
  'd4 Nf6 c4':  ['e6', 'g6', 'c5', 'e5'],
  'd4 Nf6 c4 g6': ['Nc3', 'Nf3', 'g3'],    // King's Indian
  'd4 Nf6 c4 e6': ['Nc3', 'Nf3', 'g3'],    // Nimzo/QID
  'd4 Nf6 c4 c5': ['d5', 'Nf3', 'Nc3'],    // Benoni

  // Dutch
  'd4 f5':    ['c4', 'Nf3', 'g3'],
  'd4 e6':    ['c4', 'Nf3', 'Nc3'],

  // English
  'c4 e5':  ['Nc3', 'Nf3', 'g3'],
  'c4 Nf6': ['Nc3', 'Nf3', 'g3'],
  'c4 c5':  ['Nf3', 'Nc3', 'g3'],
};

function getOpeningMove(chess: Chess): { from: string; to: string; promotion: string } | null {
  const history = chess.history();
  // Only follow the book for the first 8 half-moves
  if (history.length > 8) return null;
  const key = history.join(' ');
  const options = OPENING_BOOK[key];
  if (!options || options.length === 0) return null;

  // Shuffle the candidates and try each until one is valid
  const shuffled = [...options].sort(() => Math.random() - 0.5);
  for (const san of shuffled) {
    try {
      const tmp = new Chess(chess.fen());
      const m = tmp.move(san);
      if (m) return { from: m.from, to: m.to, promotion: m.promotion ?? 'q' };
    } catch { /* invalid in current position, try next */ }
  }
  return null;
}

// ── Evaluation ───────────────────────────────────────────────────────────────

// Passed-pawn bonus by board row (index = r, advancing direction matters per color)
const PASSED_BONUS = [0, 5, 10, 20, 35, 55, 70, 0];

function evaluate(chess: Chess, w: EvalWeights = NEUTRAL_WEIGHTS): number {
  if (chess.isCheckmate()) return chess.turn() === 'w' ? -99999 : 99999;
  if (chess.isDraw() || chess.isStalemate()) return 0;

  const board = chess.board();

  let material = 0;
  let pstScore = 0;

  // Track pawn files, king positions, rooks and bishops for structural evaluation
  const wPawnFiles = new Array(8).fill(0) as number[];
  const bPawnFiles = new Array(8).fill(0) as number[];
  const wPawns: [number, number][] = [];
  const bPawns: [number, number][] = [];
  const wRooks: [number, number][] = [];
  const bRooks: [number, number][] = [];
  let wBishops = 0, bBishops = 0;
  let wKingR = 0, wKingF = 4;
  let bKingR = 7, bKingF = 4;

  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[r][f];
      if (!p) continue;
      const sq = String.fromCharCode(97 + f) + (r + 1);
      const val = PIECE_VALUES[p.type] ?? 0;
      if (p.color === 'w') {
        material += val;
        pstScore += pstVal(p, sq);
        if (p.type === 'p') { wPawnFiles[f]++; wPawns.push([r, f]); }
        if (p.type === 'r') wRooks.push([r, f]);
        if (p.type === 'b') wBishops++;
        if (p.type === 'k') { wKingR = r; wKingF = f; }
      } else {
        material -= val;
        pstScore -= pstVal(p, sq);
        if (p.type === 'p') { bPawnFiles[f]++; bPawns.push([r, f]); }
        if (p.type === 'r') bRooks.push([r, f]);
        if (p.type === 'b') bBishops++;
        if (p.type === 'k') { bKingR = r; bKingF = f; }
      }
    }
  }

  // ── Pawn structure ──
  let pawnScore = 0;

  for (let f = 0; f < 8; f++) {
    // Doubled pawns (-20 per extra)
    if (wPawnFiles[f] > 1) pawnScore -= (wPawnFiles[f] - 1) * 20;
    if (bPawnFiles[f] > 1) pawnScore += (bPawnFiles[f] - 1) * 20;

    // Isolated pawns (-15)
    const wLeft = f > 0 ? wPawnFiles[f - 1] : 0;
    const wRight = f < 7 ? wPawnFiles[f + 1] : 0;
    if (wPawnFiles[f] > 0 && wLeft === 0 && wRight === 0) pawnScore -= 15;

    const bLeft = f > 0 ? bPawnFiles[f - 1] : 0;
    const bRight = f < 7 ? bPawnFiles[f + 1] : 0;
    if (bPawnFiles[f] > 0 && bLeft === 0 && bRight === 0) pawnScore += 15;
  }

  // Passed pawns: white advances toward higher r, black toward lower r
  for (const [r, f] of wPawns) {
    const blocked = bPawns.some(([br, bf]) => br > r && Math.abs(bf - f) <= 1);
    if (!blocked) pawnScore += PASSED_BONUS[r];
  }
  for (const [r, f] of bPawns) {
    const blocked = wPawns.some(([wr, wf]) => wr < r && Math.abs(wf - f) <= 1);
    if (!blocked) pawnScore -= PASSED_BONUS[7 - r];
  }

  // ── King safety: pawn shield ──
  let kingSafetyScore = 0;

  // White king — shield pawns should be one rank ahead (r+1)
  const wShieldR = wKingR + 1;
  if (wShieldR < 8) {
    for (let df = -1; df <= 1; df++) {
      const sf = wKingF + df;
      if (sf >= 0 && sf < 8) {
        const shielded = wPawns.some(([pr, pf]) => pf === sf && pr >= wShieldR && pr <= wShieldR + 1);
        if (!shielded) kingSafetyScore -= 12;
      }
    }
  }

  // Black king — shield pawns should be one rank behind (r-1)
  const bShieldR = bKingR - 1;
  if (bShieldR >= 0) {
    for (let df = -1; df <= 1; df++) {
      const sf = bKingF + df;
      if (sf >= 0 && sf < 8) {
        const shielded = bPawns.some(([pr, pf]) => pf === sf && pr >= bShieldR - 1 && pr <= bShieldR);
        if (!shielded) kingSafetyScore += 12;
      }
    }
  }

  // ── Rook activity + bishop pair ──
  let pieceActivityScore = 0;

  for (const [r, f] of wRooks) {
    if (!wPawnFiles[f] && !bPawnFiles[f]) pieceActivityScore += 20; // open file
    else if (!wPawnFiles[f]) pieceActivityScore += 10;              // semi-open file
    if (r === 6) pieceActivityScore += 25;                          // rook on 7th rank
  }
  for (const [r, f] of bRooks) {
    if (!wPawnFiles[f] && !bPawnFiles[f]) pieceActivityScore -= 20;
    else if (!bPawnFiles[f]) pieceActivityScore -= 10;
    if (r === 1) pieceActivityScore -= 25;                          // rook on 2nd rank
  }

  // Bishop pair bonus — two bishops are a long-term structural advantage
  if (wBishops >= 2) pieceActivityScore += 50;
  if (bBishops >= 2) pieceActivityScore -= 50;

  // King activity in endgame — when material is low, king should centralise
  const nonKingMaterial = Object.values(PIECE_VALUES)
    .filter((_, i) => Object.keys(PIECE_VALUES)[i] !== 'k')
    .reduce((sum, v) => sum + v, 0); // total possible material (approximation for scaling)
  void nonKingMaterial; // unused — using simpler heuristic below
  const pieceCount = wRooks.length + bRooks.length + wBishops + bBishops;
  if (pieceCount <= 4) {
    // Endgame: reward king centrality (distance from centre d4/d5/e4/e5)
    const wKingDist = Math.max(Math.abs(wKingF - 3.5), Math.abs(wKingR - 3.5));
    const bKingDist = Math.max(Math.abs(bKingF - 3.5), Math.abs(bKingR - 3.5));
    pieceActivityScore += Math.round((bKingDist - wKingDist) * 10);
  }

  return material + w.pst * pstScore + w.pawnStructure * (pawnScore + pieceActivityScore) + w.kingSafety * kingSafetyScore;
}

function orderedMoves(chess: Chess) {
  return chess.moves({ verbose: true }).sort((a, b) => {
    const av = a.captured ? (PIECE_VALUES[a.captured] ?? 0) - (PIECE_VALUES[a.piece] ?? 0) / 10 : -1;
    const bv = b.captured ? (PIECE_VALUES[b.captured] ?? 0) - (PIECE_VALUES[b.piece] ?? 0) / 10 : -1;
    return bv - av;
  });
}

// Quiescence search — extends at captures to avoid the horizon effect.
// Prevents the engine from making positional blunders that result in immediate material loss.
function quiesce(
  chess: Chess,
  alpha: number,
  beta: number,
  maximizing: boolean,
  w: EvalWeights = NEUTRAL_WEIGHTS,
  depth = 4,
): number {
  if (chess.isGameOver() || depth === 0) return evaluate(chess, w);
  const standPat = evaluate(chess, w);
  if (maximizing) {
    if (standPat >= beta) return beta;
    alpha = Math.max(alpha, standPat);
  } else {
    if (standPat <= alpha) return alpha;
    beta = Math.min(beta, standPat);
  }
  const caps = chess.moves({ verbose: true })
    .filter(m => m.captured)
    .sort((a, b) => {
      const av = (PIECE_VALUES[a.captured as string] ?? 0) - (PIECE_VALUES[a.piece] ?? 0) / 10;
      const bv = (PIECE_VALUES[b.captured as string] ?? 0) - (PIECE_VALUES[b.piece] ?? 0) / 10;
      return bv - av;
    });
  for (const m of caps) {
    chess.move(m);
    const score = quiesce(chess, alpha, beta, !maximizing, w, depth - 1);
    chess.undo();
    if (maximizing) {
      if (score >= beta) return beta;
      alpha = Math.max(alpha, score);
    } else {
      if (score <= alpha) return alpha;
      beta = Math.min(beta, score);
    }
  }
  return maximizing ? alpha : beta;
}

function minimax(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  w: EvalWeights = NEUTRAL_WEIGHTS,
  qSearch = false,
): number {
  if (chess.isGameOver()) return evaluate(chess, w);
  if (depth === 0) return qSearch ? quiesce(chess, alpha, beta, maximizing, w) : evaluate(chess, w);
  if (maximizing) {
    let best = -Infinity;
    for (const m of orderedMoves(chess)) {
      chess.move(m);
      best = Math.max(best, minimax(chess, depth - 1, alpha, beta, false, w, qSearch));
      chess.undo();
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of orderedMoves(chess)) {
      chess.move(m);
      best = Math.min(best, minimax(chess, depth - 1, alpha, beta, true, w, qSearch));
      chess.undo();
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }
}

export type AIMove = { from: string; to: string; promotion: string };

const normFen = (fen: string) => fen.split(' ').slice(0, 4).join(' ');

export function getAIMove(
  chess: Chess,
  skillLevel: number,
  personality: AIPersonality = 'tactical',
  positionHistory: string[] = [],
): AIMove | null {
  const moves = orderedMoves(chess);
  if (moves.length === 0) return null;

  // Opening book takes priority in early game
  const bookMove = getOpeningMove(chess);
  if (bookMove) return bookMove;

  const aiIsWhite = chess.turn() === 'w';

  if (skillLevel === 1) {
    const m = moves[Math.floor(Math.random() * moves.length)];
    return { from: m.from, to: m.to, promotion: m.promotion ?? 'q' };
  }

  // Depth by skill level; quiescence search enabled for level 3+ to avoid horizon-effect blunders
  const depth = skillLevel <= 2 ? 1 : skillLevel === 3 ? 2 : skillLevel === 4 ? 3 : 4;
  const qSearch = skillLevel >= 3;
  const weights = PERSONALITY_WEIGHTS[personality];

  const scored = moves.map((m) => {
    chess.move(m);
    const score = minimax(chess, depth - 1, -Infinity, Infinity, !aiIsWhite, weights, qSearch);
    chess.undo();
    return { m, score };
  });

  // Anti-repetition: penalise moves that return to already-seen positions
  const seenFens = new Set(positionHistory.map(normFen));
  for (const entry of scored) {
    chess.move(entry.m);
    const fen = normFen(chess.fen());
    if (seenFens.has(fen)) {
      entry.score += aiIsWhite ? -70 : 70;
    }
    chess.undo();
  }

  // Add personality noise so identical positions don't always produce identical choices
  const skillNoise = [0, 90, 55, 30, 12, 0][skillLevel] ?? 0;
  const totalNoise = PERSONALITY_NOISE[personality] + skillNoise;
  for (const entry of scored) {
    entry.score += (Math.random() - 0.5) * 2 * totalNoise;
  }

  scored.sort((a, b) => aiIsWhite ? b.score - a.score : a.score - b.score);

  // Higher skill = smaller candidate pool, but noise already provides variety
  const topK = skillLevel <= 2 ? 4 : skillLevel <= 3 ? 2 : 1;
  const pool = scored.slice(0, Math.min(topK, scored.length));
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  return { from: chosen.m.from, to: chosen.m.to, promotion: chosen.m.promotion ?? 'q' };
}

// ── Analysis ─────────────────────────────────────────────────────────────────

export type MoveQuality = 'best' | 'excellent' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';

export interface PositionAnalysis {
  bestMove: AIMove | null;
  secondBestMove: AIMove | null;
  bestScore: number;
  secondBestScore: number | null;
  playedScore: number | null;
  quality: MoveQuality;
  isBestMove: boolean;
}

export function analyzePosition(
  chess: Chess,
  playedMove: { from: string; to: string } | null,
  depth = 2
): PositionAnalysis {
  const empty: PositionAnalysis = {
    bestMove: null, secondBestMove: null, bestScore: 0,
    secondBestScore: null, playedScore: null, quality: 'best', isBestMove: true,
  };
  if (chess.isGameOver()) return empty;

  const isWhiteTurn = chess.turn() === 'w';
  const moves = orderedMoves(chess);
  if (moves.length === 0) return empty;

  const scored = moves.map((m) => {
    chess.move(m);
    const score = minimax(chess, depth - 1, -Infinity, Infinity, !isWhiteTurn);
    chess.undo();
    return { m, score };
  });

  scored.sort((a, b) => isWhiteTurn ? b.score - a.score : a.score - b.score);
  const best = scored[0];
  const second = scored.length > 1 ? scored[1] : null;
  const bestMove: AIMove = { from: best.m.from, to: best.m.to, promotion: best.m.promotion ?? 'q' };
  const secondBestMove: AIMove | null = second
    ? { from: second.m.from, to: second.m.to, promotion: second.m.promotion ?? 'q' }
    : null;
  const secondBestScore: number | null = second ? second.score : null;

  if (!playedMove) {
    return { bestMove, secondBestMove, bestScore: best.score, secondBestScore, playedScore: null, quality: 'best', isBestMove: false };
  }

  const playedEntry = scored.find(
    (s) => s.m.from === playedMove.from && s.m.to === playedMove.to
  );

  if (!playedEntry) {
    return { bestMove, secondBestMove, bestScore: best.score, secondBestScore, playedScore: null, quality: 'good', isBestMove: false };
  }

  const isBestMove = playedEntry.m.from === best.m.from && playedEntry.m.to === best.m.to;
  const playedScore = playedEntry.score;

  let quality: MoveQuality = 'best';
  if (!isBestMove) {
    const cpLoss = isWhiteTurn ? best.score - playedScore : playedScore - best.score;
    if (cpLoss < 30)       quality = 'excellent';
    else if (cpLoss < 80)  quality = 'good';
    else if (cpLoss < 200) quality = 'inaccuracy';
    else if (cpLoss < 400) quality = 'mistake';
    else                   quality = 'blunder';
  }

  return { bestMove, secondBestMove, bestScore: best.score, secondBestScore, playedScore, quality, isBestMove };
}

export const QUALITY_LABEL: Record<MoveQuality, string> = {
  best: '!!', excellent: '!', good: '', inaccuracy: '?!', mistake: '?', blunder: '??',
};

export const QUALITY_COLOR: Record<MoveQuality, string> = {
  best: '#f59e0b', excellent: '#22c55e', good: '#94a3b8',
  inaccuracy: '#eab308', mistake: '#f97316', blunder: '#ef4444',
};

export const SKILL_LABELS: Record<number, string> = {
  1: 'Beginner', 2: 'Easy', 3: 'Intermediate', 4: 'Hard', 5: 'Expert',
};

export const SKILL_COLORS: Record<number, string> = {
  1: '#22c55e', 2: '#84cc16', 3: '#f59e0b', 4: '#ef4444', 5: '#a855f7',
};

const PIECE_NAMES: Record<string, string> = {
  p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king',
};

export function explainMove(chess: Chess, move: AIMove): string {
  const piece = chess.get(move.from as never);
  if (!piece) return 'Engine recommended move.';

  if (piece.type === 'k' && Math.abs(move.from.charCodeAt(0) - move.to.charCodeAt(0)) === 2) {
    return 'Castling keeps the king safe and activates the rook — a key strategic priority.';
  }

  const tmp = new Chess(chess.fen());
  const m = tmp.move({ from: move.from, to: move.to, promotion: move.promotion ?? 'q' });
  if (!m) return 'Engine recommended move.';

  if (tmp.isCheckmate()) return 'Delivers checkmate — the game ends immediately!';

  const reasons: string[] = [];

  if (m.captured) {
    const capturedName = PIECE_NAMES[m.captured] ?? 'piece';
    const moverName   = PIECE_NAMES[piece.type] ?? 'piece';
    const gain = (PIECE_VALUES[m.captured] ?? 0) - (PIECE_VALUES[piece.type] ?? 0);
    if (gain > 200)       reasons.push(`wins the ${capturedName} for free — a free material gain`);
    else if (gain > 0)    reasons.push(`captures the ${capturedName} and wins material (${gain > 0 ? '+' : ''}${(gain / 100).toFixed(1)} pawns)`);
    else if (gain === 0)  reasons.push(`trades the ${moverName} for the ${capturedName}, simplifying the position`);
    else                  reasons.push(`captures the ${capturedName} — the tactical compensation outweighs the exchange`);
  }

  if (tmp.isCheck()) reasons.push('puts the king in check, forcing a response and gaining tempo');

  if (m.flags.includes('p')) return 'Promotes the pawn to a queen, massively increasing attacking power.';

  const center = ['d4', 'd5', 'e4', 'e5'];
  if (center.includes(move.to)) reasons.push(`occupies the central square ${move.to}, fighting for board control`);

  const startW: Record<string, string[]> = { n: ['b1','g1'], b: ['c1','f1'] };
  const startB: Record<string, string[]> = { n: ['b8','g8'], b: ['c8','f8'] };
  const startSquares = piece.color === 'w' ? startW[piece.type] : startB[piece.type];
  if (startSquares?.includes(move.from)) reasons.push('develops a piece from its starting square, increasing activity');

  if (piece.type === 'p') {
    const toRank = parseInt(move.to[1]);
    if (piece.color === 'w' && toRank >= 7) reasons.push('advances the pawn to the 7th rank — one step from promotion');
    if (piece.color === 'b' && toRank <= 2) reasons.push('advances the pawn to the 2nd rank — one step from promotion');
  }

  const targets = tmp.moves({ square: move.to as never, verbose: true }) as { to: string }[];
  const attacked = targets.filter((t) => {
    const p = tmp.get(t.to as never);
    return p && p.color !== piece.color && (PIECE_VALUES[p.type] ?? 0) >= 300;
  });
  if (attacked.length >= 2) reasons.push(`forks ${attacked.length} enemy pieces — at least one must be lost`);

  if (reasons.length === 0) {
    const pstGain = pstVal({ type: piece.type, color: piece.color }, move.to) - pstVal({ type: piece.type, color: piece.color }, move.from);
    if (pstGain > 10) reasons.push('moves the piece to a more active and well-placed square');
    else reasons.push('improves overall piece coordination and keeps the position solid');
  }

  const [first, ...rest] = reasons;
  const sentence = first.charAt(0).toUpperCase() + first.slice(1);
  return rest.length > 0 ? `${sentence}, and ${rest.join(', ')}.` : `${sentence}.`;
}

// ── Accuracy ──────────────────────────────────────────────────────────────────

export function phaseFromHalfMove(halfMoveIndex: number): GamePhase {
  const fullMove = Math.floor(halfMoveIndex / 2) + 1;
  if (fullMove <= 10) return 'opening';
  if (fullMove <= 30) return 'middlegame';
  return 'endgame';
}

export function categorizeMistake(
  chess: Chess,
  playedMove: { from: string; to: string },
  bestMove: { from: string; to: string },
  halfMoveIndex: number,
): MistakeType {
  const fullMove = Math.floor(halfMoveIndex / 2) + 1;

  try {
    const bestTmp = new Chess(chess.fen());
    const bestM = bestTmp.move({ from: bestMove.from, to: bestMove.to, promotion: 'q' });
    if (bestTmp.isCheckmate()) return 'missed_mate';
    if (bestM?.captured || bestTmp.isCheck()) return 'missed_tactic';
  } catch {}

  try {
    const playedTmp = new Chess(chess.fen());
    playedTmp.move({ from: playedMove.from, to: playedMove.to, promotion: 'q' });
    const caps = playedTmp.moves({ verbose: true }).filter(m => m.captured);
    for (const cap of caps) {
      const gain = (PIECE_VALUES[cap.captured as string] ?? 0) - (PIECE_VALUES[cap.piece] ?? 0);
      if (gain > 0) return 'hung_piece';
    }
  } catch {}

  if (fullMove <= 10) return 'opening_mistake';
  if (fullMove >= 31) return 'endgame_mistake';
  return 'positional';
}

// Returns 0–100 game accuracy for one player using a winrate-based formula
// (similar to Chess.com: 103.1668 * exp(-0.04354 * avgCpLoss) - 3.1669).
export function calculateAccuracy(
  analysisResults: PositionAnalysis[],
  movesColors: ('w' | 'b')[],
  playerColor: 'w' | 'b',
): number | null {
  let totalCpLoss = 0;
  let count = 0;
  for (let i = 0; i < analysisResults.length; i++) {
    const r = analysisResults[i];
    if (movesColors[i] !== playerColor || r.playedScore === null) continue;
    const cpLoss = playerColor === 'w'
      ? Math.max(0, r.bestScore - r.playedScore)
      : Math.max(0, r.playedScore - r.bestScore);
    totalCpLoss += cpLoss;
    count++;
  }
  if (count === 0) return null;
  const avgCpLoss = totalCpLoss / count;
  const raw = 103.1668 * Math.exp(-0.04354 * avgCpLoss) - 3.1669;
  return Math.max(0, Math.min(100, Math.round(raw)));
}
