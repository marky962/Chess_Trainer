# Chess Trainer

An interactive web-based chess training application built with React + TypeScript. Practice tactics, study openings, master endgames, play full games against an AI engine, and track your weaknesses over time — all in the browser with no backend required.

## Features

### Full Game Trainer
- Play against a custom minimax AI engine with 5 skill levels (Beginner → Expert)
- **Adaptive difficulty** — the AI automatically levels up or down after each game
- 4 AI personalities (Aggressive, Positional, Solid, Tactical) with distinct playing styles
- Opening book for realistic early-game play
- **Live evaluation bar** showing the position score as you play
- Captured pieces display with material advantage count
- **Trainer Mode** — shows engine best/second-best move arrows and a plain-English explanation on every move
- **Post-game analysis** — every move is graded (Best / Excellent / Good / Inaccuracy / Mistake / Blunder) with accuracy score using the Chess.com formula
- **Mistake drill** — replay each blunder/mistake position and find the improvement yourself

### Weakness Assessment
- After reviewing a game, mistakes are automatically **categorised** by type:
  - Hanging Pieces, Missed Tactics, Missed Checkmate, Opening Errors, Endgame Errors, Positional Errors
- Per-game **weakness summary** panel in the review screen with bar chart and focused tip
- **Dashboard Insights** aggregated across your last 10 analyzed games:
  - Accuracy trend bar chart (last 5 games)
  - Phase accuracy breakdown (Opening / Middlegame / Endgame)
  - Top weakness categories ranked by frequency
  - One-click buttons to jump to the recommended training mode

### Tactics Trainer
- 30 puzzles across 8 themes: Fork, Pin, Skewer, Mate-in-One, Mate-in-Two, Discovered Attack, Double Check, Back-Rank Mate
- Filter by theme and difficulty (Beginner / Intermediate / Advanced)
- Piece-level hints, streak tracking, and instant feedback

### Opening Trainer
- Practice 5 classic openings: Italian Game, Ruy Lopez, Queen's Gambit, Sicilian Defense, French Defense
- Auto-plays correct black responses; shows expected move on error
- Hint highlights the correct from-square

### Endgame Trainer
- 5 essential exercises: K+Q mate, K+R mate, pawn promotion, opposition, king & pawn endgame
- Progressive 3-level hints revealed one at a time

### Game Review
- Paste any PGN and navigate move by move (⏮ ◀ ▶ ⏭)

### Dashboard
- Puzzle attempts, accuracy %, current and best streaks
- Openings and endgames completion progress
- **Performance Insights** — accuracy trend, phase breakdown, weakness profile, and training recommendations (populated after reviewing full games)

## Getting Started

```bash
npm install
npm run dev
```

Then open [http://localhost:5173](http://localhost:5173) in your browser.

## Build for Production

```bash
npm run build
npm run preview
```

## Tech Stack

- React 18 + TypeScript
- [chess.js](https://github.com/jhlywa/chess.js) — chess rules and move validation
- [react-chessboard](https://github.com/Clariity/react-chessboard) — interactive board UI
- Vite — development server and bundler
- Custom minimax engine with alpha-beta pruning, PST evaluation, pawn structure, and king safety scoring

## Project Structure

```
src/
├── components/
│   ├── ModeSelector.tsx      # Left navigation panel
│   ├── Dashboard.tsx         # Progress stats + weakness profile
│   ├── FullGameTrainer.tsx   # Full game vs AI with analysis and drills
│   ├── TacticsTrainer.tsx    # Puzzle training mode
│   ├── OpeningTrainer.tsx    # Opening practice mode
│   ├── EndgameTrainer.tsx    # Endgame practice mode
│   └── GameReview.tsx        # PGN game review mode
├── data/
│   ├── puzzles.ts            # 30 tactical puzzles
│   ├── openings.ts           # 5 chess openings
│   └── endgames.ts           # 5 endgame exercises
├── hooks/
│   └── useLocalStorage.ts    # Progress state management with auto-save
├── types/
│   └── index.ts              # TypeScript interfaces
├── utils/
│   ├── chessAI.ts            # Engine: minimax, evaluation, analysis, move categorisation
│   └── storage.ts            # localStorage read/write (progress + game history)
├── App.tsx
├── App.css
└── main.tsx
```

## How to Use

### Full Game Trainer
1. Choose **Adaptive** or **Manual** difficulty, then toggle **Trainer Mode** if you want move suggestions.
2. Pick your color and start playing.
3. After the game ends, click **Review Game** to see every move graded with engine analysis.
4. Check the **Weakness Summary** card in the review panel to see what type of mistakes cost you the most.
5. Hit **Drill Mistakes** to replay each blunder position and find the best move yourself.
6. Your weakness data is saved — open the **Dashboard** after several games to see your weakness profile and get targeted training recommendations.

### Tactics Trainer
Select a puzzle (optionally filter by theme/difficulty). Click a piece then its destination, or drag and drop. A hint highlights which piece to move if you're stuck. Completed puzzles are marked with a checkmark.

### Opening Trainer
Select an opening, then play each white move in sequence. Incorrect moves reveal the expected move. Use hints to see which piece to move.

### Endgame Trainer
Select an exercise, read the goal, and play freely. The app detects checkmate (success), stalemate (warning), and check. Reveal up to 3 progressive hints if you need guidance.

### Game Review
Paste a PGN into the text box and click **Load Game**. Navigate with the buttons or click any move in the list. A sample game is available via **Load Sample Game**.
