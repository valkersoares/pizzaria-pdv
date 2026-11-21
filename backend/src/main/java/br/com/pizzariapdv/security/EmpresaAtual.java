package br.com.pizzariapdv.security;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

@Component
public class EmpresaAtual {

    /** Devolve o id da empresa do usuario logado, ou null se nao houver login. */
    public Long id() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) {
            return null;
        }
        Object principal = auth.getPrincipal();
        if (principal instanceof UsuarioPrincipal) {
            return ((UsuarioPrincipal) principal).getEmpresaId();
        }
        return null;
    }

    /** Devolve o id do usuario logado, ou null. */
    public Long usuarioId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) {
            return null;
        }
        Object principal = auth.getPrincipal();
        if (principal instanceof UsuarioPrincipal) {
            return ((UsuarioPrincipal) principal).getUsuarioId();
        }
        return null;
    }

    /** Igual ao id(), mas estoura erro se nao houver empresa. */
    public Long idObrigatorio() {
        Long id = id();
        if (id == null) {
            throw new IllegalStateException("Usuario sem empresa definida. Faca login novamente.");
        }
        return id;
    }
}
