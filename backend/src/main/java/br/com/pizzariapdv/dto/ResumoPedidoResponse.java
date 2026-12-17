package br.com.pizzariapdv.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record ResumoPedidoResponse(Long id, String tipo, String status, Long mesaId,
        String clienteNome, BigDecimal total, LocalDateTime criadoEm, LocalDateTime finalizadoEm,
        LocalDateTime entregueEm, boolean entregue, List<String> formas, int itens) {}
