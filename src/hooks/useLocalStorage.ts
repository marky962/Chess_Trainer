import { useState, useEffect } from 'react';
import { UserProgress } from '../types';
import { loadProgress, saveProgress } from '../utils/storage';

export function useUserProgress() {
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  const recordPuzzleAttempt = (puzzleId: string, correct: boolean) => {
    setProgress((prev) => {
      const alreadyCompleted = prev.completedPuzzles.includes(puzzleId);
      const newStreak = correct ? prev.currentStreak + 1 : 0;
      return {
        ...prev,
        puzzlesAttempted: prev.puzzlesAttempted + (alreadyCompleted ? 0 : 1),
        puzzlesCorrect: prev.puzzlesCorrect + (correct && !alreadyCompleted ? 1 : 0),
        currentStreak: newStreak,
        bestStreak: Math.max(prev.bestStreak, newStreak),
        completedPuzzles: correct && !alreadyCompleted
          ? [...prev.completedPuzzles, puzzleId]
          : prev.completedPuzzles,
      };
    });
  };

  const recordOpeningComplete = (openingId: string) => {
    setProgress((prev) => ({
      ...prev,
      completedOpenings: prev.completedOpenings.includes(openingId)
        ? prev.completedOpenings
        : [...prev.completedOpenings, openingId],
    }));
  };

  const recordEndgameComplete = (endgameId: string) => {
    setProgress((prev) => ({
      ...prev,
      completedEndgames: prev.completedEndgames.includes(endgameId)
        ? prev.completedEndgames
        : [...prev.completedEndgames, endgameId],
    }));
  };

  return { progress, recordPuzzleAttempt, recordOpeningComplete, recordEndgameComplete };
}
