# Auditoria pré-migração do store JSON

O comando `npm run audit:store` executa uma leitura do arquivo local `data/rotina-magica-db.json` e imprime um relatório JSON sem alterar a origem.

## Uso

```bash
npm run audit:store
node scripts/audit-json-store.mjs ./caminho/para/uma-copia-do-banco.json
```

Códigos de saída:
- `0`: estrutura lida sem avisos detectados.
- `1`: estrutura legível, mas há avisos que exigem investigação.
- `2`: arquivo ausente, JSON inválido ou estrutura obrigatória inválida.

O relatório inclui contagem de registros, checksum SHA-256 do arquivo de origem, duplicidade de IDs, referências órfãs/inconsistentes entre famílias, e sinais de referências repetidas no razão de estrelas. Ele não imprime nomes, e-mails, hashes de senha/PIN, tokens de sessão ou tokens de recuperação.

## Limites importantes

- Este é um diagnóstico inicial, não um exportador/importador PostgreSQL.
- Não substitui backup, revisão humana, teste de restauração nem comparação pós-importação.
- A ferramenta não corrige registros, não remove duplicidades e não altera o arquivo.
- Faça uma cópia protegida do arquivo antes de qualquer processo de migração; não envie o JSON real para issues ou logs públicos.
- Uma referência marcada como órfã deve ser resolvida antes de importar, nunca descartada automaticamente.
- O checksum identifica o conteúdo auditado, mas não prova a integridade lógica nem a origem do arquivo.

A migration `db/migrations/001_runtime_compatible_baseline.sql` é um ponto de partida para um banco PostgreSQL novo e descartável. Ela ainda precisa ser executada e validada em PostgreSQL real. Não aplique diretamente sobre um banco existente nem direcione o runtime para ela antes de implementar e testar o adaptador.
