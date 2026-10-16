import type { DayOfWeek, MissionCategory } from './types.ts';

export interface MissionTemplate {
  id: string;
  title: string;
  titleEn: string;
  description: string;
  descriptionEn: string;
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
  titleEn: string;
  description: string;
  descriptionEn: string;
  icon: string;
  costStars: number;
}

const EVERY_DAY: DayOfWeek[] = [0, 1, 2, 3, 4, 5, 6];

export const MISSION_TEMPLATES: MissionTemplate[] = [
  {
    id: 'morning-hygiene',
    title: 'Escovar os dentes pela manhã',
    titleEn: 'Brush teeth in the morning',
    description: 'Escove os dentes com atenção antes de começar o dia.',
    descriptionEn: 'Brush your teeth carefully before starting the day.',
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
    titleEn: 'Make the bed',
    description: 'Organize o travesseiro, o lençol e a coberta.',
    descriptionEn: 'Straighten the pillow, sheet and blanket.',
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
    titleEn: 'Complete school homework',
    description: 'Separe o material e conclua a atividade com atenção.',
    descriptionEn: 'Set out your materials and complete the activity carefully.',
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
    titleEn: 'Put toys away',
    description: 'Coloque cada brinquedo no lugar depois de brincar.',
    descriptionEn: 'Return each toy to its place after playing.',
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
    titleEn: 'Read or listen to a story',
    description: 'Escolha um livro e aproveite alguns minutos de leitura.',
    descriptionEn: 'Choose a book and enjoy a few minutes of reading.',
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
    titleEn: 'Brush teeth before bed',
    description: 'Faça a higiene bucal antes de ir para a cama.',
    descriptionEn: 'Brush your teeth before going to sleep.',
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
    titleEn: 'Drink water throughout the day',
    description: 'Lembre-se de beber água durante suas atividades.',
    descriptionEn: 'Remember to drink water during your activities.',
    category: 'Saúde',
    icon: '💧',
    starsReward: 5,
    daysOfWeek: [...EVERY_DAY],
    requiresApproval: false
  },
  {
    id: 'family-movement',
    title: 'Fazer uma atividade física',
    titleEn: 'Do a physical activity',
    description: 'Brinque, dance ou se movimente de uma forma divertida e segura.',
    descriptionEn: 'Play, dance or move in a fun and safe way.',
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
    titleEn: 'Family movie night',
    description: 'Escolher um filme adequado e preparar a pipoca juntos.',
    descriptionEn: 'Choose a family-friendly movie and make popcorn together.',
    icon: '🎬',
    costStars: 50
  },
  {
    id: 'park-trip',
    title: 'Passeio no parque',
    titleEn: 'Trip to the park',
    description: 'Uma tarde para brincar e aproveitar o ar livre com a família.',
    descriptionEn: 'An afternoon to play and enjoy the outdoors as a family.',
    icon: '🌳',
    costStars: 50
  },
  {
    id: 'choose-dessert',
    title: 'Escolher a sobremesa',
    titleEn: 'Choose dessert',
    description: 'Escolher uma sobremesa especial para compartilhar em família.',
    descriptionEn: 'Choose a special dessert to share with the family.',
    icon: '🍓',
    costStars: 30
  },
  {
    id: 'extra-story',
    title: 'Uma história extra antes de dormir',
    titleEn: 'One more bedtime story',
    description: 'Escolher uma história e passar mais alguns minutos juntos.',
    descriptionEn: 'Choose a story and spend a few extra minutes together.',
    icon: '📚',
    costStars: 25
  },
  {
    id: 'family-game',
    title: 'Noite de jogos em família',
    titleEn: 'Family game night',
    description: 'Escolher um jogo de tabuleiro ou uma brincadeira para todos.',
    descriptionEn: 'Choose a board game or activity everyone can enjoy.',
    icon: '🎲',
    costStars: 40
  },
  {
    id: 'choose-activity',
    title: 'Escolher a brincadeira do dia',
    titleEn: "Choose today's activity",
    description: 'Escolher uma brincadeira segura para fazer com a família.',
    descriptionEn: 'Choose a fun and safe activity to do with the family.',
    icon: '🪁',
    costStars: 35
  }
];


export type RoutinePackId =
  | 'morning-ages-3-5'
  | 'morning-ages-6-8'
  | 'after-school-ages-6-8'
  | 'after-school-ages-9-12'
  | 'evening-family'
  | 'weekend-family';

export interface RoutinePack {
  id: RoutinePackId;
  title: string;
  titleEn: string;
  description: string;
  descriptionEn: string;
  ageLabel: string;
  ageLabelEn: string;
  period: 'morning' | 'after-school' | 'evening' | 'weekend';
  missionTemplateIds: string[];
}

export const ROUTINE_PACKS: RoutinePack[] = [
  {
    id: 'morning-ages-3-5',
    title: 'Manhã tranquila • 3 a 5 anos',
    titleEn: 'Gentle morning • ages 3–5',
    description: 'Uma rotina curta, com passos simples e acompanhamento dos responsáveis.',
    descriptionEn: 'A short routine with simple steps and parent guidance.',
    ageLabel: '3 a 5 anos',
    ageLabelEn: 'Ages 3–5',
    period: 'morning',
    missionTemplateIds: ['morning-hygiene', 'make-the-bed', 'drink-water']
  },
  {
    id: 'morning-ages-6-8',
    title: 'Começo do dia • 6 a 8 anos',
    titleEn: 'Start the day • ages 6–8',
    description: 'Higiene, organização e um lembrete de hidratação para começar bem.',
    descriptionEn: 'Hygiene, organization and a hydration reminder to start the day well.',
    ageLabel: '6 a 8 anos',
    ageLabelEn: 'Ages 6–8',
    period: 'morning',
    missionTemplateIds: ['morning-hygiene', 'make-the-bed', 'drink-water']
  },
  {
    id: 'after-school-ages-6-8',
    title: 'Depois da escola • 6 a 8 anos',
    titleEn: 'After school • ages 6–8',
    description: 'Um bloco simples para estudar, guardar os brinquedos e se movimentar.',
    descriptionEn: 'A simple block for homework, putting toys away and moving around.',
    ageLabel: '6 a 8 anos',
    ageLabelEn: 'Ages 6–8',
    period: 'after-school',
    missionTemplateIds: ['homework', 'put-away-toys', 'family-movement']
  },
  {
    id: 'after-school-ages-9-12',
    title: 'Autonomia depois da escola • 9 a 12 anos',
    titleEn: 'After-school independence • ages 9–12',
    description: 'Estudos, atividade física e leitura com mais autonomia.',
    descriptionEn: 'Study, physical activity and reading with more independence.',
    ageLabel: '9 a 12 anos',
    ageLabelEn: 'Ages 9–12',
    period: 'after-school',
    missionTemplateIds: ['homework', 'family-movement', 'read-together']
  },
  {
    id: 'evening-family',
    title: 'Noite tranquila • todas as idades',
    titleEn: 'A calm evening • all ages',
    description: 'Organizar o ambiente, desacelerar com uma história e cuidar da higiene bucal.',
    descriptionEn: 'Tidy up, wind down with a story and complete bedtime hygiene.',
    ageLabel: 'Todas as idades',
    ageLabelEn: 'All ages',
    period: 'evening',
    missionTemplateIds: ['put-away-toys', 'read-together', 'evening-hygiene']
  },
  {
    id: 'weekend-family',
    title: 'Fim de semana em família',
    titleEn: 'Family weekend',
    description: 'Hidratação, movimento e pequenos momentos de leitura sem horários rígidos.',
    descriptionEn: 'Hydration, movement and short reading moments without a rigid schedule.',
    ageLabel: 'Todas as idades',
    ageLabelEn: 'All ages',
    period: 'weekend',
    missionTemplateIds: ['drink-water', 'family-movement', 'read-together']
  }
];
