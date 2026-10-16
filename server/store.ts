import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSchema, Family } from '../src/domain/types.ts';
import { hashSecretSecure } from '../src/domain/security.ts';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'rotina-magica-db.json');

function createInitialDatabase(): DatabaseSchema {
  const now = new Date().toISOString();
  const demoFamilyId = 'fam-oliveira-01';
  const childId = 'child-tim-01';

  const demoFamily: Family = {
    id: demoFamilyId,
    familyName: 'Família Oliveira',
    guardianName: 'Mariana Oliveira',
    email: 'familia.oliveira@exemplo.com.br',
    passwordHash: hashSecretSecure('Rotina123!'),
    parentPinHash: hashSecretSecure('1234'),
    parentPinAttempts: 0,
    planTier: 'free',
    stripeSubscriptionStatus: 'inactive',
    lgpdConsent: {
      consented: true,
      consentedAt: now,
      noticeVersion: '2026-v1'
    },
    createdAt: now
  };

  return {
    families: [demoFamily],
    sessions: [],
    passwordResetTokens: [],
    children: [
      {
        id: childId,
        familyId: demoFamilyId,
        name: 'Tim',
        birthDate: '2019-05-12',
        avatarId: 'fox',
        themeColor: 'amber',
        status: 'active',
        createdAt: now
      }
    ],
    missions: [
      {
        id: 'mis-dentes-01',
        familyId: demoFamilyId,
        childId: 'all',
        title: 'Escovar os dentes pela manhã e noite',
        description: 'Caprichar na escovação e no uso do fio dental com um sorriso brilhante!',
        category: 'Higiene',
        icon: 'sparkles',
        starsReward: 5,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        scheduledTime: '08:00',
        frequency: 'daily',
        requiresApproval: false,
        status: 'active',
        createdAt: now
      },
      {
        id: 'mis-quarto-02',
        familyId: demoFamilyId,
        childId: 'all',
        title: 'Arrumar a cama e guardar os brinquedos',
        description: 'Deixar o quarto limpo e organizado antes de iniciar as brincadeiras da tarde.',
        category: 'Organização',
        icon: 'home',
        starsReward: 10,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        scheduledTime: '10:00',
        frequency: 'daily',
        requiresApproval: true,
        status: 'active',
        createdAt: now
      },
      {
        id: 'mis-leitura-03',
        familyId: demoFamilyId,
        childId: 'all',
        title: 'Hora da Leitura Mágica (15 min)',
        description: 'Ler um livro de historinhas ou quadrinhos favorito antes de dormir.',
        category: 'Estudos',
        icon: 'book',
        starsReward: 15,
        daysOfWeek: [1, 2, 3, 4, 5],
        scheduledTime: '20:00',
        frequency: 'daily',
        requiresApproval: true,
        status: 'active',
        createdAt: now
      }
    ],
    completions: [],
    transactions: [
      {
        id: 'tx-welcome-01',
        familyId: demoFamilyId,
        childId: childId,
        type: 'mission_reward',
        amount: 25,
        description: 'Boas-vindas à Rotina Mágica!',
        referenceId: 'welcome-seed',
        createdAt: now
      }
    ],
    rewards: [
      {
        id: 'rew-filme-01',
        familyId: demoFamilyId,
        authorizedChildId: 'all',
        title: 'Escolher o Filme da Noite de Cinema',
        description: 'Direito a pipoca especial e escolha livre do filme de sexta-feira!',
        icon: 'film',
        costStars: 30,
        available: true,
        redemptionsCount: 0,
        createdAt: now
      },
      {
        id: 'rew-parque-02',
        familyId: demoFamilyId,
        authorizedChildId: 'all',
        title: 'Passeio Especial com Piquenique no Parque',
        description: 'Manhã de brincadeiras ao ar livre com suco e lanches favoritos.',
        icon: 'sun',
        costStars: 60,
        available: true,
        redemptionsCount: 0,
        createdAt: now
      },
      {
        id: 'rew-brinquedo-03',
        familyId: demoFamilyId,
        authorizedChildId: 'all',
        title: 'Novo Jogo de Tabuleiro em Família',
        description: 'Um jogo novinho escolhido na loja para jogarmos todos juntos.',
        icon: 'gift',
        costStars: 100,
        available: true,
        redemptionsCount: 0,
        createdAt: now
      }
    ],
    redemptions: []
  };
}

class JsonDbStore {
  private memoryDb: DatabaseSchema;
  private queue: Promise<any> = Promise.resolve();

  constructor() {
    this.memoryDb = this.loadFromDisk();
  }

  private loadFromDisk(): DatabaseSchema {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.families)) {
          return parsed;
        }
      }
    } catch (err) {
      console.warn('[DbStore] Erro ao carregar base de dados existente, iniciando padrão:', err);
    }

    const initial = createInitialDatabase();
    this.saveToDisk(initial);
    return initial;
  }

  private saveToDisk(data: DatabaseSchema): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
    } catch (err) {
      console.error('[DbStore] Erro ao persistir dados em disco:', err);
    }
  }

  read<T>(fn: (db: DatabaseSchema) => T): T {
    return fn(this.memoryDb);
  }

  transact<T>(fn: (db: DatabaseSchema) => Promise<T> | T): Promise<T> {
    const task = this.queue.then(async () => {
      const result = await fn(this.memoryDb);
      this.saveToDisk(this.memoryDb);
      return result;
    });

    this.queue = task.catch((err) => {
      // Evita rejeição não tratada na cadeia de fila
      return null;
    });

    return task;
  }
}

export const dbStore = new JsonDbStore();
