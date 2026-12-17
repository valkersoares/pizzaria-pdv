package br.com.pizzariapdv.mapper;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.LinkedHashMap;
import java.util.Map;

public final class DashboardMapper {
    private DashboardMapper() {}

    public static Map<String, Object> produto(Long id, String nome, long quantidade, BigDecimal valor) {
        Map<String, Object> linha = new LinkedHashMap<>();
        linha.put("produtoId", id);
        linha.put("produtoNome", nome);
        linha.put("quantidadeVendida", quantidade);
        linha.put("valorTotal", valor.setScale(2, RoundingMode.HALF_UP));
        return linha;
    }
}
