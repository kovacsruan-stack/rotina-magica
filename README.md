# Rotina Mágica ✨

Aplicação SaaS profissional para organização lúdica, autônoma e positiva de rotinas infantis com missões diárias, estrelas auditáveis, recompensas combinadas e monitoramento seguro pelos responsáveis.

---

## 1. Destaques e Experiência do Usuário

- **Mascote 2D Lumi**: A raposinha mágica vetorial desenhada em SVG puro com 6 expressões emocionais reativas ao progresso infantil (`happy`, `encouraging`, `celebrating`, `all-done`, `guiding`, `idle`), balões de diálogo acolhedores e frases de encorajamento.
- **Ouvir Tarefas em Voz Alta**: Acessibilidade para crianças que ainda estão aprendendo a ler (3 a 6 anos) por meio da Web Speech API nos idiomas Português (`pt-BR`) e Inglês (`en-US`), com controle de pausa e cancelamento imediato.
- **Área dos Pais Completa & Painel Familiar**:
  - Métricas e KPIs em tempo real (Total de Estrelas, Perfis Ativos vs Limite, Pendências e Missões de Hoje).
  - Avaliação de missões com opção de envio de mensagens de carinho ou orientação para a criança.
  - Gestão de resgates: aprovação, marcação como entregue e cancelamento com estorno automático de estrelas.
  - Cadastro, edição completa, arquivamento e exclusão de perfis infantis com fotos opcionais comprimidas localmente (< 250 KB).
  - Criação e edição de missões com dias da semana específicos, horários programados e aprovação parental opcional.
  - Catálogo de recompensas personalizadas com limites de resgate e destinação exclusiva por criança.
  - Extrato auditável de transações de estrelas com filtro por criança e lançamento de bônus ou correções manuais.
- **Segurança Parental Elevada no Servidor**: O middleware `requireGuardian` verifica a elevação da sessão no servidor (`guardianVerifiedUntil` ou cabeçalho `X-Parent-Pin`) antes de autorizar qualquer operação administrativa. Ao voltar ao Modo Criança, a sessão é trancada instantaneamente.
- **Design Responsivo & Acessibilidade**:
  - **Celulares (360px a 430px)**: Áreas de toque confortáveis (≥ 44px), sem rolagem horizontal indesejada e navegação fluida por abas.
  - **Tablets (768px a 820px)**: Distribuição otimizada em grade e botões adaptativos.
  - **Computadores**: Painel administrativo amplo e dashboard gerencial familiar.
  - **Redução de Movimento**: Suporte nativo a `prefers-reduced-motion` e botão de alternância manual nas configurações.
- **Internacionalização e Preços Regionais**: Módulo centralizado bilíngue (`pt-BR` e `en-US`) e suporte às moedas Real (`BRL`), Dólar Americano (`USD`) e Euro (`EUR`).
- **Conformidade com a LGPD (Art. 14 e 18)**: Fotos armazenadas de forma segura e privada, exportação de dados em JSON com um clique e exclusão definitiva da conta.

---

## 2. Arquitetura e Tecnologias

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Vite.
- **Backend / API**: Servidor Express modularizado em `server.ts` com proteção CSRF, rate limiters por chave composta (`IP + E-mail`) e validações de esquema.
- **Persistência Concorrente Segura**: `JsonDbStore` em `server/store.ts` com substituição atômica (`.tmp` -> `.json`), backup rotativo de recuperação (`.bak`), transações sequenciais em fila e rollback in-memory via `structuredClone`.
- **Criptografia**: Hashes de senha e PIN derivados via `scrypt` com salts individuais criptograficamente seguros de 16 bytes.
- **PWA Ready**: Manifesto web com ícones vetoriais da mascote Lumi e suporte offline básico via Service Worker.

---

## 3. Validação e Testes Automatizados

```bash
# Executar suíte completa de testes (34 testes automatizados)
npm test

# Verificação estática de tipos TypeScript
npm run lint

# Execução em desenvolvimento (Porta 3001 — sem conflito com Kovian na 3000)
npm run dev

# Abrir no navegador:
# http://localhost:3001

# Compilação e empacotamento para produção
npm run build

# Execução do servidor em produção (Porta 3001)
npm start
```
