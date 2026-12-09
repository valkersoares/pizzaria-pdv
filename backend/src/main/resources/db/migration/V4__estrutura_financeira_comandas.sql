-- ============================================================
-- PIZZARIA PDV PRO
-- V4 - ESTRUTURA FINANCEIRA DE COMANDAS
-- ============================================================


-- ============================================================
-- 01. QUANTIDADE DE PESSOAS E TAXA DE SERVICO
-- ============================================================

ALTER TABLE public.pedidos
    ADD COLUMN quantidade_pessoas INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN taxa_servico_percentual NUMERIC(5,2)
        NOT NULL DEFAULT 0,
    ADD COLUMN taxa_servico_valor NUMERIC(10,2)
        NOT NULL DEFAULT 0;

ALTER TABLE public.pedidos
    ADD CONSTRAINT ck_pedidos_quantidade_pessoas
        CHECK (quantidade_pessoas >= 1),

    ADD CONSTRAINT ck_pedidos_taxa_servico_percentual
        CHECK (
            taxa_servico_percentual >= 0
            AND taxa_servico_percentual <= 100
        ),

    ADD CONSTRAINT ck_pedidos_taxa_servico_valor
        CHECK (taxa_servico_valor >= 0),

    ADD CONSTRAINT ck_pedidos_valores_financeiros
        CHECK (
            subtotal >= 0
            AND desconto >= 0
            AND taxa_entrega >= 0
            AND total >= 0
        );


-- ============================================================
-- 02. RASTREABILIDADE FINANCEIRA DOS PAGAMENTOS
-- ============================================================

ALTER TABLE public.pagamentos
    ADD COLUMN empresa_id BIGINT,
    ADD COLUMN usuario_id BIGINT,
    ADD COLUMN turno_caixa_id BIGINT,
    ADD COLUMN pagamento_original_id BIGINT,
    ADD COLUMN motivo_estorno VARCHAR(500),
    ADD COLUMN chave_idempotencia VARCHAR(100),
    ADD COLUMN sequencia_operacao INTEGER;


-- ============================================================
-- 03. VINCULACAO DOS PAGAMENTOS EXISTENTES A EMPRESA
-- ============================================================

UPDATE public.pagamentos pg
SET empresa_id = pd.empresa_id
FROM public.pedidos pd
WHERE pd.id = pg.pedido_id;

ALTER TABLE public.pagamentos
    ALTER COLUMN empresa_id SET NOT NULL;


-- ============================================================
-- 04. VINCULACAO DAS MOVIMENTACOES AO TURNO
-- ============================================================

ALTER TABLE public.movimentacoes_caixa
    ADD COLUMN turno_caixa_id BIGINT;


-- ============================================================
-- 05. CHAVES COMPOSTAS PARA SEGURANCA MULTIEMPRESA
-- ============================================================

ALTER TABLE public.usuarios
    ADD CONSTRAINT uq_usuarios_empresa_id
        UNIQUE (empresa_id, id);

ALTER TABLE public.pedidos
    ADD CONSTRAINT uq_pedidos_empresa_id
        UNIQUE (empresa_id, id);

ALTER TABLE public.movimentacoes_caixa
    ADD CONSTRAINT uq_movimentacoes_caixa_empresa_id
        UNIQUE (empresa_id, id);

ALTER TABLE public.pagamentos
    ADD CONSTRAINT uq_pagamentos_empresa_pedido_id
        UNIQUE (empresa_id, pedido_id, id);


-- ============================================================
-- 06. CHAVES ESTRANGEIRAS DOS PAGAMENTOS
-- ============================================================

ALTER TABLE public.pagamentos
    ADD CONSTRAINT fk_pagamentos_empresa
        FOREIGN KEY (empresa_id)
        REFERENCES public.empresas(id)
        ON DELETE RESTRICT,

    ADD CONSTRAINT fk_pagamentos_usuario
        FOREIGN KEY (empresa_id, usuario_id)
        REFERENCES public.usuarios(empresa_id, id)
        ON DELETE RESTRICT,

    ADD CONSTRAINT fk_pagamentos_turno_caixa
        FOREIGN KEY (empresa_id, turno_caixa_id)
        REFERENCES public.movimentacoes_caixa(empresa_id, id)
        ON DELETE RESTRICT,

    ADD CONSTRAINT fk_pagamentos_original
        FOREIGN KEY (
            empresa_id,
            pedido_id,
            pagamento_original_id
        )
        REFERENCES public.pagamentos(
            empresa_id,
            pedido_id,
            id
        )
        ON DELETE RESTRICT;


-- ============================================================
-- 07. SEGURANCA DAS MOVIMENTACOES DE CAIXA
-- ============================================================

ALTER TABLE public.movimentacoes_caixa
    ADD CONSTRAINT fk_movimentacoes_caixa_turno
        FOREIGN KEY (empresa_id, turno_caixa_id)
        REFERENCES public.movimentacoes_caixa(empresa_id, id)
        ON DELETE RESTRICT,

    ADD CONSTRAINT fk_movimentacoes_caixa_usuario_empresa
        FOREIGN KEY (empresa_id, usuario_id)
        REFERENCES public.usuarios(empresa_id, id)
        ON DELETE RESTRICT;


-- ============================================================
-- 08. PROTECAO DO HISTORICO FINANCEIRO
-- ============================================================

ALTER TABLE public.pagamentos
    DROP CONSTRAINT pagamentos_pedido_id_fkey;

ALTER TABLE public.pagamentos
    ADD CONSTRAINT pagamentos_pedido_id_fkey
        FOREIGN KEY (empresa_id, pedido_id)
        REFERENCES public.pedidos(empresa_id, id)
        ON DELETE RESTRICT;


-- ============================================================
-- 09. VALIDACOES FINANCEIRAS
-- ============================================================

ALTER TABLE public.pagamentos
    ADD CONSTRAINT ck_pagamentos_original_estorno
        CHECK (
            pagamento_original_id IS NULL
            OR (
                valor < 0
                AND pagamento_original_id <> id
            )
        ),

    ADD CONSTRAINT ck_pagamentos_motivo_estorno
        CHECK (
            motivo_estorno IS NULL
            OR (
                valor < 0
                AND BTRIM(motivo_estorno) <> ''
            )
        ),

    ADD CONSTRAINT ck_pagamentos_troco_positivo
        CHECK (troco >= 0),

    ADD CONSTRAINT ck_pagamentos_estorno_sem_troco
        CHECK (
            valor > 0
            OR troco = 0
        ),

    ADD CONSTRAINT ck_pagamentos_troco_dinheiro
        CHECK (
            forma = 'DINHEIRO'
            OR troco = 0
        ),

    ADD CONSTRAINT ck_pagamentos_chave_idempotencia
        CHECK (
            chave_idempotencia IS NULL
            OR BTRIM(chave_idempotencia) <> ''
        ),

    ADD CONSTRAINT ck_pagamentos_sequencia_operacao
        CHECK (
            (
                chave_idempotencia IS NULL
                AND sequencia_operacao IS NULL
            )
            OR (
                chave_idempotencia IS NOT NULL
                AND sequencia_operacao IS NOT NULL
                AND sequencia_operacao >= 1
            )
        );


-- ============================================================
-- 10. INDICES OPERACIONAIS DOS PEDIDOS
-- ============================================================

CREATE INDEX idx_pedidos_empresa_mesa_status
    ON public.pedidos (
        empresa_id,
        mesa_id,
        status
    );

CREATE INDEX idx_pedidos_empresa_finalizado
    ON public.pedidos (
        empresa_id,
        finalizado_em
    );


-- ============================================================
-- 11. INDICES FINANCEIROS DOS PAGAMENTOS
-- ============================================================

CREATE INDEX idx_pagamentos_pago_em
    ON public.pagamentos (pago_em);

CREATE INDEX idx_pagamentos_empresa_pago_em
    ON public.pagamentos (
        empresa_id,
        pago_em
    );

CREATE INDEX idx_pagamentos_usuario
    ON public.pagamentos (
        empresa_id,
        usuario_id
    );

CREATE INDEX idx_pagamentos_turno
    ON public.pagamentos (
        empresa_id,
        turno_caixa_id
    );

CREATE INDEX idx_pagamentos_original
    ON public.pagamentos (
        pagamento_original_id
    );


-- ============================================================
-- 12. PREVENCAO DE DUPLICIDADE POR OPERACAO
-- ============================================================

CREATE UNIQUE INDEX uq_pagamentos_idempotencia
    ON public.pagamentos (
        empresa_id,
        pedido_id,
        chave_idempotencia,
        sequencia_operacao
    )
    WHERE chave_idempotencia IS NOT NULL;


-- ============================================================
-- 13. INDICES DE MOVIMENTACOES DE CAIXA
-- ============================================================

CREATE INDEX idx_movimentacoes_caixa_turno
    ON public.movimentacoes_caixa (
        empresa_id,
        turno_caixa_id
    );


-- ============================================================
-- FIM DA MIGRACAO V4
-- ============================================================