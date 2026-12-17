package br.com.pizzariapdv.dto;

import java.math.BigDecimal;

public record TamanhoRequest(
            String nome,
            String descricao,
            BigDecimal diametroCm,
            Integer fatias,
            Integer maxSabores,
            BigDecimal multiplicador,
            Integer ordemExibicao,
            Boolean ativo
) {}
