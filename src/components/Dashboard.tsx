import React from 'react';
import { UserProgress, TrainingMode, MistakeType, GameRecord } from '../types';
import { puzzles } from '../data/puzzles';
import { openings } from '../data/openings';
import { endgames } from '../data/endgames';
import { resetProgress, loadGameHistory } from '../utils/storage';

interface Props {
  progress: UserProgress;
  onReset: () => void;
  onModeChange: (mode: TrainingMode) => void;
}

const MISTAKE_INFO: Record<MistakeType, { label: string; color: string; tip: string; mode: TrainingMode; action: string }> = {
  hung_piece:      { label: 'Hanging Pieces',   color: '#ef4444', tip: 'Before moving, check that none of your pieces will be left undefended.',              mode: 'tactics',   action: 'Practice Tactics' },
  missed_tactic:   { label: 'Missed Tactics',   color: '#f97316', tip: 'Train your pattern recognition — forks, pins, and discovered attacks.',              mode: 'tactics',   action: 'Practice Tactics' },
  missed_mate:     { label: 'Missed Checkmate', color: '#a855f7', tip: 'Solve mate-in-one and mate-in-two puzzles to sharpen calculation.',                  mode: 'tactics',   action: 'Tactics Puzzles' },
  opening_mistake: { label: 'Opening Errors',   color: '#eab308', tip: 'Learn solid opening lines so you reach the middlegame with a good position.',         mode: 'openings',  action: 'Practice Openings' },
  endgame_mistake: { label: 'Endgame Errors',   color: '#3b82f6', tip: 'Master basic endgame technique — king activity and pawn promotion are key.',          mode: 'endgames',  action: 'Practice Endgames' },
  positional:      { label: 'Positional Errors', color: '#94a3b8', tip: 'Use Trainer Mode in Full Game to see the engine\'s reasoning on each move.',         mode: 'fullgame',  action: 'Full Game + Trainer' },
};

function accColor(acc: number): string {
  if (acc >= 80) return '#22c55e';
  if (acc >= 65) return '#84cc16';
  if (acc >= 50) return '#f59e0b';
  return '#ef4444';
}

function computeWeaknessProfile(history: GameRecord[]) {
  const counts: Record<MistakeType, number> = {
    hung_piece: 0, missed_tactic: 0, missed_mate: 0,
    opening_mistake: 0, endgame_mistake: 0, positional: 0,
  };
  let totalAcc = 0;
  let accCount = 0;

  for (const rec of history) {
    for (const m of rec.mistakes) counts[m.type]++;
    if (rec.accuracy !== null) { totalAcc += rec.accuracy; accCount++; }
  }

  const sorted = (Object.entries(counts) as [MistakeType, number][])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);

  const avgAccuracy = accCount > 0 ? Math.round(totalAcc / accCount) : null;
  return { sorted, avgAccuracy };
}

export default function Dashboard({ progress, onReset, onModeChange }: Props) {
  const tacticAccuracy =
    progress.puzzlesAttempted > 0
      ? Math.round((progress.puzzlesCorrect / progress.puzzlesAttempted) * 100)
      : 0;

  const handleReset = () => {
    if (window.confirm('Reset all progress? This cannot be undone.')) {
      resetProgress();
      onReset();
    }
  };

  const gameHistory = loadGameHistory();
  const recentGames = gameHistory.slice(0, 10);
  const last5 = gameHistory.filter(r => r.accuracy !== null).slice(0, 5).reverse();
  const { sorted: weaknessSorted, avgAccuracy } = computeWeaknessProfile(recentGames);
  const totalMistakes = weaknessSorted.reduce((s, [, n]) => s + n, 0);

  // Phase accuracy across analyzed games
  const phaseAcc = (['opening', 'middlegame', 'endgame'] as const).map(phase => {
    const vals = recentGames.map(r => r.phaseAccuracy[phase]).filter((v): v is number => v !== null);
    return { phase, avg: vals.length > 0 ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null };
  });

  return (
    <div className="dashboard">
      <h2 className="section-title">Your Progress Dashboard</h2>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{progress.puzzlesAttempted}</div>
          <div className="stat-label">Puzzles Attempted</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{progress.puzzlesCorrect}</div>
          <div className="stat-label">Correct Answers</div>
        </div>
        <div className="stat-card">
          <div className="stat-value accent">{tacticAccuracy}%</div>
          <div className="stat-label">Puzzle Accuracy</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{progress.bestStreak}</div>
          <div className="stat-label">Best Streak</div>
        </div>
        <div className="stat-card">
          <div className="stat-value highlight">{progress.currentStreak}</div>
          <div className="stat-label">Current Streak</div>
        </div>
      </div>

      {/* ── Performance Insights ── */}
      <div className="progress-section">
        <h3>Performance Insights</h3>

        {gameHistory.length === 0 ? (
          <p className="progress-text" style={{ opacity: 0.6 }}>
            Play and review full games to see your weakness profile here.
          </p>
        ) : (
          <>
            {/* Accuracy trend */}
            {last5.length > 0 && (
              <div style={{ marginBottom: '1.25rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                    Last {last5.length} game{last5.length > 1 ? 's' : ''} accuracy
                  </span>
                  {avgAccuracy !== null && (
                    <span style={{ fontSize: '0.8rem', fontWeight: 700, color: accColor(avgAccuracy) }}>
                      avg {avgAccuracy}%
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'flex-end' }}>
                  {last5.map((rec, i) => {
                    const acc = rec.accuracy!;
                    const h = Math.max(20, Math.round(acc * 0.6));
                    return (
                      <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.2rem' }}>
                        <span style={{ fontSize: '0.65rem', color: accColor(acc), fontWeight: 700 }}>{acc}%</span>
                        <div style={{
                          width: '28px', height: `${h}px`,
                          background: accColor(acc),
                          borderRadius: '3px 3px 0 0',
                          opacity: 0.85,
                        }} />
                        <span style={{ fontSize: '0.6rem', color: '#475569' }}>
                          {rec.result === 'win' ? 'W' : rec.result === 'loss' ? 'L' : 'D'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Phase accuracy */}
            {phaseAcc.some(p => p.avg !== null) && (
              <div style={{ marginBottom: '1.25rem' }}>
                <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '0.5rem' }}>Accuracy by phase</div>
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  {phaseAcc.map(({ phase, avg }) => avg !== null ? (
                    <div key={phase} style={{
                      flex: 1, padding: '0.5rem 0.6rem',
                      background: 'rgba(255,255,255,0.04)',
                      border: `1px solid ${accColor(avg)}44`,
                      borderRadius: '6px', textAlign: 'center',
                    }}>
                      <div style={{ fontSize: '1rem', fontWeight: 800, color: accColor(avg) }}>{avg}%</div>
                      <div style={{ fontSize: '0.68rem', color: '#64748b', textTransform: 'capitalize', marginTop: '0.1rem' }}>{phase}</div>
                    </div>
                  ) : null)}
                </div>
              </div>
            )}

            {/* Top weaknesses */}
            {weaknessSorted.length > 0 && (
              <div>
                <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '0.6rem' }}>
                  Top weaknesses across {recentGames.length} analyzed game{recentGames.length > 1 ? 's' : ''}
                </div>
                {weaknessSorted.slice(0, 4).map(([type, count]) => {
                  const info = MISTAKE_INFO[type];
                  const pct = Math.round((count / totalMistakes) * 100);
                  return (
                    <div key={type} style={{ marginBottom: '1rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                        <span style={{ fontSize: '0.8rem', fontWeight: 700, color: info.color }}>{info.label}</span>
                        <span style={{ fontSize: '0.72rem', color: '#64748b' }}>{count} time{count > 1 ? 's' : ''}</span>
                      </div>
                      <div style={{ height: '5px', background: 'rgba(255,255,255,0.06)', borderRadius: '3px', marginBottom: '0.35rem' }}>
                        <div style={{ height: '100%', width: `${pct}%`, background: info.color, borderRadius: '3px' }} />
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
                        <p style={{ fontSize: '0.72rem', color: '#64748b', margin: 0, lineHeight: 1.5, flex: 1 }}>{info.tip}</p>
                        <button
                          className="btn btn-secondary"
                          style={{ fontSize: '0.68rem', padding: '0.2rem 0.6rem', whiteSpace: 'nowrap', flexShrink: 0 }}
                          onClick={() => onModeChange(info.mode)}
                        >
                          {info.action}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      <div className="progress-section">
        <h3>Tactics Progress</h3>
        <div className="progress-bar-container">
          <div
            className="progress-bar"
            style={{ width: `${(progress.completedPuzzles.length / puzzles.length) * 100}%` }}
          />
        </div>
        <p className="progress-text">
          {progress.completedPuzzles.length} / {puzzles.length} puzzles solved
        </p>
      </div>

      <div className="progress-section">
        <h3>Openings Progress</h3>
        <div className="progress-bar-container">
          <div
            className="progress-bar openings"
            style={{ width: `${(progress.completedOpenings.length / openings.length) * 100}%` }}
          />
        </div>
        <p className="progress-text">
          {progress.completedOpenings.length} / {openings.length} openings completed
        </p>
        <div className="completed-list">
          {openings.map((o) => (
            <span key={o.id} className={`badge ${progress.completedOpenings.includes(o.id) ? 'done' : 'todo'}`}>
              {progress.completedOpenings.includes(o.id) ? '✓' : '○'} {o.name}
            </span>
          ))}
        </div>
      </div>

      <div className="progress-section">
        <h3>Endgames Progress</h3>
        <div className="progress-bar-container">
          <div
            className="progress-bar endgames"
            style={{ width: `${(progress.completedEndgames.length / endgames.length) * 100}%` }}
          />
        </div>
        <p className="progress-text">
          {progress.completedEndgames.length} / {endgames.length} endgames completed
        </p>
        <div className="completed-list">
          {endgames.map((e) => (
            <span key={e.id} className={`badge ${progress.completedEndgames.includes(e.id) ? 'done' : 'todo'}`}>
              {progress.completedEndgames.includes(e.id) ? '✓' : '○'} {e.name}
            </span>
          ))}
        </div>
      </div>

      <div className="dashboard-footer">
        <p className="last-updated">Last updated: {new Date(progress.lastUpdated).toLocaleString()}</p>
        <button className="btn btn-danger" onClick={handleReset}>
          Reset Progress
        </button>
      </div>
    </div>
  );
}
