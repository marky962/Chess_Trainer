import { Opening } from '../types';

export const openings: Opening[] = [
  {
    id: 'italian-game',
    name: 'Italian Game',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'],
    description: 'One of the oldest and most popular openings in chess.',
    explanation:
      'The Italian Game begins with 1.e4 e5 2.Nf3 Nc6 3.Bc4. White develops the bishop to c4, targeting the weak f7 pawn near Black\'s king. This opening leads to open, tactical positions with rich piece play. White aims to control the center and develop pieces quickly toward the kingside.',
  },
  {
    id: 'ruy-lopez',
    name: 'Ruy Lopez',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'],
    description: 'One of the most classic and theoretically rich openings.',
    explanation:
      'The Ruy Lopez (Spanish Opening) begins 1.e4 e5 2.Nf3 Nc6 3.Bb5. White pins the knight that defends the e5 pawn, indirectly pressuring it. Named after 16th century Spanish priest Ruy López de Segura. This is one of the most studied openings in chess, favored by world champions for centuries.',
  },
  {
    id: 'queens-gambit',
    name: "Queen's Gambit",
    moves: ['d4', 'd5', 'c4'],
    description: 'A classical opening that fights for center control.',
    explanation:
      "The Queen's Gambit begins 1.d4 d5 2.c4. White offers a pawn to gain control of the center. If Black accepts (2...dxc4), White can regain the pawn while gaining time and space. If Black declines, White keeps pressure on the center. This is not a true gambit since White can almost always recover the pawn.",
  },
  {
    id: 'sicilian-defense',
    name: 'Sicilian Defense',
    moves: ['e4', 'c5'],
    description: 'The most popular and combative response to 1.e4.',
    explanation:
      "The Sicilian Defense (1.e4 c5) is Black's most popular response to 1.e4. By playing c5, Black fights for the d4 square without committing the e-pawn. This leads to asymmetrical positions where both sides attack on different flanks. Black typically attacks on the queenside while White attacks on the kingside, leading to exciting, double-edged games.",
  },
  {
    id: 'french-defense',
    name: 'French Defense',
    moves: ['e4', 'e6', 'd4', 'd5'],
    description: 'A solid, strategic defense against 1.e4.',
    explanation:
      "The French Defense begins 1.e4 e6 2.d4 d5. Black immediately challenges White's center with d5 on the second move. Black's position is solid but slightly cramped. The light-squared bishop on c8 is often a problem piece in the French. In exchange for these concessions, Black gets a solid pawn structure and good counterplay on the queenside.",
  },
];
