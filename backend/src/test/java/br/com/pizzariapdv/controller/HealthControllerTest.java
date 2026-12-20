package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.service.ProntidaoService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class HealthControllerTest {
    private ProntidaoService prontidao;
    private MockMvc mvc;

    @BeforeEach void preparar() {
        prontidao = mock(ProntidaoService.class);
        mvc = MockMvcBuilders.standaloneSetup(new HealthController(prontidao)).build();
    }

    @Test void livenessPreservaContratoSemConsultarBanco() throws Exception {
        mvc.perform(get("/api/health")).andExpect(status().isOk())
                .andExpect(jsonPath("$.sistema").value("PIZZARIA PDV PRO"))
                .andExpect(jsonPath("$.status").value("online"));
        verifyNoInteractions(prontidao);
    }

    @Test void readinessDisponivelSemCache() throws Exception {
        when(prontidao.bancoDisponivel()).thenReturn(true);
        mvc.perform(get("/api/health/ready")).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(content().json("{\"status\":\"pronto\"}", true));
    }

    @Test void readinessIndisponivelSemDetalhesInternos() throws Exception {
        when(prontidao.bancoDisponivel()).thenReturn(false);
        mvc.perform(get("/api/health/ready")).andExpect(status().isServiceUnavailable())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(content().json("{\"status\":\"indisponivel\"}", true));
    }
}
