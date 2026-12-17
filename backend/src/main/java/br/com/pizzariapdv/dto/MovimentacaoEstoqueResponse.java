package br.com.pizzariapdv.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record MovimentacaoEstoqueResponse(
        Long id,
        Long empresaId,
        Long produtoId,
        String tipo,
        BigDecimal quantidade,
        BigDecimal saldoAntes,
        BigDecimal saldoDepois,
        String motivo,
        Long pedidoId,
        LocalDateTime criadoEm) {}
