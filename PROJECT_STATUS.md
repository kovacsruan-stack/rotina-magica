# Status do Projeto — Rotina Mágica

**Atualização:** 15 de outubro de 2026

## Situação da migração

- Projeto transferido em branch de migração a partir de `projetos-google-studio`.
- A branch preserva a `main` já existente e não substitui a `main` automaticamente.
- Migração ainda precisa de revisão final de arquivos, instalação de dependências e execução de testes, lint e build.

## Componentes existentes no código-fonte de origem

- Experiência de responsáveis e modo infantil.
- Cadastro, login e recuperação de senha via API.
- Regras de missões, conclusão, estrelas, recompensas e resgates.
- Utilitários de segurança, hashes scrypt, rate limiting e testes de domínio.
- Esquema PostgreSQL/Supabase e documentação de arquitetura RLS.
- Ajustes responsivos iniciais para dispositivos móveis.

## Validação

Esta migração não executou `npm test`, `npm run lint`, `npm run build` nem testes visuais no repositório de destino. Portanto, não declarar build ou suíte aprovados com base apenas nos relatórios antigos.

## Pendências prioritárias

1. Conferir todos os arquivos do projeto no repositório destino e completar a migração.
2. Executar testes, lint e build em ambiente limpo e corrigir falhas.
3. Testar layouts em 320, 360, 375/390, 430, 768, 1024 e 1440 px.
4. Não versionar arquivos de dados locais ou segredos.
5. Validar integração real com PostgreSQL/Supabase, políticas RLS, recuperação de senha por e-mail e Stripe antes do lançamento.
