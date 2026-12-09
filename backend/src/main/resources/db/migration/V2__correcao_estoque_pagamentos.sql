-- =====================================================
-- PIZZARIA PDV PRO
-- V2 - Correcao das restricoes de estoque e pagamentos
-- =====================================================

-- 1. Permitir movimentacoes de venda e estorno no estoque.

ALTER TABLE public.movimentacoes_estoque
    DROP CONSTRAINT IF EXISTS movimentacoes_estoque_tipo_check;

ALTER TABLE public.movimentacoes_estoque
    ADD CONSTRAINT movimentacoes_estoque_tipo_check
    CHECK (
        tipo IN (
            'ENTRADA',
            'SAIDA',
            'AJUSTE',
            'VENDA',
            'ESTORNO'
        )
    );

-- 2. Permitir pagamentos negativos referentes a estornos,
-- mantendo a proibicao de pagamentos com valor zero.

ALTER TABLE public.pagamentos
    DROP CONSTRAINT IF EXISTS pagamentos_valor_check;

ALTER TABLE public.pagamentos
    ADD CONSTRAINT pagamentos_valor_check
    CHECK (valor <> 0);

-- =====================================================
-- FIM DA MIGRACAO V2
-- =====================================================