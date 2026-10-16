# Auditoria de compatibilidade do esquema PostgreSQL

**Estado: auditoria estática do commit `82cab58fde02fed4261419794f985865203c48e0`. Nenhuma consulta foi executada contra um banco e nenhum dado foi migrado.**

Esta auditoria complementa `db/schema.sql` e `docs/POSTGRESQL_MIGRATION_PLAN.md`. O esquema SQL atual não pode ser aplicado como migração direta do store JSON.

## Incompatibilidades concretas

1. **IDs não compatíveis:** o runtime usa IDs string como `fam-oliveira-01`, `child-leo-01`, `mis-01` e IDs gerados pelo app; o SQL usa UUID em diversas chaves. Uma importação direta quebra referências ou perde IDs.
2. **Missões com destino global:** `missions.child_id` é `VARCHAR(64)` e aceita `all`, mas `mission_completions.child_id` é UUID. Essa diferença é intencional em conceitos diferentes, porém o SQL precisa garantir que o destino de missão e os perfis estejam associados à mesma família.
3. **Tabelas ausentes:** o estado do runtime contém sessões e IDs de eventos Stripe processados. O esquema não define tabelas equivalentes para sessões nem para deduplicação de eventos Stripe. Sem isso, revogação de sessão e deduplicação durável de webhooks não estão migradas.
4. **Campos incompletos:** comparar os tipos completos de `FamilyAccount`, `ChildProfile`, `Mission`, `MissionCompletion`, `StarTransaction`, `Reward`, `RewardRedemption` e `PasswordResetRecord` com cada coluna SQL. Não inferir compatibilidade apenas pelos nomes.
5. **RLS incompatível com o login atual:** as políticas usam `auth.uid()` como se o ID da família fosse o ID de um usuário Supabase Auth. O app autentica famílias pelo backend Express e sessões próprias; sem uma ponte de identidade confiável, `auth.uid()` não representa a família e as políticas não fornecem o isolamento esperado.
6. **Credencial privilegiada:** se o Express usar uma senha de banco ou chave service-role, o acesso pode contornar RLS. Nesse modelo, o backend precisa impor escopo de família em todas as consultas e operações; políticas RLS não podem ser descritas como proteção efetiva do runtime sem testes.
7. **Integridade entre famílias:** FKs isoladas para `family_id`, `mission_id`, `child_id` e `reward_id` não garantem por si só que todos os registros relacionados pertençam à mesma família. Usar constraints compostas ou operações transacionais com verificações explícitas.
8. **Idempotência Stripe:** a lista de IDs processados no JSON é parte do estado atual. A tabela de eventos deve ter chave única por Stripe event ID e a marcação do evento e atualização da assinatura precisam ser coordenadas para evitar processamento duplicado ou estado parcialmente aplicado.
9. **Razão de estrelas concorrente:** unicidade de `(mission_id, child_id, date_key)` ajuda a impedir conclusões duplicadas, mas não substitui transações atômicas para aprovar missão, creditar estrelas, debitar resgate, devolver estrelas e atualizar limites.
10. **RLS e grants:** ativar RLS sem políticas e privilégios testados pode bloquear o app; políticas permissivas ou identidade mal mapeada podem expor dados. Testar explicitamente operações permitidas e negadas para duas famílias diferentes.

## Ordem segura para implementação

- [ ] Fazer inventário de todos os tipos/interfaces e de todas as leituras/escritas do store.
- [ ] Escolher e provisionar explicitamente um banco de desenvolvimento para Rotina Mágica; não reutilizar projetos de outros produtos.
- [ ] Definir se a primeira migração preserva IDs string ou inclui um mapa de IDs UUID, mantendo todas as referências consistentes.
- [ ] Escrever migrações versionadas com sessões, tokens de reset, eventos Stripe e constraints necessárias.
- [ ] Definir formalmente o modelo de identidade entre sessão Express, família e PostgreSQL antes de escrever políticas RLS.
- [ ] Implementar repositório PostgreSQL atrás de uma interface, mantendo regras de negócio existentes.
- [ ] Criar importação em modo dry-run, relatório de inconsistências e comparação de contagens/checksums.
- [ ] Adicionar testes de integração para isolamento entre famílias, concorrência de estrelas/resgates e eventos Stripe duplicados.
- [ ] Testar backup e restauração e documentar rollback antes do corte.
- [ ] Só então habilitar o banco no runtime; em produção, falhar explicitamente se a configuração obrigatória estiver ausente, sem fallback silencioso para JSON local.

## Critério de conclusão

A migração só está concluída quando testes executados comprovarem persistência entre reinícios/instâncias, isolamento entre famílias, integridade referencial, concorrência segura, idempotência de webhooks, restauração de backup e rollback. A existência deste documento ou de um esquema SQL, isoladamente, não satisfaz esses critérios.
