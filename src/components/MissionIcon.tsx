import React from 'react';
import {
  Apple,
  Award,
  Bed,
  Bike,
  BookOpen,
  Box,
  Compass,
  Film,
  Gift,
  Heart,
  Moon,
  Sparkles,
  Star,
  Tent,
  Trophy,
  Utensils
} from 'lucide-react';

export const MISSION_ICON_OPTIONS = [
  { id: 'sparkles', label: 'Brilho / Higiene' },
  { id: 'bed', label: 'Cama / Quarto' },
  { id: 'book', label: 'Livro / Estudos' },
  { id: 'apple', label: 'Maçã / Alimentação' },
  { id: 'heart', label: 'Coração / Movimento' },
  { id: 'moon', label: 'Lua / Sono' },
  { id: 'box', label: 'Caixa / Brinquedos' },
  { id: 'compass', label: 'Bússola / Especial' }
];

export const REWARD_ICON_OPTIONS = [
  { id: 'gift', label: 'Presente Surpresa' },
  { id: 'film', label: 'Sessão Cinema' },
  { id: 'bike', label: 'Passeio / Parque' },
  { id: 'tent', label: 'Acampamento / Cabana' },
  { id: 'utensils', label: 'Receita Especial' },
  { id: 'trophy', label: 'Troféu Conquista' },
  { id: 'award', label: 'Medalha de Ouro' }
];

export function DynamicIcon({
  name,
  className = 'w-5 h-5'
}: {
  name: string;
  className?: string;
}) {
  switch (name) {
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'bed':
      return <Bed className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'apple':
      return <Apple className={className} />;
    case 'heart':
      return <Heart className={className} />;
    case 'moon':
      return <Moon className={className} />;
    case 'box':
      return <Box className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'film':
      return <Film className={className} />;
    case 'bike':
      return <Bike className={className} />;
    case 'tent':
      return <Tent className={className} />;
    case 'utensils':
      return <Utensils className={className} />;
    case 'trophy':
      return <Trophy className={className} />;
    case 'award':
      return <Award className={className} />;
    case 'gift':
      return <Gift className={className} />;
    default:
      return <Star className={className} />;
  }
}
