package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.dto.RelatorioPeriodo.*;
import org.springframework.jdbc.core.DataClassRowMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import java.time.LocalDate;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

@Repository
public class RelatorioPeriodoRepository {
    private final JdbcTemplate jdbc;
    public RelatorioPeriodoRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    private static final String VALORES = """
        coalesce(sum(case when g.valor>0 then g.valor else 0 end),0) as bruto,
        coalesce(sum(case when g.valor<0 then -g.valor else 0 end),0) as estornos,
        coalesce(sum(g.valor),0) as liquido
        """;
    private static final String PAGAMENTOS = """
        from pagamentos g join pedidos p on p.id=g.pedido_id and p.empresa_id=g.empresa_id
        where g.empresa_id=? and g.pago_em>=? and g.pago_em<?
        """;
    private static final String FINALIZADOS = """
        where p.empresa_id=? and p.status='FINALIZADO' and p.finalizado_em>=? and p.finalizado_em<?
        """;

    public Periodo consultar(Long empresa, LocalDate inicio, LocalDate fim, boolean incluirDetalhes) {
        Object[] args = {empresa, inicio.atStartOfDay(), fim.plusDays(1).atStartOfDay()};
        Caixa caixa = jdbc.queryForObject("select " + VALORES + """
            ,coalesce(sum(case when g.valor>0 then g.troco else 0 end),0) as troco,
            count(*) as registros, count(distinct case when g.valor<0 then g.pedido_id end) as estornados
            """ + PAGAMENTOS, new DataClassRowMapper<>(Caixa.class), args);
        List<Grupo> formas = grupos("g.forma",args);
        List<Grupo> modalidades = grupos("p.tipo",args);
        // Agrupar itens por pedido antes de somar evita multiplicar o total de uma venda.
        Vendas vendas = jdbc.queryForObject("""
            select count(*) as quantidade, coalesce(sum(v.total),0) as valor,
                   coalesce(sum(v.desconto),0) as descontos from (
              select p.id,p.total,coalesce(p.desconto,0)+coalesce(sum(i.desconto_valor),0) as desconto
              from pedidos p left join itens_pedido i on i.pedido_id=p.id
            """ + FINALIZADOS + " group by p.id,p.total,p.desconto) v",
            (rs,n) -> {
                long qtd = rs.getLong("quantidade");
                BigDecimal valor = rs.getBigDecimal("valor");
                return new Vendas(qtd,valor,rs.getBigDecimal("descontos"),qtd==0 ? BigDecimal.ZERO :
                        valor.divide(BigDecimal.valueOf(qtd),2,RoundingMode.HALF_UP));
            },args);
        Cancelamentos cancelamentos = jdbc.queryForObject("""
            select count(*) as quantidade, coalesce(sum(valor_pedido),0) as valor
            from auditoria_cancelamentos where empresa_id=? and cancelado_em>=? and cancelado_em<?
            """,new DataClassRowMapper<>(Cancelamentos.class),args);
        Movimentos movimentos = jdbc.queryForObject("""
            select count(*) as quantidade,
              coalesce(sum(case when tipo='SUPRIMENTO' then valor else 0 end),0) as suprimentos,
              coalesce(sum(case when tipo='SANGRIA' then valor else 0 end),0) as sangrias
            from movimentacoes_caixa where empresa_id=? and criado_em>=? and criado_em<?
            """,new DataClassRowMapper<>(Movimentos.class),args);
        List<Produto> produtos = incluirDetalhes ? jdbc.query("""
            select i.produto_id as id, pr.nome, sum(i.quantidade) as quantidade, coalesce(sum(i.total),0) as valor
            from pedidos p join itens_pedido i on i.pedido_id=p.id
            left join produtos pr on pr.empresa_id=p.empresa_id and pr.id=i.produto_id
            """ + FINALIZADOS + """
            and i.produto_id is not null and i.quantidade>0
            group by i.produto_id,pr.nome order by quantidade desc,i.produto_id
            """,new DataClassRowMapper<>(Produto.class),args) : List.of();
        // Cada pedido conta uma vez, independentemente dos itens e das formas de pagamento.
        List<Faixa> faixas = incluirDetalhes ? jdbc.query("""
            select to_char(p.finalizado_em, 'YYYY-MM-DD') as dia,
                   cast(extract(hour from p.finalizado_em) as integer) as hora,
                   count(*) as quantidade, coalesce(sum(p.total),0) as valor
            from pedidos p
            """ + FINALIZADOS + " group by 1,2 order by 1,2",
            new DataClassRowMapper<>(Faixa.class),args) : List.of();
        return new Periodo(inicio,fim,caixa,vendas,cancelamentos,movimentos,formas,modalidades,produtos,faixas);
    }

    private List<Grupo> grupos(String coluna, Object[] args) {
        String nome = "coalesce(nullif(upper(trim("+coluna+")),''),'OUTRO')";
        return jdbc.query("select "+nome+" as nome, "+VALORES+PAGAMENTOS+" group by 1 order by 1",
                new DataClassRowMapper<>(Grupo.class),args);
    }
}
