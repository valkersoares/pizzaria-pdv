ALTER TABLE public.empresas
    ADD COLUMN versao_gestao BIGINT NOT NULL DEFAULT 0,
    ADD COLUMN configuracao_gestao TEXT;
