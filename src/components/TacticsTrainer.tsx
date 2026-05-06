import React, { useState, useCallback, useEffect } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';
import { Puzzle, UserProgress } from '../types';
import { puzzles } from '../data/puzzles';

interface Props {
  progress: UserProgress;
  onAttempt: (puzzleId: string, correct: boolean) => void;
}

type Feedback = 'idle' | 'correct' | 'wrong' | 'completed';
type ThemeFilter = 'all' | string;
type DiffFilter = 'all' | 'beginner' | 'intermediate' | 'advanced';

const THEME_LABELS: Record<string, string> = {
  fork: 'Fork',
  pin: 'Pin',
  skewer: 'Skewer',
  'mate-in-one': 'Mate in One',
  'mate-in-two': 'Mate in Two',
  'discovered-attack': 'Discovered Attack',
  'double-check': 'Double Check',
  'back-rank-mate': 'Back Rank Mate',
};

export default function TacticsTrainer({ progress, onAttempt }: Props) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [game, setGame] = useState<Chess>(() => new Chess(puzzles[0].fen));
  const [moveIndex, setMoveIndex] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>('idle');
  const [optionSquares, setOptionSquares] = useState<Record<string, object>>({});
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [hintShown, setHintShown] = useState(false);
  const [themeFilter, setThemeFilter] = useState<ThemeFilter>('all');
  const [diffFilter, setDiffFilter] = useState<DiffFilter>('all');

  const filteredPuzzles = puzzles.filter(p =>
    (themeFilter === 'all' || p.theme === themeFilter) &&
    (diffFilter === 'all' || p.difficulty === diffFilter)
  );
  const visiblePuzzles = filteredPuzzles.length > 0 ? filteredPuzzles : puzzles;

  const currentPuzzle: Puzzle = visiblePuzzles[selectedIndex] ?? puzzles[0];
  const currentGlobalIndex = puzzles.indexOf(currentPuzzle);

  const resetPuzzle = useCallback((puzzle: Puzzle) => {
    setGame(new Chess(puzzle.fen));
    setMoveIndex(0);
    setFeedback('idle');
    setOptionSquares({});
    setLastMove(null);
    setSelectedSquare(null);
    setHintShown(false);
  }, []);

  useEffect(() => {
    const safeIndex = Math.min(selectedIndex, visiblePuzzles.length - 1);
    if (safeIndex !== selectedIndex) setSelectedIndex(safeIndex);
    resetPuzzle(visiblePuzzles[safeIndex] ?? puzzles[0]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIndex, themeFilter, diffFilter]);

  const getHighlightSquares = (square: string, chess: Chess): Record<string, object> => {
    const moves = chess.moves({ square: square as never, verbose: true });
    const highlights: Record<string, object> = {};
    moves.forEach((m) => {
      highlights[m.to] = {
        background: chess.get(m.to as never)
          ? 'radial-gradient(circle, rgba(220,50,50,0.6) 60%, transparent 60%)'
          : 'radial-gradient(circle, rgba(100,200,100,0.5) 35%, transparent 35%)',
        borderRadius: '50%',
      };
    });
    if (moves.length > 0) highlights[square] = { background: 'rgba(255,255,100,0.5)' };
    return highlights;
  };

  const handleSquareClick = (square: string) => {
    if (feedback === 'completed') return;

    if (selectedSquare === square) {
      setSelectedSquare(null);
      setOptionSquares({});
      return;
    }

    if (selectedSquare) {
      tryMove(selectedSquare, square);
      return;
    }

    const piece = game.get(square as never);
    if (piece && piece.color === game.turn()) {
      setSelectedSquare(square);
      setOptionSquares(getHighlightSquares(square, game));
    }
  };

  const tryMove = (from: string, to: string) => {
    const expectedUci = currentPuzzle.moves[moveIndex];
    const expectedFrom = expectedUci.slice(0, 2);
    const expectedTo = expectedUci.slice(2, 4);
    const isCorrect = from === expectedFrom && to === expectedTo;

    if (!isCorrect) {
      setFeedback('wrong');
      setSelectedSquare(null);
      setOptionSquares({});
      onAttempt(currentPuzzle.id, false);
      setTimeout(() => setFeedback('idle'), 1200);
      return;
    }

    const newGame = new Chess(game.fen());
    const promotionPiece = expectedUci.length === 5 ? (expectedUci[4] as 'q' | 'r' | 'b' | 'n') : 'q';
    newGame.move({ from, to, promotion: promotionPiece });
    setGame(newGame);
    setLastMove({ from, to });
    setSelectedSquare(null);
    setOptionSquares({});
    setHintShown(false);

    const nextMoveIndex = moveIndex + 1;

    if (nextMoveIndex >= currentPuzzle.moves.length) {
      setFeedback('completed');
      onAttempt(currentPuzzle.id, true);
    } else {
      setFeedback('correct');
      setMoveIndex(nextMoveIndex);

      setTimeout(() => {
        const opponentUci = currentPuzzle.moves[nextMoveIndex];
        const opFrom = opponentUci.slice(0, 2);
        const opTo = opponentUci.slice(2, 4);
        const opPromo = opponentUci.length === 5 ? (opponentUci[4] as 'q' | 'r' | 'b' | 'n') : 'q';

        const afterOpponent = new Chess(newGame.fen());
        afterOpponent.move({ from: opFrom, to: opTo, promotion: opPromo });
        setGame(afterOpponent);
        setLastMove({ from: opFrom, to: opTo });
        setMoveIndex(nextMoveIndex + 1);
        setFeedback('idle');
      }, 600);
    }
  };

  const onPieceDrop = (from: string, to: string) => {
    if (feedback === 'completed') return false;
    tryMove(from, to);
    return true;
  };

  // Highlight the piece that should move as a hint (from-square only)
  const getHintSquare = (): string | null => {
    if (!hintShown || feedback === 'completed') return null;
    const uci = currentPuzzle.moves[moveIndex];
    return uci ? uci.slice(0, 2) : null;
  };

  const getCustomSquareStyles = () => {
    const styles: Record<string, object> = { ...optionSquares };
    if (lastMove) {
      styles[lastMove.from] = { background: 'rgba(255, 255, 0, 0.3)' };
      styles[lastMove.to] = { background: 'rgba(255, 255, 0, 0.3)' };
    }
    const hintSq = getHintSquare();
    if (hintSq) {
      styles[hintSq] = { background: 'rgba(56, 189, 248, 0.6)', borderRadius: '4px' };
    }
    return styles;
  };

  const hintSquare = getHintSquare();
  const hintPiece = hintSquare ? game.get(hintSquare as never) : null;
  const pieceNames: Record<string, string> = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' };

  const difficultyColor = {
    beginner: '#22c55e',
    intermediate: '#f59e0b',
    advanced: '#ef4444',
  };

  return (
    <div className="trainer-layout">
      <div className="trainer-sidebar">
        <h3 className="sidebar-title">Tactical Puzzles</h3>

        {/* Difficulty filter */}
        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginBottom: '6px' }}>
          {(['all', 'beginner', 'intermediate', 'advanced'] as const).map(d => (
            <button key={d} onClick={() => { setDiffFilter(d); setSelectedIndex(0); }} style={{
              fontSize: '0.62rem', fontWeight: 700, padding: '2px 7px', borderRadius: '999px', cursor: 'pointer', border: '1px solid',
              background: diffFilter === d ? (d === 'all' ? '#6366f1' : difficultyColor[d as keyof typeof difficultyColor] ?? '#6366f1') : 'transparent',
              color: diffFilter === d ? '#fff' : '#94a3b8',
              borderColor: diffFilter === d ? 'transparent' : '#2d3148',
            }}>
              {d === 'all' ? 'All' : d.charAt(0).toUpperCase() + d.slice(1)}
            </button>
          ))}
        </div>

        {/* Theme filter */}
        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginBottom: '8px' }}>
          {(['all', ...Object.keys(THEME_LABELS)] as const).map(t => (
            <button key={t} onClick={() => { setThemeFilter(t); setSelectedIndex(0); }} style={{
              fontSize: '0.6rem', fontWeight: 600, padding: '2px 6px', borderRadius: '999px', cursor: 'pointer', border: '1px solid',
              background: themeFilter === t ? '#6366f155' : 'transparent',
              color: themeFilter === t ? '#a5b4fc' : '#94a3b8',
              borderColor: themeFilter === t ? '#6366f1' : '#2d3148',
            }}>
              {t === 'all' ? 'All themes' : THEME_LABELS[t]}
            </button>
          ))}
        </div>

        <div style={{ fontSize: '0.68rem', color: '#64748b', marginBottom: '6px' }}>
          {visiblePuzzles.length} puzzle{visiblePuzzles.length !== 1 ? 's' : ''}
        </div>

        <ul className="puzzle-list">
          {visiblePuzzles.map((p, i) => (
            <li key={p.id}>
              <button
                className={`puzzle-item ${selectedIndex === i ? 'active' : ''} ${progress.completedPuzzles.includes(p.id) ? 'completed' : ''}`}
                onClick={() => setSelectedIndex(i)}
              >
                <span className="puzzle-num">#{puzzles.indexOf(p) + 1}</span>
                <span className="puzzle-info">
                  <span className="puzzle-theme">{THEME_LABELS[p.theme]}</span>
                  <span className="puzzle-diff" style={{ color: difficultyColor[p.difficulty] }}>
                    {p.difficulty}
                  </span>
                </span>
                {progress.completedPuzzles.includes(p.id) && <span className="check">✓</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="board-area">
        <Chessboard
          position={game.fen()}
          onPieceDrop={onPieceDrop}
          onSquareClick={handleSquareClick}
          customSquareStyles={getCustomSquareStyles()}
          boardOrientation={currentPuzzle.playerToMove === 'w' ? 'white' : 'black'}
          boardWidth={480}
        />
      </div>

      <div className="trainer-panel">
        <div className="panel-card">
          <h3 className="panel-title">Puzzle #{currentGlobalIndex + 1}</h3>
          <div className="puzzle-meta">
            <span className="tag" style={{ background: difficultyColor[currentPuzzle.difficulty] }}>
              {currentPuzzle.difficulty}
            </span>
            <span className="tag tag-theme">{THEME_LABELS[currentPuzzle.theme]}</span>
          </div>
          <p className="panel-desc">{currentPuzzle.description}</p>
          <p className="turn-indicator">
            {currentPuzzle.playerToMove === 'w' ? '⬜ White' : '⬛ Black'} to move
          </p>
        </div>

        {feedback !== 'idle' && (
          <div className={`feedback-card ${feedback}`}>
            {feedback === 'correct' && <><span className="feedback-icon">✓</span> Correct! Keep going...</>}
            {feedback === 'wrong' && <><span className="feedback-icon">✗</span> Incorrect, try again!</>}
            {feedback === 'completed' && <><span className="feedback-icon">🏆</span> Puzzle Completed!</>}
          </div>
        )}

        {/* Hint section */}
        {feedback !== 'completed' && (
          <div className="panel-card">
            <div className="hint-header">
              <h4>Stuck?</h4>
              <button
                className={`btn btn-hint ${hintShown ? 'active' : ''}`}
                onClick={() => setHintShown((v) => !v)}
              >
                {hintShown ? 'Hide Hint' : 'Show Hint'}
              </button>
            </div>
            {hintShown && hintSquare && (
              <div className="hint-body">
                <span className="hint-dot" />
                {hintPiece
                  ? `Move the ${pieceNames[hintPiece.type]} on ${hintSquare.toUpperCase()}.`
                  : 'Look for the best move on the board.'}
                <p className="hint-sub">The highlighted square shows which piece to move.</p>
              </div>
            )}
          </div>
        )}

        <div className="panel-card">
          <h4>Stats</h4>
          <div className="mini-stats">
            <div><span className="stat-num">{progress.puzzlesCorrect}</span><br />Solved</div>
            <div><span className="stat-num">{progress.currentStreak}</span><br />Streak</div>
            <div>
              <span className="stat-num">
                {progress.puzzlesAttempted > 0
                  ? Math.round((progress.puzzlesCorrect / progress.puzzlesAttempted) * 100)
                  : 0}%
              </span><br />Accuracy
            </div>
          </div>
        </div>

        <div className="panel-actions">
          <button className="btn btn-secondary" onClick={() => resetPuzzle(currentPuzzle)}>
            Reset Puzzle
          </button>
          <button
            className="btn btn-primary"
            onClick={() => setSelectedIndex((i) => Math.min(i + 1, visiblePuzzles.length - 1))}
            disabled={selectedIndex >= visiblePuzzles.length - 1}
          >
            Next Puzzle →
          </button>
        </div>
      </div>
    </div>
  );
}
