# Backend e serviços / Backend and services

## Português (Brasil)
Contém os serviços usados pelo servidor Node/TypeScript. Os módulos observados incluem persistência local, região, e-mail, faturamento Stripe, supervisão do serviço Kokoro, integração Supabase e testes das respectivas fronteiras.

O schema/cliente Supabase presente no projeto não deve ser interpretado como prova de que a persistência ativa já utiliza PostgreSQL. Consulte o status do projeto e o README principal antes de qualquer homologação. Proteja os endpoints com autenticação, autorização por família, validação e limites de requisição.

## English
Contains services used by the Node/TypeScript server. Observed modules include local persistence, region handling, email, Stripe billing, Kokoro service supervision, Supabase integration, and tests for these boundaries.

The presence of a Supabase client/schema does not prove that active persistence already uses PostgreSQL. Review the project status and main README before any production approval. Protect endpoints with authentication, family-level authorization, validation, and request limits.
