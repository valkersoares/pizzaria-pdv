package br.com.pizzariapdv.mapper;

import br.com.pizzariapdv.model.Produto;
import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.Map;

public final class EstoqueMapper {
    private EstoqueMapper() {}

    public static Map<String, Object> disponibilidade(
            Produto produto, BigDecimal estoqueFisico, BigDecimal reservado) {
        BigDecimal disponivel =
                estoqueFisico.subtract(reservado);

        Map<String, Object> resultado =
                new LinkedHashMap<>();

        resultado.put("produtoId", produto.getId());
        resultado.put("produtoNome", produto.getNome());
        resultado.put(
                "controlaEstoque",
                Boolean.TRUE.equals(produto.getControlaEstoque())
        );
        resultado.put("estoqueFisico", estoqueFisico);
        resultado.put("estoqueReservado", reservado);
        resultado.put("estoqueDisponivel", disponivel);
        resultado.put("saldoInconsistente", disponivel.signum() < 0);

        return resultado;
    }

    public static Map<String, Object> movimentacao(
            Produto produto,
            String tipo,
            BigDecimal quantidade,
            BigDecimal saldoAntes,
            BigDecimal saldoDepois, BigDecimal minimo) {
        Map<String, Object> resultado =
                new LinkedHashMap<>();
        resultado.put("produtoId", produto.getId());
        resultado.put("produtoNome", produto.getNome());
        resultado.put("tipo", tipo);
        resultado.put("quantidade", quantidade);
        resultado.put("saldoAntes", saldoAntes);
        resultado.put("saldoDepois", saldoDepois);
        resultado.put("estoqueBaixo", saldoDepois.compareTo(minimo) <= 0);
        return resultado;
    }
}
