package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.dto.FiltroAuditoria;
import br.com.pizzariapdv.dto.HistoricoAuditoria;
import br.com.pizzariapdv.dto.HistoricoAuditoria.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;
import org.springframework.jdbc.core.DataClassRowMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class HistoricoAuditoriaRepository {
    private final JdbcTemplate jdbc;
    public HistoricoAuditoriaRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    private record Fonte(String sql, String data, String pessoas, String campo, String pesquisa, Class<?> dto) {}
    private record Totais(long total, BigDecimal cancelado, BigDecimal estornado, ResumoFinanceiro financeiro) {}

    private static final Map<String,Fonte> FONTES = Map.of(
        "financeiro", new Fonte("""
            SELECT a.ordem, a.criado_em, a.operacao, a.usuario_id, u.nome AS operador,
                   a.turno_id, a.pedido_id, a.valor, a.descricao, a.anterior, a.atual,
                   a.pagamento_id, a.forma
            FROM historico_financeiro_pdv a
            LEFT JOIN usuarios u ON u.id=a.usuario_id AND u.empresa_id=a.empresa_id
            WHERE a.empresa_id = ?
            """, "criado_em", "operador, '#'||usuario_id", "operacao",
            "ordem, '#'||pedido_id, '#'||turno_id, descricao, forma, valor", Financeiro.class),
        "cancelamentos", new Fonte("""
            SELECT a.id AS ordem, a.pedido_id, a.usuario_id, a.operador, a.modalidade, a.motivo,
                   a.valor_pedido, a.valor_recebido, a.valor_estornado, a.situacao_financeira,
                   a.reservas_liberadas, a.cancelado_em
            FROM auditoria_cancelamentos a WHERE a.empresa_id = ?
            """, "cancelado_em", "operador, '#'||usuario_id", "modalidade",
            "pedido_id, '#'||pedido_id, motivo, situacao_financeira, valor_pedido", Cancelamento.class),
        "permissoes", new Fonte("""
            SELECT a.id AS ordem, a.usuario_id, u.nome AS operador, a.perfil, a.operacao,
                   a.nivel_anterior, a.nivel_novo, a.criado_em
            FROM auditoria_permissoes a
            LEFT JOIN usuarios u ON u.id=a.usuario_id AND u.empresa_id=a.empresa_id
            WHERE a.empresa_id = ?
            """, "criado_em", "operador, '#'||usuario_id", "operacao",
            "perfil, nivel_anterior, nivel_novo", Permissao.class),
        "autorizacoes", new Fonte("""
            SELECT a.id AS ordem, a.solicitante_id, a.autorizador_id, s.nome AS solicitante,
                   g.nome AS autorizador, a.operacao, a.motivo, a.criado_em, a.expira_em, a.utilizado_em,
                   CASE WHEN a.utilizado_em IS NOT NULL THEN 'UTILIZADA'
                        WHEN a.expira_em <= CURRENT_TIMESTAMP THEN 'EXPIRADA'
                        ELSE 'NAO_UTILIZADA' END AS situacao
            FROM autorizacoes_gerenciais a
            LEFT JOIN usuarios s ON s.id=a.solicitante_id AND s.empresa_id=a.empresa_id
            LEFT JOIN usuarios g ON g.id=a.autorizador_id AND g.empresa_id=a.empresa_id
            WHERE a.empresa_id = ?
            """, "criado_em", "solicitante, '#'||solicitante_id, autorizador, '#'||autorizador_id",
            "operacao", "motivo, situacao", Autorizacao.class)
    );

    private static Object limite(LocalDate dia, boolean comFuso) {
        return comFuso ? dia.atStartOfDay(ZoneId.of("America/Sao_Paulo")).toOffsetDateTime()
                       : dia.atStartOfDay();
    }

    private static String normalizar(String termo) {
        return "translate(lower(replace(" + termo + ", '_', ' ')), 'áàâãéêíóôõúç', 'aaaaeeiooouc')";
    }

    private static void pesquisar(StringBuilder sql, List<Object> args, String campos, String valor) {
        if (valor == null || valor.isBlank()) return;
        sql.append(" AND strpos(").append(normalizar("concat_ws(' ', " + campos + ")"))
           .append(", ").append(normalizar("cast(? as text)")).append(") > 0");
        args.add(valor.strip());
    }

    public HistoricoAuditoria<?> consultar(Long empresa, String tipo, int pagina, int tamanho, FiltroAuditoria f) {
        Fonte fonte = FONTES.get(tipo);
        List<Object> args = new ArrayList<>();
        args.add(empresa);
        StringBuilder sql = new StringBuilder(" FROM (").append(fonte.sql()).append(") h WHERE true");
        boolean comFuso = tipo.equals("autorizacoes");
        if (f.inicio() != null) {
            sql.append(" AND ").append(fonte.data()).append(" >= ?");
            args.add(limite(f.inicio(), comFuso));
        }
        if (f.fim() != null) {
            sql.append(" AND ").append(fonte.data()).append(" < ?");
            args.add(limite(f.fim().plusDays(1), comFuso));
        }
        if (f.operacao() != null && !f.operacao().isBlank()) {
            sql.append(" AND ").append(fonte.campo()).append(" = ?");
            args.add(f.operacao().strip().toUpperCase(Locale.ROOT));
        }
        pesquisar(sql, args, fonte.pessoas(), f.operador());
        pesquisar(sql, args, fonte.pessoas()+", "+fonte.campo()+", "+fonte.pesquisa(), f.busca());
        String somas = tipo.equals("cancelamentos")
                ? "coalesce(sum(valor_pedido),0), coalesce(sum(valor_estornado),0)" : "0, 0";
        boolean financeiro = tipo.equals("financeiro");
        if (financeiro) somas = """
            0, coalesce(sum(valor) filter (where operacao in ('ESTORNO_TOTAL','ESTORNO_PARCIAL','ESTORNO_LEGADO')),0),
            coalesce(sum(valor) filter (where operacao='SANGRIA'),0),
            coalesce(sum(valor) filter (where operacao='SUPRIMENTO'),0),
            coalesce(sum(valor) filter (where operacao='DESCONTO'),0),
            coalesce(sum(valor) filter (where operacao='REDUCAO_DESCONTO'),0)
            """;
        Totais t = jdbc.queryForObject("SELECT count(*), "+somas+sql,
                (rs,n) -> new Totais(rs.getLong(1),rs.getBigDecimal(2),rs.getBigDecimal(3),
                        financeiro ? new ResumoFinanceiro(rs.getBigDecimal(4),rs.getBigDecimal(5),
                                rs.getBigDecimal(6),rs.getBigDecimal(7)) : null),args.toArray());
        long inicio = (long) pagina * tamanho;
        args.add(tamanho);
        args.add(inicio);
        List<?> linhas = jdbc.query("SELECT h.*"+sql+" ORDER BY "+fonte.data()+" DESC, ordem DESC LIMIT ? OFFSET ?",
                new DataClassRowMapper<>(fonte.dto()),args.toArray());
        return new HistoricoAuditoria<>(linhas,pagina,tamanho,inicio+tamanho<t.total(),
                t.total(), t.cancelado(), t.estornado(), t.financeiro());
    }
}
