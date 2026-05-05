import React, { useState, useCallback, useEffect } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';
import { Opening } from '../types';
import { openings } from '../data/openings';

interface Props {
  completedOpenings: string[];
  onComplete: (openingId: string) => void;
}

type Feedback = 'idle' | 'correct' | 'wrong' | 'completed';

export default function OpeningTrainer({ completedOpenings, onComplete }: Props) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [game, setGame] = useState<Chess>(() => new Chess());
  const [moveIndex, setMoveIndex] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>('idle');
  const [optionSquares, setOptionSquares] = useState<Record<string, object>>({});
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);

  const currentOpening: Opening = openings[selectedIndex];

  const resetOpening = useCallback(() => {
    setGame(new Chess());
    setMoveIndex(0);
    setFeedback('idle');
    setOptionSquares({});
    setSelectedSquare(null);
    setLastMove(null);
  }, []);

  useEffect(() => {
    resetOpening();
  }, [selectedIndex, resetOpening]);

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
    // Get expected move in SAN
    const expectedSAN = currentOpening.moves[moveIndex];

    // Try to make the move and check if it matches
    const testGame = new Chess(game.fen());
    const move = testGame.move({ from, to, promotion: 'q' });

    if (!move) {
      setSelectedSquare(null);
      setOptionSquares({});
      return;
    }

    if (move.san !== expectedSAN) {
      setFeedback('wrong');
      setSelectedSquare(null);
      setOptionSquares({});
      setTimeout(() => setFeedback('idle'), 1800);
      return;
    }

    // Correct move
    setGame(testGame);
    setLastMove({ from, to });
    setSelectedSquare(null);
    setOptionSquares({});

    const nextIndex = moveIndex + 1;

    if (nextIndex >= currentOpening.moves.length) {
      setMoveIndex(nextIndex);
      setFeedback('completed');
      onComplete(currentOpening.id);
    } else {
      setMoveIndex(nextIndex);
      setFeedback('correct');
      setTimeout(() => setFeedback('idle'), 1000);
    }
  };

  const onPieceDrop = (from: string, to: string) => {
    if (feedback === 'completed') return false;
    tryMove(from, to);
    return true;
  };

  const getCustomSquareStyles = () => {
    const styles: Record<string, object> = { ...optionSquares };
    if (lastMove) {
      styles[lastMove.from] = { background: 'rgba(255,255,0,0.3)' };
      styles[lastMove.to] = { background: 'rgba(255,255,0,0.3)' };
    }
    return styles;
  };

  const getMoveList = () => {
    return currentOpening.moves.map((san, i) => {
      const moveNum = Math.floor(i / 2) + 1;
      const isWhite = i % 2 === 0;
      const isDone = i < moveIndex;
      const isCurrent = i === moveIndex;
      return { san, moveNum, isWhite, isDone, isCurrent };
    });
  };

  return (
    <div className="trainer-layout">
      <div className="trainer-sidebar">
        <h3 className="sidebar-title">Openings</h3>
        <ul className="puzzle-list">
          {openings.map((o, i) => (
            <li key={o.id}>
              <button
                className={`puzzle-item ${selectedIndex === i ? 'active' : ''} ${completedOpenings.includes(o.id) ? 'completed' : ''}`}
                onClick={() => setSelectedIndex(i)}
              >
                <span className="puzzle-info">
                  <span className="puzzle-theme">{o.name}</span>
                </span>
                {completedOpenings.includes(o.id) && <span className="check">✓</span>}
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
          boardWidth={480}
        />
      </div>

      <div className="trainer-panel">
        <div className="panel-card">
          <h3 className="panel-title">{currentOpening.name}</h3>
          <p className="panel-desc">{currentOpening.description}</p>
          <div className="opening-explanation">{currentOpening.explanation}</div>
        </div>

        <div className="panel-card">
          <h4>Move Sequence</h4>
          <div className="move-list">
            {getMoveList().map((m, i) => (
              <span key={i}>
                {m.isWhite && <span className="move-num">{m.moveNum}.</span>}
                <span className={`move-san ${m.isDone ? 'done' : ''} ${m.isCurrent ? 'current' : ''}`}>
                  {m.san}
                </span>{' '}
              </span>
            ))}
          </div>
          <p className="move-prompt">
            {feedback !== 'completed'
              ? `Play: ${currentOpening.moves[moveIndex] || '—'}`
              : 'Opening complete!'}
          </p>
        </div>

        {feedback !== 'idle' && (
          <div className={`feedback-card ${feedback}`}>
            {feedback === 'correct' && <><span className="feedback-icon">✓</span> Correct move!</>}
            {feedback === 'wrong' && (
              <><span className="feedback-icon">✗</span> That's not the right move. Expected: <strong>{currentOpening.moves[moveIndex]}</strong></>
            )}
            {feedback === 'completed' && <><span className="feedback-icon">🏆</span> Opening Mastered!</>}
          </div>
        )}

        <div className="panel-actions">
          <button className="btn btn-secondary" onClick={resetOpening}>
            Restart
          </button>
        </div>
      </div>
    </div>
  );
}
