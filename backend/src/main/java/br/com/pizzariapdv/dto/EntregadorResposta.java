package br.com.pizzariapdv.dto;

import java.time.LocalDateTime;

public record EntregadorResposta(Long id, Long empresaId, String nome, String telefone,
        String veiculo, Boolean ativo, LocalDateTime criadoEm) {}
