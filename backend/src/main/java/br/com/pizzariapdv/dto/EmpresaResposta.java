package br.com.pizzariapdv.dto;

import java.time.LocalDateTime;

public record EmpresaResposta(Long id, String nome, String cnpj, String telefone,
        String endereco, Boolean ativo, LocalDateTime criadoEm, GestaoEmpresa.Operacao operacao) {}
