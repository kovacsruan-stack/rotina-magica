# Domínio e regras de negócio / Domain and business rules

## Português (Brasil)
Contém as regras centrais, tipos, templates, localização e controles de segurança da aplicação. Há testes correspondentes para regras, política de senha, segurança, templates e auditoria.

Prefira funções determinísticas e independentes de UI. Regras relacionadas a PIN parental, autorização, pontuação de estrelas, resgates e isolamento familiar devem ter testes de casos válidos, inválidos e de abuso.

## English
Contains core business rules, types, templates, localization, and application security controls. Corresponding tests cover rules, password policy, security, templates, and audit behavior.

Prefer deterministic functions independent from the UI. Rules involving guardian PINs, authorization, star scoring, redemptions, and family isolation should have tests for valid, invalid, and abuse cases.
