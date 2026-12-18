package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.dto.SaborRequest;
import jakarta.validation.Valid;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class TratamentoErrosApiTest {
    private MockMvc mvc;
    @BeforeEach void preparar() {
        mvc = MockMvcBuilders.standaloneSetup(new ControllerTeste())
                .setControllerAdvice(new TratamentoErrosApi()).build();
    }
    @RestController
    static class ControllerTeste {
        @GetMapping("/teste/status/{codigo}") public void status(@PathVariable("codigo") int codigo) {
            throw new ResponseStatusException(HttpStatus.valueOf(codigo), codigo == 500 ? "detalhe interno secreto" : "Conflito de teste");
        }
        @GetMapping("/teste/ausente") public void ausente(@RequestParam("id") Long id) {}
        @PostMapping("/teste/validacao") public void validar(@Valid @RequestBody SaborRequest dados) {}
    }
    @Test void preservaStatusEMensagem() throws Exception {
        mvc.perform(get("/teste/status/409")).andExpect(status().isConflict())
                .andExpect(jsonPath("$.erro").value("Conflito de teste")).andExpect(jsonPath("$.status").value(409));
    }
    @Test void ocultaDetalhesInternos() throws Exception {
        mvc.perform(get("/teste/status/500")).andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.erro").value("Nao foi possivel concluir a operacao.")).andExpect(jsonPath("$.status").value(500));
    }
    @Test void validaDto() throws Exception {
        mvc.perform(post("/teste/validacao").contentType("application/json").content("{}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.erro").exists()).andExpect(jsonPath("$.status").value(400));
    }
    @Test void rejeitaJsonMalformado() throws Exception {
        mvc.perform(post("/teste/validacao").contentType("application/json").content("{"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.erro").value("Corpo da requisicao invalido."));
    }
    @Test void rejeitaParametroInvalido() throws Exception {
        mvc.perform(get("/teste/ausente").param("id", "abc")).andExpect(status().isBadRequest()).andExpect(jsonPath("$.status").value(400));
    }
    @Test void rejeitaParametroAusente() throws Exception {
        mvc.perform(get("/teste/ausente")).andExpect(status().isBadRequest()).andExpect(jsonPath("$.status").value(400));
    }
}
