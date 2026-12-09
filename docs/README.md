# Documentação — Rotina Mágica

Índice de documentação do aplicativo de rotinas infantis com a mascote Lumi, painel dos responsáveis, missões, estrelas, recompensas e síntese de voz.

## Comece por aqui

| Objetivo | Documento |
|---|---|
| Entender o produto e suas funcionalidades | [README principal](../README.md) |
| Consultar o estado atual e limitações | [Status do projeto](../PROJECT_STATUS.md) |
| Consultar próximos passos | [Roadmap](../ROADMAP.md) |
| Revisar controles de segurança | [Política de segurança](../SECURITY.md) |
| Configurar e executar a aplicação | [README principal — execução local](../README.md#3-comandos-de-inicializacao-e-desenvolvimento) |
| Configurar a voz Kokoro | [Serviço Kokoro TTS](../tts-kokoro/README.md) |

## Estrutura do projeto

### Aplicação web
- `src/App.tsx` — composição principal da aplicação.
- `src/components/` — experiência infantil, painel parental, autenticação, mascote Lumi e modais.
- `src/domain/` — regras de negócio, segurança, templates, localização e tipos de domínio.
- `src/i18n/` — internacionalização.
- `src/utils/` — voz, áudio e processamento de fotos.
- `public/` — ícones, imagens, manifesto PWA e service worker.

### Backend e serviços
- `server.ts` — servidor HTTP e composição dos endpoints.
- `server/` — persistência, região, cobrança, e-mail, supervisão Kokoro e testes.
- `tts-kokoro/` — serviço Python/FastAPI para síntese de voz.
- `scripts/` — inicialização e smoke tests de navegador.
- `data/` — diretório de dados local; não deve receber dados reais versionados.

### CI e configuração
- `.github/workflows/ci.yml` — workflow de CI.
- `package.json` — scripts e dependências.
- `vite.config.ts` e `tsconfig.json` — configuração de build e TypeScript.
- `.env.example` — nomes de variáveis esperadas, sem valores secretos.

## Validação

Consulte os scripts atuais em `package.json`. Os comandos documentados incluem:

```bash
npm test
npm run lint
npm run build
npm run test:browser-smoke
```

O smoke test depende do Chromium/Playwright instalado. O serviço Kokoro possui dependências e configuração Python próprias.

## Limites operacionais e privacidade

- O README registra que o armazenamento JSON é destinado a desenvolvimento/testes em uma única instância e que o servidor recusa iniciar com `NODE_ENV=production` enquanto o adaptador de persistência durável não estiver conectado.
- Não use dados reais de crianças ou famílias em ambientes de teste sem controles e autorização apropriados.
- Antes de qualquer publicação ou uso real, valide autenticação parental, isolamento por família, retenção, exclusão, backup e tratamento de imagens.
- Não versionar segredos, tokens, arquivos de banco ou dados pessoais.
- A existência de um schema ou cliente Supabase não comprova que ele seja o armazenamento ativo.
- Recursos descritos nos READMEs devem ser verificados no código e em ambiente controlado antes de serem apresentados como operacionais.

## Convenções de manutenção

1. Atualize este índice quando novos documentos ou áreas relevantes forem adicionados.
2. Preserve caminhos usados por imports, scripts, CI e deploy.
3. Não mova `server.ts`, migrations, schemas ou diretórios de runtime sem mapear dependências.
4. Diferencie funcionalidade implementada, experimento, plano e integração não homologada.
5. Mantenha Vibecoding transparente: IA pode apoiar implementação e documentação, mas revisão, decisões, testes e responsabilidade técnica permanecem humanas.

## Instruções para agentes e colaboradores

Antes de alterar código, documentação ou infraestrutura, leia as [instruções do repositório](../AGENTS.md). Elas definem comandos de referência, limites de segurança, regras para arquivos gerados, critérios de validação e cuidados para mudanças estruturais.

## Estrutura do repositório

- [Mapa de diretórios](REPOSITORY_MAP.md) — responsabilidade das pastas, pontos de entrada e cuidados para reorganização.

## Estrutura do repositório

- [Mapa de diretórios](REPOSITORY_MAP.md) — visão geral da aplicação, backend e serviço de voz.
- [Guia de diretórios](REPOSITORY_DIRECTORY_GUIDE.md) — finalidade das pastas e limites de dados/serviços.
- [Catálogo de arquivos da raiz](ROOT_FILE_CATALOG.md) — função dos arquivos de configuração e entrada.
