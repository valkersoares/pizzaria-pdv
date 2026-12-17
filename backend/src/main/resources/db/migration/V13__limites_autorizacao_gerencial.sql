CREATE TABLE limites_autorizacao_gerencial (
 empresa_id BIGINT NOT NULL REFERENCES empresas(id),
 usuario_chave BIGINT NOT NULL CHECK (usuario_chave >= 0),
 inicio TIMESTAMPTZ NOT NULL,
 tentativas INTEGER NOT NULL CHECK (tentativas > 0),
 PRIMARY KEY (empresa_id, usuario_chave)
);
