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
  const [isComputerThinking, setIsComputerThinking] = useState(false);
  const [hintShown, setHintShown] = useState(false);

  const currentOpening: Opening = openings[selectedIndex];

  const resetOpening = useCallback(() => {
    setGame(new Chess());
    setMoveIndex(0);
    setFeedback('idle');
    setOptionSquares({});
    setSelectedSquare(null);
    setLastMove(null);
    setIsComputerThinking(false);
    setHintShown(false);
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
    if (feedback === 'completed' || isComputerThinking) return;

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

  const playComputerResponse = (afterPlayerGame: Chess, computerMoveIndex: number) => {
    const computerSAN = currentOpening.moves[computerMoveIndex];
    const afterComputer = new Chess(afterPlayerGame.fen());
    const compMove = afterComputer.move(computerSAN);

    if (!compMove) return;

    setGame(afterComputer);
    setLastMove({ from: compMove.from, to: compMove.to });
    setIsComputerThinking(false);

    const nextPlayerIndex = computerMoveIndex + 1;
    setMoveIndex(nextPlayerIndex);

    if (nextPlayerIndex >= currentOpening.moves.length) {
      setFeedback('completed');
      onComplete(currentOpening.id);
    } else {
      setFeedback('idle');
    }
  };

  const tryMove = (from: string, to: string) => {
    const expectedSAN = currentOpening.moves[moveIndex];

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

    setGame(testGame);
    setLastMove({ from, to });
    setSelectedSquare(null);
    setOptionSquares({});
    setHintShown(false);

    const nextIndex = moveIndex + 1;

    if (nextIndex >= currentOpening.moves.length) {
      setMoveIndex(nextIndex);
      setFeedback('completed');
      onComplete(currentOpening.id);
      return;
    }

    setMoveIndex(nextIndex);
    setFeedback('correct');

    // Odd index = Black's move = computer responds automatically
    if (nextIndex % 2 === 1) {
      setIsComputerThinking(true);
      setTimeout(() => playComputerResponse(testGame, nextIndex), 700);
    } else {
      setTimeout(() => setFeedback('idle'), 900);
    }
  };

  const onPieceDrop = (from: string, to: string) => {
    if (feedback === 'completed' || isComputerThinking) return false;
    tryMove(from, to);
    return true;
  };

  // Resolve hint: find which piece needs to move for the expected SAN
  const getHintSquare = (): string | null => {
    if (!hintShown || feedback === 'completed' || isComputerThinking) return null;
    const expectedSAN = currentOpening.moves[moveIndex];
    if (!expectedSAN) return null;

    // Try every legal move and find the one whose SAN matches the expected move
    const legalMoves = game.moves({ verbose: true });
    const match = legalMoves.find((m) => m.san === expectedSAN);
    return match ? match.from : null;
  };

  const getCustomSquareStyles = () => {
    const styles: Record<string, object> = { ...optionSquares };
    if (lastMove) {
      styles[lastMove.from] = { background: 'rgba(255,255,0,0.3)' };
      styles[lastMove.to] = { background: 'rgba(255,255,0,0.3)' };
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

  const getMoveList = () => {
    return currentOpening.moves.map((san, i) => {
      const moveNum = Math.floor(i / 2) + 1;
      const isWhite = i % 2 === 0;
      const isDone = i < moveIndex;
      const isCurrent = i === moveIndex && feedback !== 'completed';
      return { san, moveNum, isWhite, isDone, isCurrent };
    });
  };

  const nextPlayerMove = currentOpening.moves[moveIndex];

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
          arePiecesDraggable={!isComputerThinking && feedback !== 'completed'}
          boardWidth={480}
        />
        {isComputerThinking && (
          <div className="thinking-indicator">Opponent is thinking...</div>
        )}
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
            {feedback === 'completed'
              ? 'Opening complete!'
              : isComputerThinking
              ? 'Opponent is responding...'
              : `Your move: ${nextPlayerMove || '—'}`}
          </p>
        </div>

        {feedback !== 'idle' && (
          <div className={`feedback-card ${feedback}`}>
            {feedback === 'correct' && <><span className="feedback-icon">✓</span> Correct move!</>}
            {feedback === 'wrong' && (
              <><span className="feedback-icon">✗</span> Incorrect. Expected: <strong>{currentOpening.moves[moveIndex]}</strong></>
            )}
            {feedback === 'completed' && <><span className="feedback-icon">🏆</span> Opening Mastered!</>}
          </div>
        )}

        {/* Hint section */}
        {feedback !== 'completed' && !isComputerThinking && (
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
            {hintShown && (
              <div className="hint-body">
                <span className="hint-dot" />
                {hintPiece && hintSquare
                  ? `Move the ${pieceNames[hintPiece.type]} on ${hintSquare.toUpperCase()}.`
                  : `The next move is: ${nextPlayerMove}`}
                <p className="hint-sub">The highlighted square shows which piece to move.</p>
              </div>
            )}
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
