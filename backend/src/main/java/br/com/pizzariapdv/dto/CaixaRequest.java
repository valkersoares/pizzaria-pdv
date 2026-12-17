package br.com.pizzariapdv.dto;

import java.math.BigDecimal;

public record CaixaRequest(BigDecimal valor, String descricao) {}
