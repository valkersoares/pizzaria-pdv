package br.com.pizzariapdv.setup;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfTokenRepository;

@Configuration
public class InicializacaoSecurity {

    @Bean
    @Order(1)
    public SecurityFilterChain setupFilterChain(
            HttpSecurity http,
            CsrfTokenRepository csrfTokenRepository,
            SecurityContextRepository securityContextRepository)
            throws Exception {

        http

            // Cadeia exclusiva da configuracao inicial
            .securityMatcher("/api/setup/**")

            // Compartilha a protecao CSRF do sistema
            .csrf(csrf -> csrf
                .csrfTokenRepository(csrfTokenRepository)
            )

            // Compartilha o contexto de seguranca
            .securityContext(context -> context
                .securityContextRepository(
                    securityContextRepository
                )
                .requireExplicitSave(true)
            )

            // Permite sessao quando necessario
            .sessionManagement(session -> session
                .sessionCreationPolicy(
                    SessionCreationPolicy.IF_REQUIRED
                )
            )

            // Desabilita mecanismos antigos
            .httpBasic(basic -> basic.disable())
            .formLogin(form -> form.disable())
            .rememberMe(remember -> remember.disable())
            .requestCache(cache -> cache.disable())
            .logout(logout -> logout.disable())

            // Regras da configuracao inicial
            .authorizeHttpRequests(auth -> auth

                .requestMatchers(
                    HttpMethod.GET,
                    "/api/setup/status"
                ).permitAll()

                .requestMatchers(
                    HttpMethod.POST,
                    "/api/setup/iniciar"
                ).permitAll()

                // Bloqueia endpoints nao autorizados
                .anyRequest().denyAll()
            );

        return http.build();
    }
}