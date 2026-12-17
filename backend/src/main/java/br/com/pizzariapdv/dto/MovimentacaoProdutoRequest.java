package br.com.pizzariapdv.dto;

import java.math.BigDecimal;

public record MovimentacaoProdutoRequest(BigDecimal quantidade, String motivo) {}
