# Plano de migração para PostgreSQL gerenciado

**Estado: planejamento técnico; nenhuma migração de runtime foi aplicada.**

O backend atual usa `server/store.ts` e grava o estado em `data/rotina-magica-db.json`. Isso não oferece durabilidade compartilhada entre instâncias, transações ACID reais entre processos, recuperação gerenciada nem isolamento RLS efetivo para consultas feitas pelo runtime. O arquivo `db/schema.sql` é uma base de arquitetura e ainda não corresponde integralmente ao modelo serializado atual. Não apontar o runtime para esse esquema sem migração e reconciliação explícitas.

## Bloqueios que precisam ser resolvidos antes de escrever no banco real

1. **Escolha e credenciais:** definir PostgreSQL gerenciado (por exemplo, Supabase PostgreSQL ou outro provedor) e configurar secrets somente no ambiente de hospedagem. Não colocar credenciais no Git.
2. **Contrato de dados:** mapear todos os campos usados em `FamilyAccount`, `ChildProfile`, `Mission`, `MissionCompletion`, `StarTransaction`, `Reward`, `RewardRedemption`, sessões, tokens de reset e eventos Stripe. Conferir os tipos reais e os identificadores legados antes de criar constraints.
3. **IDs legados:** o store atual usa IDs string; o esquema SQL usa UUID em diversas tabelas. Criar estratégia de conversão e tabela de mapeamento ou manter IDs string durante a primeira migração. Não fazer cast implícito nem perder referências.
4. **Integridade referencial:** validar que toda conclusão, transação e resgate pertence à mesma família que sua criança, missão ou recompensa. Foreign keys simples não garantem sozinhas que os `family_id` relacionados coincidam; usar constraints compostas ou funções transacionais.
5. **Sessões e autenticação:** definir armazenamento, expiração, revogação, rotação e migração de sessões existentes. Nunca migrar hashes ou tokens em texto claro para logs.
6. **Stripe:** adicionar persistência transacional de IDs de eventos processados, status de assinatura, customer/subscription IDs e timestamps de eventos. A associação de evento com família deve continuar validando customer e metadata; a deduplicação deve ser atômica.
7. **Concorrência:** transferir operações de saldo, conclusão de missão e resgate para transações SQL. Aplicar constraints únicas e bloqueios apropriados para impedir estrelas duplicadas, saldo negativo e resgates concorrentes.
8. **RLS real:** definir como a identidade autenticada chega ao banco. Se Express usa uma credencial privilegiada que ignora RLS, políticas baseadas em `auth.uid()` não protegem automaticamente as consultas do servidor. Não confiar em `family_id` fornecido pelo cliente.
9. **Plano de rollback:** exportar snapshot com checksum, restaurar em ambiente isolado, comparar contagens e referências, manter backup e procedimento de retorno ao store antigo até aprovar o corte.
10. **Privacidade:** definir retenção, exclusão de conta, exportação de dados e política de backup, considerando dados de crianças.

## Fases de implementação e critérios de aceite

### Fase A — inventário e migração sem escrita
- [ ] Enumerar cada campo e enum do modelo de runtime.
- [ ] Criar migrations SQL versionadas, idempotentes e revisáveis.
- [ ] Criar script de exportação que não imprime segredos.
- [ ] Validar IDs órfãos, duplicidades e relações entre famílias.
- [ ] Rodar importação de ensaio em banco descartável e comparar contagens/checksums.

### Fase B — camada de repositório
- [ ] Introduzir interface de persistência sem alterar regras de negócio.
- [ ] Implementar PostgreSQL com parâmetros SQL e pool de conexões.
- [ ] Garantir que cada operação mutável relacionada use uma transação.
- [ ] Manter o store JSON somente para desenvolvimento/testes; não permitir fallback silencioso em produção.
- [ ] Adicionar testes de integração contra PostgreSQL real, incluindo duas famílias concorrentes.

### Fase C — homologação
- [ ] Testar isolamento cruzado para cada entidade e rota.
- [ ] Testar concorrência em saldo, conclusões, resgates e webhooks duplicados.
- [ ] Testar migração, backup e restauração.
- [ ] Validar logs sem tokens, senhas, PINs, dados infantis desnecessários ou secrets.
- [ ] Registrar SHA exato do commit validado e os resultados de testes.

### Fase D — corte controlado
- [ ] Fazer backup e congelar escrita durante a migração final, ou definir estratégia de dual-write com reconciliação auditada.
- [ ] Comparar contagens e invariantes antes de liberar tráfego.
- [ ] Monitorar erros e latência, com plano de rollback documentado.
- [ ] Não habilitar cobrança live até concluir também a homologação Stripe e revisão de produção.

## Limites atuais

Este documento não representa uma migração concluída. Sem provedor escolhido, credenciais, ambiente de integração e execução verificável, criar um adaptador incompleto ou afirmar que RLS/transações estão ativos seria inseguro. GitHub Actions não é requisito para planejar o trabalho, mas os testes locais ou em ambiente de homologação precisam ser executados antes do corte.


## Auditoria de compatibilidade do esquema

Antes de implementar a camada de repositório ou aplicar SQL, consulte [`docs/POSTGRESQL_SCHEMA_COMPATIBILITY_AUDIT.md`](./POSTGRESQL_SCHEMA_COMPATIBILITY_AUDIT.md). A auditoria registra incompatibilidades concretas encontradas no esquema atual: IDs string versus UUID, ausência de persistência para sessões e eventos Stripe, e políticas `auth.uid()` que não correspondem automaticamente ao login próprio do Express. O esquema não deve ser aplicado diretamente ao runtime.
