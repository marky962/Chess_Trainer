import React from 'react';
import { TrainingMode } from '../types';

interface Props {
  currentMode: TrainingMode;
  onSelect: (mode: TrainingMode) => void;
}

const modes: { id: TrainingMode; label: string; icon: string; description: string }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊', description: 'Your progress stats' },
  { id: 'tactics', label: 'Tactics', icon: '⚔️', description: 'Solve tactical puzzles' },
  { id: 'openings', label: 'Openings', icon: '📖', description: 'Learn chess openings' },
  { id: 'fullgame', label: 'Full Game', icon: '♟', description: 'Adaptive full game vs AI' },
  { id: 'endgames', label: 'Endgames', icon: '♟️', description: 'Practice endgame techniques' },
  { id: 'review', label: 'Game Review', icon: '🔍', description: 'Analyze your games' },
];

export default function ModeSelector({ currentMode, onSelect }: Props) {
  return (
    <nav className="mode-selector">
      <div className="mode-selector-header">
        <span className="app-logo">♔</span>
        <h1 className="app-title">Chess Trainer</h1>
      </div>
      <ul className="mode-list">
        {modes.map((mode) => (
          <li key={mode.id}>
            <button
              className={`mode-btn ${currentMode === mode.id ? 'active' : ''}`}
              onClick={() => onSelect(mode.id)}
            >
              <span className="mode-icon">{mode.icon}</span>
              <span className="mode-info">
                <span className="mode-label">{mode.label}</span>
                <span className="mode-desc">{mode.description}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
