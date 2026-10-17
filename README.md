# Rotina Mágica ✨

Aplicação para ajudar famílias a organizar rotinas infantis com missões, estrelas, recompensas e acompanhamento pelos responsáveis.

## Funcionalidades

- Modo Criança com a Lumi, missões, voz, progresso e loja de recompensas.
- Área dos Responsáveis para gerenciar perfis, missões, aprovações, recompensas e extrato de estrelas.
- Liberação de missões por horário local e fuso IANA. Missões sem horário ficam disponíveis durante o dia programado.
- Pacotes de rotinas por idade e período do dia, além de modelos individuais de missões e recompensas no Família Premium.
- Relatório familiar móvel de sete dias, com resumo por criança, categorias de hábitos e exportação CSV.
- Lembretes locais opcionais de missões programadas enquanto o aplicativo está aberto e com permissão de notificação concedida.
- Suporte a preços em BRL, USD e EUR.
- Integração de checkout, confirmação de sessão, webhooks e portal de assinatura Stripe.
- PWA instalável com cache limitado ao shell e recursos estáticos. Respostas da API, dados da conta e cobranças nunca são armazenados pelo service worker.
- Voz neural opcional da Lumi, com fallback para a voz do navegador.

## Stack

- React 19, TypeScript, Vite e Tailwind CSS v4.
- Servidor Express em `server.ts`.
- Persistência PostgreSQL opcional no ambiente de produção e armazenamento JSON para desenvolvimento local.

## Desenvolvimento local

Requisitos recomendados: Node.js 22 e npm.

```bash
npm install
npm run dev
```

Por padrão, sem `DATABASE_URL`, o servidor usa `data/rotina-magica-db.json` para desenvolvimento local. O arquivo é atualizado atomicamente usando arquivo temporário e rename, mas **não é adequado para produção multi-instância**.

## PostgreSQL

Em produção, o servidor exige `DATABASE_URL`. Configure o endereço de uma instância PostgreSQL gerenciada e, se necessário, `DATABASE_SSL=true`. Não coloque credenciais em variáveis com prefixo `VITE_` nem no repositório.

A primeira inicialização cria a tabela `rotina_magica_state` e inicializa o estado, se ainda não houver registro. O adaptador usa uma linha JSONB com transações e bloqueio `FOR UPDATE`, garantindo que atualizações de estado concorrentes sejam serializadas entre instâncias.

**Limitação arquitetural atual:** esse armazenamento PostgreSQL é uma etapa de estabilização, não um modelo relacional normalizado. Ele ainda serializa o estado de aplicação como um único documento e pode se tornar gargalo conforme a base cresce. A próxima migração de escala deve transformar famílias, sessões, missões, conclusões, transações, recompensas e membros em tabelas normalizadas com índices, chaves estrangeiras e transações específicas.

### Importar um arquivo JSON existente

Faça backup do arquivo de origem e interrompa o tráfego de escrita durante a migração. Configure `DATABASE_URL` e execute primeiro um dry-run:

```bash
npm run migrate:postgres -- --dry-run
```

Quando o destino estiver vazio, execute:

```bash
npm run migrate:postgres
```

A ferramenta cancela se o PostgreSQL já contiver dados de famílias, para evitar sobrescrever registros existentes. Para importar dados para uma base não vazia, faça uma migração/reconciliação específica após backup; não tente contornar a proteção apagando dados sem uma estratégia validada.

## Stripe

Configure no servidor:

- `APP_URL` com URL HTTPS em produção.
- `STRIPE_SECRET_KEY` e `STRIPE_WEBHOOK_SECRET`.
- Price IDs recorrentes mensais e anuais para cada moeda usada: BRL, USD e EUR.
- Um endpoint webhook HTTPS em `/api/billing/webhook`.

Configure os eventos `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated` e `customer.subscription.deleted`. Faça a homologação com chaves e Price IDs de teste antes de habilitar cobranças reais. O portal de clientes exige que um ID de cliente Stripe tenha sido persistido por um evento de checkout/assinatura confirmado.

## Recuperação de senha por e-mail

Em produção, configure no ambiente do servidor:

- `RESEND_API_KEY`: chave privada da API do Resend.
- `EMAIL_FROM`: remetente verificado no provedor, por exemplo `Rotina Mágica <conta@seudominio.com>`.
- `APP_URL`: URL pública HTTPS da aplicação.

O fluxo envia um link de uso único com validade de 15 minutos. O token é transportado no fragmento da URL, removido da barra de endereço ao abrir a página, armazenado somente como hash no servidor e invalidado após uso ou expiração. O servidor nunca devolve o token no corpo HTTP em produção. Em desenvolvimento, `ENABLE_DEV_RESET_TOKENS=true` permite obter o token manualmente para testes locais; não use isso como mecanismo de recuperação em produção. Verifique o remetente e a entrega no painel do provedor antes de habilitar a recuperação para usuários reais.

A proteção contra abuso é por processo. Para múltiplas instâncias, configure um rate limiter distribuído e monitoramento compartilhado antes de escalar.

## Voz neural da Lumi (opcional)

Configure `GOOGLE_CLOUD_TTS_API_KEY` como segredo do servidor e habilite a API Cloud Text-to-Speech no projeto do Google. Restrinja a chave ao serviço TTS no painel do provedor e monitore custos/limites. A voz neural é opcional: se a API estiver ausente ou falhar, o app usa a voz instalada no navegador.

O texto enviado ao serviço é limitado, passa por sanitização e o endpoint exige autenticação e aplica limite por conta. O serviço não deve ser configurado com uma chave exposta ao frontend.

## Lembretes e PWA

Os lembretes usam a API de notificações do navegador, com consentimento do usuário. Eles funcionam apenas enquanto a aplicação está aberta e pode executar o agendador; não são notificações push em segundo plano.

O service worker é registrado apenas em produção. Ele cacheia o shell e recursos estáticos do mesmo domínio, sem armazenar respostas de `/api/`. O suporte offline é limitado; alterações feitas offline não são enfileiradas nem sincronizadas automaticamente.

## Validação

```bash
npm run lint
npm test
npm run build
```

A CI tenta executar esses comandos em Pull Requests e push. Confira o resultado mais recente no GitHub Actions; não considere código validado até todos os jobs passarem.

## Estado operacional

O checkout, o PostgreSQL, as notificações, a PWA e a voz neural precisam de configurações e testes no ambiente de deploy. Não declarar vendas reais prontas sem testar contratação, retorno ao app, ativação de plano, renovação, falha, cancelamento e processamento repetido de webhook em modo de teste.


### Testes unitários de recuperação de senha

A suíte inclui testes para o formato do token, link HTTPS em produção, fragmento em vez de query string e URL HTTP para desenvolvimento local. Esses testes precisam ser executados junto com a suíte completa em `npm test`; sua inclusão no script não significa que passaram.


## Saúde do serviço e logs

- `GET /health/live` confirma que o processo HTTP está respondendo.
- `GET /health/ready` valida que o estado persistido pode ser lido; retorna `503` se a verificação falhar.
- Cada resposta inclui `X-Request-ID`. Logs JSON registram método, caminho sem query string, status e duração, mas não gravam corpos, e-mails, tokens nem dados das crianças.

Esses endpoints não substituem alertas de disponibilidade, métricas de banco, rastreamento de erros ou verificações de restauração de backup.

### Ordenação de eventos Stripe

Os webhooks têm deduplicação por ID e mantêm um timestamp por família para ignorar eventos assinados entregues fora de ordem. A confirmação do checkout consulta o Stripe diretamente e grava os IDs da assinatura e do cliente. Ainda é obrigatório testar eventos repetidos e fora de ordem em sandbox antes de usar chaves live.

## Checklist de lançamento

Consulte [`docs/RELEASE-CHECKLIST.md`](docs/RELEASE-CHECKLIST.md) para os critérios de homologação de contas e isolamento, missões, livro-razão de estrelas, Stripe em modo de teste, migração PostgreSQL, PWA e operação. Os itens só devem ser marcados após evidência reproduzível.

## Atualizações de dependências

O Dependabot verifica semanalmente atualizações de pacotes npm e GitHub Actions. Revise os PRs e execute a suíte completa antes de integrar atualizações; atualização automática não substitui auditoria nem testes.

### Runtime suportado

Use Node.js **22.18.0 ou superior** (`.nvmrc` e `engines.node` definem a versão mínima). A suíte de testes usa os recursos nativos de execução de TypeScript do Node 22.18+.

### Consistência do estado PostgreSQL

O snapshot em memória acompanha a versão persistida da linha principal. Leituras de refresh que chegam atrasadas não substituem uma versão mais nova já observada, reduzindo regressões locais sob concorrência. A persistência ainda usa um único documento JSONB serializado por linha, então não é equivalente a um esquema relacional normalizado e requer validação de carga antes de escalar.

- A migração de JSON para PostgreSQL valida IDs e referências de tenant antes de importar, e cancela em caso de inconsistência para evitar introduzir dados órfãos. Teste com cópia anonimizada e ambiente de homologação ainda é obrigatório.

- O servidor trata `SIGINT`/`SIGTERM` com encerramento gracioso de HTTP e PostgreSQL. A suíte de lembretes cobre falhas de `localStorage` e persistência do histórico, sem exigir APIs do navegador real.

### Integridade do ledger na migração

A migração rejeita recompensas com custo/contagem/limite incoerentes e transações com valores não finitos. O fluxo de resgate também valida os dados persistidos antes de debitar estrelas. Execute `npm test` e o dry-run da migração com uma cópia anonimizada antes de importar dados reais.


## Checklist de liberação

A branch de integração não deve ser promovida para produção até que todas as verificações abaixo tenham evidência registrada:

- [ ] `npm install` conclui com Node.js 22.18+ e dependências resolvidas.
- [ ] `npm run lint` passa sem erros de TypeScript.
- [ ] `npm test` passa, incluindo testes de isolamento entre famílias, agendamento, limites de resgate, migração e cobrança.
- [ ] `npm run build` gera o frontend de produção.
- [ ] PostgreSQL: executar migração em uma cópia de dados, conferir contagens e referências e validar backup/restauração.
- [ ] Stripe sandbox: testar checkout mensal/anual para BRL, USD e EUR, portal de cobrança, renovação, falha de pagamento, cancelamento, duplicidade e webhooks repetidos/fora de ordem.
- [ ] Autorização: provar que membro convidado não consegue alterar configurações do titular nem excluir a família; verificar isolamento entre duas famílias em todas as rotas de leitura/escrita.
- [ ] PWA: testar instalação, atualização do service worker, modo offline e confirmar que respostas de `/api/` nunca são armazenadas em cache.
- [ ] Executar testes manuais em celular e desktop; verificar fluxos de cadastro, login, recuperação de senha, rotina infantil, recompensa, relatórios e exclusão da conta.
- [ ] Configurar logs/alertas sem tokens, PINs, senhas, dados de cobrança ou conteúdo pessoal; definir processo de rollback e contato de suporte.

**Estado atual:** esta checklist é um bloqueio de lançamento, não uma declaração de que os itens já foram executados. O status dos testes deve ser atualizado somente após observar logs de CI e resultados reais de homologação.
