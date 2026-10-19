import fs from 'node:fs';
import path from 'node:path';
import { getSupabaseConfig, SupabaseRestClient } from '../server/supabase-client.ts';
import type { DatabaseSchema } from '../src/domain/types.ts';

function fail(message: string): never {
  console.error('[Supabase migration] ' + message);
  process.exit(1);
}

const confirmation = process.env.ROTINA_MAGICA_IMPORT_CONFIRM;
const sourcePath = process.env.ROTINA_MAGICA_IMPORT_FILE?.trim();
if (confirmation !== 'IMPORT_ROTINA_MAGICA_DATA') {
  fail('Defina ROTINA_MAGICA_IMPORT_CONFIRM=IMPORT_ROTINA_MAGICA_DATA para confirmar a importação explicitamente.');
}
if (!sourcePath) {
  fail('Defina ROTINA_MAGICA_IMPORT_FILE com o caminho exato do JSON a importar. Nenhum caminho local é presumido.');
}
const config = getSupabaseConfig();
if (!config) fail('SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY válidos são obrigatórios.');

const resolvedPath = path.resolve(sourcePath);
if (!fs.existsSync(resolvedPath) || !fs.statSync(resolvedPath).isFile()) {
  fail('O arquivo de origem não existe ou não é um arquivo regular: ' + resolvedPath);
}
let parsed: any;
try {
  parsed = JSON.parse(fs.readFileSync(resolvedPath, 'utf8'));
} catch {
  fail('O JSON de origem é inválido; a base remota não foi alterada.');
}
const requiredArrays = [
  'families', 'sessions', 'passwordResetTokens', 'children', 'missions',
  'completions', 'transactions', 'rewards', 'redemptions'
];
if (!parsed || typeof parsed !== 'object' || requiredArrays.some((key) => !Array.isArray(parsed[key]))) {
  fail('O JSON não corresponde ao schema esperado; a base remota não foi alterada.');
}
const payload: DatabaseSchema = {
  families: parsed.families,
  sessions: parsed.sessions,
  passwordResetTokens: parsed.passwordResetTokens,
  children: parsed.children,
  missions: parsed.missions,
  completions: parsed.completions,
  transactions: parsed.transactions,
  rewards: parsed.rewards,
  redemptions: parsed.redemptions,
  billingEvents: Array.isArray(parsed.billingEvents) ? parsed.billingEvents : []
};

const client = new SupabaseRestClient(config);
const main = async () => {
  const current = await (await client.from('app_state')).select('id,version,payload');
  if (current.error) fail('Não foi possível verificar o estado remoto: ' + current.error);
  const row = (current.data || []).find((item: any) => item.id === 'singleton');
  if (!row || Number(row.version) !== 0) {
    fail('A linha singleton não existe ou já foi alterada. Importação recusada para evitar sobrescrever dados.');
  }
  const remote = row.payload;
  const isEmpty = requiredArrays.every((key) => Array.isArray(remote?.[key]) && remote[key].length === 0);
  if (!isEmpty) fail('A base remota não está vazia. Importação recusada.');
  const result = await client.rpc('save_app_state', {
    p_expected_version: 0,
    p_payload: payload
  });
  if (result.error) fail('A importação falhou: ' + result.error);
  const saved = Array.isArray(result.data) ? result.data[0] : result.data;
  if (!saved || saved.saved !== true || Number(saved.version) !== 1) {
    fail('Conflito de versão durante a importação. Nenhum sucesso foi reportado; verifique o estado remoto antes de tentar novamente.');
  }
  console.log(JSON.stringify({
    ok: true,
    importedFrom: path.basename(resolvedPath),
    counts: Object.fromEntries(requiredArrays.map((key) => [key, payload[key as keyof DatabaseSchema]?.length ?? 0])),
    version: Number(saved.version),
    note: 'O arquivo de origem não foi alterado nem apagado.'
  }, null, 2));
};
main().catch((error) => fail(error instanceof Error ? error.message : 'Erro inesperado.'));
