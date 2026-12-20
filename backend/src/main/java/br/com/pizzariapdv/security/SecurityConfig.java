package br.com.pizzariapdv.security;

import org.springframework.context.annotation.Bean;

import org.springframework.context.annotation.Configuration;

import org.springframework.http.HttpMethod;

import org.springframework.http.HttpStatus;

import org.springframework.security.authentication.AuthenticationManager;

import org.springframework.security.authentication.ProviderManager;

import org.springframework.security.authentication.dao.DaoAuthenticationProvider;

import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;

import org.springframework.security.config.annotation.web.builders.HttpSecurity;

import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;

import org.springframework.security.config.http.SessionCreationPolicy;

import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import org.springframework.security.crypto.password.PasswordEncoder;

import org.springframework.security.web.SecurityFilterChain;

import org.springframework.security.web.authentication.HttpStatusEntryPoint;

import org.springframework.security.web.authentication.session.ChangeSessionIdAuthenticationStrategy;

import org.springframework.security.web.authentication.session.CompositeSessionAuthenticationStrategy;

import org.springframework.security.web.authentication.session.SessionAuthenticationStrategy;

import org.springframework.security.web.context.HttpSessionSecurityContextRepository;

import org.springframework.security.web.context.SecurityContextRepository;

import org.springframework.security.web.csrf.CsrfAuthenticationStrategy;

import org.springframework.security.web.csrf.CsrfTokenRepository;

import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;

import java.util.List;

// =====================================================

// PIZZARIA PDV PRO

// CONFIGURACAO CENTRAL DE SEGURANCA

// =====================================================

@Configuration

@EnableWebSecurity

@EnableMethodSecurity

public class SecurityConfig {

    private final UsuarioDetailsService usuarioDetailsService;

    // =====================================================

    // PERFIS DE ACESSO

    // =====================================================

    private static final String ADMIN = "ADMIN";

    private static final String[] GESTAO = {

        "ADMIN",

        "GERENTE"

    };

    private static final String[] OPERACAO = {

        "ADMIN",

        "GERENTE",

        "ATENDENTE"

    };

    private static final String[] CARDAPIO = {

        "ADMIN",

        "GERENTE",

        "ATENDENTE",

        "COZINHA"

    };

    // =====================================================

    // CONSTRUTOR

    // =====================================================

    public SecurityConfig(

            UsuarioDetailsService usuarioDetailsService) {

        this.usuarioDetailsService = usuarioDetailsService;

    }

    // =====================================================

    // CRIPTOGRAFIA DE SENHAS

    // =====================================================

    @Bean

    public PasswordEncoder passwordEncoder() {

        return new BCryptPasswordEncoder();

    }

    // =====================================================

    // GERENCIADOR DE AUTENTICACAO

    // =====================================================

    @Bean

    public AuthenticationManager authenticationManager(

            PasswordEncoder passwordEncoder) {

        DaoAuthenticationProvider provider =

                new DaoAuthenticationProvider(

                        usuarioDetailsService

                );

        provider.setPasswordEncoder(passwordEncoder);

        return new ProviderManager(provider);

    }

    // =====================================================

    // CONTEXTO DE SEGURANCA

    // =====================================================

    @Bean

    public SecurityContextRepository securityContextRepository() {

        return new HttpSessionSecurityContextRepository();

    }

    // =====================================================

    // PROTECAO CSRF

    // =====================================================

    @Bean

    public CsrfTokenRepository csrfTokenRepository() {

        return new HttpSessionCsrfTokenRepository();

    }

    // =====================================================

    // GERENCIAMENTO DE SESSAO

    // =====================================================

    @Bean

    public SessionAuthenticationStrategy sessionAuthenticationStrategy(

            CsrfTokenRepository csrfTokenRepository) {

        return new CompositeSessionAuthenticationStrategy(

            List.of(

                new ChangeSessionIdAuthenticationStrategy(),

                new CsrfAuthenticationStrategy(

                        csrfTokenRepository

                )

            )

        );

    }

    // =====================================================

    // CONFIGURACAO PRINCIPAL

    // =====================================================

    @Bean

    public SecurityFilterChain filterChain(

            HttpSecurity http,

            AuthenticationManager authenticationManager,

            SecurityContextRepository securityContextRepository,

            CsrfTokenRepository csrfTokenRepository,

            SessionAuthenticationStrategy sessionAuthenticationStrategy

    ) throws Exception {

        http

            // =============================================

            // AUTENTICACAO

            // =============================================

            .authenticationManager(authenticationManager)

            // =============================================

            // PROTECAO CSRF

            // =============================================

            .csrf(csrf -> csrf

                .csrfTokenRepository(

                    csrfTokenRepository

                )

            )

            // =============================================

            // CONTEXTO DE SEGURANCA

            // =============================================

            .securityContext(context -> context

                .securityContextRepository(

                    securityContextRepository

                )

                .requireExplicitSave(true)

            )

            // =============================================

            // GERENCIAMENTO DE SESSAO

            // =============================================

            .sessionManagement(session -> session

                .sessionCreationPolicy(

                    SessionCreationPolicy.IF_REQUIRED

                )

                .sessionAuthenticationStrategy(

                    sessionAuthenticationStrategy

                )

            )

            // =============================================

            // DESABILITA AUTENTICACAO LEGADA

            // =============================================

            .httpBasic(basic -> basic.disable())

            .formLogin(form -> form.disable())

            .rememberMe(remember -> remember.disable())

            .requestCache(cache -> cache.disable())

            // =============================================

            // TRATAMENTO DE ERROS DE SEGURANCA

            // =============================================

            .exceptionHandling(exceptions -> exceptions

                .authenticationEntryPoint(

                    new HttpStatusEntryPoint(

                        HttpStatus.UNAUTHORIZED

                    )

                )

                .accessDeniedHandler(

                    (request, response, exception) -> {

                        response.setStatus(403);

                        response.setContentType(

                            "application/json;charset=UTF-8"

                        );

                        response.getWriter().write(

                            "{\"erro\":\"Acesso negado. "

                            + "Seu perfil não possui autorização "

                            + "para esta operação.\"}"

                        );

                    }

                )

            )

            // =============================================

            // REGRAS DE AUTORIZACAO

            // =============================================

            .authorizeHttpRequests(auth -> auth

                // Consulta das próprias permissões: todos os perfis autenticados.
                .requestMatchers(HttpMethod.GET, "/api/permissoes/minhas").authenticated()
                .requestMatchers("/api/permissoes", "/api/permissoes/**").hasRole(ADMIN)


                // =========================================

                // ARQUIVOS PUBLICOS DO REACT

                // =========================================

                .requestMatchers(

                    HttpMethod.GET,

                    "/",

                    "/index.html",

                    "/favicon.svg",

                    "/icons.svg",

                    "/assets/**",

                    "/*.js",

                    "/*.css",

                    "/*.png",

                    "/*.svg",

                    "/*.ico"

                ).permitAll()

                // =========================================

                // ROTAS DA INTERFACE REACT

                // =========================================

                .requestMatchers(

                    HttpMethod.GET,

                    "/dashboard",

                    "/pdv",

                    "/mesas",

                    "/produtos",

                    "/categorias",

                    "/estoque",

                    "/empresa",

                    "/caixa",

                    "/relatorios",

                    "/impressora",

                    "/login",

                    "/configuracao",
                    "/usuarios",
                    "/permissoes",
                    "/auditoria"

                ).permitAll()

                // =========================================

                // ENDPOINTS PUBLICOS

                // =========================================

                .requestMatchers(

                    HttpMethod.GET,

                    "/api/health",
                    "/api/health/ready",

                    "/api/csrf",

                    "/api/setup/status",

                    "/api/publico/**"

                ).permitAll()

                .requestMatchers(

                    HttpMethod.POST,

                    "/api/login",

                    "/api/setup/iniciar"

                ).permitAll()

                // =========================================

                // IDENTIFICACAO DA SESSAO

                // =========================================

                .requestMatchers(

                    HttpMethod.GET,

                    "/api/eu",

                    "/api/empresas/atual"

                ).authenticated()

                // =========================================

                // DASHBOARD E RELATORIOS

                // =========================================

                .requestMatchers(

                    "/api/dashboard/**",

                    "/api/relatorios/**"

                ).hasAnyRole(GESTAO)

                // =========================================

                // USUARIOS E EMPRESAS

                // =========================================

                .requestMatchers(

                    "/api/usuarios/**",

                    "/api/empresas/**"

                ).hasRole(ADMIN)

                // =========================================

                // CONTROLE DE ESTOQUE

                // =========================================

                // Consulta operacional de disponibilidade (somente leitura).
                .requestMatchers(
                    HttpMethod.GET,
                    "/api/produtos/estoque/disponibilidade",
                    "/api/produtos/*/estoque/disponibilidade"
                ).hasAnyRole(OPERACAO)

                .requestMatchers(

                    "/api/produtos/estoque/**",

                    "/api/produtos/*/estoque/**",

                    "/api/estoque/**"

                ).hasAnyRole(GESTAO)

                // =========================================

                // ESTORNOS FINANCEIROS

                // =========================================

                .requestMatchers(HttpMethod.POST, "/api/pagamentos/estorno/parcial", "/api/pagamentos/*/estornar").hasAnyRole(OPERACAO)

                .requestMatchers(

                    "/api/pagamentos/estorno",

                    "/api/pagamentos/estorno/parcial",

                    "/api/pagamentos/estorno/**",

                    "/api/pagamentos/*/estornar"

                ).hasAnyRole(GESTAO)

                // =========================================

                // SANGRIA E SUPRIMENTO

                // =========================================

                .requestMatchers(HttpMethod.POST, "/api/caixa/sangria", "/api/caixa/suprimento").hasAnyRole(OPERACAO)

                .requestMatchers(

                    "/api/caixa/sangria",

                    "/api/caixa/suprimento"

                ).hasAnyRole(GESTAO)

                // =========================================

                // LEITURA DO CARDAPIO

                // =========================================

                .requestMatchers(

                    HttpMethod.GET,

                    "/api/categorias/**",

                    "/api/produtos/**",

                    "/api/sabores/**",

                    "/api/tamanhos/**",

                    "/api/adicionais/**",

                    "/api/adicionais-tamanhos",

                    "/api/adicionais-tamanhos/**",
                    "/api/grupos-adicionais",
                    "/api/grupos-adicionais/**",
                    "/api/grupos-adicionais-itens",
                    "/api/grupos-adicionais-itens/**"

                ).hasAnyRole(CARDAPIO)

                // =========================================

                // CADASTRO E ALTERACAO DO CARDAPIO

                // =========================================

                .requestMatchers(

                    "/api/categorias/**",

                    "/api/produtos/**",

                    "/api/sabores/**",

                    "/api/tamanhos/**",

                    "/api/adicionais/**",

                    "/api/adicionais-tamanhos",

                    "/api/adicionais-tamanhos/**",
                    "/api/grupos-adicionais",
                    "/api/grupos-adicionais/**",
                    "/api/grupos-adicionais-itens",
                    "/api/grupos-adicionais-itens/**"

                ).hasAnyRole(GESTAO)

                // =========================================

                // RESUMO OPERACIONAL

                // =========================================

                .requestMatchers(

                    HttpMethod.GET,

                    "/api/resumo/dia",

                    "/api/resumo/fechadas",

                    "/api/resumo/retirada"

                ).hasAnyRole(OPERACAO)

                // =========================================

                // CONSULTA DE MESAS

                // =========================================

                .requestMatchers(

                    HttpMethod.GET,

                    "/api/mesas/**"

                ).hasAnyRole(OPERACAO)

                // =========================================

                // ALTERACAO OPERACIONAL DE STATUS

                // =========================================

                .requestMatchers(

                    HttpMethod.PATCH,

                    "/api/mesas/*/status"

                ).hasAnyRole(OPERACAO)

                // =========================================

                // CADASTRO E EXCLUSAO DE MESAS

                // =========================================

                .requestMatchers(

                    "/api/mesas/**"

                ).hasAnyRole(GESTAO)

                // =========================================

                // CONSULTA DE ENTREGADORES

                // =========================================

                .requestMatchers(

                    HttpMethod.GET,

                    "/api/entregadores/**"

                ).hasAnyRole(OPERACAO)

                // =========================================

                // CADASTRO DE ENTREGADORES

                // =========================================

                .requestMatchers(

                    "/api/entregadores/**"

                ).hasAnyRole(GESTAO)

                // =========================================

                // CONFIGURACAO ADMINISTRATIVA DA IMPRESSORA

                // =========================================

                .requestMatchers(

                    "/api/impressora/config",

                    "/api/impressora/config/**",

                    "/api/impressora/configuracao",

                    "/api/impressora/configuracao/**"

                ).hasRole(ADMIN)

                // =========================================
                // GERENCIAMENTO DA FILA DE IMPRESSAO
                // =========================================

                .requestMatchers(
                    HttpMethod.GET,
                    "/api/impressora/fila",
                    "/api/impressora/fila/**"
                ).hasAnyRole(OPERACAO)

                .requestMatchers(
                    HttpMethod.POST,
                    "/api/impressora/fila/*/reimprimir"
                ).hasAnyRole(OPERACAO)

                .requestMatchers(
                    "/api/impressora/fila",
                    "/api/impressora/fila/**"
                ).hasAnyRole(GESTAO)

                // Cozinha: acesso apenas a comanda, sem dados financeiros.
                .requestMatchers(
                    HttpMethod.GET,
                    "/api/impressora/cozinha/*"
                ).hasAnyRole(CARDAPIO)

                // =========================================

                // IMPRESSAO OPERACIONAL

                // =========================================

                .requestMatchers(

                    "/api/impressora/**"

                ).hasAnyRole(OPERACAO)

                // =========================================

                // OPERACOES FINANCEIRAS DO PDV

                // =========================================

                .requestMatchers(
                    HttpMethod.GET,
                    "/api/pagamentos/pedido/*/resumo"
                ).hasAnyRole(OPERACAO)

                .requestMatchers(
                    HttpMethod.POST,
                    "/api/pagamentos/parcial",
                    "/api/pagamentos/quitacao"
                ).hasAnyRole(OPERACAO)

                // =========================================

                // PEDIDOS E PAGAMENTOS

                // =========================================

                .requestMatchers(

                    "/api/pedidos/**",

                    "/api/pagamentos/**"

                ).hasAnyRole(OPERACAO)

                // =========================================

                // CLIENTES

                // =========================================

                .requestMatchers(
                    HttpMethod.GET,
                    "/api/clientes",
                    "/api/clientes/**"
                ).hasAnyRole(OPERACAO)

                .requestMatchers(
                    HttpMethod.POST,
                    "/api/clientes"
                ).hasAnyRole(OPERACAO)

                .requestMatchers(
                    "/api/clientes",
                    "/api/clientes/**"
                ).hasAnyRole(GESTAO)

                // =========================================

                // OPERACOES DE CAIXA

                // =========================================

                .requestMatchers(

                    "/api/caixa/**"

                ).hasAnyRole(OPERACAO)

                // =========================================

                // DEMAIS OPERACOES

                // =========================================

                .anyRequest().hasAnyRole(GESTAO)

            )

            // =============================================

            // ENCERRAMENTO SEGURO DA SESSAO

            // =============================================

            .logout(logout -> logout

                .logoutUrl("/api/logout")

                .invalidateHttpSession(true)

                .clearAuthentication(true)

                .deleteCookies("JSESSIONID")

                .logoutSuccessHandler(

                    (request, response, authentication) -> {

                        response.setStatus(200);

                        response.setContentType(

                            "application/json;charset=UTF-8"

                        );

                        response.getWriter().write(

                            "{\"mensagem\":\"Sessao encerrada.\"}"

                        );

                    }

                )

            );

        http.addFilterBefore(new FiltroSessaoAtiva(usuarioDetailsService),
                org.springframework.security.web.access.intercept.AuthorizationFilter.class);

        return http.build();

    }

}

// =====================================================

// FIM - CONFIGURACAO CENTRAL DE SEGURANCA

// =====================================================