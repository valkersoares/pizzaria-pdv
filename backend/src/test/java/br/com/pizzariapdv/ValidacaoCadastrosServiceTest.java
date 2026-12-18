package br.com.pizzariapdv;

import br.com.pizzariapdv.dto.*;
import br.com.pizzariapdv.repository.*;
import br.com.pizzariapdv.security.EmpresaAtual;
import br.com.pizzariapdv.service.*;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ValidacaoCadastrosServiceTest {
    private final EmpresaAtual empresa = mock(EmpresaAtual.class);
    private void invalido(Runnable acao) {
        assertEquals(400, assertThrows(ResponseStatusException.class, acao::run).getStatusCode().value());
    }
    @Test void categoriaSemNome() {
        var repo = mock(CategoriaRepository.class);
        invalido(() -> new CategoriaService(repo, empresa).criar(new CategoriaRequest(" ", null, null, null)));
        verifyNoInteractions(repo);
    }
    @Test void categoriaNomeLongo() {
        var repo = mock(CategoriaRepository.class);
        invalido(() -> new CategoriaService(repo, empresa).criar(new CategoriaRequest("a".repeat(101), null, null, null)));
        verifyNoInteractions(repo);
    }
    @Test void clienteNomeLongo() { clienteInvalido(new ClienteRequest("a".repeat(151), null, null, null, null)); }
    @Test void clienteTelefoneLongo() { clienteInvalido(new ClienteRequest("Ana", "1".repeat(21), null, null, null)); }
    @Test void clienteComplementoLongo() { clienteInvalido(new ClienteRequest("Ana", null, null, "a".repeat(151), null)); }
    @Test void clienteBairroLongo() { clienteInvalido(new ClienteRequest("Ana", null, null, null, "a".repeat(101))); }
    private void clienteInvalido(ClienteRequest dados) {
        var repo = mock(ClienteRepository.class);
        invalido(() -> new ClienteService(repo, empresa).criar(dados));
        verifyNoInteractions(repo);
    }
    @Test void entregadorSemDados() {
        var repo = mock(EntregadorRepository.class);
        invalido(() -> new EntregadorService(repo, empresa).criar(null));
        verifyNoInteractions(repo);
    }
    @Test void entregadorVeiculoLongo() {
        var repo = mock(EntregadorRepository.class);
        invalido(() -> new EntregadorService(repo, empresa).criar(new EntregadorEntrada("Ana", null, "a".repeat(51), true)));
        verifyNoInteractions(repo);
    }
}
