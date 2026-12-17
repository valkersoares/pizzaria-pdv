package br.com.pizzariapdv.dto;

import java.math.BigDecimal;

public record AdicionalRequest(
            String nome,
            String descricao,
            String tipo,
            BigDecimal preco,
            Integer quantidadeMaxima,
            Integer ordemExibicao,
            Boolean ativo
    ) {}
