import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';
import { GameTrainerStats } from '../types';
import { getAIMove, SKILL_LABELS, SKILL_COLORS } from '../utils/chessAI';
import { loadGameStats, saveGameStats } from '../utils/storage';

type GameStatus = 'setup' | 'playing' | 'ended';
type GameResult = 'win' | 'loss' | 'draw';

export default function FullGameTrainer() {
  const [gameStats, setGameStats] = useState<GameTrainerStats>(() => loadGameStats());
  const [adaptiveMode, setAdaptiveMode] = useState(true);
  const [manualLevel, setManualLevel] = useState(2);
  const [playerColor, setPlayerColor] = useState<'w' | 'b'>('w');

  const [game, setGame] = useState<Chess>(() => new Chess());
  const [gameStatus, setGameStatus] = useState<GameStatus>('setup');
  const [result, setResult] = useState<GameResult | null>(null);
  const [resultMessage, setResultMessage] = useState('');
  const [levelChangeMsg, setLevelChangeMsg] = useState('');
  const [isAIThinking, setIsAIThinking] = useState(false);
  const [moveHistory, setMoveHistory] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [optionSquares, setOptionSquares] = useState<Record<string, object>>({});
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [boardFlipped, setBoardFlipped] = useState(false);

  const isThinkingRef = useRef(false);
  const moveListRef = useRef<HTMLDivElement>(null);

  const aiColor = playerColor === 'w' ? 'b' : 'w';
  const effectiveLevel = adaptiveMode ? gameStats.skillLevel : manualLevel;

  // Auto-scroll move list
  useEffect(() => {
    if (moveListRef.current) {
      moveListRef.current.scrollTop = moveListRef.current.scrollHeight;
    }
  }, [moveHistory]);

  const endGame = useCallback((outcome: GameResult, reason?: string) => {
    setGameStatus('ended');
    setResult(outcome);

    const drawMsg = reason ? `Draw — ${reason}.` : "It's a draw.";
    const msgs: Record<GameResult, string> = {
      win: 'You win! Well played.',
      loss: 'The AI wins this time.',
      draw: drawMsg,
    };
    setResultMessage(msgs[outcome]);

    setGameStats((prev) => {
      const newLevel =
        outcome === 'win' ? Math.min(5, prev.skillLevel + 1) :
        outcome === 'loss' ? Math.max(1, prev.skillLevel - 1) :
        prev.skillLevel;

      if (adaptiveMode && newLevel !== prev.skillLevel) {
        setLevelChangeMsg(
          outcome === 'win'
            ? `Level up! Now facing ${SKILL_LABELS[newLevel]}`
            : `Adjusted to ${SKILL_LABELS[newLevel]}`
        );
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
  }, [adaptiveMode]);

  // AI move trigger
  useEffect(() => {
    if (gameStatus !== 'playing') return;
    if (game.turn() !== aiColor) return;
    if (game.isGameOver()) return;
    if (isThinkingRef.current) return;

    isThinkingRef.current = true;
    setIsAIThinking(true);

    const delay = 350 + Math.random() * 350;
    const timer = setTimeout(() => {
      if (game.isGameOver() || game.isThreefoldRepetition()) {
        isThinkingRef.current = false;
        setIsAIThinking(false);
        return;
      }
      const aiMove = getAIMove(game, effectiveLevel);
      if (aiMove) {
        const next = new Chess(game.fen());
        const m = next.move({ from: aiMove.from, to: aiMove.to, promotion: aiMove.promotion });
        if (m) {
          setGame(next);
          setLastMove({ from: m.from, to: m.to });
          setMoveHistory((prev) => [...prev, m.san]);
          if (next.isCheckmate()) endGame('loss');
          else if (next.isThreefoldRepetition()) endGame('draw', 'threefold repetition');
          else if (next.isStalemate()) endGame('draw', 'stalemate');
          else if (next.isDraw()) endGame('draw', 'insufficient material');
        }
      }
      isThinkingRef.current = false;
      setIsAIThinking(false);
    }, delay);

    return () => {
      clearTimeout(timer);
      isThinkingRef.current = false;
      setIsAIThinking(false);
    };
  }, [game, gameStatus, aiColor, effectiveLevel, endGame]);

  const startGame = (color: 'w' | 'b' | 'random') => {
    const chosen: 'w' | 'b' = color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color;
    setPlayerColor(chosen);
    setBoardFlipped(chosen === 'b');
    setGame(new Chess());
    setGameStatus('playing');
    setResult(null);
    setResultMessage('');
    setLevelChangeMsg('');
    setMoveHistory([]);
    setLastMove(null);
    setOptionSquares({});
    setSelectedSquare(null);
    isThinkingRef.current = false;
  };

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
    setGame(next);
    setLastMove({ from: m.from, to: m.to });
    setSelectedSquare(null);
    setOptionSquares({});
    setMoveHistory((prev) => [...prev, m.san]);
    if (next.isCheckmate()) endGame('win');
    else if (next.isThreefoldRepetition()) endGame('draw', 'threefold repetition');
    else if (next.isStalemate()) endGame('draw', 'stalemate');
    else if (next.isDraw()) endGame('draw', 'insufficient material');
  };

  const onPieceDrop = (from: string, to: string) => {
    if (gameStatus !== 'playing' || isAIThinking || game.turn() !== playerColor) return false;
    tryPlayerMove(from, to);
    return true;
  };

  const getCustomSquareStyles = () => {
    const s: Record<string, object> = { ...optionSquares };
    if (lastMove) {
      s[lastMove.from] = { background: 'rgba(255,255,0,0.3)' };
      s[lastMove.to] = { background: 'rgba(255,255,0,0.3)' };
    }
    return s;
  };

  const movePairs = () => {
    const pairs: { num: number; white: string; black: string }[] = [];
    for (let i = 0; i < moveHistory.length; i += 2) {
      pairs.push({ num: i / 2 + 1, white: moveHistory[i] ?? '', black: moveHistory[i + 1] ?? '' });
    }
    return pairs;
  };

  const totalGames = gameStats.wins + gameStats.losses + gameStats.draws;
  const winRate = totalGames > 0 ? Math.round((gameStats.wins / totalGames) * 100) : 0;
  const levelColor = SKILL_COLORS[effectiveLevel];

  // ── Setup screen ──────────────────────────────────────────────────────────
  if (gameStatus === 'setup') {
    return (
      <div className="fullgame-setup">
        <h2 className="section-title">Full Game Trainer</h2>
        <p className="panel-desc" style={{ marginBottom: '1.5rem' }}>
          Play a full game against an AI that adapts to your skill level. Win to face tougher opponents; lose and the AI scales back.
        </p>

        <div className="setup-grid">
          <div className="panel-card">
            <h3 className="panel-title">Difficulty Mode</h3>
            <div className="mode-toggle">
              <button
                className={`btn ${adaptiveMode ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setAdaptiveMode(true)}
              >
                Adaptive
              </button>
              <button
                className={`btn ${!adaptiveMode ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setAdaptiveMode(false)}
              >
                Manual
              </button>
            </div>

            {adaptiveMode ? (
              <div className="skill-display" style={{ borderColor: levelColor }}>
                <div className="skill-pips">
                  {[1,2,3,4,5].map(n => (
                    <span key={n} className="skill-pip" style={{ background: n <= effectiveLevel ? levelColor : undefined }} />
                  ))}
                </div>
                <div>
                  <div className="skill-level-num" style={{ color: levelColor }}>
                    Level {effectiveLevel} &middot; {SKILL_LABELS[effectiveLevel]}
                  </div>
                  <div className="skill-sub">Auto-adjusts after each game</div>
                </div>
              </div>
            ) : (
              <div style={{ marginTop: '0.75rem' }}>
                <label className="skill-sub" style={{ marginBottom: '0.4rem', display: 'block' }}>
                  AI Level: <strong style={{ color: SKILL_COLORS[manualLevel] }}>{SKILL_LABELS[manualLevel]}</strong>
                </label>
                <input
                  type="range" min={1} max={5} value={manualLevel}
                  onChange={e => setManualLevel(Number(e.target.value))}
                  className="skill-slider"
                />
                <div className="skill-slider-labels">
                  <span>Beginner</span><span>Expert</span>
                </div>
              </div>
            )}
          </div>

          <div className="panel-card">
            <h3 className="panel-title">Your Record</h3>
            <div className="record-row">
              <div className="record-stat win">
                <span className="record-num">{gameStats.wins}</span>
                <span>Wins</span>
              </div>
              <div className="record-stat draw">
                <span className="record-num">{gameStats.draws}</span>
                <span>Draws</span>
              </div>
              <div className="record-stat loss">
                <span className="record-num">{gameStats.losses}</span>
                <span>Losses</span>
              </div>
            </div>
            {totalGames > 0 && (
              <p className="skill-sub" style={{ marginTop: '0.5rem' }}>
                Win rate: {winRate}% over {totalGames} games
              </p>
            )}
          </div>
        </div>

        <div className="panel-card" style={{ marginTop: '1rem' }}>
          <h3 className="panel-title">Choose Your Color</h3>
          <div className="color-choice">
            <button className="color-btn white-btn" onClick={() => startGame('w')}>
              <span className="color-piece">&#9812;</span>
              <span>White</span>
              <span className="color-sub">You move first</span>
            </button>
            <button className="color-btn random-btn" onClick={() => startGame('random')}>
              <span className="color-piece">&#127922;</span>
              <span>Random</span>
              <span className="color-sub">Surprise me</span>
            </button>
            <button className="color-btn black-btn" onClick={() => startGame('b')}>
              <span className="color-piece">&#9818;</span>
              <span>Black</span>
              <span className="color-sub">AI moves first</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Playing / Ended screen ────────────────────────────────────────────────
  return (
    <div className="trainer-layout">
      {/* Left: move history */}
      <div className="trainer-sidebar">
        <h3 className="sidebar-title">Move List</h3>
        <div className="fullgame-moves" ref={moveListRef}>
          {movePairs().map((pair) => (
            <div key={pair.num} className="move-pair">
              <span className="move-num">{pair.num}.</span>
              <span className="move-san done">{pair.white}</span>
              <span className="move-san done">{pair.black}</span>
            </div>
          ))}
          {moveHistory.length === 0 && (
            <p className="sidebar-hint">No moves yet.</p>
          )}
        </div>
        {game.isCheck() && gameStatus === 'playing' && (
          <div className="check-alert">Check!</div>
        )}
      </div>

      {/* Center: board */}
      <div className="board-area">
        <Chessboard
          position={game.fen()}
          onPieceDrop={onPieceDrop}
          onSquareClick={handleSquareClick}
          customSquareStyles={getCustomSquareStyles()}
          boardOrientation={boardFlipped ? 'black' : 'white'}
          arePiecesDraggable={gameStatus === 'playing' && !isAIThinking && game.turn() === playerColor}
          boardWidth={480}
        />
        {isAIThinking && (
          <div className="thinking-indicator">AI is thinking...</div>
        )}
        {gameStatus === 'playing' && !isAIThinking && (
          <div className="turn-banner">
            {game.turn() === playerColor ? 'Your turn' : "AI's turn"}
          </div>
        )}
      </div>

      {/* Right: controls + result */}
      <div className="trainer-panel">
        {/* Skill level */}
        <div className="panel-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h4>AI Level</h4>
            {adaptiveMode && <span className="skill-sub">Adaptive</span>}
          </div>
          <div className="skill-display" style={{ borderColor: levelColor, marginTop: '0.5rem' }}>
            <div className="skill-pips">
              {[1,2,3,4,5].map(n => (
                <span key={n} className="skill-pip" style={{ background: n <= effectiveLevel ? levelColor : undefined }} />
              ))}
            </div>
            <div>
              <div className="skill-level-num" style={{ color: levelColor }}>
                {SKILL_LABELS[effectiveLevel]}
              </div>
            </div>
          </div>
        </div>

        {/* Game result */}
        {gameStatus === 'ended' && result && (
          <div className={`feedback-card ${result === 'win' ? 'completed' : result === 'loss' ? 'wrong' : 'stalemate'}`}>
            <div>
              <div style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                {result === 'win' ? '🏆' : result === 'loss' ? '💀' : '🤝'} {resultMessage}
              </div>
              {levelChangeMsg && (
                <div style={{ fontSize: '0.78rem', marginTop: '0.3rem', opacity: 0.85 }}>
                  {levelChangeMsg}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Stats during game */}
        <div className="panel-card">
          <h4>Session Record</h4>
          <div className="mini-stats">
            <div><span className="stat-num" style={{ color: '#22c55e' }}>{gameStats.wins}</span><br />Wins</div>
            <div><span className="stat-num" style={{ color: '#94a3b8' }}>{gameStats.draws}</span><br />Draws</div>
            <div><span className="stat-num" style={{ color: '#ef4444' }}>{gameStats.losses}</span><br />Losses</div>
          </div>
        </div>

        {/* Controls */}
        <div className="panel-actions" style={{ flexDirection: 'column', gap: '0.5rem' }}>
          {gameStatus === 'playing' && (
            <>
              <button className="btn btn-secondary" style={{ width: '100%' }} onClick={() => setBoardFlipped(f => !f)}>
                Flip Board
              </button>
              <button className="btn btn-danger" style={{ width: '100%' }} onClick={() => endGame('loss')}>
                Resign
              </button>
            </>
          )}
          {gameStatus === 'ended' && (
            <>
              <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => startGame(playerColor)}>
                Rematch
              </button>
              <button className="btn btn-secondary" style={{ width: '100%' }} onClick={() => setGameStatus('setup')}>
                Change Settings
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
