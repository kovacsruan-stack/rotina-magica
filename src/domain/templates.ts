import type { RoutineTemplatePack, RewardTemplateItem } from './types.ts';

export const ROUTINE_TEMPLATE_PACKS: RoutineTemplatePack[] = [
  {
    id: 'pack_morning_zen',
    title: 'Rotina Matinal Sem Estresse',
    titleEn: 'Stress-Free Morning Routine',
    description: 'Comece o dia com leveza: despertar calmo, higiene e café da manhã nutritivo.',
    descriptionEn: 'Start the day smoothly: calm awakening, hygiene, and healthy breakfast.',
    icon: '☀️',
    category: 'Higiene',
    targetAgeRange: '3 a 10 anos',
    isPremiumOnly: false,
    badge: 'Essencial',
    missions: [
      {
        title: 'Escovar os dentinhos após o café',
        titleEn: 'Brush teeth after breakfast',
        description: 'Escovar com cuidado por 2 minutos para um sorriso brilhante!',
        descriptionEn: 'Brush carefully for 2 minutes for a shiny smile!',
        category: 'Higiene',
        icon: '🪥',
        starsReward: 2,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        scheduledTime: '08:00',
        frequency: 'daily',
        requiresApproval: false
      },
      {
        title: 'Trocar o pijama pela roupa do dia',
        titleEn: 'Change out of pajamas into day clothes',
        description: 'Colocar a roupa limpinha para começar as brincadeiras ou a escola.',
        descriptionEn: 'Put on clean clothes to start play or school.',
        category: 'Autonomia',
        icon: '👕',
        starsReward: 2,
        daysOfWeek: [1, 2, 3, 4, 5],
        scheduledTime: '08:15',
        frequency: 'daily',
        requiresApproval: false
      },
      {
        title: 'Tomar um café da manhã gostoso',
        titleEn: 'Eat a nutritious breakfast',
        description: 'Comer com calma para ter bastante energia e disposição.',
        descriptionEn: 'Eat calmly to have plenty of morning energy.',
        category: 'Saúde',
        icon: '🍎',
        starsReward: 2,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        scheduledTime: '08:30',
        frequency: 'daily',
        requiresApproval: false
      },
      {
        title: 'Arrumar a caminha',
        titleEn: 'Make the bed',
        description: 'Esticar o lençol e deixar os bichinhos ou almofadas organizados.',
        descriptionEn: 'Straighten sheets and arrange plushies or pillows.',
        category: 'Organização',
        icon: '🛏️',
        starsReward: 3,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        scheduledTime: '08:45',
        frequency: 'daily',
        requiresApproval: false
      }
    ]
  },
  {
    id: 'pack_bedtime_calm',
    title: 'Hora do Soninho Tranquilo',
    titleEn: 'Peaceful Bedtime Routine',
    description: 'Desacelere as telas, guarde os brinquedos e prepare um sono reparador.',
    descriptionEn: 'Wind down from screens, pack up toys, and prepare for restful sleep.',
    icon: '🌙',
    category: 'Higiene',
    targetAgeRange: '3 a 12 anos',
    isPremiumOnly: false,
    badge: 'Essencial',
    missions: [
      {
        title: 'Guardar os brinquedos do dia',
        titleEn: 'Put away today toys',
        description: 'Colocar os brinquedos na caixa ou prateleira antes de dormir.',
        descriptionEn: 'Put toys in the box or shelf before sleep time.',
        category: 'Organização',
        icon: '🧸',
        starsReward: 3,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        scheduledTime: '20:00',
        frequency: 'daily',
        requiresApproval: false
      },
      {
        title: 'Banho quentinho e pijama',
        titleEn: 'Warm bath and pajamas',
        description: 'Relaxar o corpinho e colocar um pijama bem confortável.',
        descriptionEn: 'Relax body and put on cozy pajamas.',
        category: 'Higiene',
        icon: '🛁',
        starsReward: 2,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        scheduledTime: '20:30',
        frequency: 'daily',
        requiresApproval: false
      },
      {
        title: 'Escovar os dentes para dormir',
        titleEn: 'Brush teeth before bedtime',
        description: 'Proteger os dentes de bichinhos da cárie a noite toda!',
        descriptionEn: 'Protect teeth from nighttime cavity bugs!',
        category: 'Higiene',
        icon: '🪥',
        starsReward: 2,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        scheduledTime: '21:00',
        frequency: 'daily',
        requiresApproval: false
      },
      {
        title: 'Momento de leitura na cama',
        titleEn: 'Bedtime story reading',
        description: 'Ler um livrinho ou ouvir uma história mágica com a família.',
        descriptionEn: 'Read a book or listen to a magical story with family.',
        category: 'Estudos',
        icon: '📖',
        starsReward: 3,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        scheduledTime: '21:15',
        frequency: 'daily',
        requiresApproval: false
      }
    ]
  },
  {
    id: 'pack_study_focus',
    title: 'Foco nos Estudos & Lição de Casa',
    titleEn: 'Study Focus & Homework Hero',
    description: 'Crie disciplina e prazer pelos estudos com metas claras e recompensas justas.',
    descriptionEn: 'Build discipline and joy for learning with clear goals and fair rewards.',
    icon: '📚',
    category: 'Estudos',
    targetAgeRange: '6 a 12 anos',
    isPremiumOnly: true,
    badge: 'Premium',
    missions: [
      {
        title: 'Concluir a lição de casa do dia',
        titleEn: 'Complete daily homework',
        description: 'Fazer as tarefas escolares em ambiente calmo e sem distrações.',
        descriptionEn: 'Do school homework in a calm environment without screens.',
        category: 'Estudos',
        icon: '✏️',
        starsReward: 5,
        daysOfWeek: [1, 2, 3, 4, 5],
        scheduledTime: '15:00',
        frequency: 'daily',
        requiresApproval: true
      },
      {
        title: 'Organizar mochila e materiais para amanhã',
        titleEn: 'Pack backpack and supplies for tomorrow',
        description: 'Conferir cadernos, estojo e deixar a mochila pronta perto da porta.',
        descriptionEn: 'Check notebooks, pencil case, and place backpack by the door.',
        category: 'Organização',
        icon: '🎒',
        starsReward: 3,
        daysOfWeek: [0, 1, 2, 3, 4],
        scheduledTime: '19:30',
        frequency: 'daily',
        requiresApproval: false
      },
      {
        title: '20 minutos de leitura prazerosa',
        titleEn: '20 minutes of joyful reading',
        description: 'Ler gibis, livros de aventura ou contos para expandir o vocabulário.',
        descriptionEn: 'Read comics, adventure books, or fairy tales to expand vocabulary.',
        category: 'Estudos',
        icon: '📚',
        starsReward: 4,
        daysOfWeek: [1, 2, 3, 4, 5, 6],
        scheduledTime: '17:00',
        frequency: 'daily',
        requiresApproval: false
      }
    ]
  },
  {
    id: 'pack_helper_house',
    title: 'Pequeno Ajudante da Casa',
    titleEn: 'Little Household Helper',
    description: 'Incentiva a cooperação familiar, empatia e senso de responsabilidade coletiva.',
    descriptionEn: 'Encourages family cooperation, empathy, and collective responsibility.',
    icon: '🧹',
    category: 'Organização',
    targetAgeRange: '4 a 12 anos',
    isPremiumOnly: true,
    badge: 'Premium',
    missions: [
      {
        title: 'Levar o prato e talheres para a pia',
        titleEn: 'Take plate and cutlery to the sink',
        description: 'Depois das refeições, ajudar a recolher o que usou.',
        descriptionEn: 'After meals, help clear your plate and utensils.',
        category: 'Autonomia',
        icon: '🍽️',
        starsReward: 2,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        frequency: 'daily',
        requiresApproval: false
      },
      {
        title: 'Colocar roupas sujas no cesto',
        titleEn: 'Put dirty laundry in the hamper',
        description: 'Nada de roupas no chão! Colocar direto no cesto de lavanderia.',
        descriptionEn: 'No clothes on the floor! Place them straight into the hamper.',
        category: 'Organização',
        icon: '🧺',
        starsReward: 2,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        frequency: 'daily',
        requiresApproval: false
      },
      {
        title: 'Ajudar a cuidar do pet ou regar as plantinhas',
        titleEn: 'Help care for pet or water plants',
        description: 'Colocar ração fresquinha com supervisão ou aguar as plantinhas da casa.',
        descriptionEn: 'Put fresh food with supervision or water family plants.',
        category: 'Autonomia',
        icon: '🐾',
        starsReward: 4,
        daysOfWeek: [0, 2, 4, 6],
        frequency: 'weekly',
        requiresApproval: false
      }
    ]
  },
  {
    id: 'pack_healthy_habits',
    title: 'Alimentação Colorida & Saúde',
    titleEn: 'Colorful Eating & Health',
    description: 'Transforme bons hábitos alimentares e hidratação em uma aventura divertida.',
    descriptionEn: 'Turn good eating habits and hydration into a fun adventure.',
    icon: '🥦',
    category: 'Saúde',
    targetAgeRange: '3 a 12 anos',
    isPremiumOnly: true,
    badge: 'Premium',
    missions: [
      {
        title: 'Beber 4 copos de água durante o dia',
        titleEn: 'Drink 4 cups of water during the day',
        description: 'Manter o corpo hidratado como um herói das estrelas!',
        descriptionEn: 'Keep the body hydrated like a star champion!',
        category: 'Saúde',
        icon: '💧',
        starsReward: 3,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        frequency: 'daily',
        requiresApproval: false
      },
      {
        title: 'Comer frutas coloridas no lanche',
        titleEn: 'Eat colorful fruits as snack',
        description: 'Saborear maçã, banana, morango ou melancia no lanchinho.',
        descriptionEn: 'Enjoy apples, bananas, strawberries, or watermelon.',
        category: 'Saúde',
        icon: '🍓',
        starsReward: 3,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        frequency: 'daily',
        requiresApproval: false
      },
      {
        title: 'Experimentar um vegetal ou legume no almoço',
        titleEn: 'Try a vegetable or green at lunch',
        description: 'Dar uma mordidinha corajosa para descobrir novos sabores!',
        descriptionEn: 'Take a brave bite to discover delicious new flavors!',
        category: 'Saúde',
        icon: '🥕',
        starsReward: 4,
        daysOfWeek: [1, 2, 3, 4, 5],
        frequency: 'daily',
        requiresApproval: false
      }
    ]
  }
];

export const REWARD_TEMPLATES: RewardTemplateItem[] = [
  {
    id: 'rew_tpl_movie_night',
    title: 'Escolher o Filme da Sexta em Família',
    titleEn: 'Pick Friday Family Movie Night',
    description: 'Você escolhe o filme com pipoca quentinha para todo mundo curtir junto!',
    descriptionEn: 'You pick the movie with warm popcorn for everyone to enjoy together!',
    icon: '🎬',
    suggestedCostStars: 20,
    category: 'experience',
    isPremiumOnly: false
  },
  {
    id: 'rew_tpl_park_trip',
    title: 'Passeio Especial no Parque ou Praça',
    titleEn: 'Special Trip to the Park or Playground',
    description: 'Andar de bicicleta, patins ou brincar no parquinho no final de semana.',
    descriptionEn: 'Ride bike, rollerblades, or play at the park over the weekend.',
    icon: '🌳',
    suggestedCostStars: 25,
    category: 'activity',
    isPremiumOnly: false
  },
  {
    id: 'rew_tpl_pizza_night',
    title: 'Noite da Pizza Feita em Casa',
    titleEn: 'Homemade Pizza Chef Night',
    description: 'Ser o chef mirim e montar sua própria pizza com os recheios favoritos!',
    descriptionEn: 'Be the junior chef and build your own pizza with favorite toppings!',
    icon: '🍕',
    suggestedCostStars: 30,
    category: 'experience',
    isPremiumOnly: true
  },
  {
    id: 'rew_tpl_screen_time',
    title: '30 Minutos Extras de Videogame ou Desenho',
    titleEn: '30 Extra Minutes of Gaming or Favorite Show',
    description: 'Tempo extra de diversão digital em dia combinado com os pais.',
    descriptionEn: 'Bonus digital playtime on an agreed day with parents.',
    icon: '🎮',
    suggestedCostStars: 15,
    category: 'privilege',
    isPremiumOnly: false
  },
  {
    id: 'rew_tpl_sleep_late',
    title: 'Dormir 30 Minutos Mais Tarde no Sábado',
    titleEn: 'Sleep 30 Minutes Later on Saturday',
    description: 'Curtir um tempinho a mais acordado na folga do fim de semana.',
    descriptionEn: 'Enjoy a little extra awake time during the weekend break.',
    icon: '🌙',
    suggestedCostStars: 18,
    category: 'privilege',
    isPremiumOnly: true
  },
  {
    id: 'rew_tpl_new_book',
    title: 'Escolher um Livro Novo na Livraria',
    titleEn: 'Choose a New Book at the Bookstore',
    description: 'Visita gostosa à livraria para escolher sua próxima grande aventura.',
    descriptionEn: 'A fun trip to the bookstore to pick your next great adventure.',
    icon: '📚',
    suggestedCostStars: 35,
    category: 'treat',
    isPremiumOnly: true
  },
  {
    id: 'rew_tpl_cook_treat',
    title: 'Fazer Bolo ou Biscoitos com a Família',
    titleEn: 'Bake Cookies or Cake with Family',
    description: 'Colocar o avental e preparar uma sobremesa deliciosa juntos.',
    descriptionEn: 'Put on an apron and bake a delicious sweet treat together.',
    icon: '🧁',
    suggestedCostStars: 22,
    category: 'experience',
    isPremiumOnly: true
  }
];
