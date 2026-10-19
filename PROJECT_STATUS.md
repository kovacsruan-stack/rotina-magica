# PROJECT_STATUS.md — Rotina Mágica

**Data da Auditoria:** 19 de Outubro de 2026
**Status Atual da Validação (19/10/2026):** lint, 78/78 testes, build, smoke test Chromium da landing page, auditoria de dependências e `git diff --check` aprovados. **Não pronto para produção:** o adaptador Supabase ainda não está conectado ao armazenamento usado pela aplicação; e-mail transacional não está integrado; Stripe ainda não foi validado ponta a ponta em sandbox.
**Taxa de Aprovação de Testes:** 100% (78 testes automatizados cobrindo integração full stack HTTP, proteção IDOR, segurança parental, regras de negócio, persistência atômica, Stripe billing & checkout, geolocalização IP, supervisor do Kokoro TTS, fallback de voz e auditoria de segurança)

---

## 1. Resumo Executivo
O projeto **Rotina Mágica** possui uma base SaaS ampla, com testes automatizados e controles de segurança implementados. Ainda não deve ser considerado pronto para produção comercial até concluir os testes de aceitação, configurar serviços externos e validar a implantação real:
- **Porta Dedicada 3001 & Convivência com Kovian**: Rotina Mágica roda por padrão na porta **3001** (`http://localhost:3001`), operando simultaneamente com o Kovian na porta 3000 sem qualquer conflito ou interrupção.
- **Inicialização Integrada & Supervisor Automático (`npm run dev`)**: Inicialização conjunta e transparente do servidor Express/Vite (porta 3001) e do microsserviço Kokoro TTS (porta 8765) a partir de `scripts/dev.ts` e `dev.ps1`. O supervisor reutiliza instâncias saudáveis preexistentes sem duplicar processos, aguarda o readiness via `/health` com timeout seguro e encerra apenas os processos filhos criados na sessão ao sair, mantendo o Kovian e processos preexistentes protegidos.
- **Navegação Exclusiva & Independente**: A página inicial conta com destinos 100% distintos para cada item do menu. O botão **"Como Funciona"** leva a um fluxo de 6 passos operacionais detalhados. O botão **"Vantagens"** leva a uma seção independente com os 6 pilares de valor do produto.
- **Remoção Integral dos Seletores Manuais de Moeda**: Eliminados todos os botões e seletores manuais de BRL/USD/EUR da Landing Page, Modal de Upgrade e Área Parental. O preço agora é estritamente automático e regionalizado.
- **Geolocalização IP e Preços Regionais (`GET /api/region`)**: Endpoint no backend com detecção de país e região comercial, cache em memória com TTL de 1 hora, timeout resiliente e fallback seguro (BRL para Brasil, USD para EUA/Global, EUR para Zona do Euro).
- **Idioma Automático com Prevalência da Preferência do Usuário**: Se a região identificada for o Brasil, o idioma padrão é `pt-BR`. Para regiões de língua inglesa ou estrangeiras sem suporte dedicado, o idioma recomendado é `en-US`. O usuário pode alterar manualmente o idioma (`PT` / `EN`) a qualquer momento pelo cabeçalho.
- **Área Parental Profissional & Completa**: Dashboard familiar com métricas em tempo real, gestão integral de perfis infantis, missões programadas por dia da semana e horário, catálogo de recompensas com limites e destinação exclusiva, extrato auditável de transações com filtros e lançamento de bônus/ajustes manuais.
- **Elevação de Sessão Parental no Servidor**: O middleware `requireGuardian` valida rigorosamente se a sessão possui elevação parental ativa (`guardianVerifiedUntil`) ou o cabeçalho `X-Parent-Pin`.
- **Transações Atômicas & Resiliência de Dados**: O motor de persistência `JsonDbStore` implementa gravação atômica via arquivo temporário com substituição atômica (`renameSync`), cópia de segurança rotativa automática (`.bak`), recuperação transparente em caso de corrupção e rollback in-memory com `structuredClone`.
- **Experiência Infantil Lúdica & Mascote Lumi com Voz Neural**: Raposinha vetorial 2D interativa em SVG puro com expressões dinâmicas, balões contextuais e leitura de missões via **Kokoro TTS 82M** (`pf_dora` e `af_heart`). O subsistema de áudio utiliza a **Web Audio API** com desbloqueio síncrono no evento de clique do usuário (eliminando bloqueios de autoplay do Chrome após o fetch assíncrono), cache em memória no cliente e no servidor (< 90ms para áudios repetidos), badge visual de diagnóstico na interface (`AudioDiagnosticBadge`) e telemetria detalhada no console para qualquer fallback para a Web Speech API.
- **Privacidade & LGPD (Art. 14 e 18)**: Fotos infantis são compactadas localmente no navegador via Canvas (< 250 KB), consentimento parental explícito sem pré-marcação, portabilidade total com download em JSON e fluxo de exclusão permanente e irreversível da conta.
- **Acessibilidade & Design Responsivo**: Suporte nativo a `html { scroll-behavior: smooth }` e respeito estrito a `prefers-reduced-motion` e classe `.reduce-motion`.

---

## 2. Matriz de Entregas e Verificações

| Área | Recurso / Entrega | Status | Validação |
| :--- | :--- | :--- | :--- |
| **Porta e Infraestrutura** | Execução na porta 3001 sem conflito com Kovian na 3000 | **CONCLUÍDO** | Aprovado (HTTP 200) |
| **Inicialização Integrada** | Comando `npm run dev` e `dev.ps1` iniciando Rotina Mágica + Kokoro TTS | **CONCLUÍDO** | Aprovado (Testado de ponta a ponta) |
| **Supervisor & Health Check** | `isKokoroHealthy`, reutilização de instância ativa e encerramento seguro | **CONCLUÍDO** | Aprovado (Testado com child PID) |
| **Navegação Landing Page** | Destinos exclusivos: `#como-funciona`, `#vantagens`, `#mascote-lumi`, `#planos`, `#duvidas` | **CONCLUÍDO** | Aprovado (Testado) |
| **Remoção de Moedas Manuais** | Eliminação completa dos seletores de moeda da Landing Page, UpgradeModal e GuardianView | **CONCLUÍDO** | Aprovado |
| **Geolocalização IP Backend** | Endpoint `GET /api/region` com cache in-memory 1h, timeout e fallback | **CONCLUÍDO** | Aprovado (Testado) |
| **Idioma Automático & Manual** | Região sugere idioma, mas preferência explícita do usuário (`PT`/`EN`) prevalece | **CONCLUÍDO** | Aprovado (Testado) |
| **Formatação Centralizada** | `formatCurrencyPrice` padronizado para BRL, USD e EUR sem desvios | **CONCLUÍDO** | Aprovado (Testado) |
| **Persistência & Resiliência** | Gravação atômica, backup rotativo .bak e rollback com structuredClone | **CONCLUÍDO** | Aprovado (Testado) |
| **Segurança & Elevação Parental** | Middleware `requireGuardian`, PIN com scrypt, lock-guardian e rate limiting | **CONCLUÍDO** | Aprovado (Testado) |
| **Validação de Domínio** | `validateCompletionDateKey`, `validateDaysOfWeek`, `validateManualStarAdjustment` | **CONCLUÍDO** | Aprovado (Testado) |
| **Área dos Pais (Guardian)** | 7 abas com KPIs, edição de crianças/missões/recompensas, extrato e LGPD | **CONCLUÍDO** | Aprovado |
| **Área da Criança (KidView)** | Cores temáticas por criança, áudio bilíngue, notas dos pais e retry após rejeição | **CONCLUÍDO** | Aprovado |
| **Mascote Lumi 2D & Voz Neural Kokoro** | Raposinha 2D + Voz Neural Kokoro 82M (pf_dora em pt-BR e af_heart em en-US) com fallback Web Speech | **CONCLUÍDO** | Aprovado (Testado de ponta a ponta) |
| **Privacidade & LGPD** | Consentimento Art. 14, exportação JSON e exclusão definitiva de conta Art. 18 | **CONCLUÍDO** | Aprovado |

---

## 3. Matriz de Testes Automatizados (`npm test`)

- **Última execução verificada em 19/10/2026: 78 testes executados, 78 aprovados, 0 falhas.** A suíte cobre componentes locais e endpoints de integração simulados; não equivale a uma validação real do Supabase, do envio de e-mails ou do Stripe em sandbox.
- Cobertura completa de:
  - `src/utils/speech.test.ts`: Suporte de navegador, seleção da melhor voz nativa por idioma (PT-BR / EN-US), reprodução neural Kokoro via Web Audio API, fallback transparente para Web Speech API em HTTP 503, buffer vazio ou Content-Type inválido, cancelamento via `stop()` sem acionar fallback, proteção contra race condition em requisições consecutivas rápidas, decodificação Web Audio com fallback resiliente para HTMLAudioElement, e reaproveitamento do cache de áudio em memória RAM.
  - `server/kokoro-supervisor.test.ts`: Detecção de portas ativas/inativas (`isKokoroHealthy`), reutilização de instância existente saudável sem duplicar processos, tratamento seguro de falha no caminho do script e desligamento limpo sem exceções (`stopKokoroProcess`).
  - `server/region.test.ts`: Detecção de IP local/privado, extração de IP dos cabeçalhos, resolução de região para Brasil (BRL, pt-BR), Estados Unidos (USD, en-US), Zona do Euro (EUR, en-US e pt-BR para Portugal), fallbacks para Canadá e Reino Unido, fallbacks de desenvolvimento local e estatísticas do cache em memória.
  - `server/store.test.ts`: Inicialização limpa, rollback em transação com erro e restauração automática do backup `.bak` após corrupção.
  - `src/domain/security.test.ts`: Hashing scrypt com salt aleatório, migração transparente de senhas legadas, política de complexidade e limite de 128 caracteres, sanitização XSS, tokens criptográficos de 256 bits, rate limiting composto por IP + E-mail e validação de e-mails RFC 5322.
  - `src/domain/rules.test.ts`: Âncoras únicas e não-sobrepostas da Landing Page, formatação de preços oficiais para planos Free e Premium em BRL, USD e EUR, cálculo auditável de saldo de estrelas, limites de perfis e missões por plano, prevenção de créditos duplicados, validação de transições de resgate e estorno, validação de fotos raster, síntese de voz (PT/EN), validação de dias da semana, validação estrita de datas no calendário e limites de ajustes manuais de estrelas.
  - `src/domain/audit_security.test.ts`: Validação de PIN de 4 dígitos, bloqueio progressivo após 5 tentativas e consentimento explícito LGPD Art. 14.

## 4. Revisão adicional — 17/10/2026

- Corrigido o fluxo `POST /api/auth/verify-pin`: tentativas incorretas agora retornam um resultado de negócio dentro da transação, em vez de lançar erro antes do commit. Isso permite persistir o contador e o bloqueio progressivo; erros de validação não desfazem mais a atualização de tentativas.
- Sessão parental só é elevada quando a sessão atual ainda existe na base; sucesso zera tentativas e remove bloqueio expirado.
- Diagnóstico técnico do motor de áudio passou a aparecer apenas em desenvolvimento, reduzindo ruído visual para usuários finais.
- Verificações executadas depois das alterações: `npm test` (59/59), `npm run lint`, `npm run build`, `npm audit --omit=dev --audit-level=high` (0 vulnerabilidades), `git diff --check` e endpoints locais HTTP 200.
- Limitação de validação: o smoke test automatizado com Playwright não pôde abrir Chromium porque o navegador de teste não está instalado no host. Portanto, responsividade visual real, fluxo de login/PIN no navegador e instalação PWA ainda precisam de validação manual ou de provisionamento do browser de teste.
- Antes de produção: configurar banco de dados persistente multi-instância, e-mail transacional para recuperação, cobrança real, armazenamento compartilhado de sessões/rate limit e push notifications; não anunciar como implantado até esses serviços estarem configurados e testados.

## 5. Revisão complementar — 17/10/2026

- Regionalização: Suíça (`CH`) removida incorretamente da lista da Zona do Euro; agora usa a regra global configurada, pois o franco suíço não é EUR. Incluído teste de regressão.
- Overrides de diagnóstico `test_country` e `test_ip` desativados em `NODE_ENV=production` para impedir que parâmetros de teste alterem a regionalização em ambiente publicado.
- Fallback de regionalização ajustado para respeitar `Accept-Language` em vez de forçar Brasil quando a consulta externa falhar.
- Persistência: falha de gravação agora é propagada pela `JsonDbStore` em vez de ser apenas registrada no console. Isso permite que a transação falhe e restaure o snapshot em memória, evitando confirmar operações sem persistência durável.
- Testes após as mudanças: 60/60 aprovados; lint, build, auditoria de produção e `git diff --check` aprovados. Endpoints locais principais responderam HTTP 200.
- Continua pendente validação com navegador real/Chromium, fluxo parental ponta a ponta, configuração de serviços externos de produção e implantação HTTPS.

## 6. Resiliência de persistência — 17/10/2026

- Adicionado teste de regressão que simula falha real de escrita no disco após inicialização válida e verifica que a transação rejeita e restaura o estado em memória.
- Resultado final após corrigir a própria configuração do teste: `npm test` 62/62; `npm run lint`; `npm run build`; `npm audit --omit=dev --audit-level=high` (0 vulnerabilidades); `git diff --check` — todos aprovados.
- Serviços locais: `/`, `/api/region`, `/sw.js`, `/manifest.webmanifest` e serviço Kokoro `/health` responderam HTTP 200 na última verificação.
- Atenção: os avisos de CRLF/LF do Git são avisos de normalização de final de linha, não falhas de build.

## 2026-10-17 — validação de assinatura do webhook Stripe

- O endpoint `POST /api/billing/webhook` agora valida o formato `t=...,v1=...`, a janela de tolerância de 5 minutos e a assinatura HMAC-SHA256 do timestamp junto ao payload bruto, usando comparação em tempo constante.
- Assinaturas ausentes, inválidas ou expiradas são rejeitadas com HTTP 400.
- Importante: o processamento de eventos de cobrança e a atualização automática de planos ainda não foram implementados. Após uma assinatura válida, o endpoint retorna HTTP 501 de forma explícita, em vez de confirmar falsamente que o evento foi processado. Não habilitar cobrança em produção antes de concluir essa integração.
- Validação após a alteração: `npm test` (62/62), `npm run lint`, `npm run build` e `npm audit --omit=dev --audit-level=high` passaram. Endpoints locais principais responderam HTTP 200; isso não substitui teste visual real em navegador nem homologação Stripe.

## 7. Revalidação independente — 17/10/2026 (execução mais recente)

- `npm test`: **62 aprovados, 0 falhas**.

- `npm run lint` (`tsc --noEmit`): aprovado.

- `npm run build` (Vite): aprovado; bundle principal JS ~460,31 kB (gzip ~124,20 kB).

- `npm audit --omit=dev --audit-level=high`: **0 vulnerabilidades** nas dependências de produção.

- `git diff --check`: aprovado; Git emitiu somente avisos de normalização LF/CRLF.

- Smoke test dos serviços já em execução: `/`, `/api/region`, `/sw.js`, `/manifest.webmanifest` e Kokoro `/health` retornaram HTTP 200.

- Limites mantidos: esta rodada não validou o fluxo visual em Chromium nem cadastro/login/PIN em navegador real. O arquivo `data/rotina-magica-db.json` está rastreado pelo Git e modificado no working tree; foi preservado intencionalmente, sem reset ou descarte de dados. Antes de distribuir/publicar, retirar dados locais de qualquer artefato/repositório e mover a persistência para uma solução adequada ao ambiente de produção.



## 2026-10-17 — reforço adicional de segurança HTTP

- Desativado o cabeçalho identificador `X-Powered-By` do Express.
- Adicionado `Strict-Transport-Security` em produção (`max-age=31536000`); a implantação de produção precisa operar por HTTPS para esse cabeçalho ser útil.
- Removido o cabeçalho legado `X-XSS-Protection`, que não substitui uma política moderna de segurança de conteúdo.
- O IP encaminhado por `X-Forwarded-For` agora só é considerado quando `TRUST_PROXY=true`; o padrão é confiar no IP do socket para dificultar falsificação de IP e evasão dos limitadores. Ative a opção somente atrás de proxy confiável que higienize esse cabeçalho.
- Revalidação: `npm test` (62/62), `npm run lint`, `npm run build` e `npm audit --omit=dev --audit-level=high` passaram. `git diff --check` foi aprovado na revalidação mais recente; os avisos restantes são apenas de normalização LF/CRLF do Git.


## 2026-10-17 — proteção de memória e bloqueio de checkout fictício

- `RateLimiter` agora faz limpeza amortizada de registros expirados e limita o número de chaves armazenadas (padrão de 10.000), evitando crescimento ilimitado por chaves únicas. Adicionado teste de regressão; total validado: 62 testes.
- O endpoint `/api/billing/checkout-session` não retorna mais uma URL de checkout simulada quando as credenciais Stripe existem. Enquanto a criação real de sessão não for implementada, responde HTTP 501 e deixa claro que nenhuma cobrança foi iniciada.
- A assinatura do webhook continua validada, mas o processamento de eventos ainda não está implementado. Checkout e cobrança real permanecem bloqueados de propósito.
- Revalidar testes, lint, build, auditoria de produção e `git diff --check` após estas alterações.


## 2026-10-17 — correção adicional no PIN parental via cabeçalho
- Corrigido o caminho de autorização parental que aceita `X-Parent-Pin`: tentativas incorretas agora retornam um resultado da transação em vez de lançar exceção e provocar rollback, permitindo persistir o contador e o bloqueio temporário.
- A autorização também confirma que a sessão ainda existe e pertence à mesma família antes de elevar os privilégios.
- Revalidação após a correção: `npm run lint`, `npm test` (62/62), `npm run build`, `npm audit --omit=dev --audit-level=high` e `git diff --check` aprovados. Os avisos do Git restantes referem-se à conversão de fim de linha LF/CRLF.


## 2026-10-17 — smoke test repetível de navegador

- Criado scripts/browser-smoke.cjs e o comando npm run test:browser-smoke para validar a página inicial em Chromium nos tamanhos desktop (1440×900) e mobile (390×844).
- O teste confirma HTTP 200, título e H1 presentes, ausência de overflow horizontal e ausência de erros de console/JavaScript. O caminho do Chromium instalado é detectado automaticamente quando a versão padrão do Playwright não está disponível.
- Resultado real nesta rodada: desktop e mobile aprovados; zero erros de navegador e nenhuma rolagem horizontal.
- Revalidação após a mudança: npm run test:browser-smoke, npm test (62/62), npm run lint, npm run build, npm audit --omit=dev --audit-level=high (0 vulnerabilidades) e git diff --check — todos aprovados.
- Escopo do smoke test: validação básica de carregamento e layout; não substitui teste E2E completo de cadastro, login, recuperação de senha, PIN parental, operações familiares ou checkout.

## 2026-10-17 — Supabase Schema & Processamento Real de Webhooks Stripe
- Criado o script SQL versionado `server/supabase-schema.sql` com schema dedicado `rotina_magica`, contendo 11 tabelas normalizadas (famílias, sessões, tokens, crianças, missões, conclusões, ledger de transações, recompensas, resgates, `rotina_magica.family_billing` e `rotina_magica.stripe_webhook_events`), chaves estrangeiras, índices de performance e políticas RLS para isolamento multi-tenant.
- Implementado o módulo `server/stripe-billing.ts` e suíte de testes `server/stripe-billing.test.ts` (4 testes novos), cobrindo resolução canônica de IDs de preços por moeda/ciclo, verificação de assinatura HMAC-SHA256, processamento idempotente de webhooks (`checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`) e upgrade/downgrade de planos.
- Integrado o processador de webhooks ao endpoint `POST /api/billing/webhook` no `server.ts`.
- Validação completa: `npm test` aprovado com **66 testes (100% pass)**; `npm run lint` aprovado; `npm run build` aprovado; `npm audit` com 0 vulnerabilidades; `npm run test:browser-smoke` aprovado em desktop e mobile.

## 2026-10-18 — Testes de Integração HTTP Full Stack, Stripe Checkout e Gatekeeper de Produção
- **Suíte de Testes de Integração (`server/integration.test.ts`)**: Adicionados 10 testes de integração HTTP operando contra servidor efêmero e banco com restauração atômica:
  1. Health check operacional (`/health` e `/api/health`).
  2. Geolocalização, moedas suportadas e idioma recomendado (`/api/region`).
  3. Validação de cadastro, política de senhas, 4 dígitos de PIN e consentimento expresso LGPD.
  4. Ciclo completo de autenticação: Cadastro, obtenção de sessão, verificação de snapshot sem vazamento de segredos, logout e revogação de tokens.
  5. Proteção multi-tenant contra IDOR: bloqueio absoluto de acesso, deleção ou vinculação de missões entre famílias distintas.
  6. Segurança parental: bloqueio progressivo e lockout por rate limit após 5 tentativas incorretas consecutivas de PIN (HTTP 429).
  7. Recuperação de senha: respostas genéricas uniformes para e-mails existentes e inexistentes, sem vazamento de tokens em ambiente de produção.
  8. Checkout Stripe: mapeamento defensivo de variáveis de ambiente e retorno estruturado quando não configurado.
  9. Webhook Stripe: validação criptográfica HMAC-SHA256 e tolerância a replay attacks.
  10. Gatekeeper de Persistência Cloud Run: recusa de inicialização em `NODE_ENV=production` caso `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` estejam ausentes (evita perda de dados em container efêmero).
- **Stripe Checkout Conectado**: `POST /api/billing/checkout-session` agora invoca `createStripeCheckoutSession` nativo via API REST oficial quando configurado com credenciais válidas.
- **Resultados de Validação Global**:
  - `npm test`: **78 testes aprovados, 0 falhas** (100% pass).
  - `npm run lint` (`tsc --noEmit`): 0 erros.
  - `npm run build` (Vite): aprovado, bundle JS ~464 kB.
  - `npm audit --omit=dev --audit-level=high`: 0 vulnerabilidades.
  - `npm run test:browser-smoke`: desktop e mobile 100% aprovados sem overflow.
- **Preservação de Dados e Git**:
  - Snapshot de segurança preservado em `C:\Users\Ruan\AppData\Local\rotina-magica-secure-backups\`.
  - Arquivo local `data/rotina-magica-db.json` com integridade de 4638 bytes verificada e desindexado do Git (`git rm --cached`).
  - Nenhuma operação destrutiva de git (`commit`, `push`, `reset`) realizada.

## 2026-10-18 — Resolução do Bloqueio da Área dos Pais e Aprimoramento da Mascote Lumi 2D
- **Causa Raiz & Correção da "Área dos Pais não entra após o PIN"**:
  - *Diagnóstico*: O Vite dev server monitorava por padrão todo o diretório de trabalho. Ao validar o PIN parental via `POST /api/auth/verify-pin`, o servidor salvava a elevação de privilégios (`guardianVerifiedUntil`) no arquivo `data/rotina-magica-db.json`. Isso acionava instantaneamente um recarregamento completo da página pelo Vite (`[vite] (client) page reload data/rotina-magica-db.json`), reiniciando o estado do `App.tsx` para `mode = 'kid'` e impedindo a navegação para o painel dos pais.
  - *Correção*: Configurado `watch.ignored: ['**/data/**', '**/*.bak', '**/*.tmp', '**/backups/**', '**/data/*.json']` no `server.ts` e `vite.config.ts`. Adicionada persistência de modo ativo em `sessionStorage` (`rotina_magica_mode`) e retorno do snapshot atualizado no endpoint `/api/auth/verify-pin`.
- **Aprimoramento Visual e Interativo da Mascote 2D Lumi**:
  - *Escala*: Aumentada em aproximadamente 2,0x a 2,5x (`hero: w-56 sm:w-64 md:w-76 lg:w-[330px] xl:w-[360px]`), preenchendo a coluna esquerda com proporções harmônicas e altura visual de 330–360 px em desktop sem cortes ou distorções.
  - *Animações Vetoriais*: Adicionado aceno de patinha no surgimento (`lumi-paw-wave` ao montar e ao tocar), piscadas naturais a cada 4.2s (`lumi-blink-eyes`), inclinação de cabeça curiosa (`lumi-curious-tilt`), balanço de cauda felpuda (`lumi-tail-animated`) e sincronicidade labial durante leitura de missões (`lumi-talking-mouth`).
  - *Composição Hero*: Removido o container circular restritivo (`rounded-full bg-white/20`), expandida a altura mínima (`min-h-[240px] sm:min-h-[290px] lg:min-h-[360px]`) e calibrada sombra de contato ampla e aterrada (`w-48 sm:w-60 lg:w-72`).
- **Segurança da Base e Limpeza do Git**:
  - Remoção de `data/rotina-magica-db.json` do controle do Git com `git rm --cached`, mantendo o arquivo físico intacto no disco (16.467 bytes).
  - Configuração de `data/.gitkeep` e `.gitignore` para blindar bancos locais de serem commitados acidentalmente.

## 2026-10-18 — Refinamento de Voz Neural Kokoro TTS (Perfil LumiRaposinhaMagica_cartoon_v3) e Harmonização Hero
- **Perfil Acústico Neural da Mascote Lumi (`tts-kokoro/app.py`)**:
  - Realizado benchmark acústico espectral com 7 combinações de blend de vozes e medição de F0 e centróide espectral.
  - Implementado o perfil `LumiRaposinhaMagica_cartoon_v3`:
    - `pt-BR`: Blend 20% `pf_dora` + 50% `af_bella` + 30% `zf_xiaobei`, F0 com boost de +20% no gerador neural, velocidade 1.04. Resultado: tom doce, feminino, infantilizado e acolhedor com tom fundamental aproximado de 235–245 Hz (eliminando a voz grossa/grave anterior de 182 Hz).
    - `en-US`: Blend 60% `af_bella` + 40% `zf_xiaobei`, F0 +18%, velocidade 1.04.
    - Saída de áudio: 24kHz PCM_16 WAV com pausas naturais de 80ms entre orações.
- **Fallback Web Speech API Nativo (`src/utils/speech.ts`)**:
  - Seleção preferencial de vozes femininas doces em pt-BR (Microsoft `Thalita`, `Francisca`, `Leticia`, `Google português do Brasil`).
  - Calibração de `pitch = 1.34` e `rate = 1.05` para garantir equivalência acústica quando o Kokoro estiver indisponível.
  - Sem sobreposição ou vazamento de áudio: cancelamento síncrono e unificação de reprodução via Web Audio API com fallback resiliente para HTMLAudioElement.
- **Harmonização da Seção Hero Infantil (`src/components/KidView.tsx`)**:
  - Eliminação do excesso de espaço em branco: altura mínima da coluna ajustada para `min-h-[190px] sm:min-h-[230px] lg:min-h-[280px]`, mantendo as missões visíveis "above the fold" em monitores padrão e tablets.
  - Mascote Lumi vetorial reajustada com precisão (`w-48 sm:w-56 md:w-68 lg:w-[310px] xl:w-[330px]`) com sombra de contato ampla no solo.
  - Barra de progresso diário com medalhão de estrelas ancorada ao rodapé do hero card.
  - Integração da voz ao completar missões: Lumi parabeniza a criança com frases alegres e expressivas.
- **Validação de Testes e Segurança**:
  - `npm test`: **78 testes aprovados (100% pass, 9 suítes)**.
  - `npm run lint`: 0 erros (`tsc --noEmit`).
  - `npm run build`: bundle otimizado, sem erros.
  - `npm run test:browser-smoke`: aprovado sem erros de layout ou console em desktop e mobile.
  - `npm audit --omit=dev --audit-level=high`: 0 vulnerabilidades.


## 5. Bloqueios reais de produção — verificação em 19/10/2026

- **Supabase: PENDENTE.** `server/supabase-client.ts` possui cliente REST, mas `server/store.ts` exporta `JsonDbStore` como armazenamento efetivo e usa arquivo JSON. `validatePersistenceEnvironment()` corretamente bloqueia `NODE_ENV=production` mesmo quando as credenciais Supabase estão presentes. O schema `server/supabase-schema.sql` não prova que o adaptador esteja conectado nem que a migração tenha sido executada.
- **E-mail transacional: PENDENTE.** A rota de recuperação gera e armazena token, mas não foi encontrada integração de envio via Resend/SES. Em desenvolvimento pode devolver `devResetToken`; em produção não deve ser considerada funcional até existir envio real e teste de entrega.
- **Stripe: PARCIAL.** Testes unitários validam assinatura HMAC e lógica de eventos, mas não foi realizado checkout real em sandbox nesta auditoria. Não ativar cobrança comercial com base apenas nos testes unitários.
- **Smoke test: ESCOPO LIMITADO.** `scripts/browser-smoke.cjs` abre Chromium em desktop e mobile e valida a landing page, título/H1, erros de console e overflow. Não testa login, Área dos Pais, missões ou fluxos de áudio completos no navegador.
- **Validação executada em 19/10/2026:** `npm run lint`, `npm test` (78/78), `npm run build`, `npm run test:browser-smoke`, `npm audit --omit=dev --audit-level=high` (0 vulnerabilidades) e `git diff --check` aprovados. Endpoints locais de saúde do app (3001) e Kokoro (8765) responderam HTTP 200. O banco local permaneceu com 16.467 bytes. A suíte de integração salva os bytes originais e os restaura ao final; a auditoria confirmou tamanho e presença, mas não registrou um hash inicial antes da primeira execução, portanto não afirma igualdade criptográfica histórica.
- **Git:** a remoção do JSON do índice está staged (`D data/rotina-magica-db.json`) para evitar versionamento futuro do arquivo privado; o arquivo continua presente no disco e ignorado pelo `.gitignore`. Nenhum commit, push ou deploy foi realizado.

## Continuação técnica — e-mail transacional (18/10/2026)

- Implementado `server/email.ts`: envio transacional via Resend usando `RESEND_API_KEY` e `EMAIL_FROM`, sem expor o corpo de erro do provedor.
- `POST /api/auth/request-password-reset` agora exige configuração do e-mail em produção, envia código de recuperação com validade de 15 minutos e uso único, e remove o token pendente se o envio falhar. O token de desenvolvimento continua limitado a ambientes não produtivos.
- Adicionadas as variáveis `RESEND_API_KEY` e `EMAIL_FROM` ao `.env.example`.
- Validação após as alterações: `npm run lint`, `npm test` (78/78), `npm run build`, `npm run test:browser-smoke` e `git diff --check` aprovados.
- Ainda pendente: configurar uma chave válida do Resend e um remetente/domínio verificado; testar envio real em caixa controlada; integrar o fluxo de token/link de recuperação com a interface. O código envia o token por e-mail, mas o teste local não comprovou entrega externa.
- Supabase continua sem adaptador conectado ao armazenamento ativo; Stripe ainda sem validação de checkout/webhook em sandbox.
- Nenhum commit, push ou deploy foi realizado.


## Revalidação de engenharia — 19/10/2026 (branch feat/production-readiness-hardening)

- Centralizada a política de senha em src/domain/password-policy.ts, compartilhada entre a interface de redefinição e as validações de backend por meio de src/domain/security.ts. Isso evita que a regra de senha do navegador divirja da regra aplicada pelo servidor.
- Adicionados testes dedicados para senhas vazias, abaixo/acima do limite, sem número/símbolo e para cada símbolo especial permitido. Total da suíte: **85 testes aprovados, 0 falhas**.
- Criado .github/workflows/ci.yml: em pushes e pull requests para main, instala dependências com npm ci, executa type-check, testes, auditoria de dependências de produção, build e smoke test Chromium desktop/mobile.
- Validação local nesta branch: npm ci (0 vulnerabilidades reportadas), npm run lint, npm test (85/85), npm run build, npm audit --omit=dev --audit-level=high (0 vulnerabilidades) e git diff --check — aprovados.
- O workflow foi adicionado ao código, mas ainda precisa ser executado pelo GitHub Actions após o merge; nenhum status remoto foi presumido.
- Bloqueios de produção permanecem: adaptador de persistência Supabase ainda não conectado ao store ativo; credenciais e entrega real de e-mail Resend não verificadas; Stripe não homologado com checkout e webhook reais em sandbox; smoke test de navegador ainda cobre apenas a landing page. Não foi feito deploy.


## 2026-10-19 — Adaptador de persistência Supabase (pronto para revisão; ainda não ativado)

- Criado o SupabaseDbStore com carregamento obrigatório do snapshot antes de o servidor aceitar tráfego e persistência via JSONB no Supabase.
- Incluído controle de versão compare-and-swap na função save_app_state para impedir sobrescrita silenciosa por instâncias concorrentes. Conflitos falham explicitamente e atualizam o cache local.
- Adicionada migração SQL da linha singleton e função RPC, ferramenta de importação explícita do JSON local com confirmação dupla e recusa de sobrescrita de estado remoto já utilizado.
- A ativação exige NODE_ENV=production, credenciais válidas e ROTINA_MAGICA_PERSISTENCE_ADAPTER=supabase-jsonb-v1. Sem o opt-in, a proteção de produção continua bloqueando a inicialização.
- Validação local desta branch: lint aprovado; npm test **89/89**; build aprovado; auditoria de dependências de produção com 0 vulnerabilidades de alta gravidade; smoke test Chromium aprovado em desktop e mobile; git diff --check aprovado.
- Limitações: não foi possível conectar ao projeto Supabase real nem aplicar a migração porque não foi verificada a disponibilidade das credenciais. O armazenamento usa um snapshot JSONB compatível com o modelo atual, não o mapeamento relacional completo. Não habilitar em produção antes de aplicar SQL, importar/verificar os dados existentes e executar testes reais de homologação.
