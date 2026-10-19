# Rotina Mágica — ativação segura do Supabase

## O que esta versão implementa

- SupabaseDbStore mantém o formato atual DatabaseSchema, carregando o snapshot remoto antes de o servidor começar a aceitar requisições.
- O snapshot fica na linha rotina_magica.app_state (JSONB) e é atualizado por save_app_state, com controle de versão compare-and-swap. Instâncias concorrentes não podem sobrescrever silenciosamente uma versão mais recente; uma escrita conflitante falha e a instância recarrega o estado remoto.
- O adaptador só é selecionado em NODE_ENV=production com ROTINA_MAGICA_PERSISTENCE_ADAPTER=supabase-jsonb-v1. Sem essa opção, o gate de produção permanece fechado. Credenciais isoladas nunca habilitam o fallback para JSON local.

## Passos antes de produção

1. Faça backup protegido do banco local e mantenha o arquivo de origem fora do Git.
2. No SQL Editor do projeto Supabase, aplique server/supabase-schema.sql. O schema rotina_magica precisa estar habilitado para a API Data/PostgREST. Nunca exponha a chave service_role no navegador.
3. Configure SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY somente no ambiente seguro de backend.
4. Se houver dados locais que devam ser preservados, importe-os explicitamente antes de habilitar o adaptador. No PowerShell, defina ROTINA_MAGICA_IMPORT_FILE para o caminho exato do JSON, ROTINA_MAGICA_IMPORT_CONFIRM=IMPORT_ROTINA_MAGICA_DATA, e execute npm run migrate:supabase-json. A ferramenta recusa importar se o singleton já foi usado ou se o estado remoto não estiver vazio. Ela não apaga nem modifica o arquivo local.
5. Revise os totais retornados pela ferramenta e confirme os dados no Supabase. Teste autenticação, missões, transações, exportação/exclusão LGPD e concorrência em ambiente de homologação.
6. Só então configure NODE_ENV=production e ROTINA_MAGICA_PERSISTENCE_ADAPTER=supabase-jsonb-v1 na implantação. Sem as variáveis ou sem a migração, o processo deve falhar fechado.
7. Faça teste de restauração/rollback antes de direcionar tráfego real.

## Limitações conhecidas

- O armazenamento remoto é um snapshot JSONB transacional, não ainda um mapeamento de cada entidade para as tabelas relacionais normalizadas que também existem no schema. É uma ponte compatível com o código atual; monitorar tamanho do payload e contenção de gravações é necessário antes de grande escala.
- A versão de controle evita sobrescritas perdidas, mas conflitos entre instâncias retornam erro à requisição e exigem retry do cliente. Não habilitar autoscaling alto sem teste de carga e estratégia de retry.
- Esta alteração não executa SQL no projeto Supabase, não configura segredos, não faz importação automática, e não implanta o aplicativo.
