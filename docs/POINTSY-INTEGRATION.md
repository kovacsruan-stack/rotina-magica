# Integração de padrões do Pointsy no Rotina Mágica

Data da análise: 2026-10-16

## Objetivo

Reaproveitar padrões de engenharia, sem substituir o produto atual nem copiar componentes incompatíveis de outra stack.

Referência analisada: [Highfivery/Pointsy](https://github.com/Highfivery/Pointsy), licença MIT. A licença permite reutilização e modificação, desde que o aviso de copyright e a licença sejam preservados em cópias ou partes substanciais. Esta primeira integração aplica um padrão de teste inspirado na arquitetura do projeto, sem copiar seu código-fonte.

## O que foi integrado nesta branch

- Reforçado o teste de saldo de estrelas em `src/domain/rules.test.ts`.
- O teste agora inclui uma transação de outra família com o mesmo `childId` e um valor alto.
- O saldo da família consultada precisa continuar inalterado. Isso protege contra vazamento entre tenants na regra de cálculo do ledger.

## Mapeamento de arquitetura

| Área | Rotina Mágica atual | Padrão observado no Pointsy | Decisão |
|---|---|---|---|
| Isolamento familiar | Entidades têm `familyId`; regras e rotas devem filtrar por família | Cada linha de domínio possui `familyId`; testes de integração verificam isolamento | Adotar testes de isolamento em cada fluxo de leitura/escrita sensível |
| Saldo de estrelas | `StarTransaction[]`; saldo calculado a partir das transações | Ledger append-only e saldo derivado por soma | Preservar transações como histórico; correções devem ser novas transações compensatórias |
| Banco de dados | PostgreSQL atual guarda estado JSONB numa única linha | PostgreSQL relacional com Drizzle, índices e chaves estrangeiras | Planejar migração incremental; não trocar todo o banco nesta integração |
| Validação | Regras de domínio próprias e validações no servidor | Validação de fronteira com Zod | Avaliar schemas explícitos para payloads de rotas sem reescrever tudo de uma vez |
| Testes | Testes Node.js para domínio e segurança | Unitários, integração de banco e Playwright | Próxima etapa: testes de API com duas famílias e fluxos críticos no navegador |
| Autenticação/perfis | Sessões, PIN e membros familiares próprios | Separação explícita de papéis e revalidação de autorização nas rotas | Auditar cada rota com sessão de responsável, criança e membro convidado |
| PWA | Service worker próprio com cache restrito | Serwist e testes E2E para PWA | Não trocar o service worker; corrigir e validar o existente primeiro |

## Regras para a próxima integração

1. Toda operação deve derivar a família autorizada da sessão validada no servidor, não confiar num `familyId` enviado pelo cliente.
2. Toda leitura de missões, conclusões, recompensas, resgates e transações deve combinar o identificador do recurso com o `familyId` autorizado.
3. Saldo de estrelas deve ser derivado das transações. Evitar atualizar ou apagar transações históricas; registrar estornos e ajustes como novas transações.
4. Aprovação, resgate e estorno precisam ser idempotentes para que cliques repetidos ou webhooks repetidos não dupliquem estrelas.
5. Mudanças no esquema de persistência exigem migração versionada, backup, plano de rollback e teste contra PostgreSQL real ou ambiente compatível.
6. Nenhum padrão externo deve ser considerado validado até que lint, testes e build passem no branch de integração.

## Limitações desta entrega

- Esta branch adiciona uma proteção de regressão no domínio e documenta o plano de adoção.
- Não copia a aplicação Pointsy, não instala Drizzle/Next.js e não altera o schema de produção.
- Os testes não foram executados neste ambiente remoto; a mudança ainda precisa passar pelo CI.
- O checkout Stripe, a autorização das rotas e a persistência PostgreSQL continuam precisando de homologação end-to-end.

## Critérios de aceite

- [ ] `npm run lint`
- [ ] `npm test`
- [ ] `npm run build`
- [ ] CI verde no GitHub Actions
- [ ] Testes de API comprovam isolamento entre duas famílias
- [ ] Testes de idempotência para aprovação de missão, resgate e estorno
- [ ] Homologação Stripe em modo de teste
