import { Chess } from 'chess.js';

const PIECE_VALUES: Record<string, number> = {
  p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000,
};

// PST tables: index = rank*8+file where rank 0=rank1, file 0=fileA (a1=0, h8=63)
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

function evaluate(chess: Chess): number {
  if (chess.isCheckmate()) return chess.turn() === 'w' ? -99999 : 99999;
  if (chess.isDraw() || chess.isStalemate()) return 0;
  let score = 0;
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[r][f];
      if (!p) continue;
      const sq = String.fromCharCode(97 + f) + (r + 1);
      const val = (PIECE_VALUES[p.type] ?? 0) + pstVal(p, sq);
      score += p.color === 'w' ? val : -val;
    }
  }
  return score;
}

function orderedMoves(chess: Chess) {
  return chess.moves({ verbose: true }).sort((a, b) => {
    const av = a.captured ? (PIECE_VALUES[a.captured] ?? 0) - (PIECE_VALUES[a.piece] ?? 0) / 10 : -1;
    const bv = b.captured ? (PIECE_VALUES[b.captured] ?? 0) - (PIECE_VALUES[b.piece] ?? 0) / 10 : -1;
    return bv - av;
  });
}

function minimax(chess: Chess, depth: number, alpha: number, beta: number, maximizing: boolean): number {
  if (depth === 0 || chess.isGameOver()) return evaluate(chess);
  if (maximizing) {
    let best = -Infinity;
    for (const m of orderedMoves(chess)) {
      chess.move(m);
      best = Math.max(best, minimax(chess, depth - 1, alpha, beta, false));
      chess.undo();
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of orderedMoves(chess)) {
      chess.move(m);
      best = Math.min(best, minimax(chess, depth - 1, alpha, beta, true));
      chess.undo();
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }
}

export type AIMove = { from: string; to: string; promotion: string };

export function getAIMove(chess: Chess, skillLevel: number): AIMove | null {
  const moves = orderedMoves(chess);
  if (moves.length === 0) return null;
  const aiIsWhite = chess.turn() === 'w';

  if (skillLevel === 1) {
    const m = moves[Math.floor(Math.random() * moves.length)];
    return { from: m.from, to: m.to, promotion: m.promotion ?? 'q' };
  }

  const depth = skillLevel <= 2 ? 1 : skillLevel <= 3 ? 2 : 3;
  const topK = skillLevel <= 2 ? 5 : skillLevel <= 3 ? 3 : 1;

  const scored = moves.map((m) => {
    chess.move(m);
    const score = minimax(chess, depth - 1, -Infinity, Infinity, !aiIsWhite);
    chess.undo();
    return { m, score };
  });

  scored.sort((a, b) => aiIsWhite ? b.score - a.score : a.score - b.score);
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

// Analyze a position: find best move and rate the played move against it.
// playedMove is the move actually made from this position (null if last position).
export function analyzePosition(
  chess: Chess,
  playedMove: { from: string; to: string } | null,
  depth = 2
): PositionAnalysis {
  const empty: PositionAnalysis = { bestMove: null, secondBestMove: null, bestScore: 0, secondBestScore: null, playedScore: null, quality: 'best', isBestMove: true };
  if (chess.isGameOver()) return empty;

  const isWhiteTurn = chess.turn() === 'w';
  const moves = orderedMoves(chess);
  if (moves.length === 0) return empty;

  // Score every legal move
  const scored = moves.map((m) => {
    chess.move(m);
    const score = minimax(chess, depth - 1, -Infinity, Infinity, !isWhiteTurn);
    chess.undo();
    return { m, score };
  });

  // Sort so the best move comes first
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

  // Find score of the played move in our already-scored list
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
    // Centipawn loss: how much worse the played move is from the current player's perspective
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

// Generate a human-readable explanation for why a move is recommended.
export function explainMove(chess: Chess, move: AIMove): string {
  const piece = chess.get(move.from as never);
  if (!piece) return 'Engine recommended move.';

  // Castling: king slides two files
  if (piece.type === 'k' && Math.abs(move.from.charCodeAt(0) - move.to.charCodeAt(0)) === 2) {
    return 'Castling keeps the king safe and activates the rook — a key strategic priority.';
  }

  const tmp = new Chess(chess.fen());
  const m = tmp.move({ from: move.from, to: move.to, promotion: move.promotion ?? 'q' });
  if (!m) return 'Engine recommended move.';

  if (tmp.isCheckmate()) return 'Delivers checkmate — the game ends immediately!';

  const reasons: string[] = [];

  // Capture with material gain analysis
  if (m.captured) {
    const capturedName = PIECE_NAMES[m.captured] ?? 'piece';
    const moverName   = PIECE_NAMES[piece.type] ?? 'piece';
    const gain = (PIECE_VALUES[m.captured] ?? 0) - (PIECE_VALUES[piece.type] ?? 0);
    if (gain > 200)       reasons.push(`wins the ${capturedName} for free — a free material gain`);
    else if (gain > 0)    reasons.push(`captures the ${capturedName} and wins material (${gain > 0 ? '+' : ''}${(gain / 100).toFixed(1)} pawns)`);
    else if (gain === 0)  reasons.push(`trades the ${moverName} for the ${capturedName}, simplifying the position`);
    else                  reasons.push(`captures the ${capturedName} — the tactical compensation outweighs the exchange`);
  }

  // Check / checkmate threat
  if (tmp.isCheck()) reasons.push('puts the king in check, forcing a response and gaining tempo');

  // Promotion
  if (m.flags.includes('p')) return 'Promotes the pawn to a queen, massively increasing attacking power.';

  // Center control
  const center = ['d4', 'd5', 'e4', 'e5'];
  if (center.includes(move.to)) reasons.push(`occupies the central square ${move.to}, fighting for board control`);

  // Piece development from starting square
  const startW: Record<string, string[]> = { n: ['b1','g1'], b: ['c1','f1'] };
  const startB: Record<string, string[]> = { n: ['b8','g8'], b: ['c8','f8'] };
  const startSquares = piece.color === 'w' ? startW[piece.type] : startB[piece.type];
  if (startSquares?.includes(move.from)) reasons.push('develops a piece from its starting square, increasing activity');

  // Pawn push toward promotion
  if (piece.type === 'p') {
    const toRank = parseInt(move.to[1]);
    if (piece.color === 'w' && toRank >= 7) reasons.push('advances the pawn to the 7th rank — one step from promotion');
    if (piece.color === 'b' && toRank <= 2) reasons.push('advances the pawn to the 2nd rank — one step from promotion');
  }

  // Fork detection: does the moved piece now attack two or more valuable enemy pieces?
  const targets = tmp.moves({ square: move.to as never, verbose: true }) as { to: string }[];
  const attacked = targets.filter((t) => {
    const p = tmp.get(t.to as never);
    return p && p.color !== piece.color && (PIECE_VALUES[p.type] ?? 0) >= 300;
  });
  if (attacked.length >= 2) reasons.push(`forks ${attacked.length} enemy pieces — at least one must be lost`);

  // Generic fallback based on evaluation
  if (reasons.length === 0) {
    const pstGain = pstVal({ type: piece.type, color: piece.color }, move.to) - pstVal({ type: piece.type, color: piece.color }, move.from);
    if (pstGain > 10) reasons.push('moves the piece to a more active and well-placed square');
    else reasons.push('improves overall piece coordination and keeps the position solid');
  }

  const [first, ...rest] = reasons;
  const sentence = first.charAt(0).toUpperCase() + first.slice(1);
  return rest.length > 0 ? `${sentence}, and ${rest.join(', ')}.` : `${sentence}.`;
}
