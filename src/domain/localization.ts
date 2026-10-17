import type { Mission, MissionCategory, Reward } from './types.ts';

// Dicionário de tradução bidirecional para missões e hábitos padrão
interface RoutineTranslation {
  pt: { title: string; description: string };
  en: { title: string; description: string };
}

const ROUTINE_TRANSLATIONS: RoutineTranslation[] = [
  {
    pt: {
      title: 'Escovar os dentes pela manhã e à noite',
      description: 'Cuidar do sorriso com carinho e escovação caprichada!'
    },
    en: {
      title: 'Brush teeth morning and night',
      description: 'Take care of your smile with gentle and bright brushing!'
    }
  },
  {
    pt: {
      title: 'Escovar os dentes e lavar o rosto',
      description: 'Deixar o sorriso brilhando como uma estrela mágica!'
    },
    en: {
      title: 'Brush teeth and wash face',
      description: 'Leave your smile shining like a magic star!'
    }
  },
  {
    pt: {
      title: 'Arrumar a cama ao acordar',
      description: 'Deixar o quarto organizado para começar o dia com energia!'
    },
    en: {
      title: 'Make the bed after waking up',
      description: 'Keep the room tidy to start the day with magical energy!'
    }
  },
  {
    pt: {
      title: 'Arrumar a cama e guardar os brinquedos',
      description: 'Deixar o quarto arrumadinho para o dia!'
    },
    en: {
      title: 'Make the bed and put away toys',
      description: 'Keep the room tidy and ready for the day!'
    }
  },
  {
    pt: {
      title: 'Guardar os brinquedos após brincar',
      description: 'Cada brinquedo volta para a sua casinha com cuidado!'
    },
    en: {
      title: 'Put away toys after playing',
      description: 'Every toy goes back to its safe place with care!'
    }
  },
  {
    pt: {
      title: 'Hora do dever de casa e leitura',
      description: 'Aprender algo novo e exercitar a mente!'
    },
    en: {
      title: 'Homework and reading time',
      description: 'Learn something new and exercise your mind!'
    }
  },
  {
    pt: {
      title: 'Fazer a lição de casa com capricho',
      description: 'Dedicar atenção aos estudos e aprender com alegria!'
    },
    en: {
      title: 'Do homework with care',
      description: 'Pay close attention to studies and learn with joy!'
    }
  },
  {
    pt: {
      title: 'Tomar banho e vestir pijama limpo',
      description: 'Ficar limpinho e relaxado para uma boa noite de sono!'
    },
    en: {
      title: 'Take a bath and wear clean pajamas',
      description: 'Get clean and relaxed for a cozy good night of sleep!'
    }
  },
  {
    pt: {
      title: 'Tomar banho e vestir roupas limpas',
      description: 'Ficar limpinho e cheiroso para o dia!'
    },
    en: {
      title: 'Take a bath and wear clean clothes',
      description: 'Stay fresh, clean and ready for the day!'
    }
  },
  {
    pt: {
      title: 'Tomar banho no final da tarde',
      description: 'Relaxar e ficar cheirosinho para a noite!'
    },
    en: {
      title: 'Take a shower in the evening',
      description: 'Relax and stay clean for bedtime!'
    }
  },
  {
    pt: {
      title: 'Comer frutas ou legumes no almoço/jantar',
      description: 'Crescer forte com alimentos saudáveis e mágicos!'
    },
    en: {
      title: 'Eat fruits or vegetables at lunch/dinner',
      description: 'Grow strong with healthy and magical foods!'
    }
  },
  {
    pt: {
      title: 'Guardar a mochila e sapatos ao chegar',
      description: 'Organizar os pertences no lugar certo.'
    },
    en: {
      title: 'Put away backpack and shoes when arriving',
      description: 'Organize your belongings in the right place.'
    }
  },
  {
    pt: {
      title: 'Hora de dormir no horário combinado',
      description: 'Descansar o corpo para um novo dia cheio de magia!'
    },
    en: {
      title: 'Bedtime at the agreed hour',
      description: 'Rest your body for a new day full of magic!'
    }
  }
];

const REWARD_TRANSLATIONS: RoutineTranslation[] = [
  {
    pt: {
      title: 'Escolher o Filme de Sexta à Noite',
      description: 'Você escolhe a animação ou filme favorito para toda a família curtir junta!'
    },
    en: {
      title: 'Pick Friday Movie Night',
      description: 'You choose the movie or cartoon for the whole family to enjoy together!'
    }
  },
  {
    pt: {
      title: 'Noite do Cinema em Família com Pipoca',
      description: 'Escolher um filme divertido e preparar pipoca quentinha com os pais!'
    },
    en: {
      title: 'Family Movie Night with Popcorn',
      description: 'Pick a fun movie and prepare warm popcorn with parents!'
    }
  },
  {
    pt: {
      title: '30 minutos extras de brincadeira ou videogame',
      description: 'Mais tempo para se divertir com o jogo favorito no fim de semana!'
    },
    en: {
      title: '30 extra minutes of play or video game',
      description: 'Extra fun time to play your favorite game over the weekend!'
    }
  },
  {
    pt: {
      title: '30 Minutos Extras de Brincadeira ou Jogo',
      description: 'Tempo especial para jogar ou brincar do que mais gosta!'
    },
    en: {
      title: '30 Extra Minutes of Play or Gaming',
      description: 'Special bonus time to play your favorite game!'
    }
  },
  {
    pt: {
      title: 'Passeio no Parque ou Pracinha Favorita',
      description: 'Uma tarde especial ao ar livre para correr e brincar bastante!'
    },
    en: {
      title: 'Trip to the Park or Favorite Playground',
      description: 'A special afternoon outdoors to run, explore and play!'
    }
  },
  {
    pt: {
      title: 'Passeio Especial no Parque ou Pracinha',
      description: 'Uma tarde divertida ao ar livre com brincadeiras combinadas!'
    },
    en: {
      title: 'Special Trip to the Park or Playground',
      description: 'A fun afternoon outdoors with family games!'
    }
  },
  {
    pt: {
      title: 'Escolher o Jantar de Sexta-feira',
      description: 'Você decide o prato favorito da família para comemorar a semana!'
    },
    en: {
      title: 'Pick Friday Dinner Menu',
      description: 'You choose the family favorite dish to celebrate the week!'
    }
  }
];

/**
 * Normaliza string para busca flexível sem acentos e case insensitive
 */
function normalizeForMatch(str: string): string {
  return (str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Retorna título e descrição da missão localizados para o idioma ativo
 */
export function getLocalizedMission(
  mission: Mission,
  lang: 'pt-BR' | 'en-US'
): { title: string; description: string } {
  const normTitle = normalizeForMatch(mission.title);

  for (const item of ROUTINE_TRANSLATIONS) {
    const ptNorm = normalizeForMatch(item.pt.title);
    const enNorm = normalizeForMatch(item.en.title);

    if (
      normTitle === ptNorm ||
      normTitle === enNorm ||
      (normTitle.length >= 10 && (ptNorm.includes(normTitle.slice(0, 14)) || normTitle.includes(ptNorm.slice(0, 14)))) ||
      (normTitle.length >= 10 && (enNorm.includes(normTitle.slice(0, 14)) || normTitle.includes(enNorm.slice(0, 14))))
    ) {
      return lang === 'en-US' ? item.en : item.pt;
    }
  }

  // Fallback para palavras-chave comuns caso a missão tenha sido cadastrada com pequenas variações
  if (lang === 'en-US') {
    if (normTitle.includes('dente')) {
      return {
        title: 'Brush teeth gently',
        description: mission.description || 'Take care of your smile with bright brushing!'
      };
    }
    if (normTitle.includes('cama')) {
      return {
        title: 'Make your bed',
        description: mission.description || 'Keep your bedroom clean and tidy!'
      };
    }
    if (normTitle.includes('brinquedo')) {
      return {
        title: 'Put away toys',
        description: mission.description || 'Organize all your toys in their boxes!'
      };
    }
    if (normTitle.includes('licao') || normTitle.includes('dever') || normTitle.includes('estudo')) {
      return {
        title: 'Homework & study time',
        description: mission.description || 'Focus on your daily school activities!'
      };
    }
    if (normTitle.includes('banho')) {
      return {
        title: 'Take a bath or shower',
        description: mission.description || 'Get clean and fresh!'
      };
    }
  }

  return {
    title: mission.title,
    description: mission.description || ''
  };
}

/**
 * Retorna título e descrição da recompensa localizados para o idioma ativo
 */
export function getLocalizedReward(
  reward: Reward,
  lang: 'pt-BR' | 'en-US'
): { title: string; description: string } {
  const normTitle = normalizeForMatch(reward.title);

  for (const item of REWARD_TRANSLATIONS) {
    const ptNorm = normalizeForMatch(item.pt.title);
    const enNorm = normalizeForMatch(item.en.title);

    if (
      normTitle === ptNorm ||
      normTitle === enNorm ||
      (normTitle.length >= 8 && (ptNorm.includes(normTitle.slice(0, 12)) || normTitle.includes(ptNorm.slice(0, 12)))) ||
      (normTitle.length >= 8 && (enNorm.includes(normTitle.slice(0, 12)) || normTitle.includes(enNorm.slice(0, 12))))
    ) {
      return lang === 'en-US' ? item.en : item.pt;
    }
  }

  return {
    title: reward.title,
    description: reward.description || ''
  };
}

/**
 * Tradução de categorias de missões
 */
export function getLocalizedCategory(
  category: MissionCategory | string,
  lang: 'pt-BR' | 'en-US'
): string {
  if (lang === 'pt-BR') {
    return category;
  }
  switch (category) {
    case 'Higiene': return 'Hygiene';
    case 'Estudos': return 'Studies';
    case 'Organização': return 'Organization';
    case 'Saúde': return 'Health';
    case 'Autonomia': return 'Autonomy';
    case 'Personalizadas': return 'Custom';
    default: return category;
  }
}


const LEGACY_REWARD_ICON_MAP: Record<string, string> = {
  gift: '🎁',
  star: '⭐',
  sparkles: '✨',
  heart: '❤️',
  trophy: '🏆',
  book: '📚',
  gamepad: '🎮',
  movie: '🎬',
  tree: '🌳',
  strawberry: '🍓',
  kite: '🪁',
  paw: '🐾'
};

/** Show saved reward emoji while preserving compatibility with legacy icon names. */
export function getRewardIcon(icon?: string): string {
  const normalized = typeof icon === 'string' ? icon.trim() : '';
  if (!normalized) return '🎁';
  if (/^[a-z][a-z0-9-]*$/i.test(normalized)) {
    return LEGACY_REWARD_ICON_MAP[normalized.toLowerCase()] || '🎁';
  }
  return normalized.length <= 16 ? normalized : '🎁';
}
