package br.com.pizzariapdv.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.web.filter.OncePerRequestFilter;

final class FiltroSessaoAtiva extends OncePerRequestFilter {
    private final UsuarioDetailsService usuarios;
    private final SecurityContextLogoutHandler logout = new SecurityContextLogoutHandler();

    FiltroSessaoAtiva(UsuarioDetailsService usuarios) {
        this.usuarios = usuarios;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String caminho = request.getServletPath();
        return !caminho.startsWith("/api/") ||
                ("GET".equals(request.getMethod()) && ("/api/health".equals(caminho)
                        || "/api/health/ready".equals(caminho))) ||
                ("POST".equals(request.getMethod()) && "/api/login".equals(caminho));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
            FilterChain chain) throws ServletException, IOException {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated() && auth.getPrincipal() instanceof UsuarioPrincipal p
                && !valida(auth, p)) {
            logout.logout(request, response, auth);
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            response.setContentType("application/json;charset=UTF-8");
            response.getWriter().write("{\"erro\":\"Acesso alterado ou desativado. Entre novamente.\"}");
            return;
        }
        chain.doFilter(request, response);
    }

    private boolean valida(Authentication auth, UsuarioPrincipal p) {
        if (auth.getAuthorities().size() != 1) return false;
        String papel = auth.getAuthorities().iterator().next().getAuthority();
        return papel != null && papel.startsWith("ROLE_")
                && usuarios.acessoAtivo(p.getUsuarioId(), p.getEmpresaId(),
                        papel.substring(5), p.getUsername());
    }
}
