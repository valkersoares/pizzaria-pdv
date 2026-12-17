CREATE TABLE autorizacoes_gerenciais (
 id UUID PRIMARY KEY,
 empresa_id BIGINT NOT NULL REFERENCES empresas(id),
 solicitante_id BIGINT NOT NULL REFERENCES usuarios(id),
 autorizador_id BIGINT NOT NULL REFERENCES usuarios(id),
 operacao VARCHAR(40) NOT NULL,
 contexto_hash VARCHAR(64) NOT NULL,
 motivo VARCHAR(500) NOT NULL,
 criado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
 expira_em TIMESTAMPTZ NOT NULL,
 utilizado_em TIMESTAMPTZ,
 CHECK (solicitante_id <> autorizador_id)
);
CREATE INDEX idx_autorizacoes_empresa_data ON autorizacoes_gerenciais(empresa_id, criado_em DESC);
