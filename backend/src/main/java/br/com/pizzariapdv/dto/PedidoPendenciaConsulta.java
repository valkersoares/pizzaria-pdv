package br.com.pizzariapdv.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Projecao interna: uma linha por pedido, inclusive sem pagamentos. */
public record PedidoPendenciaConsulta(Long id, String tipo, String status,
        String clienteNome, Long mesaId, LocalDateTime criadoEm, BigDecimal total,
        BigDecimal pago, Long registrosFinanceiros) {}
