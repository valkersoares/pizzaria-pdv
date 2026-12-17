package br.com.pizzariapdv.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record AdicionalResponse(Long id, Long empresaId, String nome, String descricao,
        String tipo, BigDecimal preco, Integer quantidadeMaxima, Integer ordemExibicao,
        Boolean ativo, LocalDateTime criadoEm, LocalDateTime atualizadoEm) {}
