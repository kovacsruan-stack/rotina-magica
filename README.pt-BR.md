# Rotina Mágica

Aplicação web para apoiar famílias na organização lúdica de rotinas infantis por meio de missões, estrelas, recompensas e acompanhamento pelos responsáveis.

## Experiência e funcionalidades documentadas

- Mascote Lumi com expressões e mensagens contextuais.
- Síntese de voz Kokoro TTS, com fallback para Web Speech API.
- Leitura em voz alta de tarefas em português e inglês.
- Painel dos responsáveis para gerenciar perfis, missões e recompensas.
- Histórico auditável de estrelas e resgates.
- Aprovação parental para ações administrativas.
- Interface responsiva, PWA e suporte a redução de movimento.
- Recursos de privacidade e exportação/exclusão de dados.

## Arquitetura e tecnologias

- React 19, TypeScript, Tailwind CSS v4 e Vite.
- API Node.js/Express.
- Serviço opcional de voz em Python/FastAPI com Kokoro TTS.
- Persistência local em JSON para desenvolvimento/testes, com fila de gravação e substituição atômica em uma única instância. PostgreSQL/Supabase está planejado, mas o adaptador ainda não está conectado ao armazenamento ativo. O servidor bloqueia inicialização em `NODE_ENV=production`.

## Executar localmente

```bash
npm install
npm run dev
```

Para executar a interface sem o serviço de voz, consulte os scripts `dev:web` e `dev:no-tts`. O serviço Kokoro possui instruções próprias em `tts-kokoro/README.md`.

## Privacidade e segurança

O produto envolve dados de crianças e responsáveis. Antes de publicar ou operar com usuários reais, valide controles de autenticação parental, isolamento por família, retenção, exclusão, backups e tratamento de imagens. Não inclua dados reais de crianças, famílias, tokens ou arquivos de banco em commits.

## Status

Projeto em desenvolvimento. Recursos descritos refletem a documentação do repositório; disponibilidade e segurança operacional devem ser confirmadas em ambiente controlado.

## Desenvolvimento assistido por IA (Vibecoding)

Este projeto é desenvolvido com Vibecoding, uma abordagem de desenvolvimento assistido por inteligência artificial. Ferramentas de IA apoiam exploração de soluções, implementação, refatoração, documentação e testes. Requisitos, decisões de arquitetura, revisão do código, validação técnica e responsabilidade pelo resultado permanecem sob condução humana. O uso de IA não substitui testes, revisão de segurança ou validação funcional.

## Idiomas

- [English](README.en.md)
- [Português (Brasil)](README.pt-BR.md)

## Índice da documentação

Consulte o [índice em português](docs/README.md) ou o [índice em inglês](docs/README.en.md) para navegar pela estrutura do projeto, desenvolvimento local, testes, Kokoro TTS, limites operacionais e orientações de privacidade.
