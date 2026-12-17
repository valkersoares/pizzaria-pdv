package br.com.pizzariapdv.dto;
import br.com.pizzariapdv.model.*;
public record PermissaoPerfilResponse(String perfil, OperacaoPermissao operacao, NivelPermissao nivel) {}
