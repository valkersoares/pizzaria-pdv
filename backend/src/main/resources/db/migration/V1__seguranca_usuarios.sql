-- ==========================================================
-- PIZZARIA PDV PRO
-- Migracao: V1
-- Descricao: Seguranca e integridade da tabela usuarios
-- Data: 29/11/2026
-- Banco de dados: PostgreSQL
-- ==========================================================

-- Pre-requisitos:
-- A tabela public.usuarios deve existir.
-- Os registros existentes devem atender as restricoes abaixo.
-- Executar somente em bancos que ainda nao possuem estas protecoes.

BEGIN;

-- ==========================================================
-- 1. Validacao dos perfis de usuarios
-- ==========================================================

ALTER TABLE public.usuarios
ADD CONSTRAINT ck_usuarios_perfil_valido
CHECK (
    perfil IS NOT NULL
    AND perfil IN (
        'ADMIN',
        'GERENTE',
        'ATENDENTE',
        'COZINHA'
    )
);

-- ==========================================================
-- 2. Normalizacao obrigatoria do e-mail
-- ==========================================================

ALTER TABLE public.usuarios
ADD CONSTRAINT ck_usuarios_email_normalizado
CHECK (
    email IS NOT NULL
    AND btrim(email::text) <> ''
    AND email::text = lower(btrim(email::text))
);

-- ==========================================================
-- 3. Bloqueio de nomes vazios
-- ==========================================================

ALTER TABLE public.usuarios
ADD CONSTRAINT ck_usuarios_nome_valido
CHECK (
    nome IS NOT NULL
    AND btrim(nome::text) <> ''
);

-- ==========================================================
-- 4. Validacao do formato BCrypt
-- ==========================================================

ALTER TABLE public.usuarios
ADD CONSTRAINT ck_usuarios_senha_bcrypt
CHECK (
    senha IS NOT NULL
    AND senha::text ~
        '^\$2[aby]\$(0[4-9]|[12][0-9]|3[01])\$[./A-Za-z0-9]{53}$'
);

-- ==========================================================
-- 5. Unicidade global do e-mail normalizado
-- ==========================================================

CREATE UNIQUE INDEX uq_usuarios_email_normalizado
ON public.usuarios
USING btree (lower(btrim(email::text)));

COMMIT;

-- ==========================================================
-- FIM DA MIGRACAO V1
-- ==========================================================