# Revisão de reutilização de projetos open source

**Projeto analisado:** [Highfivery/Pointsy](https://github.com/Highfivery/Pointsy)  
**Data da revisão:** 16/10/2026  
**Decisão:** usar como referência técnica, não substituir nem copiar a aplicação inteira.

## Evidências do repositório

O README público do Pointsy descreve um app de rotinas familiares com pontos e recompensas, multi-família, submissão de tarefas por crianças com aprovação dos pais, ledger append-only, resgates, desafios, recompensas compartilhadas, co-responsáveis, Web Push, PWA, exportação e exclusão de família. A stack descrita é Next.js/React/TypeScript, Neon Postgres, Drizzle, Zod, Vitest, PGlite, Playwright e axe. O README declara licença MIT e também identifica o projeto como pre-1.0, com APIs/modelos sujeitos a mudanças.

Links de verificação:
- Repositório: https://github.com/Highfivery/Pointsy
- README e stack: https://github.com/Highfivery/Pointsy/blob/main/README.md
- Licença: https://github.com/Highfivery/Pointsy/blob/main/LICENSE

A licença MIT geralmente permite reutilização comercial, desde que os avisos e a licença sejam preservados ao redistribuir o código copiado. Antes de copiar qualquer arquivo, confirmar o conteúdo atual do arquivo LICENSE e manter atribuição/notices exigidos. Esta revisão não copiou código do Pointsy.

## Compatibilidade com Rotina Mágica

| Área | Estado do Rotina Mágica | Decisão |
|---|---|---|
| Frontend | React 19 + Vite + Tailwind CSS v4 | Manter. Não migrar para Next.js só para imitar Pointsy. |
| Backend | Express em `server.ts` | Manter as rotas e regras; criar uma camada de persistência por etapas. |
| Identidade | Sessões próprias e famílias com IDs string | Não copiar autenticação do Pointsy; definir uma ponte de identidade específica antes de qualquer RLS. |
| Dados | JSON local; SQL existente é apenas arquitetura | Prioridade máxima: PostgreSQL gerenciado, preservando IDs e referências durante a migração. |
| Estrelas | Histórico `StarTransaction` com `referenceId` | Preservar o ledger auditável e tornar idempotência e transações garantias do banco. |
| Resgates | Estados requested/approved/delivered/rejected/canceled | Reforçar concorrência, saldo e limites no banco. |
| Testes | Testes de domínio com Node test runner | Adicionar testes de integração com PostgreSQL e E2E; não substituir os testes atuais. |
| PWA/offline | Ainda no roadmap | Adiar até persistência e comportamento online confiáveis. |
| Push e co-responsáveis | Não concluídos | Considerar depois de estabilizar auth, dados, privacidade e notificações. |
| Privacidade infantil | Consentimento existe no domínio; exportação/exclusão precisam de validação ponta a ponta | Fazer fluxo auditável de exportação/exclusão e política de retenção antes do lançamento. |

## Padrões do Pointsy que valem adotar

### 1. Ledger de estrelas append-only
- Tratar movimentos de estrelas como registro de auditoria, não atualizar um saldo armazenado isoladamente.
- Cada crédito/débito deve possuir uma referência idempotente e uma constraint única apropriada.
- Aprovação de missão, lançamento de estrelas e mudança de estado precisam ocorrer na mesma transação SQL.
- Resgate, reserva/débito, atualização de limite e eventual estorno também precisam de transação atômica.
- Testar duas requisições simultâneas e eventos Stripe repetidos.

**Cuidado:** a regra de saldo e os estados atuais do Rotina Mágica precisam ser preservados; não copiar mecanicamente a regra de “reservar enquanto pendente” sem decidir e testar a experiência esperada do produto.

### 2. Isolamento multi-família
- Derivar o escopo de família da sessão validada no servidor, nunca confiar em `familyId` enviado pelo cliente.
- Aplicar filtro de família em todas as operações e validar relações criança/missão/recompensa/resgate.
- Testar que a Família A não consegue ler, alterar, excluir ou resgatar dados da Família B.
- Só declarar RLS efetivo depois de implementar a propagação de identidade e testar policies com os papéis e credenciais reais.

### 3. Validação nos limites
- Avaliar Zod para schemas compartilhados de requests e env vars, se reduzir duplicação em vez de criar validação paralela.
- Manter regras de domínio em `src/domain/`; validação de request não substitui regras de negócio nem autorização.

### 4. Testes automatizados
- Vitest é uma opção, mas não é obrigatório trocar o Node test runner atual.
- Playwright pode validar fluxos completos em desktop/mobile.
- axe-core pode verificar problemas comuns de acessibilidade; resultados automáticos não substituem revisão manual.
- Testes de integração precisam rodar contra PostgreSQL real ou um ambiente de teste compatível; testes de UI sozinhos não comprovam isolamento ou atomicidade.

### 5. PWA e notificações
- Implementar primeiro shell instalável e política clara de cache.
- Não armazenar respostas privadas de família/criança em caches compartilhados ou offline sem desenho de segurança.
- Tratar push como opt-in, com revogação e chaves protegidas no servidor.

## Bibliotecas recomendadas para avaliação

| Biblioteca | Uso | Critério |
|---|---|---|
| `pg` (node-postgres) | Driver PostgreSQL e pool para Express | Opção direta e com poucas abstrações; usar queries parametrizadas. |
| `node-pg-migrate` | Migrações SQL versionadas | Boa opção se usarmos SQL explícito e driver `pg`. |
| `drizzle-orm` | ORM tipado | Alternativa ao conjunto `pg` + migrações; não instalar junto sem uma razão clara. |
| `playwright` | Testes E2E desktop/mobile | Prioridade depois de estabelecer comandos de teste e ambiente previsível. |
| `axe-core` | Checagens de acessibilidade automatizadas | Integrar aos testes E2E das telas principais. |
| `zod` | Validação de schemas | Adotar apenas após mapear validações existentes e evitar duplicação. |
| `vite-plugin-pwa` | App instalável via Vite | Fase posterior; validar cache e comportamento offline antes de produção. |
| `i18next` + `react-i18next` | Internacionalização | Avaliar quando o inventário de strings identificar o custo real de completar traduções. |

Não foi adicionada nenhuma dependência nesta revisão. A instalação deve ocorrer em um ambiente com lockfile atualizado e seguida de testes; este commit não afirma compatibilidade de versões nem execução de testes.

## Ordem de implementação

1. Inventariar as operações do store e os invariantes atuais.
2. Definir modelo PostgreSQL compatível com IDs string existentes (ou um mapa de migração explícito).
3. Adicionar migrações versionadas, tabelas de sessões e eventos Stripe, constraints de tenant e export/import dry-run.
4. Implementar repositório PostgreSQL por trás de uma interface, mantendo o store JSON apenas para testes/desenvolvimento.
5. Adicionar testes de integração para isolamento, ledger, concorrência, sessões e webhooks duplicados.
6. Rodar importação de ensaio e comparar contagens, relações e checksums.
7. Só depois habilitar o runtime no banco gerenciado e testar backup/restore/rollback.
8. Após persistência: Playwright/axe, fechamento de Stripe e Resend, tradução integral e QA mobile.
9. Por último: PWA/offline, push, desafios e colaboração entre responsáveis.

## Limites desta revisão

- Revisão baseada no README público do Pointsy e no estado dos arquivos do Rotina Mágica consultados nesta branch.
- Não foi executada análise de segurança completa do Pointsy nem auditoria de todas as dependências.
- Não houve clonagem nem cópia de código de terceiros.
- Nenhum banco foi criado, nenhuma migration foi aplicada e nenhum teste/build foi executado nesta etapa.
