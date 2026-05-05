import React from 'react';
import { UserProgress } from '../types';
import { puzzles } from '../data/puzzles';
import { openings } from '../data/openings';
import { endgames } from '../data/endgames';
import { resetProgress } from '../utils/storage';

interface Props {
  progress: UserProgress;
  onReset: () => void;
}

export default function Dashboard({ progress, onReset }: Props) {
  const accuracy =
    progress.puzzlesAttempted > 0
      ? Math.round((progress.puzzlesCorrect / progress.puzzlesAttempted) * 100)
      : 0;

  const handleReset = () => {
    if (window.confirm('Reset all progress? This cannot be undone.')) {
      resetProgress();
      onReset();
    }
  };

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
          <div className="stat-value accent">{accuracy}%</div>
          <div className="stat-label">Accuracy</div>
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
