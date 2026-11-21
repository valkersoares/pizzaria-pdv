package br.com.pizzariapdv.security;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private final UsuarioDetailsService usuarioDetailsService;

    public SecurityConfig(UsuarioDetailsService usuarioDetailsService) {
        this.usuarioDetailsService = usuarioDetailsService;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .csrf(csrf -> csrf.disable())
            .cors(Customizer.withDefaults())
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                // ------------------------------------------------------------------
                // TELA DO SISTEMA (React embutido)
                // O navegador precisa baixar o HTML, o CSS e o JavaScript sem login.
                // Sem estas linhas, o navegador pede senha antes de mostrar a tela.
                // Os DADOS continuam protegidos: quem carrega a tela ainda precisa
                // fazer login para a API responder.
                // ------------------------------------------------------------------
                .requestMatchers("/", "/index.html", "/favicon.svg", "/icons.svg",
                        "/assets/**", "/*.js", "/*.css", "/*.png", "/*.svg", "/*.ico")
                        .permitAll()

                // Qualquer rota do sistema que NAO seja /api e pagina do React
                .requestMatchers("/pdv", "/mesas", "/produtos", "/caixa",
                        "/relatorios", "/impressora", "/login", "/configuracao")
                        .permitAll()

                // ------------------------------------------------------------------
                // API
                // ------------------------------------------------------------------
                .requestMatchers("/api/health", "/api/login", "/api/setup/**", "/api/publico/**").permitAll()

                // Cardapio: leitura para todos os perfis logados
                .requestMatchers(HttpMethod.GET,
                        "/api/categorias/**", "/api/produtos/**", "/api/sabores/**",
                        "/api/tamanhos/**", "/api/adicionais/**").hasAnyRole(
                                "ADMIN", "GERENTE", "ATENDENTE", "COZINHA")

                // Operacao do salao e do balcao
                .requestMatchers("/api/pedidos/**", "/api/pagamentos/**",
                        "/api/mesas/**", "/api/clientes/**", "/api/impressora/**")
                        .hasAnyRole("ADMIN", "GERENTE", "ATENDENTE")

                // Cozinha acompanha os pedidos (leitura) e muda o status
                .requestMatchers(HttpMethod.GET, "/api/pedidos/**")
                        .hasAnyRole("ADMIN", "GERENTE", "ATENDENTE", "COZINHA")
                .requestMatchers(HttpMethod.PATCH, "/api/pedidos/*/status")
                        .hasAnyRole("ADMIN", "GERENTE", "ATENDENTE", "COZINHA")

                // Caixa e relatorios
                .requestMatchers("/api/caixa/**", "/api/relatorios/**")
                        .hasAnyRole("ADMIN", "GERENTE", "ATENDENTE")

                // Empresas e entregadores: ADMIN e GERENTE
                .requestMatchers("/api/empresas/**", "/api/entregadores/**")
                        .hasAnyRole("ADMIN", "GERENTE")

                // Qualquer outra rota da API exige ADMIN ou GERENTE
                .anyRequest().hasAnyRole("ADMIN", "GERENTE")
            )
            .httpBasic(Customizer.withDefaults());

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOriginPatterns(List.of("*"));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
