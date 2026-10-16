import type { DayOfWeek, MissionCategory } from './types.ts';

export interface MissionTemplate {
  id: string;
  title: string;
  description: string;
  category: MissionCategory;
  icon: string;
  starsReward: number;
  daysOfWeek: DayOfWeek[];
  scheduledTime?: string;
  requiresApproval: boolean;
}

export interface RewardTemplate {
  id: string;
  title: string;
  description: string;
  icon: string;
  costStars: number;
}

const EVERY_DAY: DayOfWeek[] = [0, 1, 2, 3, 4, 5, 6];

export const MISSION_TEMPLATES: MissionTemplate[] = [
  {
    id: 'morning-hygiene',
    title: 'Escovar os dentes pela manhã',
    description: 'Escove os dentes com atenção antes de começar o dia.',
    category: 'Higiene',
    icon: '🪥',
    starsReward: 5,
    daysOfWeek: [...EVERY_DAY],
    scheduledTime: '07:00',
    requiresApproval: true
  },
  {
    id: 'make-the-bed',
    title: 'Arrumar a cama',
    description: 'Organize o travesseiro, o lençol e a coberta.',
    category: 'Organização',
    icon: '🛏️',
    starsReward: 5,
    daysOfWeek: [...EVERY_DAY],
    scheduledTime: '07:30',
    requiresApproval: false
  },
  {
    id: 'homework',
    title: 'Fazer a tarefa da escola',
    description: 'Separe o material e conclua a atividade com atenção.',
    category: 'Estudos',
    icon: '📚',
    starsReward: 10,
    daysOfWeek: [1, 2, 3, 4, 5],
    scheduledTime: '16:00',
    requiresApproval: true
  },
  {
    id: 'put-away-toys',
    title: 'Guardar os brinquedos',
    description: 'Coloque cada brinquedo no lugar depois de brincar.',
    category: 'Organização',
    icon: '🧸',
    starsReward: 8,
    daysOfWeek: [...EVERY_DAY],
    scheduledTime: '18:30',
    requiresApproval: false
  },
  {
    id: 'read-together',
    title: 'Ler ou ouvir uma história',
    description: 'Escolha um livro e aproveite alguns minutos de leitura.',
    category: 'Estudos',
    icon: '📖',
    starsReward: 8,
    daysOfWeek: [...EVERY_DAY],
    scheduledTime: '19:30',
    requiresApproval: true
  },
  {
    id: 'evening-hygiene',
    title: 'Escovar os dentes antes de dormir',
    description: 'Faça a higiene bucal antes de ir para a cama.',
    category: 'Higiene',
    icon: '🌙',
    starsReward: 5,
    daysOfWeek: [...EVERY_DAY],
    scheduledTime: '20:00',
    requiresApproval: true
  },
  {
    id: 'drink-water',
    title: 'Beber água ao longo do dia',
    description: 'Lembre-se de beber água durante suas atividades.',
    category: 'Saúde',
    icon: '💧',
    starsReward: 5,
    daysOfWeek: [...EVERY_DAY],
    requiresApproval: false
  },
  {
    id: 'family-movement',
    title: 'Fazer uma atividade física',
    description: 'Brinque, dance ou se movimente de uma forma divertida e segura.',
    category: 'Saúde',
    icon: '⚽',
    starsReward: 8,
    daysOfWeek: [...EVERY_DAY],
    scheduledTime: '17:00',
    requiresApproval: true
  }
];

export const REWARD_TEMPLATES: RewardTemplate[] = [
  {
    id: 'family-movie',
    title: 'Sessão de cinema em família',
    description: 'Escolher um filme adequado e preparar a pipoca juntos.',
    icon: '🎬',
    costStars: 50
  },
  {
    id: 'park-trip',
    title: 'Passeio no parque',
    description: 'Uma tarde para brincar e aproveitar o ar livre com a família.',
    icon: '🌳',
    costStars: 50
  },
  {
    id: 'choose-dessert',
    title: 'Escolher a sobremesa',
    description: 'Escolher uma sobremesa especial para compartilhar em família.',
    icon: '🍓',
    costStars: 30
  },
  {
    id: 'extra-story',
    title: 'Uma história extra antes de dormir',
    description: 'Escolher uma história e passar mais alguns minutos juntos.',
    icon: '📚',
    costStars: 25
  },
  {
    id: 'family-game',
    title: 'Noite de jogos em família',
    description: 'Escolher um jogo de tabuleiro ou uma brincadeira para todos.',
    icon: '🎲',
    costStars: 40
  },
  {
    id: 'choose-activity',
    title: 'Escolher a brincadeira do dia',
    description: 'Escolher uma brincadeira segura para fazer com a família.',
    icon: '🪁',
    costStars: 35
  }
];
