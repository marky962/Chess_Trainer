# Chess Trainer

An interactive web-based chess training application built with React + TypeScript. Practice tactics, learn openings, master endgames, and review your games — all in one place.

## Features

- **Tactics Trainer** — 12 built-in puzzles (fork, pin, skewer, back-rank mate, mate-in-one/two, discovered attack). Drag-and-drop or click to move.
- **Opening Trainer** — Learn and practice 5 classic openings: Italian Game, Ruy Lopez, Queen's Gambit, Sicilian Defense, French Defense.
- **Endgame Trainer** — 5 essential endgame exercises: K+Q mate, K+R mate, pawn promotion, opposition, king & pawn endgame.
- **Game Review** — Paste any PGN and navigate move by move with first/prev/next/last controls.
- **Dashboard** — Track puzzles attempted, correct answers, accuracy %, current and best streaks, completed openings and endgames.
- **Local Storage** — All progress saves automatically in the browser.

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

## Project Structure

```
src/
├── components/
│   ├── ModeSelector.tsx     # Left navigation panel
│   ├── Dashboard.tsx        # Progress stats view
│   ├── TacticsTrainer.tsx   # Puzzle training mode
│   ├── OpeningTrainer.tsx   # Opening practice mode
│   ├── EndgameTrainer.tsx   # Endgame practice mode
│   └── GameReview.tsx       # PGN game review mode
├── data/
│   ├── puzzles.ts           # 12 tactical puzzles
│   ├── openings.ts          # 5 chess openings
│   └── endgames.ts          # 5 endgame exercises
├── hooks/
│   └── useLocalStorage.ts   # Progress state management
├── types/
│   └── index.ts             # TypeScript interfaces
├── utils/
│   └── storage.ts           # localStorage read/write
├── App.tsx
├── App.css
└── main.tsx
```

## How to Use

### Tactics Trainer
Select a puzzle from the left panel. The board shows the position — find the best move by clicking a piece then its destination, or drag and drop. You'll get immediate feedback. Complete puzzles are marked with a checkmark.

### Opening Trainer
Select an opening, then play each move in sequence. The right panel shows the move list and explains what move to play next. An incorrect move shows the expected move.

### Endgame Trainer
Select an exercise and read the goal. Play moves freely — the app detects checkmate (completed), stalemate (warning), and check (feedback). Reset anytime to try again.

### Game Review
Paste a PGN into the text box and click **Load Game**. Use the navigation buttons (⏮ ◀ ▶ ⏭) or click any move in the list to jump to that position. A sample game is available via the **Load Sample Game** button.
