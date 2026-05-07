import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Chessboard } from 'react-chessboard';
import type { Arrow } from 'react-chessboard/dist/chessboard/types';
import { Chess } from 'chess.js';
import { GameTrainerStats, MistakeRecord, GameRecord } from '../types';
import {
  getAIMove, analyzePosition, explainMove, SKILL_LABELS, SKILL_COLORS,
  QUALITY_LABEL, QUALITY_COLOR, PositionAnalysis, MoveQuality, calculateAccuracy,
  AIPersonality, getRandomPersonality, PERSONALITY_NAMES, PERSONALITY_DESCRIPTIONS, PERSONALITY_COLORS,
  categorizeMistake, phaseFromHalfMove,
} from '../utils/chessAI';
import { loadGameStats, saveGameStats, saveGameRecord } from '../utils/storage';

type GameStatus = 'setup' | 'playing' | 'ended' | 'review' | 'drill';
type GameResult = 'win' | 'loss' | 'draw';
type DrillPhase = 'attempt' | 'correct' | 'wrong' | 'revealed' | 'done';

interface MoveRecord {
  from: string;
  to: string;
  san: string;
  color: 'w' | 'b';
  captured?: string;
}

interface DrillPosition {
  fen: string;
  bestMove: { from: string; to: string; promotion: string };
  playerPlayed: string;
  moveNum: number;
  quality: MoveQuality;
}

export default function FullGameTrainer() {
  const [gameStats, setGameStats] = useState<GameTrainerStats>(() => loadGameStats());
  const [adaptiveMode, setAdaptiveMode] = useState(true);
  const [manualLevel, setManualLevel] = useState(2);
  const [playerColor, setPlayerColor] = useState<'w' | 'b'>('w');
  const [personality, setPersonality] = useState<AIPersonality>(() => getRandomPersonality());

  // Accuracy + drill
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [drillPositions, setDrillPositions] = useState<DrillPosition[]>([]);
  const [drillIndex, setDrillIndex] = useState(0);
  const [drillPhase, setDrillPhase] = useState<DrillPhase>('attempt');
  const [drillBoardFen, setDrillBoardFen] = useState('');
  const [drillAttemptMove, setDrillAttemptMove] = useState<{ from: string; to: string } | null>(null);
  const [drillSolvedCount, setDrillSolvedCount] = useState(0);
  const [drillResults, setDrillResults] = useState<('solved' | 'revealed' | null)[]>([]);
  const [drillSelectedSquare, setDrillSelectedSquare] = useState<string | null>(null);
  const [drillOptionSquares, setDrillOptionSquares] = useState<Record<string, object>>({});

  const [game, setGame] = useState<Chess>(() => new Chess());
  const [gameStatus, setGameStatus] = useState<GameStatus>('setup');
  const [result, setResult] = useState<GameResult | null>(null);
  const [resultMessage, setResultMessage] = useState('');
  const [levelChangeMsg, setLevelChangeMsg] = useState('');
  const [isAIThinking, setIsAIThinking] = useState(false);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [optionSquares, setOptionSquares] = useState<Record<string, object>>({});
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [boardFlipped, setBoardFlipped] = useState(false);

  // Trainer mode
  const [trainerMode, setTrainerMode] = useState(false);
  const [trainerHint, setTrainerHint] = useState<PositionAnalysis | null>(null);
  const [isComputingHint, setIsComputingHint] = useState(false);
  const [showHintArrows, setShowHintArrows] = useState(true);

  // Full game history — populated during play, used in review
  const [gamePositions, setGamePositions] = useState<string[]>([]);  // FEN after each move; [0] = start
  const [gameMoves, setGameMoves] = useState<MoveRecord[]>([]);      // one per position transition

  // Review / analysis state
  const [reviewIndex, setReviewIndex] = useState(0);  // which position we're viewing
  const [analysisResults, setAnalysisResults] = useState<PositionAnalysis[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeProgress, setAnalyzeProgress] = useState(0);
  const [gameMistakeRecords, setGameMistakeRecords] = useState<MistakeRecord[]>([]);

  // Live evaluation bar
  const [liveEval, setLiveEval] = useState<number | null>(null);

  const isThinkingRef = useRef(false);
  const moveListRef = useRef<HTMLDivElement>(null);
  const reviewListRef = useRef<HTMLDivElement>(null);

  const aiColor = playerColor === 'w' ? 'b' : 'w';
  const effectiveLevel = adaptiveMode ? gameStats.skillLevel : manualLevel;
  const levelColor = SKILL_COLORS[effectiveLevel];

  // Auto-scroll move list during play
  useEffect(() => {
    if (moveListRef.current) moveListRef.current.scrollTop = moveListRef.current.scrollHeight;
  }, [gameMoves]);

  // Auto-scroll to current move in review
  useEffect(() => {
    if (reviewListRef.current && gameStatus === 'review') {
      const active = reviewListRef.current.querySelector('.review-move-item.active');
      active?.scrollIntoView({ block: 'nearest' });
    }
  }, [reviewIndex, gameStatus]);

  // Compute trainer hint whenever it's the player's turn
  useEffect(() => {
    if (!trainerMode || gameStatus !== 'playing' || game.turn() !== playerColor || isAIThinking) {
      setTrainerHint(null);
      return;
    }
    setIsComputingHint(true);
    const t = setTimeout(() => {
      const hint = analyzePosition(new Chess(game.fen()), null, 2);
      setTrainerHint(hint);
      setIsComputingHint(false);
    }, 60);
    return () => { clearTimeout(t); };
  }, [game, trainerMode, gameStatus, playerColor, isAIThinking]);

  // Compute live eval during play (depth 1 = fast, ~30ms)
  useEffect(() => {
    if (gameStatus !== 'playing' && gameStatus !== 'ended') { setLiveEval(null); return; }
    const chess = new Chess(game.fen());
    if (chess.isCheckmate()) { setLiveEval(chess.turn() === 'w' ? -9999 : 9999); return; }
    if (chess.isDraw() || chess.isStalemate()) { setLiveEval(0); return; }
    const t = setTimeout(() => {
      const a = analyzePosition(new Chess(game.fen()), null, 1);
      setLiveEval(a.bestScore);
    }, 80);
    return () => clearTimeout(t);
  }, [game, gameStatus]);

  const endGame = useCallback((outcome: GameResult, reason?: string) => {
    setGameStatus('ended');
    setResult(outcome);
    const drawMsg = reason ? `Draw — ${reason}.` : "It's a draw.";
    setResultMessage({ win: 'You win! Well played.', loss: 'The AI wins this time.', draw: drawMsg }[outcome]);
    setTrainerHint(null);

    if (trainerMode) {
      // Trainer games don't affect records or difficulty
      setLevelChangeMsg('Training game — result not counted.');
      return;
    }

    setGameStats((prev) => {
      const newLevel =
        outcome === 'win' ? Math.min(5, prev.skillLevel + 1) :
        outcome === 'loss' ? Math.max(1, prev.skillLevel - 1) : prev.skillLevel;

      if (adaptiveMode && newLevel !== prev.skillLevel) {
        setLevelChangeMsg(outcome === 'win'
          ? `Level up! Now facing ${SKILL_LABELS[newLevel]}`
          : `Adjusted to ${SKILL_LABELS[newLevel]}`);
      } else {
        setLevelChangeMsg('');
      }

      const updated: GameTrainerStats = {
        skillLevel: adaptiveMode ? newLevel : prev.skillLevel,
        wins: prev.wins + (outcome === 'win' ? 1 : 0),
        losses: prev.losses + (outcome === 'loss' ? 1 : 0),
        draws: prev.draws + (outcome === 'draw' ? 1 : 0),
      };
      saveGameStats(updated);
      return updated;
    });
  }, [adaptiveMode, trainerMode]);

  // Returns a human-readable draw reason for a position.
  const drawReason = (chess: Chess): string => {
    if (chess.isThreefoldRepetition()) return 'threefold repetition';
    if (chess.isDrawByFiftyMoves()) return '50-move rule';
    if (chess.isStalemate()) return 'stalemate';
    return 'insufficient material';
  };

  // AI move trigger
  useEffect(() => {
    if (gameStatus !== 'playing') return;
    if (game.turn() !== aiColor) return;
    if (isThinkingRef.current) return;

    // If the position is already game-over before the AI moves (can happen due to
    // React state-batching delivering `game` one tick before `gameStatus`), resolve
    // it here rather than silently freezing.
    if (game.isGameOver() || game.isThreefoldRepetition()) {
      if (game.isCheckmate()) endGame('win');
      else endGame('draw', drawReason(game));
      return;
    }

    isThinkingRef.current = true;
    setIsAIThinking(true);

    const timer = setTimeout(() => {
      if (game.isGameOver() || game.isThreefoldRepetition()) {
        if (game.isCheckmate()) endGame('win');
        else endGame('draw', drawReason(game));
        isThinkingRef.current = false;
        setIsAIThinking(false);
        return;
      }
      const aiMove = getAIMove(game, effectiveLevel, personality, gamePositions);
      if (aiMove) {
        const next = new Chess(game.fen());
        const m = next.move({ from: aiMove.from, to: aiMove.to, promotion: aiMove.promotion });
        if (m) {
          const record: MoveRecord = { from: m.from, to: m.to, san: m.san, color: m.color as 'w' | 'b', captured: m.captured };
          setGamePositions((prev) => [...prev, next.fen()]);
          setGameMoves((prev) => [...prev, record]);
          setGame(next);
          setLastMove({ from: m.from, to: m.to });
          if (next.isCheckmate()) endGame('loss');
          else if (next.isThreefoldRepetition()) endGame('draw', 'threefold repetition');
          else if (next.isStalemate()) endGame('draw', 'stalemate');
          else if (next.isDrawByFiftyMoves()) endGame('draw', '50-move rule');
          else if (next.isDraw()) endGame('draw', drawReason(next));
        }
      }
      isThinkingRef.current = false;
      setIsAIThinking(false);
    }, 350 + Math.random() * 350);

    return () => { clearTimeout(timer); isThinkingRef.current = false; setIsAIThinking(false); };
  }, [game, gameStatus, aiColor, effectiveLevel, personality, gamePositions, endGame]);

  const startGame = (color: 'w' | 'b' | 'random') => {
    const chosen: 'w' | 'b' = color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color;
    const startFen = new Chess().fen();
    setPersonality(getRandomPersonality());
    setPlayerColor(chosen);
    setBoardFlipped(chosen === 'b');
    setGame(new Chess());
    setGameStatus('playing');
    setResult(null);
    setResultMessage('');
    setLevelChangeMsg('');
    setGamePositions([startFen]);
    setGameMoves([]);
    setAnalysisResults([]);
    setLastMove(null);
    setOptionSquares({});
    setSelectedSquare(null);
    setTrainerHint(null);
    setIsComputingHint(false);
    isThinkingRef.current = false;
  };

  const startReview = useCallback(() => {
    setGameStatus('review');
    setReviewIndex(0);
    setIsAnalyzing(true);
    setAnalyzeProgress(0);
    setAnalysisResults([]);
    setAccuracy(null);
    setDrillPositions([]);
    setGameMistakeRecords([]);

    setTimeout(() => {
      const results: PositionAnalysis[] = [];
      for (let i = 0; i < gameMoves.length; i++) {
        const chess = new Chess(gamePositions[i]);
        const played = gameMoves[i];
        results.push(analyzePosition(chess, { from: played.from, to: played.to }, 2));
        setAnalyzeProgress(i + 1);
      }
      setAnalysisResults(results);

      const movesColors = gameMoves.map(m => m.color);
      const gameAccuracy = calculateAccuracy(results, movesColors, playerColor);
      setAccuracy(gameAccuracy);

      // Phase accuracy helpers
      const phaseAccuracy = (['opening', 'middlegame', 'endgame'] as const).reduce((acc, phase) => {
        const phaseResults = results.filter((_, i) => phaseFromHalfMove(i) === phase);
        const phaseColors = movesColors.filter((_, i) => phaseFromHalfMove(i) === phase);
        acc[phase] = calculateAccuracy(phaseResults, phaseColors, playerColor);
        return acc;
      }, {} as { opening: number | null; middlegame: number | null; endgame: number | null });

      // Mistake records with weakness categorization
      const mistakeRecords: MistakeRecord[] = [];
      const drills: DrillPosition[] = [];

      for (let i = 0; i < gameMoves.length; i++) {
        const move = gameMoves[i];
        const r = results[i];
        const isPlayerMove = move.color === playerColor;

        if (isPlayerMove && r.bestMove &&
            (r.quality === 'inaccuracy' || r.quality === 'mistake' || r.quality === 'blunder')) {
          mistakeRecords.push({
            type: categorizeMistake(new Chess(gamePositions[i]), { from: move.from, to: move.to }, r.bestMove, i),
            severity: r.quality as 'blunder' | 'mistake' | 'inaccuracy',
            phase: phaseFromHalfMove(i),
            moveNumber: Math.floor(i / 2) + 1,
          });
        }

        if (isPlayerMove && (r.quality === 'mistake' || r.quality === 'blunder') && r.bestMove) {
          drills.push({
            fen: gamePositions[i],
            bestMove: r.bestMove,
            playerPlayed: move.san,
            moveNum: Math.floor(i / 2) + 1,
            quality: r.quality,
          });
        }
      }

      setGameMistakeRecords(mistakeRecords);
      setDrillPositions(drills);

      // Persist game record (skip trainer mode games)
      if (!trainerMode && result) {
        const record: GameRecord = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          date: Date.now(),
          result,
          playerColor,
          accuracy: gameAccuracy,
          totalMoves: gameMoves.length,
          mistakes: mistakeRecords,
          phaseAccuracy,
        };
        saveGameRecord(record);
      }

      setIsAnalyzing(false);
    }, 60);
  }, [gamePositions, gameMoves, playerColor, trainerMode, result]);

  // ── Drill functions ───────────────────────────────────────────────────────
  const startDrill = () => {
    if (drillPositions.length === 0) return;
    setGameStatus('drill');
    setDrillIndex(0);
    setDrillPhase('attempt');
    setDrillBoardFen(drillPositions[0].fen);
    setDrillAttemptMove(null);
    setDrillSolvedCount(0);
    setDrillResults(new Array(drillPositions.length).fill(null));
    setDrillSelectedSquare(null);
    setDrillOptionSquares({});
  };

  const advanceDrill = (fromIndex: number) => {
    const next = fromIndex + 1;
    if (next >= drillPositions.length) {
      setDrillPhase('done');
      return;
    }
    setDrillIndex(next);
    setDrillBoardFen(drillPositions[next].fen);
    setDrillPhase('attempt');
    setDrillAttemptMove(null);
    setDrillSelectedSquare(null);
    setDrillOptionSquares({});
  };

  const retryDrill = () => {
    const drill = drillPositions[drillIndex];
    if (!drill) return;
    setDrillBoardFen(drill.fen);
    setDrillAttemptMove(null);
    setDrillSelectedSquare(null);
    setDrillOptionSquares({});
    setDrillPhase('attempt');
  };

  const showDrillAnswer = () => {
    const drill = drillPositions[drillIndex];
    if (!drill) return;
    setDrillBoardFen(drill.fen);
    setDrillAttemptMove(null);
    setDrillSelectedSquare(null);
    setDrillOptionSquares({});
    setDrillResults(prev => {
      const n = [...prev];
      if (!n[drillIndex]) n[drillIndex] = 'revealed';
      return n;
    });
    setDrillPhase('revealed');
  };

  const handleDrillMove = (from: string, to: string) => {
    const drill = drillPositions[drillIndex];
    if (!drill || drillPhase !== 'attempt') return;

    const tmp = new Chess(drill.fen);
    const m = tmp.move({ from, to, promotion: 'q' });
    if (!m) {
      const piece = new Chess(drill.fen).get(to as never);
      const turn = new Chess(drill.fen).turn();
      if (piece && piece.color === turn) {
        setDrillSelectedSquare(to);
        setDrillOptionSquares(getHighlightSquares(to, new Chess(drill.fen)));
      } else {
        setDrillSelectedSquare(null);
        setDrillOptionSquares({});
      }
      return;
    }

    const result = analyzePosition(new Chess(drill.fen), { from, to }, 2);
    const isCorrect = result.quality === 'best' || result.quality === 'excellent' || result.quality === 'good';

    setDrillBoardFen(tmp.fen());
    setDrillAttemptMove({ from, to });
    setDrillOptionSquares({});
    setDrillSelectedSquare(null);

    if (isCorrect) {
      setDrillSolvedCount(c => c + 1);
      setDrillResults(prev => { const n = [...prev]; n[drillIndex] = 'solved'; return n; });
      setDrillPhase('correct');
    } else {
      setDrillPhase('wrong');
    }
  };

  const handleDrillSquareClick = (square: string) => {
    if (drillPhase !== 'attempt') return;
    const drill = drillPositions[drillIndex];
    if (!drill) return;
    const drillChess = new Chess(drill.fen);

    if (drillSelectedSquare === square) { setDrillSelectedSquare(null); setDrillOptionSquares({}); return; }
    if (drillSelectedSquare) { handleDrillMove(drillSelectedSquare, square); return; }

    const piece = drillChess.get(square as never);
    if (piece && piece.color === drillChess.turn()) {
      setDrillSelectedSquare(square);
      setDrillOptionSquares(getHighlightSquares(square, drillChess));
    }
  };

  const onDrillPieceDrop = (from: string, to: string) => {
    if (drillPhase !== 'attempt') return false;
    handleDrillMove(from, to);
    return true;
  };

  const getDrillArrows = (): Arrow[] => {
    if (!drillPositions.length || drillIndex >= drillPositions.length) return [];
    const drill = drillPositions[drillIndex];
    if (drillPhase === 'correct' && drillAttemptMove) {
      return [[drillAttemptMove.from, drillAttemptMove.to, 'rgba(34,197,94,0.9)'] as Arrow];
    }
    if (drillPhase === 'revealed' && drill.bestMove) {
      return [[drill.bestMove.from, drill.bestMove.to, 'rgba(34,197,94,0.9)'] as Arrow];
    }
    return [];
  };

  const accuracyColor = (acc: number) =>
    acc >= 80 ? '#22c55e' : acc >= 65 ? '#84cc16' : acc >= 50 ? '#f59e0b' : '#ef4444';

  // ── Captured pieces helpers ───────────────────────────────────────────────
  const PIECE_GLYPHS: Record<string, Record<'w' | 'b', string>> = {
    p: { w: '♙', b: '♟' }, n: { w: '♘', b: '♞' },
    b: { w: '♗', b: '♝' }, r: { w: '♖', b: '♜' }, q: { w: '♕', b: '♛' },
  };
  const CAPTURE_ORDER = ['q', 'r', 'b', 'n', 'p'];
  const MATERIAL_VAL: Record<string, number> = { q: 9, r: 5, b: 3, n: 3, p: 1 };

  const getCaptureStats = (moves: MoveRecord[]) => {
    const byPlayer: string[] = [];
    const byAI: string[] = [];
    for (const m of moves) {
      if (!m.captured) continue;
      if (m.color === playerColor) byPlayer.push(m.captured);
      else byAI.push(m.captured);
    }
    const pScore = byPlayer.reduce((s, p) => s + (MATERIAL_VAL[p] ?? 0), 0);
    const aScore = byAI.reduce((s, p) => s + (MATERIAL_VAL[p] ?? 0), 0);
    return { byPlayer, byAI, playerAdv: pScore - aScore };
  };

  const renderCapturedBar = (pieces: string[], pieceColor: 'w' | 'b', adv: number) => (
    <div style={{ display: 'flex', alignItems: 'center', minHeight: '1.5rem', padding: '0.15rem 0.4rem', gap: '0.15rem', flexWrap: 'wrap' }}>
      {CAPTURE_ORDER.flatMap(type => {
        const count = pieces.filter(p => p === type).length;
        return Array.from({ length: count }, (_, i) => (
          <span key={`${type}-${i}`} style={{ fontSize: '0.95rem', lineHeight: 1, opacity: pieceColor === 'b' ? 0.75 : 0.9 }}>
            {PIECE_GLYPHS[type]?.[pieceColor]}
          </span>
        ));
      })}
      {adv > 0 && <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#94a3b8', marginLeft: '0.2rem' }}>+{adv}</span>}
    </div>
  );

  // ── Eval bar ─────────────────────────────────────────────────────────────────
  const renderEvalBar = (score: number | null) => {
    const resolved = score ?? 0;
    const isMate = Math.abs(resolved) > 9000;
    const whitePct = isMate
      ? (resolved > 0 ? 100 : 0)
      : Math.max(2, Math.min(98, 50 + 50 * Math.tanh(resolved / 600)));
    const label = isMate
      ? (resolved > 0 ? 'M' : '-M')
      : (resolved >= 0 ? '+' : '') + (resolved / 100).toFixed(1);
    const labelOnWhite = whitePct > 50;

    return (
      <div style={{
        display: 'flex', flexDirection: 'column',
        width: '18px', height: '480px',
        border: '1px solid rgba(255,255,255,0.08)', borderRadius: '4px',
        overflow: 'hidden', cursor: 'default', flexShrink: 0,
      }}
        title={label}
      >
        {/* Black section (top) */}
        <div style={{
          background: '#1a1d27',
          flex: `${100 - whitePct} 0 0`,
          width: '100%',
          transition: 'flex 0.4s ease',
          display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
          paddingTop: '3px',
        }}>
          {!labelOnWhite && (
            <span style={{ fontSize: '0.5rem', fontWeight: 800, color: '#94a3b8', writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>
              {label}
            </span>
          )}
        </div>
        {/* White section (bottom) */}
        <div style={{
          background: '#e2e8f0',
          flex: `${whitePct} 0 0`,
          width: '100%',
          transition: 'flex 0.4s ease',
          display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
          paddingBottom: '3px',
        }}>
          {labelOnWhite && (
            <span style={{ fontSize: '0.5rem', fontWeight: 800, color: '#374151', writingMode: 'vertical-rl' }}>
              {label}
            </span>
          )}
        </div>
      </div>
    );
  };

  // Helpers for player interaction
  const getHighlightSquares = (square: string, chess: Chess): Record<string, object> => {
    const moves = chess.moves({ square: square as never, verbose: true });
    const h: Record<string, object> = {};
    moves.forEach((m: { to: string }) => {
      h[m.to] = {
        background: chess.get(m.to as never)
          ? 'radial-gradient(circle, rgba(220,50,50,0.6) 60%, transparent 60%)'
          : 'radial-gradient(circle, rgba(100,200,100,0.5) 35%, transparent 35%)',
        borderRadius: '50%',
      };
    });
    if (moves.length > 0) h[square] = { background: 'rgba(255,255,100,0.5)' };
    return h;
  };

  const handleSquareClick = (square: string) => {
    if (gameStatus !== 'playing' || isAIThinking || game.turn() !== playerColor) return;
    if (selectedSquare === square) { setSelectedSquare(null); setOptionSquares({}); return; }
    if (selectedSquare) { tryPlayerMove(selectedSquare, square); return; }
    const piece = game.get(square as never);
    if (piece && piece.color === playerColor) {
      setSelectedSquare(square);
      setOptionSquares(getHighlightSquares(square, game));
    }
  };

  const tryPlayerMove = (from: string, to: string) => {
    if (game.isGameOver() || game.isThreefoldRepetition()) {
      endGame('draw', drawReason(game));
      return;
    }
    const next = new Chess(game.fen());
    const m = next.move({ from, to, promotion: 'q' });
    if (!m) {
      const piece = game.get(to as never);
      if (piece && piece.color === playerColor) {
        setSelectedSquare(to);
        setOptionSquares(getHighlightSquares(to, game));
      } else {
        setSelectedSquare(null);
        setOptionSquares({});
      }
      return;
    }
    const record: MoveRecord = { from: m.from, to: m.to, san: m.san, color: m.color as 'w' | 'b', captured: m.captured };
    setGamePositions((prev) => [...prev, next.fen()]);
    setGameMoves((prev) => [...prev, record]);
    setGame(next);
    setLastMove({ from: m.from, to: m.to });
    setSelectedSquare(null);
    setOptionSquares({});
    if (next.isCheckmate()) endGame('win');
    else if (next.isThreefoldRepetition()) endGame('draw', 'threefold repetition');
    else if (next.isStalemate()) endGame('draw', 'stalemate');
    else if (next.isDrawByFiftyMoves()) endGame('draw', '50-move rule');
    else if (next.isDraw()) endGame('draw', drawReason(next));
  };

  const onPieceDrop = (from: string, to: string) => {
    if (gameStatus !== 'playing' || isAIThinking || game.turn() !== playerColor) return false;
    tryPlayerMove(from, to);
    return true;
  };

  const getPlayingSquareStyles = () => {
    const s: Record<string, object> = { ...optionSquares };
    if (lastMove) {
      s[lastMove.from] = { background: 'rgba(255,255,0,0.3)' };
      s[lastMove.to] = { background: 'rgba(255,255,0,0.3)' };
    }
    return s;
  };

  // ── Review helpers ────────────────────────────────────────────────────────
  const reviewFen = gamePositions[reviewIndex] ?? new Chess().fen();
  const reviewLastMove = reviewIndex > 0 ? gameMoves[reviewIndex - 1] : null;
  const reviewAnalysis = analysisResults[reviewIndex] ?? null;  // analysis of current position
  const reviewPlayedMove = gameMoves[reviewIndex] ?? null;      // move actually played from here

  const getReviewSquareStyles = (): Record<string, object> => {
    const s: Record<string, object> = {};
    if (reviewLastMove) {
      s[reviewLastMove.from] = { background: 'rgba(255,255,0,0.25)' };
      s[reviewLastMove.to] = { background: 'rgba(255,255,0,0.25)' };
    }
    return s;
  };

  // Arrow: green for best move (if different from what was played), orange for played move
  const getReviewArrows = (): Arrow[] => {
    if (!reviewAnalysis || !reviewPlayedMove || !reviewAnalysis.bestMove) return [];
    const arrows: Arrow[] = [];
    const best = reviewAnalysis.bestMove;
    const played = reviewPlayedMove;

    if (!reviewAnalysis.isBestMove) {
      arrows.push([played.from, played.to, 'rgba(245, 158, 11, 0.85)'] as Arrow);
      arrows.push([best.from, best.to, 'rgba(34, 197, 94, 0.9)'] as Arrow);
    } else {
      arrows.push([played.from, played.to, 'rgba(251, 191, 36, 0.9)'] as Arrow);
    }
    return arrows;
  };

  // Arrows shown during trainer mode play
  const getTrainerArrows = (): Arrow[] => {
    if (!showHintArrows || !trainerHint?.bestMove) return [];
    const arrows: Arrow[] = [];
    arrows.push([trainerHint.bestMove.from, trainerHint.bestMove.to, 'rgba(34, 197, 94, 0.9)'] as Arrow);
    if (trainerHint.secondBestMove) {
      arrows.push([trainerHint.secondBestMove.from, trainerHint.secondBestMove.to, 'rgba(99, 102, 241, 0.55)'] as Arrow);
    }
    return arrows;
  };

  const getHintSAN = (move: { from: string; to: string; promotion: string } | null, fen: string): string => {
    if (!move) return '—';
    try {
      const tmp = new Chess(fen);
      const m = tmp.move({ from: move.from, to: move.to, promotion: 'q' });
      return m?.san ?? `${move.from}-${move.to}`;
    } catch { return `${move.from}-${move.to}`; }
  };

  // Convert best move to SAN for display
  const getBestMoveSAN = (): string => {
    if (!reviewAnalysis?.bestMove) return '—';
    try {
      const tmp = new Chess(reviewFen);
      const m = tmp.move({ from: reviewAnalysis.bestMove.from, to: reviewAnalysis.bestMove.to, promotion: 'q' });
      return m?.san ?? `${reviewAnalysis.bestMove.from}-${reviewAnalysis.bestMove.to}`;
    } catch {
      return `${reviewAnalysis.bestMove.from}-${reviewAnalysis.bestMove.to}`;
    }
  };

  const reviewMovePairs = () => {
    const pairs: { num: number; white: { san: string; idx: number } | null; black: { san: string; idx: number } | null }[] = [];
    for (let i = 0; i < gameMoves.length; i += 2) {
      pairs.push({
        num: Math.floor(i / 2) + 1,
        white: { san: gameMoves[i].san, idx: i + 1 },   // position index after white's move
        black: gameMoves[i + 1] ? { san: gameMoves[i + 1].san, idx: i + 2 } : null,
      });
    }
    return pairs;
  };

  // ── Drill screen ──────────────────────────────────────────────────────────
  if (gameStatus === 'drill') {
    const drill = drillPhase !== 'done' ? drillPositions[drillIndex] : null;
    const isDone = drillPhase === 'done';

    return (
      <div className="trainer-layout">
        {/* Left: drill list */}
        <div className="trainer-sidebar">
          <h3 className="sidebar-title">Mistake Drill</h3>
          {!isDone && (
            <p className="skill-sub" style={{ marginBottom: '0.5rem', paddingLeft: '0.25rem' }}>
              Position {drillIndex + 1} of {drillPositions.length}
            </p>
          )}
          <div className="fullgame-moves">
            {drillPositions.map((d, i) => {
              const status = drillResults[i];
              return (
                <div key={i} style={{
                  display: 'flex', alignItems: 'center', gap: '0.4rem',
                  padding: '0.3rem 0.5rem', borderRadius: '4px',
                  background: i === drillIndex && !isDone ? 'rgba(255,255,255,0.07)' : 'transparent',
                  opacity: isDone || i <= drillIndex ? 1 : 0.45,
                }}>
                  <span className="move-num">{d.moveNum}.</span>
                  <span style={{ color: QUALITY_COLOR[d.quality], fontFamily: 'Fira Mono, monospace', fontSize: '0.85rem' }}>
                    {d.playerPlayed}
                    <span style={{ fontSize: '0.65rem', marginLeft: '2px' }}>{QUALITY_LABEL[d.quality]}</span>
                  </span>
                  <span style={{ marginLeft: 'auto', fontSize: '0.8rem' }}>
                    {status === 'solved' && <span style={{ color: '#22c55e' }}>✓</span>}
                    {status === 'revealed' && <span style={{ color: '#94a3b8' }}>—</span>}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Center: board */}
        <div className="board-area">
          <Chessboard
            position={isDone ? (drillPositions[drillPositions.length - 1]?.fen ?? new Chess().fen()) : drillBoardFen}
            onPieceDrop={onDrillPieceDrop}
            onSquareClick={handleDrillSquareClick}
            customSquareStyles={drillPhase === 'attempt' ? drillOptionSquares : {}}
            customArrows={getDrillArrows()}
            boardOrientation={playerColor === 'b' ? 'black' : 'white'}
            arePiecesDraggable={drillPhase === 'attempt'}
            boardWidth={480}
          />
          {!isDone && (
            <div className="turn-banner">
              {drillPhase === 'attempt' && 'Find the best move'}
              {drillPhase === 'correct' && 'Correct!'}
              {drillPhase === 'wrong' && 'Not quite — try again or see the answer'}
              {drillPhase === 'revealed' && 'Best move shown'}
            </div>
          )}
        </div>

        {/* Right: feedback + actions */}
        <div className="trainer-panel">
          {isDone ? (
            <>
              <div className={`feedback-card ${drillSolvedCount === drillPositions.length ? 'completed' : drillSolvedCount > 0 ? 'stalemate' : 'wrong'}`}>
                <div style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                  Drill Complete — {drillSolvedCount}/{drillPositions.length} solved
                </div>
                <p style={{ fontSize: '0.8rem', marginTop: '0.25rem', opacity: 0.85 }}>
                  {drillSolvedCount === drillPositions.length
                    ? 'Perfect — you found every improvement!'
                    : drillSolvedCount === 0
                    ? 'Study the answers and look for these patterns next game.'
                    : 'Good effort — keep working on those positions.'}
                </p>
              </div>
              <div className="panel-actions" style={{ flexDirection: 'column', gap: '0.5rem' }}>
                <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => setGameStatus('review')}>Back to Review</button>
                <button className="btn btn-secondary" style={{ width: '100%' }} onClick={() => startGame(playerColor)}>Play Again</button>
              </div>
            </>
          ) : drill && (
            <>
              <div className="panel-card">
                <h4 style={{ marginBottom: '0.5rem' }}>
                  Position {drillIndex + 1}
                  <span className="skill-sub" style={{ marginLeft: '0.5rem' }}>Move {drill.moveNum}</span>
                </h4>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.5rem' }}>
                  <span className="analysis-label">You played</span>
                  <span style={{ color: QUALITY_COLOR[drill.quality], fontFamily: 'Fira Mono, monospace', fontWeight: 700 }}>
                    {drill.playerPlayed}
                  </span>
                  <span className="quality-badge" style={{ color: QUALITY_COLOR[drill.quality], borderColor: QUALITY_COLOR[drill.quality] }}>
                    {QUALITY_LABEL[drill.quality]}
                  </span>
                </div>
                <p className="panel-desc" style={{ margin: 0 }}>
                  {drillPhase === 'attempt' && 'Find a stronger move in this position.'}
                  {drillPhase === 'correct' && 'Well done — that\'s a strong improvement!'}
                  {drillPhase === 'wrong' && 'That move doesn\'t improve the position enough.'}
                  {drillPhase === 'revealed' && 'The best move is shown with the green arrow.'}
                </p>
              </div>

              {drillPhase === 'correct' && (
                <div className="feedback-card completed">
                  <span style={{ fontWeight: 700 }}>Correct! ✓</span>
                  {drillAttemptMove && (() => {
                    try {
                      const tmp = new Chess(drill.fen);
                      const m = tmp.move({ from: drillAttemptMove.from, to: drillAttemptMove.to, promotion: 'q' });
                      return m ? <p style={{ fontSize: '0.78rem', marginTop: '0.2rem', opacity: 0.85 }}>You played {m.san} — a good move.</p> : null;
                    } catch { return null; }
                  })()}
                </div>
              )}

              <div className="panel-actions" style={{ flexDirection: 'column', gap: '0.5rem' }}>
                {drillPhase === 'correct' && (
                  <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => advanceDrill(drillIndex)}>
                    Next Drill →
                  </button>
                )}
                {drillPhase === 'wrong' && (
                  <>
                    <button className="btn btn-secondary" style={{ width: '100%' }} onClick={retryDrill}>Try Again</button>
                    <button className="btn btn-secondary" style={{ width: '100%' }} onClick={showDrillAnswer}>Show Answer</button>
                  </>
                )}
                {drillPhase === 'revealed' && (
                  <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => advanceDrill(drillIndex)}>
                    Got it, Next →
                  </button>
                )}
                {drillPhase === 'attempt' && (
                  <button className="btn btn-secondary" style={{ width: '100%' }} onClick={showDrillAnswer}>
                    Skip / Show Answer
                  </button>
                )}
                <button
                  className="btn btn-secondary"
                  style={{ width: '100%', opacity: 0.6 }}
                  onClick={() => setGameStatus('review')}
                >
                  Back to Review
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // ── Setup screen ──────────────────────────────────────────────────────────
  if (gameStatus === 'setup') {
    const totalGames = gameStats.wins + gameStats.losses + gameStats.draws;
    const winRate = totalGames > 0 ? Math.round((gameStats.wins / totalGames) * 100) : 0;

    return (
      <div className="fullgame-setup">
        <h2 className="section-title">Full Game Trainer</h2>
        <p className="panel-desc" style={{ marginBottom: '1.5rem' }}>
          Play a full game against an AI that adapts to your skill level. After the game, review every move with engine analysis.
        </p>

        <div className="setup-grid">
          <div className="panel-card">
            <h3 className="panel-title">Difficulty Mode</h3>
            <div className="mode-toggle">
              <button className={`btn ${adaptiveMode ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setAdaptiveMode(true)}>Adaptive</button>
              <button className={`btn ${!adaptiveMode ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setAdaptiveMode(false)}>Manual</button>
            </div>
            {adaptiveMode ? (
              <div className="skill-display" style={{ borderColor: levelColor }}>
                <div className="skill-pips">
                  {[1,2,3,4,5].map(n => <span key={n} className="skill-pip" style={{ background: n <= effectiveLevel ? levelColor : undefined }} />)}
                </div>
                <div>
                  <div className="skill-level-num" style={{ color: levelColor }}>Level {effectiveLevel} &middot; {SKILL_LABELS[effectiveLevel]}</div>
                  <div className="skill-sub">Auto-adjusts after each game</div>
                </div>
              </div>
            ) : (
              <div style={{ marginTop: '0.75rem' }}>
                <label className="skill-sub" style={{ marginBottom: '0.4rem', display: 'block' }}>
                  AI Level: <strong style={{ color: SKILL_COLORS[manualLevel] }}>{SKILL_LABELS[manualLevel]}</strong>
                </label>
                <input type="range" min={1} max={5} value={manualLevel} onChange={e => setManualLevel(Number(e.target.value))} className="skill-slider" />
                <div className="skill-slider-labels"><span>Beginner</span><span>Expert</span></div>
              </div>
            )}
          </div>

          <div className="panel-card">
            <h3 className="panel-title">Your Record</h3>
            <div className="record-row">
              <div className="record-stat win"><span className="record-num">{gameStats.wins}</span><span>Wins</span></div>
              <div className="record-stat draw"><span className="record-num">{gameStats.draws}</span><span>Draws</span></div>
              <div className="record-stat loss"><span className="record-num">{gameStats.losses}</span><span>Losses</span></div>
            </div>
            {totalGames > 0 && <p className="skill-sub" style={{ marginTop: '0.5rem' }}>Win rate: {winRate}% over {totalGames} games</p>}
          </div>
        </div>

        <div className="panel-card" style={{ marginTop: '1rem' }}>
          <h3 className="panel-title">Trainer Mode</h3>
          <div className="mode-toggle" style={{ marginBottom: '0.5rem' }}>
            <button className={`btn ${trainerMode ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTrainerMode(true)}>On</button>
            <button className={`btn ${!trainerMode ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTrainerMode(false)}>Off</button>
          </div>
          <p className="panel-desc" style={{ marginTop: 0 }}>
            {trainerMode
              ? 'The engine will show you the best and second-best moves as arrows, plus an explanation. Games do not affect your record or difficulty.'
              : 'Play normally. Results count toward your record and adaptive difficulty.'}
          </p>
        </div>

        <div className="panel-card" style={{ marginTop: '1rem' }}>
          <h3 className="panel-title">Choose Your Color</h3>
          <div className="color-choice">
            <button className="color-btn white-btn" onClick={() => startGame('w')}><span className="color-piece">&#9812;</span><span>White</span><span className="color-sub">You move first</span></button>
            <button className="color-btn random-btn" onClick={() => startGame('random')}><span className="color-piece">&#127922;</span><span>Random</span><span className="color-sub">Surprise me</span></button>
            <button className="color-btn black-btn" onClick={() => startGame('b')}><span className="color-piece">&#9818;</span><span>Black</span><span className="color-sub">AI moves first</span></button>
          </div>
        </div>
      </div>
    );
  }

  // ── Review screen ─────────────────────────────────────────────────────────
  if (gameStatus === 'review') {
    const quality = reviewAnalysis?.quality;
    const qLabel = quality ? QUALITY_LABEL[quality] : '';
    const qColor = quality ? QUALITY_COLOR[quality] : '#94a3b8';
    const bestMoveSAN = getBestMoveSAN();
    const evalScore = reviewAnalysis ? (reviewAnalysis.bestScore / 100).toFixed(1) : null;
    const isLastPos = reviewIndex === gamePositions.length - 1;

    return (
      <div className="trainer-layout">
        {/* Left: clickable move list */}
        <div className="trainer-sidebar">
          <h3 className="sidebar-title">Game Review</h3>
          {isAnalyzing && (
            <div className="analysis-progress">
              <div className="analysis-progress-bar" style={{ width: `${(analyzeProgress / gameMoves.length) * 100}%` }} />
              <span className="skill-sub">Analyzing {analyzeProgress}/{gameMoves.length}...</span>
            </div>
          )}
          {!isAnalyzing && accuracy !== null && (
            <div style={{ padding: '0.5rem 0.6rem', marginBottom: '0.5rem', background: 'rgba(255,255,255,0.04)', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.08)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Your accuracy</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: accuracyColor(accuracy) }}>{accuracy}%</span>
              </div>
              <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap', marginTop: '0.35rem' }}>
                {(['best', 'excellent', 'good', 'inaccuracy', 'mistake', 'blunder'] as const).map(q => {
                  const cnt = analysisResults.filter((r, i) => gameMoves[i]?.color === playerColor && r.quality === q).length;
                  if (cnt === 0) return null;
                  return (
                    <span key={q} title={q} style={{ fontSize: '0.65rem', color: QUALITY_COLOR[q], border: `1px solid ${QUALITY_COLOR[q]}55`, borderRadius: '3px', padding: '0.1rem 0.3rem' }}>
                      {cnt}{QUALITY_LABEL[q] || '✓'}
                    </span>
                  );
                })}
              </div>
            </div>
          )}
          <div className="fullgame-moves" ref={reviewListRef}>
            <button className={`review-move-item ${reviewIndex === 0 ? 'active' : ''}`} onClick={() => setReviewIndex(0)}>Start</button>
            {reviewMovePairs().map((pair) => (
              <div key={pair.num} className="move-pair">
                <span className="move-num">{pair.num}.</span>
                {pair.white && (
                  <button
                    className={`review-move-item ${reviewIndex === pair.white.idx ? 'active' : ''}`}
                    onClick={() => setReviewIndex(pair.white!.idx)}
                  >
                    {pair.white.san}
                    {analysisResults[pair.white.idx - 1] && QUALITY_LABEL[analysisResults[pair.white.idx - 1].quality] && (
                      <span style={{ color: QUALITY_COLOR[analysisResults[pair.white.idx - 1].quality], fontSize: '0.65rem', marginLeft: '2px' }}>
                        {QUALITY_LABEL[analysisResults[pair.white.idx - 1].quality]}
                      </span>
                    )}
                  </button>
                )}
                {pair.black && (
                  <button
                    className={`review-move-item ${reviewIndex === pair.black.idx ? 'active' : ''}`}
                    onClick={() => setReviewIndex(pair.black!.idx)}
                  >
                    {pair.black.san}
                    {analysisResults[pair.black.idx - 1] && QUALITY_LABEL[analysisResults[pair.black.idx - 1].quality] && (
                      <span style={{ color: QUALITY_COLOR[analysisResults[pair.black.idx - 1].quality], fontSize: '0.65rem', marginLeft: '2px' }}>
                        {QUALITY_LABEL[analysisResults[pair.black.idx - 1].quality]}
                      </span>
                    )}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Center: board */}
        <div className="board-area">
          {(() => {
            const { byPlayer, byAI, playerAdv } = getCaptureStats(gameMoves.slice(0, reviewIndex));
            const aiPieceColor = playerColor;
            const plPieceColor = aiColor;
            const reviewEval = analysisResults[reviewIndex]?.bestScore ?? null;
            return (
              <div style={{ display: 'flex', gap: '6px', alignItems: 'flex-start' }}>
                {renderEvalBar(reviewEval)}
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {renderCapturedBar(byAI, aiPieceColor, playerAdv < 0 ? -playerAdv : 0)}
                  <Chessboard
                    position={reviewFen}
                    arePiecesDraggable={false}
                    customSquareStyles={getReviewSquareStyles()}
                    customArrows={getReviewArrows()}
                    boardOrientation={boardFlipped ? 'black' : 'white'}
                    boardWidth={480}
                  />
                  {renderCapturedBar(byPlayer, plPieceColor, playerAdv > 0 ? playerAdv : 0)}
                </div>
              </div>
            );
          })()}
          <div className="review-nav-bar">
            <button className="btn btn-nav" onClick={() => setReviewIndex(0)} disabled={reviewIndex === 0}>⏮</button>
            <button className="btn btn-nav" onClick={() => setReviewIndex(i => Math.max(0, i - 1))} disabled={reviewIndex === 0}>◀</button>
            <span className="review-pos-label">
              {reviewIndex === 0 ? 'Start' : `Move ${reviewIndex}`}
              {' '}/{' '}{gameMoves.length}
            </span>
            <button className="btn btn-nav" onClick={() => setReviewIndex(i => Math.min(gamePositions.length - 1, i + 1))} disabled={isLastPos}>▶</button>
            <button className="btn btn-nav" onClick={() => setReviewIndex(gamePositions.length - 1)} disabled={isLastPos}>⏭</button>
          </div>
        </div>

        {/* Right: analysis panel */}
        <div className="trainer-panel">
          <div className="panel-card">
            <h3 className="panel-title">Analysis</h3>
            {isAnalyzing && <p className="skill-sub">Engine is analyzing the game...</p>}

            {!isAnalyzing && reviewIndex === 0 && (
              <p className="panel-desc">Navigate through the moves to see analysis for each position.</p>
            )}

            {!isAnalyzing && reviewPlayedMove && reviewAnalysis && (
              <>
                <div className="analysis-row">
                  <span className="analysis-label">Move played</span>
                  <span className="analysis-value">
                    <strong>{reviewPlayedMove.san}</strong>
                    {qLabel && (
                      <span className="quality-badge" style={{ color: qColor, borderColor: qColor }}>
                        {qLabel}
                      </span>
                    )}
                  </span>
                </div>

                <div className="analysis-row" style={{ marginTop: '0.4rem' }}>
                  <span className="analysis-label">Quality</span>
                  <span className="analysis-quality" style={{ color: qColor }}>
                    {quality ? quality.charAt(0).toUpperCase() + quality.slice(1) : '—'}
                  </span>
                </div>

                {!reviewAnalysis.isBestMove && (
                  <div className="analysis-best-move">
                    <span className="analysis-label">Better move</span>
                    <span className="analysis-value" style={{ color: '#22c55e', fontWeight: 700 }}>
                      {bestMoveSAN}
                    </span>
                    <p className="skill-sub" style={{ marginTop: '0.3rem' }}>
                      The green arrow shows where the engine would play instead.
                    </p>
                  </div>
                )}

                {reviewAnalysis.isBestMove && (
                  <div className="analysis-best-move" style={{ background: 'rgba(34,197,94,0.08)', borderColor: '#22c55e' }}>
                    <span style={{ color: '#22c55e', fontWeight: 700 }}>Best move played!</span>
                  </div>
                )}

                {evalScore !== null && (
                  <div className="eval-bar-container">
                    <div className="eval-label">
                      Eval: <strong style={{ color: Number(evalScore) > 0 ? '#e2e8f0' : '#94a3b8' }}>
                        {Number(evalScore) > 0 ? '+' : ''}{evalScore}
                      </strong>
                      <span className="skill-sub" style={{ marginLeft: '0.4rem' }}>
                        ({Number(evalScore) > 0 ? 'White' : Number(evalScore) < 0 ? 'Black' : 'Equal'} is better)
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}

            {!isAnalyzing && isLastPos && (
              <div className="feedback-card completed" style={{ marginTop: '0.5rem' }}>
                End of game &mdash; {resultMessage}
              </div>
            )}
          </div>

          {/* Weakness summary */}
          {!isAnalyzing && gameMistakeRecords.length > 0 && (() => {
            const counts: Record<string, number> = {};
            for (const m of gameMistakeRecords) counts[m.type] = (counts[m.type] ?? 0) + 1;
            const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
            const LABELS: Record<string, { label: string; color: string; tip: string }> = {
              hung_piece:      { label: 'Hanging Pieces',    color: '#ef4444', tip: 'Check your pieces are safe before each move' },
              missed_tactic:   { label: 'Missed Tactics',    color: '#f97316', tip: 'Scan for captures, checks, and forks' },
              missed_mate:     { label: 'Missed Checkmate',  color: '#a855f7', tip: 'Calculate forcing sequences to the end' },
              opening_mistake: { label: 'Opening Errors',    color: '#eab308', tip: 'Study key opening lines to avoid early mistakes' },
              endgame_mistake: { label: 'Endgame Errors',    color: '#3b82f6', tip: 'Practice endgame technique in the Endgame Trainer' },
              positional:      { label: 'Positional Errors', color: '#94a3b8', tip: 'Use Trainer Mode to learn strong positional ideas' },
            };
            const top = sorted[0];
            const topInfo = LABELS[top[0]];
            return (
              <div className="panel-card">
                <h4 style={{ marginBottom: '0.6rem' }}>This Game's Weaknesses</h4>
                {sorted.slice(0, 4).map(([type, count]) => {
                  const info = LABELS[type] ?? { label: type, color: '#94a3b8', tip: '' };
                  const pct = Math.round((count / gameMistakeRecords.length) * 100);
                  return (
                    <div key={type} style={{ marginBottom: '0.45rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.15rem' }}>
                        <span style={{ fontSize: '0.75rem', color: info.color, fontWeight: 600 }}>{info.label}</span>
                        <span style={{ fontSize: '0.7rem', color: '#64748b' }}>{count}</span>
                      </div>
                      <div style={{ height: '4px', background: 'rgba(255,255,255,0.06)', borderRadius: '2px' }}>
                        <div style={{ height: '100%', width: `${pct}%`, background: info.color, borderRadius: '2px', transition: 'width 0.4s' }} />
                      </div>
                    </div>
                  );
                })}
                {topInfo && (
                  <p className="skill-sub" style={{ marginTop: '0.5rem', lineHeight: 1.5 }}>
                    <strong style={{ color: topInfo.color }}>Focus:</strong> {topInfo.tip}
                  </p>
                )}
              </div>
            );
          })()}

          {/* Legend */}
          {!isAnalyzing && analysisResults.length > 0 && (
            <div className="panel-card">
              <h4 style={{ marginBottom: '0.5rem' }}>Legend</h4>
              {(['best', 'excellent', 'good', 'inaccuracy', 'mistake', 'blunder'] as const).map(q => (
                QUALITY_LABEL[q] ? (
                  <div key={q} className="legend-row">
                    <span className="quality-badge" style={{ color: QUALITY_COLOR[q], borderColor: QUALITY_COLOR[q] }}>{QUALITY_LABEL[q]}</span>
                    <span className="skill-sub">{q.charAt(0).toUpperCase() + q.slice(1)}</span>
                  </div>
                ) : (
                  <div key={q} className="legend-row">
                    <span className="quality-badge" style={{ color: '#94a3b8', borderColor: '#94a3b8', opacity: 0.5 }}>—</span>
                    <span className="skill-sub">Good</span>
                  </div>
                )
              ))}
            </div>
          )}

          <div className="panel-actions" style={{ flexDirection: 'column', gap: '0.5rem' }}>
            {!isAnalyzing && drillPositions.length > 0 && (
              <button className="btn btn-primary" style={{ width: '100%', background: '#f59e0b', borderColor: '#f59e0b' }} onClick={startDrill}>
                Drill {drillPositions.length} Mistake{drillPositions.length !== 1 ? 's' : ''}
              </button>
            )}
            <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => startGame(playerColor)}>Rematch</button>
            <button className="btn btn-secondary" style={{ width: '100%' }} onClick={() => setGameStatus('setup')}>Change Settings</button>
          </div>
        </div>
      </div>
    );
  }

  // ── Playing / Ended screen ────────────────────────────────────────────────
  return (
    <div className="trainer-layout">
      <div className="trainer-sidebar">
        <h3 className="sidebar-title">Move List</h3>
        <div className="fullgame-moves" ref={moveListRef}>
          {gameMoves.length === 0 && <p className="sidebar-hint">No moves yet.</p>}
          {(() => {
            const pairs: { num: number; w?: string; b?: string }[] = [];
            for (let i = 0; i < gameMoves.length; i += 2) {
              pairs.push({ num: i / 2 + 1, w: gameMoves[i]?.san, b: gameMoves[i + 1]?.san });
            }
            return pairs.map(p => (
              <div key={p.num} className="move-pair">
                <span className="move-num">{p.num}.</span>
                <span className="move-san done">{p.w}</span>
                <span className="move-san done">{p.b ?? ''}</span>
              </div>
            ));
          })()}
        </div>
        {game.isCheck() && gameStatus === 'playing' && <div className="check-alert">Check!</div>}
      </div>

      <div className="board-area">
        {(() => {
          const { byPlayer, byAI, playerAdv } = getCaptureStats(gameMoves);
          const aiPieceColor = playerColor;
          const plPieceColor = aiColor;
          const evalScore = liveEval;
          return (
            <div style={{ display: 'flex', gap: '6px', alignItems: 'flex-start' }}>
              {renderEvalBar(evalScore)}
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {renderCapturedBar(byAI, aiPieceColor, playerAdv < 0 ? -playerAdv : 0)}
                <Chessboard
                  position={game.fen()}
                  onPieceDrop={onPieceDrop}
                  onSquareClick={handleSquareClick}
                  customSquareStyles={getPlayingSquareStyles()}
                  customArrows={trainerMode && gameStatus === 'playing' ? getTrainerArrows() : []}
                  boardOrientation={boardFlipped ? 'black' : 'white'}
                  arePiecesDraggable={gameStatus === 'playing' && !isAIThinking && game.turn() === playerColor}
                  boardWidth={480}
                />
                {renderCapturedBar(byPlayer, plPieceColor, playerAdv > 0 ? playerAdv : 0)}
              </div>
            </div>
          );
        })()}
        {isAIThinking && <div className="thinking-indicator">AI is thinking...</div>}
        {gameStatus === 'playing' && !isAIThinking && (
          <div className="turn-banner">{game.turn() === playerColor ? 'Your turn' : "AI's turn"}</div>
        )}
      </div>

      <div className="trainer-panel">
        <div className="panel-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h4>AI Level</h4>
            {adaptiveMode && <span className="skill-sub">Adaptive</span>}
          </div>
          <div className="skill-display" style={{ borderColor: levelColor, marginTop: '0.5rem' }}>
            <div className="skill-pips">
              {[1,2,3,4,5].map(n => <span key={n} className="skill-pip" style={{ background: n <= effectiveLevel ? levelColor : undefined }} />)}
            </div>
            <div><div className="skill-level-num" style={{ color: levelColor }}>{SKILL_LABELS[effectiveLevel]}</div></div>
          </div>
          <div style={{ marginTop: '0.6rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span
              style={{
                display: 'inline-block',
                padding: '0.15rem 0.55rem',
                borderRadius: '999px',
                fontSize: '0.72rem',
                fontWeight: 700,
                background: PERSONALITY_COLORS[personality] + '22',
                color: PERSONALITY_COLORS[personality],
                border: `1px solid ${PERSONALITY_COLORS[personality]}55`,
                letterSpacing: '0.03em',
              }}
            >
              {PERSONALITY_NAMES[personality]}
            </span>
            <span className="skill-sub" style={{ fontSize: '0.7rem' }}>{PERSONALITY_DESCRIPTIONS[personality]}</span>
          </div>
        </div>

        {trainerMode && gameStatus === 'playing' && (
          <div className="panel-card">
            <div className="hint-header">
              <h4>
                <span style={{ color: '#38bdf8', marginRight: '0.4rem' }}>⚡</span>Trainer
              </h4>
              <button
                className={`btn-hint ${showHintArrows ? 'active' : ''}`}
                onClick={() => setShowHintArrows(v => !v)}
              >
                {showHintArrows ? 'Hide arrows' : 'Show arrows'}
              </button>
            </div>

            {game.turn() !== playerColor && (
              <p className="skill-sub" style={{ marginTop: '0.4rem' }}>Waiting for AI move…</p>
            )}

            {game.turn() === playerColor && isComputingHint && (
              <p className="skill-sub" style={{ marginTop: '0.4rem' }}>Computing…</p>
            )}

            {game.turn() === playerColor && !isComputingHint && trainerHint?.bestMove && (
              <ul className="hint-list">
                <li>
                  <div className="hint-body">
                    <div className="hint-dot" style={{ background: '#22c55e' }} />
                    <div>
                      <span style={{ color: '#22c55e', fontWeight: 700 }}>Best: </span>
                      <span style={{ fontFamily: 'Fira Mono, monospace' }}>
                        {getHintSAN(trainerHint.bestMove, game.fen())}
                      </span>
                    </div>
                  </div>
                </li>
                {trainerHint.secondBestMove && (
                  <li>
                    <div className="hint-body">
                      <div className="hint-dot" style={{ background: '#818cf8' }} />
                      <div>
                        <span style={{ color: '#818cf8', fontWeight: 700 }}>2nd: </span>
                        <span style={{ fontFamily: 'Fira Mono, monospace' }}>
                          {getHintSAN(trainerHint.secondBestMove, game.fen())}
                        </span>
                      </div>
                    </div>
                  </li>
                )}
                <li>
                  <p className="hint-sub" style={{ marginTop: '0.4rem', lineHeight: 1.6 }}>
                    {explainMove(game, trainerHint.bestMove)}
                  </p>
                </li>
              </ul>
            )}
          </div>
        )}

        {gameStatus === 'ended' && result && (
          <div className={`feedback-card ${result === 'win' ? 'completed' : result === 'loss' ? 'wrong' : 'stalemate'}`}>
            <div>
              <div style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                {result === 'win' ? '🏆' : result === 'loss' ? '💀' : '🤝'} {resultMessage}
              </div>
              {levelChangeMsg && <div style={{ fontSize: '0.78rem', marginTop: '0.3rem', opacity: 0.85 }}>{levelChangeMsg}</div>}
            </div>
          </div>
        )}

        <div className="panel-card">
          <h4>Session Record</h4>
          <div className="mini-stats">
            <div><span className="stat-num" style={{ color: '#22c55e' }}>{gameStats.wins}</span><br />Wins</div>
            <div><span className="stat-num" style={{ color: '#94a3b8' }}>{gameStats.draws}</span><br />Draws</div>
            <div><span className="stat-num" style={{ color: '#ef4444' }}>{gameStats.losses}</span><br />Losses</div>
          </div>
        </div>

        <div className="panel-actions" style={{ flexDirection: 'column', gap: '0.5rem' }}>
          {gameStatus === 'playing' && (
            <>
              <button className="btn btn-secondary" style={{ width: '100%' }} onClick={() => setBoardFlipped(f => !f)}>Flip Board</button>
              <button className="btn btn-danger" style={{ width: '100%' }} onClick={() => endGame('loss')}>Resign</button>
            </>
          )}
          {gameStatus === 'ended' && (
            <>
              <button className="btn btn-primary" style={{ width: '100%' }} onClick={startReview}>Review Game</button>
              <button className="btn btn-secondary" style={{ width: '100%' }} onClick={() => startGame(playerColor)}>Rematch</button>
              <button className="btn btn-secondary" style={{ width: '100%' }} onClick={() => setGameStatus('setup')}>Change Settings</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
