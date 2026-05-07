import React, { useState } from 'react';
import { TrainingMode } from './types';
import { useUserProgress } from './hooks/useLocalStorage';
import ModeSelector from './components/ModeSelector';
import Dashboard from './components/Dashboard';
import TacticsTrainer from './components/TacticsTrainer';
import OpeningTrainer from './components/OpeningTrainer';
import EndgameTrainer from './components/EndgameTrainer';
import GameReview from './components/GameReview';
import FullGameTrainer from './components/FullGameTrainer';
import { defaultProgress } from './utils/storage';
import './App.css';

export default function App() {
  const [mode, setMode] = useState<TrainingMode>('dashboard');
  const { progress, recordPuzzleAttempt, recordOpeningComplete, recordEndgameComplete } = useUserProgress();

  const handleReset = () => {
    window.location.reload();
  };

  return (
    <div className="app">
      <aside className="app-sidebar">
        <ModeSelector currentMode={mode} onSelect={setMode} />
      </aside>

      <main className="app-main">
        {mode === 'dashboard' && (
          <Dashboard progress={progress} onReset={handleReset} onModeChange={setMode} />
        )}
        {mode === 'tactics' && (
          <TacticsTrainer progress={progress} onAttempt={recordPuzzleAttempt} />
        )}
        {mode === 'openings' && (
          <OpeningTrainer
            completedOpenings={progress.completedOpenings}
            onComplete={recordOpeningComplete}
          />
        )}
        {mode === 'endgames' && (
          <EndgameTrainer
            completedEndgames={progress.completedEndgames}
            onComplete={recordEndgameComplete}
          />
        )}
        {mode === 'review' && <GameReview />}
        {mode === 'fullgame' && <FullGameTrainer />}
      </main>
    </div>
  );
}
