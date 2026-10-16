# Roadmap — Rotina Mágica

## Fase 1: Migração e integridade do repositório
- [x] Definir `rotina-magica` como repositório principal de destino.
- [x] Criar branch isolada para migração sem sobrescrever `main`.
- [x] Transferir componentes, domínio, store, schema SQL e documentação essencial.
- [x] Recuperar arquivos ausentes e alinhar caminhos de imports.
- [x] Abrir PR em rascunho para revisão isolada.
- [x] Executar CI de destino: testes, TypeScript e build aprovados em commits anteriores.
- [ ] Reativar e confirmar CI verde quando houver orçamento de Actions; o workflow está temporariamente em modo manual para evitar consumo automático de minutos.

## Fase 2: Experiência mobile
- [ ] Validar breakpoints 320, 360, 375/390, 430, 768, 1024 e 1440 px em navegadores reais.
- [ ] Ajustar navegação, formulários, cartões, modais e teclado virtual com base nos testes.
- [ ] Validar acessibilidade, foco, contraste e movimento reduzido.
- [ ] Executar testes de regressão visual e funcional em desktop e celular.

## Fase 3: Segurança e qualidade
- [x] Executar `npm test`, `npm run lint` e `npm run build` via CI.
- [x] Adicionar cobertura de regressão para valores não finitos no razão de estrelas e limites inválidos na sanitização de texto (execução da CI ainda pendente para os commits atuais).
- [x] Revisar autenticação, sessão, recuperação de senha e limites de requisição em auditoria de código.
- [x] Rejeitar recompensas fracionárias de missão e saldos acumulados não seguros no razão de estrelas (testes adicionados; execução pendente).
- [x] Limitar senha de login a 256 caracteres antes de verificar credenciais e aplicar o mesmo limite defensivo no verificador scrypt (regressão adicionada; execução pendente).
- [x] Garantir que arquivos de dados locais e variáveis de ambiente não sejam versionados via `.gitignore`.
- [x] Manter workflow com testes, lint e build disponíveis para execução manual quando houver orçamento.
- [x] Definir validação manual no workflow enquanto o orçamento de Actions estiver indisponível; não há execução automática em push/PR.
- [x] Gerar lockfile para instalações reproduzíveis (`package-lock.json`) e atualizar CI para `npm ci`; instalação limpa validada localmente.
- [ ] Adicionar testes de integração da API e de autorização entre famílias.
- [x] Adicionar auditoria automatizada de dependências com `npm audit --audit-level=high` na CI; a execução precisa confirmar o resultado no commit candidato.

## Fase 4: Produção
- [ ] Integrar runtime com PostgreSQL/Supabase; o runtime atual usa JSON local e o schema SQL é apenas material de arquitetura.
- [ ] Provar isolamento entre famílias com testes de API/RLS, incluindo tentativas de acesso cruzado.
- [ ] Configurar provedor transacional de e-mail e validar recuperação com domínio real.
- [ ] Implementar e testar checkout e webhook Stripe com assinatura real, idempotência e reconciliação; cobrança permanece desativada.
- [ ] Definir observabilidade, backup, teste de restauração, plano de incidentes e rollback.
- [ ] Validar consentimento, retenção, exportação e exclusão de dados infantis sob a LGPD.
- [ ] Homologar HTTPS, cookies/sessão, cabeçalhos e configuração do proxy em ambiente de implantação.

## Fase 5: Recursos avançados
- [ ] Notificações Web Push para lembretes de rotina.
- [ ] Relatórios semanais por criança no Premium.
- [ ] PWA/offline com sincronização.
- [ ] Exportação de relatórios em PDF.

## Internacionalização e cobrança regional (16/10/2026)
- [x] Exibir preços regionais BRL/EUR/USD e manter a seleção do Price ID exclusivamente no servidor.
- [x] Usar cabeçalhos de geolocalização reconhecidos do provedor (Vercel/Cloudflare); ignorar cabeçalho genérico controlável pelo cliente.
- [x] Manter preços em BRL quando o provedor não fornecer país, evitando mostrar preço em uma moeda e cobrar outra.
- [x] Cobrir seleção regional e fallback com testes de unidade.

- [x] Separar idioma da interface da geolocalização comercial: respeitar a preferência salva ou o idioma do navegador, sem forçar inglês/português apenas pelo país detectado (revisão de código concluída; QA visual pendente).
- [x] Rejeitar ciclos de cobrança inválidos em runtime no resolvedor de Price ID e cobrir a regressão em teste unitário (execução pendente).
- [x] Criar catálogo Stripe de teste para BRL/EUR/USD (seis Price IDs recorrentes ativos; ver `docs/STRIPE_ENVIRONMENT_MATRIX.md`).
- [x] Criar catálogo Stripe live separado para BRL/EUR/USD, sob autorização explícita; os IDs estão documentados, mas o runtime continua bloqueando chaves live.
- [ ] Configurar segredos de sandbox no ambiente de homologação e testar checkout/webhook ponta a ponta.
- [ ] Criar suporte explícito e revisado a ambientes test/live antes de qualquer cobrança real.

## Regra de liberação
Não mesclar a PR nem liberar para famílias reais enquanto persistência compartilhada, isolamento de tenant, e-mail, billing, backup/restauração e QA de dispositivos estiverem pendentes.

- [x] Declarar runtime mínimo de Node.js (`>=20.19.0`) e padronizar instalação reproduzível com `npm ci` a partir do lockfile; execução real de instalação e validação ainda pendente.


## Reutilização open source e próximo lote técnico (16/10/2026)
- [x] Revisar Pointsy como referência de produto e arquitetura; registrar compatibilidade, licença declarada, limites e padrões que fazem sentido em `docs/OPEN_SOURCE_REUSE_REVIEW.md`.
- [x] Documentar padrões úteis: ledger append-only, isolamento por família, validação nas fronteiras, testes E2E/acessibilidade e sequência segura para PWA.
- [ ] Inventariar todas as leituras/escritas de `PersistentStore` e definir o contrato de repositório antes de alterar runtime.
- [ ] Escolher explicitamente driver/migrações: opção inicial recomendada `pg` + `node-pg-migrate`; avaliar Drizzle como alternativa, não instalar os dois caminhos sem justificativa.
- [x] Criar migration SQL inicial compatível com IDs string, sessões, tokens de recuperação e IDs de eventos Stripe em `db/migrations/001_runtime_compatible_baseline.sql` (arquivo criado; execução e revisão SQL ainda pendentes).
- [ ] Validar migration em PostgreSQL descartável, corrigir qualquer erro e adicionar testes de integridade/concorrência antes de considerar o esquema homologado.
- [x] Criar auditoria somente leitura do store JSON, com contagens, órfãos, IDs duplicados e checksum (`npm run audit:store`; detalhes em `docs/JSON_STORE_AUDIT.md`).
- [ ] Executar a auditoria em uma cópia protegida dos dados reais e revisar todos os avisos.
- [ ] Implementar export/import dry-run para PostgreSQL e comparar contagens/checksums após importação; não importar dados reais até validação.
- [ ] Implementar adaptador PostgreSQL e testes de integração sem remover o store JSON de desenvolvimento até haver paridade funcional comprovada.
- [ ] Adicionar Playwright/axe depois de definir ambiente de testes reproduzível; validar login, missões, aprovação, estrelas, resgates e acesso cruzado entre famílias.
- [ ] Validar licença e avisos antes de copiar qualquer código de terceiros. Nesta revisão, nenhum código externo foi copiado e nenhuma dependência foi instalada.


## UX infantil, foto de perfil e tablets (16/10/2026)
- [x] Exibir Lumi, o mascote 2D, de forma visível na experiência infantil.
- [x] Adicionar leitura em voz alta sob demanda para título, descrição e estrelas de cada missão, com botão para parar e idioma selecionado.
- [x] Simplificar o texto do botão de conclusão para evitar quebra visual em cartões de missão.
- [x] Adicionar foto de perfil opcional, otimizada no navegador, com opção para remover e voltar ao mascote.
- [x] Validar a imagem no backend (formatos raster permitidos e limite de tamanho) e incluir o campo nos contratos/schema de referência.
- [x] Melhorar navegação em tablet para evitar abas cortadas; deixar o menu administrativo em grade adaptável em larguras intermediárias.
- [x] Reorganizar a página inicial para mostrar o formulário de acesso primeiro em celular/tablet e usar duas colunas somente em telas largas.
- [x] Adicionar banner responsivo da área dos responsáveis com plano atual e ações principais.
- [x] Encurtar o seletor PT/EN e localizar rótulos principais no modo criança para reduzir overflow e mistura de idiomas.
- [x] Adicionar testes unitários para a validação de fotos e testes para o utilitário de auditoria do store JSON.
- [ ] Executar a suíte completa, lint e build no HEAD atual; revisar eventual incompatibilidade TypeScript/React.
- [ ] Validar tela de login, modo criança e painel dos responsáveis em dispositivos reais nas larguras 320–1440 px.
- [ ] Testar leitura de voz, toque, foco e leitores de tela em Chrome/Edge/Safari de desktop, Android e iOS.
- [ ] Planejar armazenamento privado de fotos em object storage antes de crescer além da demonstração; definir retenção/exclusão e controles de acesso.
- [ ] Fazer teste de usabilidade com crianças pré-leitoras e responsáveis, mantendo imagem e áudio opcionais.
- Mais detalhes: `docs/CHILD_EXPERIENCE_ACCESSIBILITY.md`.


## Experiência infantil e responsividade tablet (16/10/2026)
- [x] Adicionar upload opcional de foto de perfil infantil, otimizada no navegador e validada no backend (JPG/PNG/WebP, limite estrito; mascote continua disponível se não houver foto).
- [x] Adicionar testes unitários para validar os dados de foto e rejeitar SVG, URLs remotas, conteúdo inválido e arquivos acima do limite.
- [x] Exibir a foto escolhida no seletor de perfil e nas telas que reutilizam o avatar.
- [x] Incluir a companheira 2D Lumi com expressões contextuais, animação suave e mensagem de incentivo.
- [x] Adicionar leitura de missões por voz usando a API de fala do navegador, além da leitura do incentivo da Lumi; oferecer ação para parar o áudio.
- [x] Reduzir a navegação infantil em tablet para as abas compactas quando não há largura suficiente.
- [x] Reorganizar o menu dos responsáveis em uma grade compacta em tablet, reduzir competição entre navegação principal e ações do cabeçalho, e evitar a compressão do conteúdo.
- [ ] Verificar o resultado no preview atualizado em larguras de celular, tablet, notebook e desktop; esta rodada alterou o código, mas não executou QA visual automatizado.
- [ ] Executar `npm test`, `npm run lint` e `npm run build` no HEAD atual. Não declarar os testes aprovados até haver execução real.
- [ ] Para produção, substituir fotos base64 na persistência por storage privado de objetos com URLs assinadas e política de retenção/exclusão; o data URL limitado é uma solução de transição para o store atual.
- [ ] Revisar consentimento e tratamento de fotos de crianças, documentando finalidade, retenção, exclusão e acesso restrito aos responsáveis.
