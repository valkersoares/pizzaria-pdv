package br.com.pizzariapdv.dto;

import java.math.BigDecimal;

/** Projecao interna para consultas de leitura. */
public record ProdutoVendidoConsulta(Long produtoId, Long quantidade, BigDecimal valor) {}
