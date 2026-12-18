package br.com.pizzariapdv.dto;

import java.math.BigDecimal;

/** Projecao interna para consultas de leitura. */
public record PedidoSaldoConsulta(String tipo, Long mesaId, BigDecimal total, BigDecimal pago) {}
