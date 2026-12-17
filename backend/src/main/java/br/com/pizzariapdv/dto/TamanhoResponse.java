package br.com.pizzariapdv.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record TamanhoResponse(Long id, Long empresaId, String nome, String descricao,
        BigDecimal diametroCm, Integer fatias, Integer maxSabores, BigDecimal multiplicador,
        Integer ordemExibicao, Boolean ativo, LocalDateTime criadoEm, LocalDateTime atualizadoEm) {}
