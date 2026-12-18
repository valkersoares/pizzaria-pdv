-- Historicos dedicados sao de acrescimo; correcoes devem ser novos registros.
-- Nao substitui a separacao de papeis e backups do ambiente de producao.
CREATE FUNCTION public.pdv_bloquear_mutacao_auditoria() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION USING ERRCODE = '55000',
        MESSAGE = 'Historico de auditoria protegido contra alteracao ou exclusao';
END;
$$;

CREATE TRIGGER trg_auditoria_cancelamentos_imutavel
    BEFORE UPDATE OR DELETE ON public.auditoria_cancelamentos
    FOR EACH ROW EXECUTE FUNCTION public.pdv_bloquear_mutacao_auditoria();
CREATE TRIGGER trg_auditoria_cancelamentos_truncate
    BEFORE TRUNCATE ON public.auditoria_cancelamentos
    FOR EACH STATEMENT EXECUTE FUNCTION public.pdv_bloquear_mutacao_auditoria();
CREATE TRIGGER trg_auditoria_permissoes_imutavel
    BEFORE UPDATE OR DELETE ON public.auditoria_permissoes
    FOR EACH ROW EXECUTE FUNCTION public.pdv_bloquear_mutacao_auditoria();
CREATE TRIGGER trg_auditoria_permissoes_truncate
    BEFORE TRUNCATE ON public.auditoria_permissoes
    FOR EACH STATEMENT EXECUTE FUNCTION public.pdv_bloquear_mutacao_auditoria();
CREATE TRIGGER trg_auditoria_descontos_imutavel
    BEFORE UPDATE OR DELETE ON public.auditoria_descontos
    FOR EACH ROW EXECUTE FUNCTION public.pdv_bloquear_mutacao_auditoria();
CREATE TRIGGER trg_auditoria_descontos_truncate
    BEFORE TRUNCATE ON public.auditoria_descontos
    FOR EACH STATEMENT EXECUTE FUNCTION public.pdv_bloquear_mutacao_auditoria();

-- A autorizacao pode ser consumida uma unica vez; demais atributos ficam fixos.
CREATE FUNCTION public.pdv_proteger_autorizacao_gerencial() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION USING ERRCODE = '55000', MESSAGE = 'Autorizacao gerencial protegida';
    END IF;
    IF (to_jsonb(NEW) - 'utilizado_em') IS DISTINCT FROM (to_jsonb(OLD) - 'utilizado_em')
        OR OLD.utilizado_em IS NOT NULL OR NEW.utilizado_em IS NULL
        OR NEW.utilizado_em < OLD.criado_em OR NEW.utilizado_em >= OLD.expira_em THEN
        RAISE EXCEPTION USING ERRCODE = '55000', MESSAGE = 'Alteracao de autorizacao gerencial nao permitida';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER trg_autorizacao_gerencial_protegida
    BEFORE UPDATE OR DELETE ON public.autorizacoes_gerenciais
    FOR EACH ROW EXECUTE FUNCTION public.pdv_proteger_autorizacao_gerencial();
CREATE TRIGGER trg_autorizacao_gerencial_truncate
    BEFORE TRUNCATE ON public.autorizacoes_gerenciais
    FOR EACH STATEMENT EXECUTE FUNCTION public.pdv_bloquear_mutacao_auditoria();

-- Indices alinhados aos filtros de pedidos e paginacao de auditoria.
CREATE INDEX IF NOT EXISTS idx_pdv_pedidos_empresa_status_id
    ON public.pedidos(empresa_id, status, id DESC);
CREATE INDEX IF NOT EXISTS idx_pdv_auditoria_permissoes_empresa_data
    ON public.auditoria_permissoes(empresa_id, criado_em DESC, id DESC);
