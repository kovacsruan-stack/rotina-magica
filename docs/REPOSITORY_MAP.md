# Mapa de diretórios — Rotina Mágica

## Papel do repositório
Aplicação infantil para organização de rotinas familiares, missões, recompensas e interação com a mascote Lumi, com servidor e serviço de voz separados.

## Estrutura observada na branch main

| Caminho | Responsabilidade |
|---|---|
| `src/` | Aplicação frontend |
| `public/` | Recursos estáticos públicos |
| `server/` | Serviços e rotas do backend |
| `server.ts` | Entrada adicional do servidor |
| `tts-kokoro/` | Serviço/recursos de síntese de voz com dependências Python próprias |
| `scripts/` | Automação de desenvolvimento e QA |
| `data/` | Diretório reservado a dados locais; arquivos JSON de dados estão ignorados |
| `docs/` | Documentação |
| `.aistudio/` | Artefatos e contexto da ferramenta Google AI Studio |
| `.github/workflows/` | CI |

## Pontos de entrada

- [README principal](../README.md)
- [Instruções para agentes](../AGENTS.md)
- [Índice documental](README.md)
- [Status do projeto](../PROJECT_STATUS.md)
- [Roadmap](../ROADMAP.md)
- [Segurança](../SECURITY.md)

## Cuidados para reorganização

1. A aplicação web, o servidor e o TTS têm responsabilidades e dependências distintas; não misturar seus ciclos de execução.
2. Dados infantis são sensíveis. Não versionar dados reais, exports, perfis, históricos ou identificadores de famílias.
3. `data/*.json` está ignorado; mantenha fixtures públicas sintéticas em pasta própria de testes se forem necessárias.
4. `.aistudio/` pode conter contexto e mídia temporária; classificar arquivo a arquivo antes de limpar.
5. Não assumir que `projetos-google-studio` é cópia descartável: validar diferenças funcionais, schema, migrations e histórico.
6. Documentar como iniciar e validar cada processo separadamente.

## Regra de manutenção
Atualize este mapa quando a topologia frontend/backend/TTS ou os caminhos de dados mudarem.