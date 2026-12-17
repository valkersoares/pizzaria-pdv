package br.com.pizzariapdv.dto;

import java.time.LocalDateTime;

public record ClienteResponse(Long id, Long empresaId, String nome, String telefone,
                              String endereco, String complemento, String bairro,
                              LocalDateTime criadoEm) {}
