-- =========================================================
-- PIZZARIA PDV PRO
-- V8 - ESTRUTURA DE IMPRESSAO AUTOMATICA
-- =========================================================

CREATE TABLE fila_impressao (

    id BIGSERIAL PRIMARY KEY,

    empresa_id BIGINT NOT NULL,

    pedido_id BIGINT,

    tipo_documento VARCHAR(40) NOT NULL,

    setor VARCHAR(20) NOT NULL,

    chave_idempotencia VARCHAR(180) NOT NULL,

    conteudo TEXT NOT NULL,

    status VARCHAR(20) NOT NULL DEFAULT 'PENDENTE',

    tentativas INTEGER NOT NULL DEFAULT 0,

    maximo_tentativas INTEGER NOT NULL DEFAULT 3,

    prioridade INTEGER NOT NULL DEFAULT 5,

    quantidade_vias INTEGER NOT NULL DEFAULT 1,

    reimpressao BOOLEAN NOT NULL DEFAULT FALSE,

    impressao_origem_id BIGINT,

    impressora_destino VARCHAR(250),

    ultimo_erro TEXT,

    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    atualizado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    proxima_tentativa_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    processamento_iniciado_em TIMESTAMP,

    enviado_em TIMESTAMP,

    cancelado_em TIMESTAMP,

    CONSTRAINT fk_fila_impressao_empresa
        FOREIGN KEY (empresa_id)
        REFERENCES empresas(id),

    CONSTRAINT fk_fila_impressao_origem
        FOREIGN KEY (impressao_origem_id)
        REFERENCES fila_impressao(id),

    CONSTRAINT uk_fila_impressao_idempotencia
        UNIQUE (empresa_id, chave_idempotencia),

    CONSTRAINT ck_fila_impressao_status
        CHECK (status IN (
            'PENDENTE',
            'PROCESSANDO',
            'ENVIADO',
            'FALHA',
            'INCERTO',
            'CANCELADO'
        )),

    CONSTRAINT ck_fila_impressao_setor
        CHECK (setor IN (
            'GERAL',
            'CAIXA',
            'COZINHA',
            'DELIVERY'
        )),

    CONSTRAINT ck_fila_impressao_documento
        CHECK (tipo_documento IN (
            'COMANDA_COZINHA',
            'COMPROVANTE_PEDIDO',
            'COMPROVANTE_PAGAMENTO',
            'COMPROVANTE_PARCIAL',
            'COMPROVANTE_ESTORNO',
            'VIA_ENTREGA',
            'CANCELAMENTO_ITEM',
            'CANCELAMENTO_PEDIDO',
            'TRANSFERENCIA_MESA',
            'TESTE'
        )),

    CONSTRAINT ck_fila_impressao_tentativas
        CHECK (tentativas >= 0),

    CONSTRAINT ck_fila_impressao_maximo_tentativas
        CHECK (maximo_tentativas BETWEEN 1 AND 10),

    CONSTRAINT ck_fila_impressao_prioridade
        CHECK (prioridade BETWEEN 1 AND 10),

    CONSTRAINT ck_fila_impressao_vias
        CHECK (quantidade_vias BETWEEN 1 AND 5),

    CONSTRAINT ck_fila_impressao_conteudo
        CHECK (LENGTH(TRIM(conteudo)) > 0)
);

-- =========================================================
-- INDICES DE DESEMPENHO
-- =========================================================

CREATE INDEX idx_fila_impressao_processamento
    ON fila_impressao (
        prioridade,
        proxima_tentativa_em,
        id
    )
    WHERE status = 'PENDENTE';

CREATE INDEX idx_fila_impressao_empresa_status
    ON fila_impressao (empresa_id, status);

CREATE INDEX idx_fila_impressao_pedido
    ON fila_impressao (empresa_id, pedido_id);

CREATE INDEX idx_fila_impressao_historico
    ON fila_impressao (empresa_id, criado_em DESC);

CREATE INDEX idx_fila_impressao_em_processamento
    ON fila_impressao (processamento_iniciado_em)
    WHERE status = 'PROCESSANDO';

-- =========================================================
-- DOCUMENTACAO
-- =========================================================

COMMENT ON TABLE fila_impressao IS
    'Fila persistente de impressoes operacionais do PDV';

COMMENT ON COLUMN fila_impressao.chave_idempotencia IS
    'Identificador unico para evitar solicitacoes duplicadas';

COMMENT ON COLUMN fila_impressao.conteudo IS
    'Conteudo original do documento no momento da solicitacao';

COMMENT ON COLUMN fila_impressao.status IS
    'Estado operacional do processamento da impressao';

COMMENT ON COLUMN fila_impressao.prioridade IS
    'Prioridade de processamento: 1 representa a maior prioridade';

COMMENT ON COLUMN fila_impressao.impressao_origem_id IS
    'Referencia ao documento original em caso de reimpressao';