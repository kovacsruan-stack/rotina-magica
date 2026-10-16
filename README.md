# Rotina Mágica ✨

Aplicação SaaS para organização lúdica e positiva de rotinas infantis com missões, estrelas auditáveis, recompensas e acompanhamento seguro pelos responsáveis.

---

## 1. Destaques e Experiência do Usuário

- **Mascote 2D Lumi**: A raposinha mágica vetorial com 6 expressões emocionais reativas ao progresso infantil (`happy`, `encouraging`, `celebrating`, `all-done`, `guiding`, `idle`) e balões de diálogo acolhedores.
- **Ouvir Tarefas em Voz Alta**: Acessibilidade para crianças que ainda estão aprendendo a ler por meio da Web Speech API nos idiomas Português (`pt-BR`) e Inglês (`en-US`).
- **Perfis Infantis com Foto Opcional**: Upload de fotos de perfil com compressão e redimensionamento automático no navegador para no máximo 256x256 pixels (< 250 KB), garantindo privacidade e respeitando o Art. 14 da LGPD.
- **Design Responsivo Avançado**:
  - **Celulares (360px a 430px)**: Coluna única, áreas de toque de 44 a 48px, botões acessíveis e modais confortáveis.
  - **Tablets (768px a 820px)**: Navegação em grade compacta sem cortes horizontais, botões em linhas próprias e cards bem distribuídos.
  - **Computadores**: Painel administrativo amplo, visualização clara de aprovações e extratos.
- **Internacionalização (i18n)**: Alternância instantânea de idioma entre Português e Inglês com persistência local e adaptação da voz do mascote.
- **Preços e Moedas Regionais**: Suporte estruturado para Real (`BRL`), Dólar (`USD`) e Euro (`EUR`).

---

## 2. Arquitetura e Segurança (P0)

- **Frontend**: React 19 + TypeScript + Tailwind CSS v4 + Lucide Icons.
- **Backend / API**: Servidor Express com Vite em `server.ts`.
- **Criptografia e Autenticação**:
  - **Senhas**: Hashes derivados usando `scrypt` com salt aleatório independente por conta (`scrypt$salt$derivedHex`).
  - **PIN Parental**: Hash seguro com bloqueio progressivo após 5 tentativas incorretas.
  - **Rate Limiting**: Chave composta (`IP + E-mail`) contra ataques de força bruta e DoS em contas legítimas.
  - **Consentimento LGPD**: Termo afirmativo obrigatório sem pré-marcação para dados infantis.
  - **Isolamento Multi-Tenant**: Validação estrita por token Bearer com restrição por `familyId`.
- **Persistência**:
  - Armazenamento transacional thread-safe em `server/store.ts` (`data/rotina-magica-db.json`) para ambiente de desenvolvimento.
  - Esquema e preparação para migração relacional PostgreSQL em produção.

---

## 3. Validação e Testes

```bash
# Executar suíte completa de testes (26 testes automatizados)
npm test

# Verificação estática de tipos TypeScript
npm run lint

# Execução em desenvolvimento (Porta 3000)
npm run dev

# Compilação e empacotamento de produção
npm run build
```
