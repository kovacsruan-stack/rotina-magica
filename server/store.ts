import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DAYS_OF_WEEK } from '../src/domain/types.ts';
import type {
  ChildProfile,
  FamilyAccount,
  Mission,
  MissionCompletion,
  PasswordResetRecord,
  Reward,
  RewardRedemption,
  StarTransaction
} from '../src/domain/types.ts';
import { hashSecretSecure } from '../src/domain/security.ts';

export interface DatabaseState {
  families: FamilyAccount[];
  children: ChildProfile[];
  missions: Mission[];
  completions: MissionCompletion[];
  transactions: StarTransaction[];
  rewards: Reward[];
  redemptions: RewardRedemption[];
  sessions: { token: string; familyId: string; expiresAt: string }[];
  passwordResetTokens: PasswordResetRecord[];
  processedStripeEventIds?: string[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'rotina-magica-db.json');

/** Estado realmente vazio para produção: nunca provisionar contas ou dados de demonstração. */
export function createEmptyDatabase(): DatabaseState {
  return {
    families: [],
    children: [],
    missions: [],
    completions: [],
    transactions: [],
    rewards: [],
    redemptions: [],
    sessions: [],
    passwordResetTokens: [],
    processedStripeEventIds: []
  };
}


function getTodayDateKey(): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function getPreviousDateKey(daysAgo: number): string {
  const dt = new Date(`${getTodayDateKey()}T12:00:00.000Z`);
  dt.setUTCDate(dt.getUTCDate() - daysAgo);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createInitialDatabase(): DatabaseState {
  const allDays = DAYS_OF_WEEK.map((d) => d.id);
  const todayKey = getTodayDateKey();
  const yesterdayKey = getPreviousDateKey(1);
  const twoDaysAgoKey = getPreviousDateKey(2);

  // Família 1 (Demonstração / Testes - Plano Gratuito com 1 criança ativa)
  const fam1Id = 'fam-oliveira-01';
  const child1Id = 'child-leo-01';

  // Família 2 (Isolada para testes de isolamento multi-tenant)
  const fam2Id = 'fam-santos-02';
  const child2Id = 'child-maya-02';

  const families: FamilyAccount[] = [
    {
      id: fam1Id,
      familyName: 'Família Oliveira',
      guardianName: 'Mariana Oliveira',
      email: 'familia.oliveira@exemplo.com.br',
      passwordHash: hashSecretSecure('Rotina123!'),
      parentPinHash: hashSecretSecure('1234'),
      parentPinAttempts: 0,
      planTier: 'free',
      stripeSubscriptionStatus: 'inactive',
      createdAt: '2026-10-01T10:00:00.000Z'
    },
    {
      id: fam2Id,
      familyName: 'Família Santos',
      guardianName: 'Carlos Santos',
      email: 'familia.santos@exemplo.com.br',
      passwordHash: hashSecretSecure('Santos123!'),
      parentPinHash: hashSecretSecure('4321'),
      parentPinAttempts: 0,
      planTier: 'premium',
      stripeSubscriptionStatus: 'active',
      createdAt: '2026-10-02T10:00:00.000Z'
    }
  ];

  const children: ChildProfile[] = [
    {
      id: child1Id,
      familyId: fam1Id,
      name: 'Léo',
      birthDate: '2018-05-14',
      avatarId: 'fox',
      themeColor: 'amber',
      status: 'active',
      createdAt: '2026-10-01T10:05:00.000Z'
    },
    {
      id: child2Id,
      familyId: fam2Id,
      name: 'Maya',
      birthDate: '2017-09-20',
      avatarId: 'owl',
      themeColor: 'violet',
      status: 'active',
      createdAt: '2026-10-02T10:05:00.000Z'
    }
  ];

  const missions: Mission[] = [
    {
      id: 'mis-01',
      familyId: fam1Id,
      childId: child1Id,
      title: 'Escovar os dentes após o café',
      description: 'Usar o fio dental e escovar com capricho por 2 minutinhos.',
      category: 'Higiene',
      icon: 'sparkles',
      starsReward: 5,
      daysOfWeek: allDays,
      scheduledTime: '07:30',
      frequency: 'daily',
      requiresApproval: false,
      status: 'active',
      createdAt: '2026-10-01T10:10:00.000Z'
    },
    {
      id: 'mis-02',
      familyId: fam1Id,
      childId: child1Id,
      title: 'Arrumar a cama e o quarto',
      description: 'Esticar o lençol e guardar os pijamas na gaveta.',
      category: 'Organização',
      icon: 'bed',
      starsReward: 10,
      daysOfWeek: allDays,
      scheduledTime: '08:00',
      frequency: 'daily',
      requiresApproval: false,
      status: 'active',
      createdAt: '2026-10-01T10:12:00.000Z'
    },
    {
      id: 'mis-03',
      familyId: fam1Id,
      childId: child1Id,
      title: 'Comer frutas e verduras no almoço',
      description: 'Experimentar pelo menos duas cores diferentes no prato.',
      category: 'Alimentação',
      icon: 'apple',
      starsReward: 10,
      daysOfWeek: allDays,
      scheduledTime: '12:30',
      frequency: 'daily',
      requiresApproval: false,
      status: 'active',
      createdAt: '2026-10-01T10:15:00.000Z'
    },
    {
      id: 'mis-04',
      familyId: fam1Id,
      childId: child1Id,
      title: 'Leitura e lição de casa',
      description: 'Ler um capítulo do livro favorito e concluir as tarefas da escola.',
      category: 'Escola e estudos',
      icon: 'book',
      starsReward: 15,
      daysOfWeek: allDays,
      scheduledTime: '15:00',
      frequency: 'daily',
      requiresApproval: true,
      status: 'active',
      createdAt: '2026-10-01T10:18:00.000Z'
    },
    {
      id: 'mis-05',
      familyId: fam1Id,
      childId: child1Id,
      title: 'Guardar os brinquedos na caixa',
      description: 'Deixar o tapete da sala livre antes do jantar.',
      category: 'Responsabilidades em casa',
      icon: 'box',
      starsReward: 10,
      daysOfWeek: allDays,
      scheduledTime: '18:30',
      frequency: 'daily',
      requiresApproval: true,
      status: 'active',
      createdAt: '2026-10-01T10:20:00.000Z'
    },
    {
      id: 'mis-06',
      familyId: fam1Id,
      childId: child1Id,
      title: 'Preparar para dormir no horário',
      description: 'Colocar o pijama, escovar os dentes da noite e escolher a história.',
      category: 'Sono',
      icon: 'moon',
      starsReward: 10,
      daysOfWeek: allDays,
      scheduledTime: '20:30',
      frequency: 'daily',
      requiresApproval: false,
      status: 'active',
      createdAt: '2026-10-01T10:22:00.000Z'
    },
    {
      id: 'mis-santos-01',
      familyId: fam2Id,
      childId: child2Id,
      title: 'Treino de natação',
      description: 'Separar touca e óculos.',
      category: 'Atividade física',
      icon: 'heart',
      starsReward: 20,
      daysOfWeek: allDays,
      scheduledTime: '16:00',
      frequency: 'daily',
      requiresApproval: false,
      status: 'active',
      createdAt: '2026-10-02T10:22:00.000Z'
    }
  ];

  const completions: MissionCompletion[] = [
    {
      id: 'comp-prev-1',
      familyId: fam1Id,
      missionId: 'mis-01',
      childId: child1Id,
      dateKey: twoDaysAgoKey,
      status: 'approved',
      starsAwarded: 5,
      completedAt: `${twoDaysAgoKey}T07:35:00.000Z`,
      reviewedAt: `${twoDaysAgoKey}T07:35:00.000Z`
    },
    {
      id: 'comp-prev-2',
      familyId: fam1Id,
      missionId: 'mis-02',
      childId: child1Id,
      dateKey: twoDaysAgoKey,
      status: 'approved',
      starsAwarded: 10,
      completedAt: `${twoDaysAgoKey}T08:10:00.000Z`,
      reviewedAt: `${twoDaysAgoKey}T08:10:00.000Z`
    },
    {
      id: 'comp-prev-3',
      familyId: fam1Id,
      missionId: 'mis-04',
      childId: child1Id,
      dateKey: yesterdayKey,
      status: 'approved',
      starsAwarded: 15,
      completedAt: `${yesterdayKey}T15:40:00.000Z`,
      reviewedAt: `${yesterdayKey}T16:00:00.000Z`
    },
    {
      id: 'comp-today-1',
      familyId: fam1Id,
      missionId: 'mis-01',
      childId: child1Id,
      dateKey: todayKey,
      status: 'approved',
      starsAwarded: 5,
      completedAt: `${todayKey}T07:32:00.000Z`,
      reviewedAt: `${todayKey}T07:32:00.000Z`
    },
    {
      id: 'comp-today-pending',
      familyId: fam1Id,
      missionId: 'mis-04',
      childId: child1Id,
      dateKey: todayKey,
      status: 'pending_approval',
      starsAwarded: 15,
      completedAt: `${todayKey}T15:20:00.000Z`
    }
  ];

  const transactions: StarTransaction[] = [
    {
      id: 'tx-init-1',
      familyId: fam1Id,
      childId: child1Id,
      type: 'mission_reward',
      amount: 5,
      description: 'Missão concluída: Escovar os dentes após o café',
      referenceId: 'comp-prev-1',
      createdAt: `${twoDaysAgoKey}T07:35:00.000Z`
    },
    {
      id: 'tx-init-2',
      familyId: fam1Id,
      childId: child1Id,
      type: 'mission_reward',
      amount: 10,
      description: 'Missão concluída: Arrumar a cama e o quarto',
      referenceId: 'comp-prev-2',
      createdAt: `${twoDaysAgoKey}T08:10:00.000Z`
    },
    {
      id: 'tx-init-3',
      familyId: fam1Id,
      childId: child1Id,
      type: 'mission_reward',
      amount: 15,
      description: 'Missão aprovada: Leitura e lição de casa',
      referenceId: 'comp-prev-3',
      createdAt: `${yesterdayKey}T16:00:00.000Z`
    },
    {
      id: 'tx-init-4',
      familyId: fam1Id,
      childId: child1Id,
      type: 'mission_reward',
      amount: 5,
      description: 'Missão concluída: Escovar os dentes após o café',
      referenceId: 'comp-today-1',
      createdAt: `${todayKey}T07:32:00.000Z`
    },
    {
      id: 'tx-santos-1',
      familyId: fam2Id,
      childId: child2Id,
      type: 'mission_reward',
      amount: 40,
      description: 'Missão concluída: Treino de natação',
      referenceId: 'comp-santos-1',
      createdAt: `${todayKey}T10:00:00.000Z`
    }
  ];

  const rewards: Reward[] = [
    {
      id: 'rew-01',
      familyId: fam1Id,
      authorizedChildId: 'all',
      title: 'Escolher o filme da sexta-feira',
      description: 'Direito a escolher o filme da sessão pipoca em família.',
      icon: 'film',
      costStars: 25,
      available: true,
      redemptionLimit: 4,
      redemptionsCount: 0,
      createdAt: '2026-10-01T11:00:00.000Z'
    },
    {
      id: 'rew-02',
      familyId: fam1Id,
      authorizedChildId: child1Id,
      title: '30 minutos extras de bicicleta no parque',
      description: 'Passeio especial no sábado de manhã.',
      icon: 'bike',
      costStars: 30,
      available: true,
      redemptionLimit: 2,
      redemptionsCount: 0,
      createdAt: '2026-10-01T11:05:00.000Z'
    },
    {
      id: 'rew-03',
      familyId: fam1Id,
      authorizedChildId: 'all',
      title: 'Acampamento de cabaninha na sala',
      description: 'Montar cabana com lençóis e lanterna para ler histórias.',
      icon: 'tent',
      costStars: 50,
      available: true,
      redemptionsCount: 0,
      createdAt: '2026-10-01T11:10:00.000Z'
    },
    {
      id: 'rew-04',
      familyId: fam1Id,
      authorizedChildId: 'all',
      title: 'Preparar panquecas divertidas no domingo',
      description: 'Cozinhar junto com os responsáveis no café da manhã.',
      icon: 'utensils',
      costStars: 20,
      available: true,
      redemptionsCount: 0,
      createdAt: '2026-10-01T11:12:00.000Z'
    }
  ];

  return {
    families,
    children,
    missions,
    completions,
    transactions,
    rewards,
    redemptions: [],
    sessions: [],
    passwordResetTokens: []
  };
}

export interface MigrationResult {
  migratedCount: number;
  details: string[];
}

/**
 * Migra contas de usuários existentes garantindo que qualquer PIN legado
 * em texto plano ou formato inseguro seja convertido para hash scrypt com salt aleatório.
 */
export function migrateExistingUsersPin(db: DatabaseState): MigrationResult {
  let migratedCount = 0;
  const details: string[] = [];

  if (!db.families || !Array.isArray(db.families)) {
    return { migratedCount: 0, details };
  }

  for (const family of db.families) {
    const rawFam = family as Record<string, any>;
    let changed = false;

    // 1. Migração de campo legado parentPin em texto plano
    if (typeof rawFam.parentPin === 'string' && rawFam.parentPin.trim().length > 0) {
      const pinCandidate = rawFam.parentPin.trim();
      if (/^\d{4}$/.test(pinCandidate)) {
        family.parentPinHash = hashSecretSecure(pinCandidate);
        details.push(`Família ${family.id}: parentPin em texto plano migrado para hash scrypt seguro.`);
        changed = true;
      }
      delete rawFam.parentPin;
    }

    // 2. Se parentPinHash estiver em texto plano (ex.: exatamente 4 dígitos)
    if (typeof family.parentPinHash === 'string' && /^\d{4}$/.test(family.parentPinHash.trim())) {
      const plainPin = family.parentPinHash.trim();
      family.parentPinHash = hashSecretSecure(plainPin);
      details.push(`Família ${family.id}: parentPinHash de 4 dígitos em texto plano migrado para hash scrypt com salt aleatório.`);
      changed = true;
    }

    // 3. Se parentPinHash estiver ausente ou vazio
    if (!family.parentPinHash || typeof family.parentPinHash !== 'string' || family.parentPinHash.trim() === '') {
      // Nunca usar PIN padrão conhecido. O PIN aleatório força uma recuperação
      // controlada em vez de conceder acesso parental com 0000.
      const temporaryUnknownPin = String(crypto.randomInt(0, 10_000)).padStart(4, '0');
      family.parentPinHash = hashSecretSecure(temporaryUnknownPin);
      family.parentPinResetRequired = true;
      details.push(`Família ${family.id}: PIN ausente substituído por hash aleatório; é obrigatório definir novo PIN autenticado.`);
      changed = true;
    }

    // 4. Garantir integridade de parentPinAttempts
    if (typeof family.parentPinAttempts !== 'number') {
      family.parentPinAttempts = 0;
      changed = true;
    }

    if (changed) {
      migratedCount++;
    }
  }

  return { migratedCount, details };
}

class PersistentStore {
  private state: DatabaseState;
  private lockQueue: Promise<unknown> = Promise.resolve();

  constructor() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_FILE)) {
      // Falha fechada: nunca sobrescrever automaticamente um banco ilegível,
      // pois isso poderia destruir dados reais de famílias.
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      try {
        this.state = JSON.parse(raw) as DatabaseState;
      } catch {
        throw new Error(
          'O arquivo de dados do Rotina Mágica está inválido. Inicialização interrompida para preservar os dados; restaure um backup válido.'
        );
      }

      const requiredCollections: (keyof DatabaseState)[] = [
        'families', 'children', 'missions', 'completions', 'transactions',
        'rewards', 'redemptions', 'sessions', 'passwordResetTokens'
      ];
      if (!this.state || !requiredCollections.every((key) => Array.isArray(this.state[key]))) {
        throw new Error(
          'O arquivo de dados do Rotina Mágica não possui a estrutura esperada. Inicialização interrompida para preservar os dados.'
        );
      }

      // Migração compatível: adicionar trilha de idempotência Stripe a bancos locais antigos.
      if (!Array.isArray(this.state.processedStripeEventIds)) {
        this.state.processedStripeEventIds = [];
        this.flushToDisk();
      }

      // Remover famílias-semente conhecidas se um arquivo de desenvolvimento
      // antigo for reutilizado em produção; IDs de contas novas são aleatórios.
      if (process.env.NODE_ENV === 'production') {
        const demoFamilyIds = new Set(['fam-oliveira-01', 'fam-santos-02']);
        const hasDemoSeeds = this.state.families.some((family) => demoFamilyIds.has(family.id));
        if (hasDemoSeeds) {
          this.state.families = this.state.families.filter((family) => !demoFamilyIds.has(family.id));
          this.state.children = this.state.children.filter((item) => !demoFamilyIds.has(item.familyId));
          this.state.missions = this.state.missions.filter((item) => !demoFamilyIds.has(item.familyId));
          this.state.completions = this.state.completions.filter((item) => !demoFamilyIds.has(item.familyId));
          this.state.transactions = this.state.transactions.filter((item) => !demoFamilyIds.has(item.familyId));
          this.state.rewards = this.state.rewards.filter((item) => !demoFamilyIds.has(item.familyId));
          this.state.redemptions = this.state.redemptions.filter((item) => !demoFamilyIds.has(item.familyId));
          this.state.sessions = this.state.sessions.filter((item) => !demoFamilyIds.has(item.familyId));
          this.state.passwordResetTokens = this.state.passwordResetTokens.filter((item) => !demoFamilyIds.has(item.familyId));
          this.flushToDisk();
        }
      }

      const migration = migrateExistingUsersPin(this.state);
      if (migration.migratedCount > 0) {
        this.flushToDisk();
      }
    } else {
      this.state =
        process.env.NODE_ENV === 'development' && process.env.ENABLE_DEMO_MODE === 'true'
          ? createInitialDatabase()
          : createEmptyDatabase();
      this.flushToDisk();
    }
  }

  private flushToDisk(): void {
    const tmpFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(this.state, null, 2), 'utf-8');
    fs.renameSync(tmpFile, DB_FILE);
  }

  public read<T>(selector: (db: DatabaseState) => T): T {
    return selector(this.state);
  }

  public async transact<T>(mutator: (db: DatabaseState) => T): Promise<T> {
    const run = async (): Promise<T> => {
      const snapshot = JSON.stringify(this.state);
      try {
        const result = mutator(this.state);
        this.flushToDisk();
        return result;
      } catch (err) {
        this.state = JSON.parse(snapshot) as DatabaseState;
        throw err;
      }
    };

    const next = this.lockQueue.then(run, run);
    this.lockQueue = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }
}

export const dbStore = new PersistentStore();
