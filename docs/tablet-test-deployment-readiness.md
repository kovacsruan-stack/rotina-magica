# Rotina Mágica — preparação para teste no tablet

## Objetivo

Preparar uma publicação de teste para instalar o Rotina Mágica no tablet Android via Chrome/PWA, sem alterar `main`, sem tocar no KOVIAN e sem criar recursos pagos.

## Estado verificado no repositório

- O projeto tem frontend React/Vite e API Express iniciada por `server.ts`.
- O manifesto PWA já existe em `public/manifest.webmanifest`, com modo `standalone`.
- Existe um service worker em `public/sw.js`. Ele não armazena respostas de `/api/*) no cache, o que evita cachear sessões e dados da conta.
- O comando `npm run build` gera o frontend, mas o processo de produção também precisa executar o servidor Express.
- O armazenamento JSON padrão grava em `data/rotina-magica-db.json`. Isso não deve ser usado como persistência de produção num host com disco efêmero ou múltiplas instâncias.
- Há integração Supabase no código e um schema versionado em `server/supabase-schema.sql`; isso exige configurar e validar um projeto Supabase ativo antes de usar dados reais.
- O TTS Kokoro é um serviço local separado. A aplicação documenta fallback para Web Speech API quando o serviço não está disponível.

## Critérios para liberar um teste remoto

- [ ] Escolher uma hospedagem gratuita compatível com aplicação Node/Express persistente, ou adaptar explicitamente a arquitetura para uma plataforma serverless compatível.
- [ ] Usar um banco Supabase ativo e dedicado ao Rotina Mágica; confirmar projeto e região antes de aplicar qualquer migração.
- [ ] Fazer backup antes de qualquer migração de dados existentes.
- [ ] Configurar somente variáveis de ambiente necessárias; nunca colocar chaves privadas no frontend nem no Git.
- [ ] Confirmar que o servidor inicia em produção e escuta a porta fornecida pela hospedagem.
- [ ] Executar build, testes automatizados e smoke test de navegador na versão exata candidata.
- [ ] Verificar cadastro/login, criação de perfil infantil, criação/conclusão de missão, estrelas, recompensas e persistência após reiniciar o servidor.
- [ ] Confirmar HTTPS, manifesto, service worker e instalação no Chrome Android.
- [ ] Testar recuperação de senha apenas depois de configurar e validar o serviço de e-mail.
- [ ] Manter Stripe desativado no teste inicial; não configurar cobrança enquanto isso não for solicitado.
- [ ] Usar apenas dados de teste e evitar dados pessoais reais da criança até validar segurança, backup e exclusão.

## Limitações e bloqueios atuais

A branch de auditoria local não está publicada no GitHub; o repositório remoto ainda precisa ser atualizado por um caminho de acesso autorizado. Uma tentativa de clonagem autenticada falhou, portanto não foi possível executar o build remoto nem publicar o app por esse caminho.

Nenhum deploy foi realizado por este documento. Nenhum schema foi aplicado a banco algum. Nenhum recurso pago foi criado.

## Instalação no Android depois de aprovado o deploy

1. Abrir o endereço HTTPS de teste no Chrome do tablet.
2. Abrir o menu de três pontos e escolher **Instalar app** ou **Adicionar à tela inicial**.
3. Validar abertura pelo ícone, login, navegação, atualização da página e persistência dos dados de teste.
4. Reportar falhas com captura de tela e passos para reproduzir, sem compartilhar senhas, tokens ou dados pessoais.
