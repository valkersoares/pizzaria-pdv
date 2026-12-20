package br.com.pizzariapdv.config;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.mock.env.MockEnvironment;

import static org.junit.jupiter.api.Assertions.*;

class SegurancaProducaoConfigTest {
    private MockEnvironment ambiente() {
        return new MockEnvironment()
                .withProperty("spring.datasource.url", "jdbc:postgresql://localhost/pdv_homologacao")
                .withProperty("spring.datasource.username", "pdv_app")
                .withProperty("spring.datasource.password", "somente-teste")
                .withProperty("spring.jpa.hibernate.ddl-auto", "validate")
                .withProperty("spring.jpa.open-in-view", "false")
                .withProperty("spring.flyway.enabled", "false")
                .withProperty("spring.flyway.clean-disabled", "true")
                .withProperty("server.address", "127.0.0.1")
                .withProperty("server.servlet.session.cookie.secure", "true")
                .withProperty("server.servlet.session.cookie.http-only", "true")
                .withProperty("server.servlet.session.cookie.same-site", "lax")
                .withProperty("server.servlet.session.tracking-modes", "cookie")
                .withProperty("pdv.setup.habilitado", "false")
                .withProperty("server.error.include-message", "never")
                .withProperty("server.error.include-stacktrace", "never")
                .withProperty("server.error.include-binding-errors", "never")
                .withProperty("server.error.include-exception", "false");
    }

    @Test void aceitaConfiguracaoRestrita() {
        assertDoesNotThrow(() -> SegurancaProducaoConfig.validar(ambiente()));
    }

    @ParameterizedTest
    @CsvSource({
        "spring.datasource.username,postgres",
        "spring.datasource.password,''",
        "spring.jpa.hibernate.ddl-auto,update",
        "spring.jpa.open-in-view,true",
        "spring.flyway.enabled,true",
        "spring.flyway.clean-disabled,false",
        "server.address,0.0.0.0",
        "server.servlet.session.cookie.secure,false",
        "server.servlet.session.cookie.http-only,false",
        "server.servlet.session.cookie.same-site,none",
        "server.servlet.session.tracking-modes,url",
        "pdv.setup.habilitado,true",
        "server.error.include-message,always",
        "server.error.include-stacktrace,always"
    })
    void rejeitaConfiguracaoInsegura(String chave, String valor) {
        var ambiente = ambiente().withProperty(chave, valor);
        var erro = assertThrows(IllegalStateException.class, () -> SegurancaProducaoConfig.validar(ambiente));
        assertEquals("Configuracao de producao invalida: " + chave, erro.getMessage());
    }
}
