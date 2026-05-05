import React, { useState, useCallback, useEffect } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';
import { EndgameExercise } from '../types';
import { endgames } from '../data/endgames';

interface Props {
  completedEndgames: string[];
  onComplete: (endgameId: string) => void;
}

type Feedback = 'idle' | 'correct' | 'wrong' | 'completed' | 'stalemate';

export default function EndgameTrainer({ completedEndgames, onComplete }: Props) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [game, setGame] = useState<Chess>(() => new Chess(endgames[0].fen));
  const [feedback, setFeedback] = useState<Feedback>('idle');
  const [optionSquares, setOptionSquares] = useState<Record<string, object>>({});
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [moveHistory, setMoveHistory] = useState<string[]>([]);
  const [isComputerThinking, setIsComputerThinking] = useState(false);
  // hintIndex tracks which progressive hint to show (-1 = none shown yet)
  const [hintIndex, setHintIndex] = useState(-1);

  const currentEndgame: EndgameExercise = endgames[selectedIndex];
  const computerColor = currentEndgame.playerToMove === 'w' ? 'b' : 'w';

  const resetExercise = useCallback((exercise: EndgameExercise) => {
    setGame(new Chess(exercise.fen));
    setFeedback('idle');
    setOptionSquares({});
    setSelectedSquare(null);
    setLastMove(null);
    setMoveHistory([]);
    setIsComputerThinking(false);
    setHintIndex(-1);
  }, []);

  useEffect(() => {
    resetExercise(currentEndgame);
  }, [selectedIndex, currentEndgame, resetExercise]);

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

  const playComputerMove = useCallback((currentGame: Chess) => {
    const legalMoves = currentGame.moves({ verbose: true });
    if (legalMoves.length === 0) return;

    const chosen = legalMoves[Math.floor(Math.random() * legalMoves.length)];
    const afterComputer = new Chess(currentGame.fen());
    const compMove = afterComputer.move(chosen);

    if (!compMove) return;

    setGame(afterComputer);
    setLastMove({ from: compMove.from, to: compMove.to });
    setMoveHistory((prev) => [...prev, compMove.san]);
    setIsComputerThinking(false);

    if (afterComputer.isStalemate() || afterComputer.isDraw()) {
      setFeedback('stalemate');
    } else {
      setFeedback('idle');
    }
  }, []);

  const handleSquareClick = (square: string) => {
    if (feedback === 'completed' || feedback === 'stalemate' || isComputerThinking) return;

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
    if (piece && piece.color === currentEndgame.playerToMove) {
      setSelectedSquare(square);
      setOptionSquares(getHighlightSquares(square, game));
    }
  };

  const tryMove = (from: string, to: string) => {
    const newGame = new Chess(game.fen());
    const move = newGame.move({ from, to, promotion: 'q' });

    if (!move) {
      setSelectedSquare(null);
      setOptionSquares({});
      return;
    }

    setGame(newGame);
    setLastMove({ from, to });
    setSelectedSquare(null);
    setOptionSquares({});
    setMoveHistory((prev) => [...prev, move.san]);

    if (newGame.isCheckmate()) {
      setFeedback('completed');
      onComplete(currentEndgame.id);
      return;
    }

    if (newGame.isStalemate() || newGame.isDraw()) {
      setFeedback('stalemate');
      return;
    }

    if (newGame.isCheck()) {
      setFeedback('correct');
    }

    setIsComputerThinking(true);
    setTimeout(() => playComputerMove(newGame), 700);
  };

  const onPieceDrop = (from: string, to: string) => {
    if (feedback === 'completed' || feedback === 'stalemate' || isComputerThinking) return false;
    const piece = game.get(from as never);
    if (!piece || piece.color !== currentEndgame.playerToMove) return false;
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

  const showNextHint = () => {
    setHintIndex((i) => Math.min(i + 1, currentEndgame.hints.length - 1));
  };

  const hideHints = () => setHintIndex(-1);

  const difficultyColor = { beginner: '#22c55e', intermediate: '#f59e0b', advanced: '#ef4444' };
  const hintsRevealed = hintIndex >= 0 ? currentEndgame.hints.slice(0, hintIndex + 1) : [];
  const hasMoreHints = hintIndex < currentEndgame.hints.length - 1;

  return (
    <div className="trainer-layout">
      <div className="trainer-sidebar">
        <h3 className="sidebar-title">Endgame Exercises</h3>
        <ul className="puzzle-list">
          {endgames.map((e, i) => (
            <li key={e.id}>
              <button
                className={`puzzle-item ${selectedIndex === i ? 'active' : ''} ${completedEndgames.includes(e.id) ? 'completed' : ''}`}
                onClick={() => setSelectedIndex(i)}
              >
                <span className="puzzle-info">
                  <span className="puzzle-theme">{e.name}</span>
                  <span className="puzzle-diff" style={{ color: difficultyColor[e.difficulty] }}>
                    {e.difficulty}
                  </span>
                </span>
                {completedEndgames.includes(e.id) && <span className="check">✓</span>}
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
          boardOrientation={currentEndgame.playerToMove === 'w' ? 'white' : 'black'}
          arePiecesDraggable={!isComputerThinking && feedback !== 'completed' && feedback !== 'stalemate'}
          boardWidth={480}
        />
        {isComputerThinking && (
          <div className="thinking-indicator">Opponent is thinking...</div>
        )}
      </div>

      <div className="trainer-panel">
        <div className="panel-card">
          <h3 className="panel-title">{currentEndgame.name}</h3>
          <span className="tag" style={{ background: difficultyColor[currentEndgame.difficulty] }}>
            {currentEndgame.difficulty}
          </span>
          <div className="goal-box">
            <strong>Goal:</strong> {currentEndgame.goal}
          </div>
          <p className="panel-desc">{currentEndgame.explanation}</p>
          <p className="turn-indicator">
            You play: {currentEndgame.playerToMove === 'w' ? '⬜ White' : '⬛ Black'} &nbsp;|&nbsp;
            Computer: {computerColor === 'b' ? '⬛ Black' : '⬜ White'}
          </p>
        </div>

        {feedback !== 'idle' && (
          <div className={`feedback-card ${feedback}`}>
            {feedback === 'correct' && <><span className="feedback-icon">✓</span> Check! Keep the pressure on.</>}
            {feedback === 'wrong' && <><span className="feedback-icon">✗</span> That move doesn't work.</>}
            {feedback === 'completed' && <><span className="feedback-icon">🏆</span> Checkmate! Excellent!</>}
            {feedback === 'stalemate' && <><span className="feedback-icon">⚠️</span> Stalemate — that's a draw. Try again!</>}
          </div>
        )}

        {/* Progressive hint section */}
        {feedback !== 'completed' && (
          <div className="panel-card">
            <div className="hint-header">
              <h4>Need a hint?</h4>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                {hasMoreHints && (
                  <button className="btn btn-hint" onClick={showNextHint}>
                    {hintIndex === -1 ? 'Show Hint' : 'Next Hint'}
                  </button>
                )}
                {hintIndex >= 0 && (
                  <button className="btn btn-secondary" style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem' }} onClick={hideHints}>
                    Hide
                  </button>
                )}
              </div>
            </div>
            {hintsRevealed.length > 0 && (
              <ul className="hint-list">
                {hintsRevealed.map((h, i) => (
                  <li key={i} className="hint-body">
                    <span className="hint-dot" />
                    {h}
                  </li>
                ))}
              </ul>
            )}
            {!hasMoreHints && hintIndex >= 0 && (
              <p className="hint-sub" style={{ marginTop: '0.4rem' }}>All hints shown. Keep practicing!</p>
            )}
          </div>
        )}

        {moveHistory.length > 0 && (
          <div className="panel-card">
            <h4>Moves Played</h4>
            <div className="move-list">
              {moveHistory.map((san, i) => (
                <span key={i}>
                  {i % 2 === 0 && <span className="move-num">{Math.floor(i / 2) + 1}.</span>}
                  <span className="move-san done">{san} </span>
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="panel-actions">
          <button className="btn btn-secondary" onClick={() => resetExercise(currentEndgame)}>
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}
