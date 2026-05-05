import { EndgameExercise } from '../types';

export const endgames: EndgameExercise[] = [
  {
    id: 'kq-mate',
    name: 'King and Queen Mate',
    fen: '8/8/8/8/8/3k4/8/3KQ3 w - - 0 1',
    goal: 'Checkmate the black king using your king and queen.',
    explanation:
      'King and Queen vs King is the most basic checkmate. Use your queen to restrict the enemy king to the edge of the board, then coordinate your king and queen to deliver checkmate. The queen alone cannot force mate — the king must assist.',
    difficulty: 'beginner',
    playerToMove: 'w',
  },
  {
    id: 'kr-mate',
    name: 'King and Rook Mate',
    fen: '8/8/8/8/8/3k4/8/3KR3 w - - 0 1',
    goal: 'Checkmate the black king using your king and rook.',
    explanation:
      'King and Rook vs King requires the Lawnmower or Box technique. Push the enemy king to the edge using your rook to cut off ranks/files, then box it in. Your king must be active — without king support, the rook cannot deliver checkmate.',
    difficulty: 'beginner',
    playerToMove: 'w',
  },
  {
    id: 'pawn-promotion',
    name: 'Pawn Promotion',
    fen: '8/4P3/8/8/8/8/8/4K1k1 w - - 0 1',
    goal: 'Promote the pawn to a queen and checkmate the black king.',
    explanation:
      'When you promote a pawn, you typically choose a queen for maximum power. After promotion, coordinate the new queen with your king to deliver checkmate. Be careful of stalemate — if the enemy king has no legal moves and is not in check, the game is a draw!',
    difficulty: 'beginner',
    playerToMove: 'w',
  },
  {
    id: 'opposition',
    name: 'The Opposition',
    fen: '8/8/8/3k4/8/3K4/8/8 w - - 0 1',
    goal: 'Use the concept of opposition to outmaneuver the black king.',
    explanation:
      'Opposition occurs when two kings face each other with one square between them. The player who does NOT have to move is said to have the opposition. In king endgames, having the opposition is a key advantage. Try to take the opposition and push the enemy king back.',
    difficulty: 'intermediate',
    playerToMove: 'w',
  },
  {
    id: 'kp-endgame',
    name: 'King and Pawn Endgame',
    fen: '8/8/8/8/8/4k3/4P3/4K3 w - - 0 1',
    goal: 'Promote the e-pawn to win the game.',
    explanation:
      'In king and pawn endgames, the key concept is the "Rule of the Square." If the enemy king can reach the square defined by the pawn\'s path to promotion, it can stop the pawn. Your king must escort the pawn to promotion. Use the opposition to force the enemy king aside.',
    difficulty: 'intermediate',
    playerToMove: 'w',
  },
];
