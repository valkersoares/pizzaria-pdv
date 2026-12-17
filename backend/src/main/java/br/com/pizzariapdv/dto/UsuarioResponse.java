package br.com.pizzariapdv.dto;
import java.time.LocalDateTime;
public record UsuarioResponse(Long id, Long empresaId, String nome, String email, String perfil, Boolean ativo, LocalDateTime criadoEm) {}
