package br.com.pizzariapdv.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record CaixaResponse(Long id, Long empresaId, Long usuarioId, Long turnoCaixaId,
        String tipo, BigDecimal valor, String descricao, LocalDateTime criadoEm) {
    public record Registro(Long id, String tipo, BigDecimal valor, String mensagem) {}
}
