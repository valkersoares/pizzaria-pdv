package br.com.pizzariapdv.dto;
public record UsuarioRequest(String nome, String email, String perfil, String senha, Boolean ativo) {}
