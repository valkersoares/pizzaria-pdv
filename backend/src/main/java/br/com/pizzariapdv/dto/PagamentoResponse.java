package br.com.pizzariapdv.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PagamentoResponse(
        Long id,
        Long empresaId,
        Long usuarioId,
        Long turnoCaixaId,
        String forma,
        BigDecimal valor,
        BigDecimal troco,
        LocalDateTime pagoEm,
        Long pagamentoOriginalId,
        String motivoEstorno,
        String chaveIdempotencia,
        Integer sequenciaOperacao) {}
