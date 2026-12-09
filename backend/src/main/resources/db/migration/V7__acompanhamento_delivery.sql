ALTER TABLE public.pedidos
    ADD COLUMN aguardando_envio_desde TIMESTAMP,
    ADD COLUMN despachado_em TIMESTAMP;
