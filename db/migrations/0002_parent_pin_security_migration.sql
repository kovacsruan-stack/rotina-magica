-- =============================================================================
-- MIGRAÇÃO DE SEGURANÇA: PIN PARENTAL CRIPTOGRÁFICO E PROTEÇÃO DE DADOS
-- Versão: 2026-v2 (Segurança de Armazenamento e Migração de Contas Legadas)
-- =============================================================================

-- 1. Garante extensão de funções criptográficas
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. Migração de contas legadas caso existisse coluna em texto plano 'parent_pin'
DO $$
BEGIN
  -- Se uma coluna legada 'parent_pin' existir na tabela families
  IF EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'families' AND column_name = 'parent_pin'
  ) THEN
    -- Migra PINs legados de 4 dígitos para hash seguro (usando crypt com salt aleatório bf/scrypt)
    UPDATE families
    SET parent_pin_hash = crypt(parent_pin, gen_salt('bf', 10))
    WHERE parent_pin IS NOT NULL 
      AND (parent_pin_hash IS NULL OR length(parent_pin_hash) < 32);

    -- Remove a coluna legada em texto plano para garantir conformidade
    ALTER TABLE families DROP COLUMN parent_pin;
  END IF;
END $$;

-- 3. Migra registros onde parent_pin_hash tenha sido acidentalmente salvo em texto plano (4 dígitos)
UPDATE families
SET parent_pin_hash = crypt(parent_pin_hash, gen_salt('bf', 10))
WHERE length(parent_pin_hash) = 4 AND parent_pin_hash ~ '^\d{4}$';

-- 4. Adiciona restrição de integridade: parent_pin_hash NUNCA pode ter tamanho de texto plano
ALTER TABLE families 
  DROP CONSTRAINT IF EXISTS chk_parent_pin_hash_is_secure;

ALTER TABLE families 
  ADD CONSTRAINT chk_parent_pin_hash_is_secure 
  CHECK (length(parent_pin_hash) >= 32);

-- 5. Garante que parent_pin_attempts possua valor padrão 0 e nunca seja nulo
ALTER TABLE families 
  ALTER COLUMN parent_pin_attempts SET DEFAULT 0;

UPDATE families 
SET parent_pin_attempts = 0 
WHERE parent_pin_attempts IS NULL;

ALTER TABLE families 
  ALTER COLUMN parent_pin_attempts SET NOT NULL;
