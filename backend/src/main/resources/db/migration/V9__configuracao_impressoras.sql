-- =====================================================
-- PIZZARIA PDV PRO
-- V9 - CONFIGURACAO DE IMPRESSORAS POR EMPRESA E SETOR
-- =====================================================

CREATE TABLE configuracoes_impressao (

    id BIGSERIAL PRIMARY KEY,

    empresa_id BIGINT NOT NULL,

    setor VARCHAR(20) NOT NULL,

    descricao VARCHAR(100) NOT NULL,

    modo VARCHAR(20) NOT NULL DEFAULT 'ARQUIVO',

    nome_impressora VARCHAR(250),

    ip VARCHAR(45),

    porta INTEGER NOT NULL DEFAULT 9100,

    largura_bobina INTEGER NOT NULL DEFAULT 80,

    quantidade_vias INTEGER NOT NULL DEFAULT 1,

    impressao_automatica BOOLEAN NOT NULL DEFAULT TRUE,

    corte_automatico BOOLEAN NOT NULL DEFAULT TRUE,

    ativo BOOLEAN NOT NULL DEFAULT TRUE,

    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    atualizado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_config_impressao_empresa
        FOREIGN KEY (empresa_id)
        REFERENCES empresas(id),

    CONSTRAINT uk_config_impressao_empresa_setor
        UNIQUE (empresa_id, setor),

    CONSTRAINT ck_config_impressao_setor
        CHECK (
            setor IN (
                'GERAL',
                'CAIXA',
                'COZINHA',
                'DELIVERY'
            )
        ),

    CONSTRAINT ck_config_impressao_modo
        CHECK (
            modo IN (
                'ARQUIVO',
                'USB',
                'REDE'
            )
        ),

    CONSTRAINT ck_config_impressao_porta
        CHECK (porta BETWEEN 1 AND 65535),

    CONSTRAINT ck_config_impressao_bobina
        CHECK (largura_bobina IN (58, 80)),

    CONSTRAINT ck_config_impressao_vias
        CHECK (quantidade_vias BETWEEN 1 AND 5),

    CONSTRAINT ck_config_impressao_descricao
        CHECK (LENGTH(TRIM(descricao)) > 0),

    CONSTRAINT ck_config_impressao_usb
        CHECK (
            modo <> 'USB'
            OR (
                nome_impressora IS NOT NULL
                AND LENGTH(TRIM(nome_impressora)) > 0
            )
        ),

    CONSTRAINT ck_config_impressao_rede
        CHECK (
            modo <> 'REDE'
            OR (
                ip IS NOT NULL
                AND LENGTH(TRIM(ip)) > 0
            )
        )
);

-- =====================================================
-- INDICES
-- =====================================================

CREATE INDEX idx_config_impressao_empresa_ativo
    ON configuracoes_impressao (
        empresa_id,
        ativo
    );

-- =====================================================
-- CONFIGURACAO INICIAL DAS EMPRESAS EXISTENTES
-- =====================================================

INSERT INTO configuracoes_impressao (
    empresa_id,
    setor,
    descricao,
    modo,
    porta,
    largura_bobina,
    quantidade_vias,
    impressao_automatica,
    corte_automatico,
    ativo
)
SELECT
    id,
    'GERAL',
    'Impressora principal',
    'ARQUIVO',
    9100,
    80,
    1,
    TRUE,
    TRUE,
    TRUE
FROM empresas
ON CONFLICT (empresa_id, setor)
DO NOTHING;

-- =====================================================
-- DOCUMENTACAO
-- =====================================================

COMMENT ON TABLE configuracoes_impressao IS
    'Configuracoes de impressoras por empresa e setor';

COMMENT ON COLUMN configuracoes_impressao.setor IS
    'GERAL, CAIXA, COZINHA ou DELIVERY';

COMMENT ON COLUMN configuracoes_impressao.modo IS
    'ARQUIVO, USB ou REDE';

COMMENT ON COLUMN configuracoes_impressao.largura_bobina IS
    'Largura da bobina termica em milimetros';

COMMENT ON COLUMN configuracoes_impressao.impressao_automatica IS
    'Controla a geracao automatica de documentos';

COMMENT ON COLUMN configuracoes_impressao.corte_automatico IS
    'Habilita o comando de corte automatico';