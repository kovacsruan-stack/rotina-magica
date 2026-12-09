# Guia de diretórios / Repository directory guide

## Visão geral / Overview
Este guia descreve as pastas observadas na branch `main`. A aplicação, o servidor HTTP e o serviço de voz possuem ciclos de execução e dependências distintas. / This guide describes folders observed on `main`. The application, HTTP server, and voice service have separate execution lifecycles and dependencies.

| Diretório | Descrição (PT-BR) | Description (EN) |
|---|---|---|
| `.aistudio/` | Metadados e contexto do fluxo Google AI Studio; não é runtime. | Google AI Studio metadata and workflow context; not runtime. |
| `.github/` | Workflows e configuração de colaboração. | Workflows and collaboration configuration. |
| `data/` | Diretório reservado a dados locais ignorados pelo Git. | Directory reserved for local data ignored by Git. |
| `docs/` | Índices, mapa, segurança, status e documentação de produto/arquitetura. | Indexes, map, security, status, product, and architecture documentation. |
| `public/` | Assets, ícones, imagens, manifesto PWA e service worker. | Assets, icons, images, PWA manifest, and service worker. |
| `scripts/` | Ferramentas de desenvolvimento e smoke tests de navegador. | Development utilities and browser smoke tests. |
| `server/` | Serviços backend: store, região, e-mail, cobrança, voz e integrações. | Backend services: store, region, email, billing, voice, and integrations. |
| `src/` | Aplicação frontend React/TypeScript, domínio, componentes e i18n. | React/TypeScript frontend, domain, components, and i18n. |
| `tts-kokoro/` | Serviço Python/FastAPI separado para síntese de voz Kokoro. | Separate Python/FastAPI service for Kokoro speech synthesis. |

## Subdiretórios relevantes / Relevant subdirectories
- `src/components/`: interface infantil, painel dos responsáveis, autenticação e mascote Lumi.
- `src/domain/`: tipos, regras de negócio, segurança e políticas de domínio.
- `src/i18n/`: localização e traduções.
- `src/utils/`: voz, áudio e processamento de mídia.
- `public/assets/`, `public/icons/`, `public/images/`: recursos estáticos públicos.
- `tts-kokoro/`: código Python, dependências e scripts próprios; consulte o README local antes de executar.
- `server/`: módulos de persistência, integrações e testes associados.

## Limites de segurança e operação / Security and operational boundaries
1. Dados de crianças e responsáveis não devem ser versionados.
2. O armazenamento JSON local é para desenvolvimento/testes e não é substituto para persistência durável e multi-instância.
3. O cliente Supabase/schema documentado não significa que o adapter esteja conectado ao store ativo.
4. Não habilite produção com dados reais até validar autenticação parental, isolamento por família, retenção, exclusão, backups e persistência durável.
5. Mantenha as dependências e inicialização do TTS separadas do servidor web.
