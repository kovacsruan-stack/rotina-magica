# Checklist de homologação e lançamento — Rotina Mágica

Este checklist separa implementação de evidência de funcionamento. Não marque um item como concluído só porque existe código para ele.

## 1. Validação automatizada

- [ ] Confirmar que o runner do GitHub Actions inicia normalmente e disponibiliza logs dos steps.
- [ ] Executar `npm install` com Node.js 22 em ambiente limpo.
- [ ] Executar `npm run lint` e corrigir todos os erros TypeScript.
- [ ] Executar `npm test` e guardar o resultado completo.
- [ ] Executar `npm run build` e confirmar que o diretório de produção é gerado.
- [ ] Fazer uma segunda execução após qualquer correção e confirmar CI verde no commit final.

## 2. Contas, sessões e isolamento

- [ ] Registrar duas famílias independentes e confirmar que nenhuma rota retorna dados da outra.
- [ ] Testar login, logout, expiração de sessão e invalidação após redefinição de senha.
- [ ] Testar recuperação de senha com token válido, expirado, reutilizado e e-mail recusado pelo provedor.
- [ ] Confirmar que o token nunca aparece no corpo HTTP de produção, logs ou query string.
- [ ] Convidar um responsável Premium; confirmar que o convidado consegue operar rotinas permitidas, mas não alterar o PIN, a identidade da família, a assinatura ou os acessos de outros responsáveis.
- [ ] Revogar um convite/acesso e confirmar invalidação de sessões e tokens de recuperação do membro.
- [ ] Testar exclusão da família com assinatura ativa, cancelamento Stripe recusado e ausência de configuração Stripe.

## 3. Missões, fuso horário e estrelas

- [ ] Testar missão sem horário, missão com horário futuro e missão liberada no horário configurado.
- [ ] Testar dias selecionados, domingo/sábado e mudança de data perto da meia-noite.
- [ ] Testar pelo menos dois fusos IANA e uma mudança de horário de verão.
- [ ] Confirmar que fusos IANA inválidos são rejeitados e que limpar o fuso não faz uma missão nova depender silenciosamente do fuso do servidor.
- [ ] Confirmar que o servidor deriva a data da conclusão e rejeita uma data enviada pelo cliente que não corresponde à data local da missão.
- [ ] Confirmar que aprovar a mesma conclusão repetidamente não duplica estrelas.
- [ ] Confirmar que uma missão de outra família não pode ser concluída nem gerar transações.

## 4. Recompensas e livro-razão

- [ ] Confirmar saldo derivado apenas de transações válidas da mesma família e criança.
- [ ] Confirmar que uma recompensa no limite não aceita novos pedidos.
- [ ] Confirmar que rejeitar/cancelar um resgate devolve as estrelas exatamente uma vez e libera a vaga do limite.
- [ ] Confirmar que transições de estado inválidas não alteram o saldo.
- [ ] Testar limites 1, 1000, zero/sem limite, valores fracionários e limite inferior a resgates existentes.
- [ ] Confirmar que o formulário mostra contagem/limite e informa quando o limite foi atingido.
- [ ] Testar duas solicitações concorrentes para o último resgate disponível e para o último saldo suficiente.

## 5. Stripe — somente modo de teste

- [ ] Configurar chave secreta, segredo de webhook e Price IDs mensais/anuais para BRL, USD e EUR.
- [ ] Confirmar que checkout não começa sem configuração completa e que conta com assinatura existente não cria assinatura duplicada.
- [ ] Completar checkout e verificar retorno ao app, confirmação da sessão e persistência dos IDs de cliente/assinatura.
- [ ] Reenviar o mesmo evento e confirmar idempotência.
- [ ] Entregar eventos de assinatura fora de ordem, incluindo eventos de assinatura antiga, e confirmar que não substituem o estado da assinatura atual.
- [ ] Testar estados active, trialing, past_due, cancelamento e falha de pagamento.
- [ ] Abrir o portal do cliente e testar atualização do método de pagamento/cancelamento.
- [ ] Confirmar cancelamento remoto antes da exclusão dos dados; se Stripe falhar, os dados familiares devem permanecer.
- [ ] Confirmar que uma conta com status active/past_due sem ID Stripe não pode ser apagada até a assinatura ser identificada.
- [ ] Não habilitar chaves live até todos os cenários acima passarem e serem registrados.

## 5.1. Permissões de responsáveis convidados

- [ ] Confirmar que o titular recebe `permissions.canEditFamilySettings=true` e o responsável convidado recebe `false` após cadastro/login, convite aceito e refresh do snapshot.
- [ ] Confirmar que a interface desabilita nome da família e PIN parental para convidados e que a API retorna 403 para tentativas diretas.
- [ ] Confirmar que convidados não conseguem exportar dados completos, excluir família, alterar cobrança ou criar/revogar convites.
- [ ] Confirmar que permissões são recalculadas no servidor e nunca aceitas do corpo enviado pelo cliente.

## 6. Persistência e recuperação

- [ ] Fazer backup do estado atual antes de migrar dados.
- [ ] Executar dry-run de migração e conferir contagens de famílias, crianças, missões, conclusões, transações e recompensas.
- [ ] Executar migração apenas para destino vazio e verificar os dados depois da importação.
- [ ] Confirmar que o validador de migração rejeita IDs duplicados, família inexistente, sessões inválidas e tokens de convite/recuperação órfãos sem alterar o destino.
- [ ] Confirmar que um destino com eventos Stripe processados, mesmo sem registros de família, não é tratado como vazio.
- [ ] Testar concorrência de escritas em duas instâncias e falha durante transação.
- [ ] Sob leituras concorrentes, confirmar que um refresh atrasado não substitui em memória uma versão PostgreSQL mais recente.
- [ ] Definir rotina de backup PostgreSQL, retenção e teste de restauração.
- [ ] Planejar a migração do documento JSONB único para tabelas normalizadas antes de escalar tráfego.

## 7. Deploy, PWA e operação

- [ ] Configurar `APP_URL` HTTPS, `DATABASE_URL`, SSL PostgreSQL, Stripe e e-mail como segredos do ambiente.
- [ ] Validar nomes em scripts Unicode (por exemplo, chinês, cirílico e árabe) sem permitir caracteres de controle.
- [ ] Confirmar idioma inicial por país confiável (BR/PT português; outros países inglês), fallback do navegador e respeito à escolha manual salva.
- [ ] Usar Node.js 22.18.0 ou superior, conforme `.nvmrc` e `engines.node`.
- [ ] Manter `ENABLE_DEV_RESET_TOKENS=false` em produção.
- [ ] Configurar `TRUST_PROXY_HOPS` e `TRUST_GEOIP_HEADERS` somente depois de validar a topologia e impedir bypass da origem.
- [ ] Confirmar que /health/live e /health/ready retornam os estados esperados.
- [ ] Verificar que respostas /api usam no-store e não entram no cache do service worker.
- [ ] Testar instalação PWA, atualização do service worker e navegação offline limitada em Android/iOS/desktop.
- [ ] Confirmar lembretes com app aberto e documentar que notificações push em segundo plano ainda não existem.
- [ ] Simular localStorage indisponível/cheio e confirmar que preferências e histórico de lembretes não interrompem a navegação.
- [ ] Enviar SIGTERM/SIGINT em homologação e confirmar fechamento HTTP/pool PostgreSQL sem perder transações em andamento; testar também falha durante inicialização.
- [ ] Configurar remetente verificado no Resend e verificar entrega de e-mails.
- [ ] Definir alertas, monitoramento, procedimento de rollback e responsável pelo atendimento de incidentes.

## Estado atual conhecido

- Pull request de integração: [#4](https://github.com/kovacsruan-stack/rotina-magica/pull/4).
- GitHub Actions foi observado falhando antes de iniciar os steps, com `runner_id: 0` e sem logs. A causa não foi determinada; não é evidência de teste aprovado nem prova de falha do código.
- Nesta sessão não foi possível executar `npm run lint`, `npm test` ou `npm run build` em um ambiente local.
- A prontidão para lançamento só deve ser recalculada após resultados reproduzíveis e homologação end-to-end.


### Recompensas e portabilidade
- [ ] Confirmar que recompensas esgotadas aparecem desabilitadas na loja infantil e que o servidor rejeita tentativas diretas.
- [ ] Confirmar que perfis arquivados não podem concluir missões nem solicitar resgates.
- [ ] Validar que quantidades fracionárias de estrelas/custos e ícones muito longos são rejeitados/normalizados.
- [ ] Verificar exportação de portabilidade com responsáveis ativos/inativos e confirmar que hashes, PIN, sessões, tokens e identificadores Stripe não são exportados.

- [ ] Verificar que um ID Stripe pendente/inativo associado bloqueia um novo checkout e que o portal de cobrança permite resolver o estado antes de tentar outra assinatura.
- [ ] Testar múltiplos cliques/solicitações simultâneas de checkout para a mesma família no Stripe sandbox; confirmar que não podem ser ativadas duas assinaturas por engano.
- [ ] Conferir ícones de recompensa de modelos novos e dados legados na loja infantil e na área dos responsáveis.
- [ ] Executar testes de missão nas transições de horário de verão de fusos que adotam DST.

- [ ] Confirmar que a exclusão exige senha atual e nome exato da família, bloqueia contas convidadas e limita tentativas inválidas.
- [ ] Confirmar que a sessão local permanece ativa se a exclusão falhar e só é removida após resposta de sucesso.
- [ ] Confirmar que a falha ao cancelar uma assinatura Stripe preserva todos os dados familiares.

- [ ] Confirmar que status local `inactive` com ID Stripe persistido exige cancelamento antes da exclusão; status sem ID não deve tentar cancelar assinatura desconhecida.

- [ ] Executar a suíte `src/domain/migration-validation.test.ts` e confirmar que cada snapshot inconsistente é rejeitado sem iniciar a transação de importação.

- [ ] Simular `localStorage` bloqueado/cheio no login, logout e inicialização: confirmar que a aplicação não trava, que falha ao persistir sessão é explicada, que a sessão recém-criada é revogada no servidor (best effort) e que o logout limpa o estado em memória.
- [ ] Confirmar que a sessão ativa continua funcional durante a aba se o storage ficar indisponível após login e que logout limpa também o token em memória.
- [ ] Com `localStorage` bloqueado, confirmar que o idioma inicial usa o navegador, a troca de idioma funciona durante a sessão e a detecção regional opcional não causa erro.

- [ ] Executar `src/domain/persistence.test.ts` e verificar que versões antigas/inválidas nunca substituem um snapshot mais recente.
