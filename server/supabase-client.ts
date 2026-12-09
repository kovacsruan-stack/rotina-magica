// ============================================================================
// ROTINA MÁGICA — SUPABASE ADAPTER & PRODUCTION GATEWAY
// Projeto: lfpydxnxlwkwhdjucgoo
// Schema dedicado: rotina_magica
// ============================================================================

export interface SupabaseConfig {
  url: string;
  serviceRoleKey: string;
  schema: string;
}

export function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (url && key && url.startsWith('https://') && key.length > 20) {
    return {
      url: url.trim().replace(/\/$/, ''),
      serviceRoleKey: key.trim(),
      schema: 'rotina_magica'
    };
  }
  return null;
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

/**
 * Validação rigorosa do ambiente de persistência antes da inicialização:
 * Em produção (NODE_ENV=production), a inicialização DEVE falhar se
 * as credenciais estiverem ausentes ou se o adaptador ainda não estiver conectado,
 * impedindo fallback silencioso para o filesystem efêmero do container (Cloud Run).
 */
export function validatePersistenceEnvironment(): { valid: boolean; mode: 'supabase' | 'local_dev'; error?: string } {
  const isProd = process.env.NODE_ENV === 'production';
  const supabaseCfg = getSupabaseConfig();

  if (isProd) {
    if (!supabaseCfg) {
      return {
        valid: false,
        mode: 'supabase',
        error: 'CRÍTICO: NODE_ENV=production exige SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY válidos. A aplicação recusa iniciar com persistência efêmera em disco (Cloud Run).'
      };
    }

    // Fail closed: SupabaseRestClient exists, but JsonDbStore still reads/writes JSON.
    // Credentials alone do not mean production persistence is actually wired up.
    return {
      valid: false,
      mode: 'supabase',
      error: 'CRÍTICO: credenciais Supabase detectadas, mas o armazenamento ativo ainda é JsonDbStore (arquivo JSON). Integre e teste o adaptador Supabase antes de habilitar produção.'
    };
  }

  return {
    valid: true,
    mode: supabaseCfg ? 'supabase' : 'local_dev'
  };
}

/**
 * Interface REST leve com fetch nativo para operar diretamente contra o PostgREST
 * do Supabase com service_role e schema rotina_magica, sem adicionar dependências pesadas.
 */
export class SupabaseRestClient {
  private config: SupabaseConfig;

  constructor(config: SupabaseConfig) {
    this.config = config;
  }

  private get headers(): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      'apikey': this.config.serviceRoleKey,
      'Authorization': `Bearer ${this.config.serviceRoleKey}`,
      'Accept-Profile': this.config.schema,
      'Content-Profile': this.config.schema
    };
  }

  async from(table: string) {
    const baseUrl = `${this.config.url}/rest/v1/${table}`;
    const headers = this.headers;

    return {
      select: async (query: string = '*'): Promise<{ data: any[] | null; error: string | null }> => {
        try {
          const res = await fetch(`${baseUrl}?select=${encodeURIComponent(query)}`, {
            method: 'GET',
            headers
          });
          if (!res.ok) {
            const errBody = await res.text();
            return { data: null, error: `Supabase HTTP ${res.status}: ${errBody}` };
          }
          const data = await res.json();
          return { data, error: null };
        } catch (err: any) {
          return { data: null, error: err?.message || 'Erro de conexão com Supabase' };
        }
      },

      insert: async (records: any | any[]): Promise<{ data: any | null; error: string | null }> => {
        try {
          const res = await fetch(baseUrl, {
            method: 'POST',
            headers: {
              ...headers,
              'Prefer': 'return=representation'
            },
            body: JSON.stringify(records)
          });
          if (!res.ok) {
            const errBody = await res.text();
            return { data: null, error: `Supabase HTTP ${res.status}: ${errBody}` };
          }
          const data = await res.json();
          return { data, error: null };
        } catch (err: any) {
          return { data: null, error: err?.message || 'Erro de conexão com Supabase' };
        }
      },

      upsert: async (record: any, onConflict: string): Promise<{ data: any | null; error: string | null }> => {
        try {
          const res = await fetch(`${baseUrl}?on_conflict=${encodeURIComponent(onConflict)}`, {
            method: 'POST',
            headers: {
              ...headers,
              'Prefer': 'resolution=merge-duplicates,return=representation'
            },
            body: JSON.stringify(record)
          });
          if (!res.ok) {
            const errBody = await res.text();
            return { data: null, error: `Supabase HTTP ${res.status}: ${errBody}` };
          }
          const data = await res.json();
          return { data, error: null };
        } catch (err: any) {
          return { data: null, error: err?.message || 'Erro de conexão com Supabase' };
        }
      }
    };
  }
}
