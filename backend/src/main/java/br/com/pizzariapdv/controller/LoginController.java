package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.security.UsuarioPrincipal;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.session.SessionAuthenticationStrategy;
import org.springframework.security.web.context.SecurityContextRepository;

import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class LoginController {

    private final AuthenticationManager authenticationManager;
    private final SecurityContextRepository securityContextRepository;
    private final SessionAuthenticationStrategy sessionAuthenticationStrategy;

    public LoginController(
            AuthenticationManager authenticationManager,
            SecurityContextRepository securityContextRepository,
            SessionAuthenticationStrategy sessionAuthenticationStrategy) {

        this.authenticationManager = authenticationManager;
        this.securityContextRepository = securityContextRepository;
        this.sessionAuthenticationStrategy = sessionAuthenticationStrategy;
    }

    /**
     * Autentica o usuario e estabelece uma sessao no servidor.
     */
    @PostMapping("/login")
    public ResponseEntity<?> login(
            @RequestBody Map<String, String> corpo,
            HttpServletRequest request,
            HttpServletResponse response) {

        String email = corpo.get("email");
        String senha = corpo.get("senha");

        // Validacao inicial das credenciais
        if (email == null
                || email.isBlank()
                || senha == null
                || senha.isEmpty()) {

            return ResponseEntity.badRequest().body(
                    Map.of(
                        "erro",
                        "Informe o e-mail e a senha."
                    )
            );
        }

        try {

            // Autenticacao centralizada pelo Spring Security
            Authentication authentication =
                    authenticationManager.authenticate(
                        new UsernamePasswordAuthenticationToken(
                            email.trim(),
                            senha
                        )
                    );

            // Confirma o tipo do usuario autenticado
            if (!(authentication.getPrincipal()
                    instanceof UsuarioPrincipal principal)) {

                return ResponseEntity.status(
                        HttpStatus.UNAUTHORIZED
                ).body(
                    Map.of(
                        "erro",
                        "Nao foi possivel autenticar o usuario."
                    )
                );
            }

            // Protecao contra fixacao de sessao
            // e renovacao da protecao CSRF
            sessionAuthenticationStrategy.onAuthentication(
                    authentication,
                    request,
                    response
            );

            // Cria o contexto de seguranca
            SecurityContext context =
                    SecurityContextHolder.createEmptyContext();

            context.setAuthentication(authentication);

            SecurityContextHolder.setContext(context);

            // Persiste a autenticacao na sessao HTTP
            securityContextRepository.saveContext(
                    context,
                    request,
                    response
            );

            Map<String, Object> dados =
                    dadosUsuario(principal);

            dados.put(
                    "mensagem",
                    "Login realizado com sucesso."
            );

            return ResponseEntity.ok(dados);

        } catch (AuthenticationException e) {

            SecurityContextHolder.clearContext();

            return ResponseEntity.status(
                    HttpStatus.UNAUTHORIZED
            ).body(
                Map.of(
                    "erro",
                    "E-mail ou senha invalidos."
                )
            );
        }
    }

    /**
     * Retorna os dados do usuario da sessao autenticada.
     */
    @GetMapping("/eu")
    public ResponseEntity<?> quemSouEu(
            Authentication authentication) {

        if (authentication == null
                || !authentication.isAuthenticated()
                || !(authentication.getPrincipal()
                    instanceof UsuarioPrincipal principal)) {

            return ResponseEntity.status(
                    HttpStatus.UNAUTHORIZED
            ).body(
                Map.of(
                    "erro",
                    "Nao autenticado."
                )
            );
        }

        return ResponseEntity.ok(
                dadosUsuario(principal)
        );
    }

    /**
     * Organiza os dados publicos do usuario autenticado.
     * Nenhuma senha ou hash e retornado ao frontend.
     */
    private Map<String, Object> dadosUsuario(
            UsuarioPrincipal principal) {

        List<String> permissoes =
                principal.getAuthorities()
                    .stream()
                    .map(GrantedAuthority::getAuthority)
                    .toList();

        String perfil = permissoes.stream()
                .filter(p -> p.startsWith("ROLE_"))
                .map(p -> p.substring(5))
                .findFirst()
                .orElse("");

        Map<String, Object> dados =
                new LinkedHashMap<>();

        dados.put("id", principal.getUsuarioId());
        dados.put("nome", principal.getNome());
        dados.put("email", principal.getUsername());
        dados.put("usuario", principal.getUsername());
        dados.put("perfil", perfil);
        dados.put("empresaId", principal.getEmpresaId());
        dados.put("permissoes", permissoes);

        return dados;
    }
}