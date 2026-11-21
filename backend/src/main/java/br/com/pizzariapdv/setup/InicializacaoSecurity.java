package br.com.pizzariapdv.setup;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
public class InicializacaoSecurity {

    @Bean
    @Order(1)
    public SecurityFilterChain setupFilterChain(HttpSecurity http) throws Exception {
        http
            .securityMatcher("/api/setup/**")
            .csrf(csrf -> csrf.disable())
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(HttpMethod.GET, "/api/setup/status").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/setup/iniciar").permitAll()
                .anyRequest().permitAll()
            );
        return http.build();
    }
}

