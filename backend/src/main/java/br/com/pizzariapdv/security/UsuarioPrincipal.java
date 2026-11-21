package br.com.pizzariapdv.security;

import org.springframework.security.core.GrantedAuthority;

import java.util.Collection;

public class UsuarioPrincipal extends org.springframework.security.core.userdetails.User {

    private final Long usuarioId;
    private final Long empresaId;
    private final String nome;

    public UsuarioPrincipal(String email,
                            String senha,
                            Collection<? extends GrantedAuthority> permissoes,
                            Long usuarioId,
                            Long empresaId,
                            String nome) {
        super(email, senha, permissoes);
        this.usuarioId = usuarioId;
        this.empresaId = empresaId;
        this.nome = nome;
    }

    public Long getUsuarioId() { return usuarioId; }
    public Long getEmpresaId() { return empresaId; }
    public String getNome() { return nome; }
}
