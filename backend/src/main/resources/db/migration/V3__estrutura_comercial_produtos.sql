-- =====================================================
-- PIZZARIA PDV PRO
-- V3 - ESTRUTURA COMERCIAL DE PRODUTOS
-- =====================================================

-- =====================================================
-- 1. NOVOS CAMPOS COMERCIAIS
-- =====================================================

ALTER TABLE public.produtos
    ADD COLUMN codigo_interno VARCHAR(50),
    ADD COLUMN codigo_barras VARCHAR(50),
    ADD COLUMN tipo_produto VARCHAR(30),
    ADD COLUMN unidade_medida VARCHAR(15),
    ADD COLUMN atualizado_em TIMESTAMP WITHOUT TIME ZONE;

-- =====================================================
-- 2. COMPATIBILIDADE COM PRODUTOS EXISTENTES
-- =====================================================

UPDATE public.produtos
SET codigo_interno = 'PRD-' || id::text
WHERE codigo_interno IS NULL;

UPDATE public.produtos
SET tipo_produto = 'NAO_CLASSIFICADO'
WHERE tipo_produto IS NULL;

UPDATE public.produtos
SET unidade_medida = 'UN'
WHERE unidade_medida IS NULL;

-- =====================================================
-- 3. VALORES PADRAO E OBRIGATORIEDADE
-- =====================================================

ALTER TABLE public.produtos
    ALTER COLUMN tipo_produto
        SET DEFAULT 'NAO_CLASSIFICADO',
    ALTER COLUMN tipo_produto
        SET NOT NULL,
    ALTER COLUMN unidade_medida
        SET DEFAULT 'UN',
    ALTER COLUMN unidade_medida
        SET NOT NULL;

-- =====================================================
-- 4. VALIDACAO DO TIPO DE PRODUTO
-- =====================================================

ALTER TABLE public.produtos
ADD CONSTRAINT ck_produtos_tipo_produto
CHECK (
    tipo_produto IN (
        'NAO_CLASSIFICADO',
        'REVENDA',
        'PRODUCAO_PROPRIA',
        'COMBO',
        'INSUMO'
    )
);

-- =====================================================
-- 5. VALIDACAO DA UNIDADE DE MEDIDA
-- =====================================================

ALTER TABLE public.produtos
ADD CONSTRAINT ck_produtos_unidade_medida
CHECK (
    unidade_medida IN (
        'UN',
        'KG',
        'G',
        'L',
        'ML',
        'CX',
        'PCT'
    )
);

-- =====================================================
-- 6. VALIDACAO DOS CODIGOS COMERCIAIS
-- =====================================================

ALTER TABLE public.produtos
ADD CONSTRAINT ck_produtos_codigo_interno
CHECK (
    codigo_interno IS NULL
    OR BTRIM(codigo_interno) <> ''
);

ALTER TABLE public.produtos
ADD CONSTRAINT ck_produtos_codigo_barras
CHECK (
    codigo_barras IS NULL
    OR BTRIM(codigo_barras) <> ''
);

-- =====================================================
-- 7. PREVENCAO DE CODIGOS DUPLICADOS POR EMPRESA
-- =====================================================

CREATE UNIQUE INDEX ux_produtos_empresa_codigo_interno
ON public.produtos (
    empresa_id,
    UPPER(BTRIM(codigo_interno))
)
WHERE codigo_interno IS NOT NULL;

CREATE UNIQUE INDEX ux_produtos_empresa_codigo_barras
ON public.produtos (
    empresa_id,
    BTRIM(codigo_barras)
)
WHERE codigo_barras IS NOT NULL;

-- =====================================================
-- 8. INTEGRIDADE MULTIEMPRESA DAS CATEGORIAS
-- =====================================================

CREATE UNIQUE INDEX IF NOT EXISTS
    ux_categorias_empresa_id_id
ON public.categorias (
    empresa_id,
    id
);

ALTER TABLE public.produtos
ADD CONSTRAINT fk_produtos_categoria_empresa
FOREIGN KEY (
    empresa_id,
    categoria_id
)
REFERENCES public.categorias (
    empresa_id,
    id
);

-- =====================================================
-- 9. INDICE PARA CONSULTAS COMERCIAIS
-- =====================================================

CREATE INDEX idx_produtos_empresa_tipo
ON public.produtos (
    empresa_id,
    tipo_produto
);