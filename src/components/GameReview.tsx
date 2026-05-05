import React, { useState } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';

interface MoveRecord {
  fen: string;
  san: string;
  moveNumber: number;
  color: 'w' | 'b';
}

const SAMPLE_PGN = `[Event "Sample Game"]
[White "Player 1"]
[Black "Player 2"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. d4 exd4 7. O-O d3 8. Qb3 Qf6 9. e5 Qg6 10. Re1 Nge7 1-0`;

export default function GameReview() {
  const [pgn, setPgn] = useState('');
  const [moves, setMoves] = useState<MoveRecord[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);

  const parsePGN = () => {
    try {
      const chess = new Chess();
      chess.loadPgn(pgn.trim());
      const history = chess.history({ verbose: true });

      if (history.length === 0) {
        setError('No moves found in PGN.');
        return;
      }

      // Rebuild positions from the start
      const replay = new Chess();
      const records: MoveRecord[] = [];

      history.forEach((move, i) => {
        replay.move(move.san);
        records.push({
          fen: replay.fen(),
          san: move.san,
          moveNumber: Math.floor(i / 2) + 1,
          color: move.color,
        });
      });

      setMoves(records);
      setCurrentIndex(-1);
      setError('');
      setLoaded(true);
    } catch {
      setError('Invalid PGN format. Please check and try again.');
      setLoaded(false);
    }
  };

  const currentFen = currentIndex === -1
    ? 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
    : moves[currentIndex].fen;

  const currentMove = currentIndex >= 0 ? moves[currentIndex] : null;

  const goFirst = () => setCurrentIndex(-1);
  const goPrev = () => setCurrentIndex((i) => Math.max(i - 1, -1));
  const goNext = () => setCurrentIndex((i) => Math.min(i + 1, moves.length - 1));
  const goLast = () => setCurrentIndex(moves.length - 1);

  const getLastMoveHighlight = () => {
    if (currentIndex < 0) return {};
    const chess = new Chess(currentFen);
    // Reconstruct previous position to get the last move squares
    if (currentIndex === 0) {
      // first move — highlight based on common start squares would be complex, skip
      return {};
    }
    return {};
  };

  return (
    <div className="trainer-layout">
      <div className="trainer-sidebar">
        <h3 className="sidebar-title">Move List</h3>
        {loaded ? (
          <div className="review-move-list">
            <button
              className={`review-move-item ${currentIndex === -1 ? 'active' : ''}`}
              onClick={() => setCurrentIndex(-1)}
            >
              Start
            </button>
            {moves.map((m, i) => (
              <span key={i}>
                {m.color === 'w' && (
                  <span className="review-move-num">{m.moveNumber}.</span>
                )}
                <button
                  className={`review-move-item ${currentIndex === i ? 'active' : ''}`}
                  onClick={() => setCurrentIndex(i)}
                >
                  {m.san}
                </button>
              </span>
            ))}
          </div>
        ) : (
          <p className="sidebar-hint">Load a game to see move list.</p>
        )}
      </div>

      <div className="board-area">
        <Chessboard
          position={currentFen}
          customSquareStyles={getLastMoveHighlight()}
          arePiecesDraggable={false}
          boardWidth={480}
        />
      </div>

      <div className="trainer-panel">
        <div className="panel-card">
          <h3 className="panel-title">Game Review</h3>
          <p className="panel-desc">Paste a PGN to analyze a game move by move.</p>
          <textarea
            className="pgn-input"
            value={pgn}
            onChange={(e) => setPgn(e.target.value)}
            placeholder="Paste your PGN here..."
            rows={8}
          />
          <button className="btn btn-primary" style={{ marginTop: '0.5rem', width: '100%' }} onClick={parsePGN}>
            Load Game
          </button>
          <button
            className="btn btn-secondary"
            style={{ marginTop: '0.5rem', width: '100%' }}
            onClick={() => setPgn(SAMPLE_PGN)}
          >
            Load Sample Game
          </button>
          {error && <div className="feedback-card wrong" style={{ marginTop: '0.5rem' }}>{error}</div>}
        </div>

        {loaded && (
          <div className="panel-card">
            <h4>Navigation</h4>
            {currentMove ? (
              <div className="current-move-display">
                <span className="move-num-big">{currentMove.moveNumber}{currentMove.color === 'w' ? '.' : '...'}</span>
                <span className="move-san-big">{currentMove.san}</span>
              </div>
            ) : (
              <div className="current-move-display">
                <span className="move-san-big">Starting Position</span>
              </div>
            )}
            <div className="review-controls">
              <button className="btn btn-nav" onClick={goFirst} disabled={currentIndex === -1}>⏮</button>
              <button className="btn btn-nav" onClick={goPrev} disabled={currentIndex === -1}>◀</button>
              <button className="btn btn-nav" onClick={goNext} disabled={currentIndex === moves.length - 1}>▶</button>
              <button className="btn btn-nav" onClick={goLast} disabled={currentIndex === moves.length - 1}>⏭</button>
            </div>
            <p className="move-counter">
              Move {currentIndex + 1} of {moves.length}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
