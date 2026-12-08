-- =====================================================
-- PIZZARIA PDV PRO
-- V6 - ESTRUTURA DO DELIVERY
-- =====================================================

ALTER TABLE public.pedidos
    ADD COLUMN cliente_telefone VARCHAR(30),
    ADD COLUMN endereco_entrega VARCHAR(500);

COMMENT ON COLUMN public.pedidos.cliente_telefone
    IS 'Telefone do cliente no momento do pedido';

COMMENT ON COLUMN public.pedidos.endereco_entrega
    IS 'Endereco de entrega informado no pedido';