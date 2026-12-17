package br.com.pizzariapdv.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@JsonIgnoreProperties(ignoreUnknown = true)
public record EmpresaRequest(
        @NotBlank(message = "O nome da empresa e obrigatorio.") @Size(max = 150) String nome,
        @Size(max = 18) String cnpj,
        @Size(max = 20) String telefone,
        String endereco) {}
