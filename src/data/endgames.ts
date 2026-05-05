import { EndgameExercise } from '../types';

export const endgames: EndgameExercise[] = [
  {
    id: 'kq-mate',
    name: 'King and Queen Mate',
    fen: '8/8/8/8/8/3k4/8/3KQ3 w - - 0 1',
    goal: 'Checkmate the black king using your king and queen.',
    explanation:
      'King and Queen vs King is the most basic checkmate. Use your queen to restrict the enemy king to the edge of the board, then coordinate your king and queen to deliver checkmate. The queen alone cannot force mate — the king must assist.',
    hints: [
      'Move your king toward the center first — it needs to support the queen.',
      'Use the queen to cut off the enemy king from the center, pushing it toward an edge or corner.',
      'Once the king is near the edge, bring your king close, then deliver checkmate with the queen on the back rank.',
    ],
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
    hints: [
      'Use the rook to cut off a rank or file, restricting the enemy king\'s movement — imagine drawing a box around it.',
      'Bring your king toward the enemy king. The two kings must "oppose" each other to make progress.',
      'When the enemy king reaches the edge of the board, use the rook to deliver checkmate along the back rank or file with your king supporting.',
    ],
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
    hints: [
      'The pawn is one step from promotion — advance it to e8 and choose a queen.',
      'After promoting, avoid giving stalemate! Make sure the enemy king always has at least one legal move until you are ready to deliver checkmate.',
      'Use the queen to cut off the king and force it to the edge, then checkmate with king + queen coordination.',
    ],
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
    hints: [
      'Direct opposition means the two kings face each other with exactly one square between them. You want to be the one who is NOT on move in that position.',
      'Move your king to take the opposition — get on the same file or rank as the enemy king with one square separating them, when it is their turn to move.',
      'Once you have the opposition, advance your king — the enemy king is forced to give way. Keep following until it is pushed to the edge.',
    ],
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
    hints: [
      'Your king must lead the pawn — move the king forward first rather than pushing the pawn immediately.',
      'Try to get your king to the square directly in front of the pawn (e3) and then take the opposition against the enemy king.',
      'Once your king is in front of the pawn and you have the opposition, push the pawn forward. The enemy king cannot block both your king and the pawn.',
    ],
    difficulty: 'intermediate',
    playerToMove: 'w',
  },
];
