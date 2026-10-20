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

  ,{
    id: 'pack_after_school', title: 'Volta da Escola Organizada', titleEn: 'Organized After-School Routine',
    description: 'Um passo a passo tranquilo para organizar o restante do dia.', descriptionEn: 'A calm routine to organize the rest of the day.',
    icon: '??', category: 'Autonomia', targetAgeRange: '5 a 12 anos', isPremiumOnly: true, badge: 'Premium',
    missions: [
      { title: 'Guardar mochila e lancheira', titleEn: 'Put away backpack and lunchbox', description: 'Deixe mochila e lancheira no lugar combinado.', descriptionEn: 'Put your backpack and lunchbox away.', category: 'Autonomia', icon: '??', starsReward: 3, daysOfWeek: [1,2,3,4,5], scheduledTime: '13:30', frequency: 'daily', requiresApproval: false },
      { title: 'Lavar as m?os e fazer um lanche', titleEn: 'Wash hands and have a snack', description: 'Cuide da higiene e fa?a uma pausa para comer.', descriptionEn: 'Wash your hands and take a snack break.', category: 'Higiene', icon: '??', starsReward: 3, daysOfWeek: [1,2,3,4,5], scheduledTime: '13:40', frequency: 'daily', requiresApproval: false },
      { title: 'Contar algo legal do dia', titleEn: 'Share one good thing about your day', description: 'Compartilhe algo que aprendeu ou gostou.', descriptionEn: 'Share something you learned or enjoyed.', category: 'Autonomia', icon: '??', starsReward: 4, daysOfWeek: [1,2,3,4,5], scheduledTime: '14:00', frequency: 'daily', requiresApproval: false },
      { title: 'Preparar o cantinho de estudos', titleEn: 'Prepare your study space', description: 'Separe os materiais antes de come?ar a li??o.', descriptionEn: 'Get your supplies ready before homework.', category: 'Estudos', icon: '??', starsReward: 4, daysOfWeek: [1,2,3,4,5], scheduledTime: '14:15', frequency: 'daily', requiresApproval: false }
    ]
  },
  {
    id: 'pack_weekend_independence', title: 'Pequenas Conquistas do Fim de Semana', titleEn: 'Little Weekend Wins',
    description: 'Autonomia, colabora??o e tempo de qualidade em fam?lia.', descriptionEn: 'Independence, teamwork, and quality family time.',
    icon: '??', category: 'Autonomia', targetAgeRange: '4 a 12 anos', isPremiumOnly: true, badge: 'Premium',
    missions: [
      { title: 'Escolher uma brincadeira em fam?lia', titleEn: 'Choose a family activity', description: 'Sugira uma atividade divertida para fazerem juntos.', descriptionEn: 'Suggest a fun activity to do together.', category: 'Autonomia', icon: '??', starsReward: 4, daysOfWeek: [0,6], scheduledTime: '10:00', frequency: 'daily', requiresApproval: false },
      { title: 'Ajudar a p?r a mesa', titleEn: 'Help set the table', description: 'Organize itens seguros com ajuda de um adulto.', descriptionEn: 'Set out safe items with an adult.', category: 'Autonomia', icon: '???', starsReward: 3, daysOfWeek: [0,6], scheduledTime: '11:30', frequency: 'daily', requiresApproval: false },
      { title: 'Cuidar dos livros e brinquedos', titleEn: 'Care for books and toys', description: 'Guarde tudo para encontrar facilmente depois.', descriptionEn: 'Put everything away so it is easy to find.', category: 'Autonomia', icon: '??', starsReward: 3, daysOfWeek: [0,6], scheduledTime: '16:00', frequency: 'daily', requiresApproval: false },
      { title: 'Escolher uma hist?ria para compartilhar', titleEn: 'Choose a story to share', description: 'Leia ou conte uma hist?ria para algu?m da fam?lia.', descriptionEn: 'Read or tell a story to someone in your family.', category: 'Estudos', icon: '??', starsReward: 4, daysOfWeek: [0,6], scheduledTime: '19:00', frequency: 'daily', requiresApproval: false }
    ]
  },
  {
    id: 'pack_emotions_and_calm', title: 'Emo??es em Equil?brio', titleEn: 'Balanced Emotions',
    description: 'H?bitos para reconhecer sentimentos e praticar a calma.', descriptionEn: 'Habits to name feelings and practice calm.',
    icon: '??', category: 'Higiene', targetAgeRange: '4 a 12 anos', isPremiumOnly: true, badge: 'Premium',
    missions: [
      { title: 'Dar nome ao sentimento de hoje', titleEn: 'Name today?s feeling', description: 'Conte como est? se sentindo sem medo de julgamento.', descriptionEn: 'Share how you feel without fear of judgment.', category: 'Higiene', icon: '??', starsReward: 3, daysOfWeek: [0,1,2,3,4,5,6], scheduledTime: '17:00', frequency: 'daily', requiresApproval: false },
      { title: 'Fazer cinco respira??es tranquilas', titleEn: 'Take five calm breaths', description: 'Respire devagar, com ajuda de um adulto se precisar.', descriptionEn: 'Breathe slowly, with an adult if needed.', category: 'Higiene', icon: '???', starsReward: 3, daysOfWeek: [0,1,2,3,4,5,6], scheduledTime: '17:05', frequency: 'daily', requiresApproval: false },
      { title: 'Pedir ajuda quando precisar', titleEn: 'Ask for help when needed', description: 'Pedir ajuda ? uma atitude corajosa.', descriptionEn: 'Asking for help is brave.', category: 'Autonomia', icon: '??', starsReward: 4, daysOfWeek: [0,1,2,3,4,5,6], scheduledTime: '17:10', frequency: 'daily', requiresApproval: false },
      { title: 'Compartilhar uma gratid?o', titleEn: 'Share one thing you are grateful for', description: 'Conte uma coisa boa pela qual agradece hoje.', descriptionEn: 'Share one good thing you are grateful for today.', category: 'Autonomia', icon: '?', starsReward: 3, daysOfWeek: [0,1,2,3,4,5,6], scheduledTime: '19:30', frequency: 'daily', requiresApproval: false }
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
    id: 'rew_tpl_art_afternoon', title: 'Tarde de Arte e Criatividade', titleEn: 'Arts and Crafts Afternoon',
    description: 'Escolha um projeto de desenho, pintura ou artesanato em fam?lia.', descriptionEn: 'Choose an art or craft project to make with family.',
    icon: '??', suggestedCostStars: 28, category: 'activity', isPremiumOnly: true
  },
  {
    id: 'rew_tpl_choose_dinner', title: 'Escolher o Jantar Especial', titleEn: 'Choose a Special Dinner',
    description: 'Escolha entre op??es combinadas para preparar uma refei??o juntos.', descriptionEn: 'Choose from agreed options for a special meal together.',
    icon: '??', suggestedCostStars: 32, category: 'privilege', isPremiumOnly: true
  },
  {
    id: 'rew_tpl_family_game', title: 'Noite de Jogos em Fam?lia', titleEn: 'Family Game Night',
    description: 'Escolha o jogo de tabuleiro ou a brincadeira da noite.', descriptionEn: 'Choose the board game or activity for the evening.',
    icon: '??', suggestedCostStars: 24, category: 'experience', isPremiumOnly: true
  },
  {
    id: 'rew_tpl_science_experiment', title: 'Experi?ncia Cient?fica Divertida', titleEn: 'Fun Science Experiment',
    description: 'Fa?a uma experi?ncia simples e segura com um adulto.', descriptionEn: 'Try a simple, safe experiment with an adult.',
    icon: '??', suggestedCostStars: 30, category: 'activity', isPremiumOnly: true
  },
  {
    id: 'rew_tpl_special_outing', title: 'Passeio Escolhido pela Crian?a', titleEn: 'Child-Picked Outing',
    description: 'Escolha em fam?lia um passeio acess?vel para o fim de semana.', descriptionEn: 'Pick an affordable family outing for the weekend.',
    icon: '???', suggestedCostStars: 40, category: 'experience', isPremiumOnly: true
  },
  {
    id: 'rew_tpl_building_kit', title: 'Montar um Kit de Constru??o', titleEn: 'Build a Construction Kit',
    description: 'Escolha um desafio de montar ou construir com materiais dispon?veis.', descriptionEn: 'Choose a building challenge using available materials.',
    icon: '??', suggestedCostStars: 35, category: 'treat', isPremiumOnly: true
  },
  {
    id: 'rew_tpl_music_time', title: 'Escolher a M?sica da Fam?lia', titleEn: 'Choose the Family Music',
    description: 'Monte uma pequena playlist e fa?a uma pausa musical juntos.', descriptionEn: 'Make a short playlist and enjoy a music break together.',
    icon: '??', suggestedCostStars: 18, category: 'privilege', isPremiumOnly: true
  },
  {
    id: 'rew_tpl_book_night', title: 'Noite de Hist?ria Especial', titleEn: 'Special Story Night',
    description: 'Escolha o livro ou a hist?ria para lerem juntos.', descriptionEn: 'Choose the book or story to read together.',
    icon: '??', suggestedCostStars: 22, category: 'experience', isPremiumOnly: true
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
