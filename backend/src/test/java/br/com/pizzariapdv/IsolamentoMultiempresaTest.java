package br.com.pizzariapdv;

import br.com.pizzariapdv.controller.SaborController;
import br.com.pizzariapdv.controller.SenhaController;
import br.com.pizzariapdv.service.SaborService;
import br.com.pizzariapdv.service.SenhaService;
import br.com.pizzariapdv.model.Sabor;
import br.com.pizzariapdv.dto.SaborRequest;
import br.com.pizzariapdv.dto.SaborResponse;
import br.com.pizzariapdv.model.Usuario;
import br.com.pizzariapdv.repository.SaborRepository;
import br.com.pizzariapdv.repository.UsuarioRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import br.com.pizzariapdv.security.UsuarioPrincipal;
import org.junit.jupiter.api.*;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class IsolamentoMultiempresaTest {
    private final SaborRepository sabores = mock(SaborRepository.class);
    private final UsuarioRepository usuarios = mock(UsuarioRepository.class);
    private final PasswordEncoder encoder = mock(PasswordEncoder.class);
    private final EmpresaAtual empresa = new EmpresaAtual();
    private final SaborController sabor = new SaborController(new SaborService(sabores, empresa));
    private final SenhaController senha = new SenhaController(new SenhaService(usuarios, encoder, empresa));

    private void autenticar(long empresaId) {
        var roles = List.of(new SimpleGrantedAuthority("ROLE_ADMIN"));
        var principal = new UsuarioPrincipal("teste@example.invalid", "teste", roles, 10L, empresaId, "Teste");
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(principal, null, roles));
    }
    @BeforeEach void iniciar() { autenticar(1L); }
    @AfterEach void limpar() { SecurityContextHolder.clearContext(); }

    @Test void listagemIgnoraEmpresaInformada() {
        var registro = new Sabor(); registro.setEmpresaId(1L);
        when(sabores.findByEmpresaId(1L)).thenReturn(List.of(registro));
        assertEquals(List.of(SaborResponse.de(registro)), sabor.listar(2L));
        verify(sabores).findByEmpresaId(1L);
        verifyNoMoreInteractions(sabores);
    }
    @Test void consultaRespeitaEmpresaAutenticada() {
        var registro = new Sabor(); registro.setEmpresaId(2L);
        when(sabores.findByIdAndEmpresaId(99L, 2L)).thenReturn(Optional.of(registro));
        assertEquals(404, sabor.buscar(99L).getStatusCode().value());
        autenticar(2L);
        assertEquals(SaborResponse.de(registro), sabor.buscar(99L).getBody());
        verify(sabores).findByIdAndEmpresaId(99L, 1L);
        verify(sabores).findByIdAndEmpresaId(99L, 2L);
        verifyNoMoreInteractions(sabores);
    }
    @Test void criacaoIgnoraEmpresaEIdDoCorpo() {
        when(sabores.save(any(Sabor.class))).thenAnswer(i -> i.getArgument(0));
        assertEquals(200, sabor.criar(new SaborRequest("Teste", null, null)).getStatusCode().value());
        var captor = org.mockito.ArgumentCaptor.forClass(Sabor.class);
        verify(sabores).save(captor.capture());
        assertEquals(1L, captor.getValue().getEmpresaId());
        assertNull(captor.getValue().getId());
        verify(sabores).existsByEmpresaIdAndNome(1L, "Teste");
    }
    @Test void atualizacaoAlheiaBloqueada() {
        assertEquals(404, sabor.atualizar(99L, new SaborRequest("Teste", null, null)).getStatusCode().value());
        verify(sabores).findByIdAndEmpresaId(99L, 1L);
        verifyNoMoreInteractions(sabores);
    }
    @Test void desativacaoAlheiaBloqueada() {
        assertEquals(404, sabor.desativar(99L).getStatusCode().value());
        verify(sabores).findByIdAndEmpresaId(99L, 1L);
        verifyNoMoreInteractions(sabores);
    }
    @Test void atualizacaoPropriaNaoTransfereEmpresa() {
        var original = new Sabor(); original.setEmpresaId(1L); original.setId(99L);
        var dados = new SaborRequest("Novo", null, null);
        when(sabores.findByIdAndEmpresaId(99L, 1L)).thenReturn(Optional.of(original));
        when(sabores.save(original)).thenReturn(original);
        assertEquals(200, sabor.atualizar(99L, dados).getStatusCode().value());
        assertEquals(1L, original.getEmpresaId()); assertEquals(99L, original.getId());
        assertEquals("Novo", original.getNome());
    }
    @Test void senhaAlheiaBloqueada() {
        assertEquals(404, senha.definirSenha(99L, Map.of("senha", "Teste1234")).getStatusCode().value());
        verify(usuarios).findByIdAndEmpresaId(99L, 1L);
        verifyNoMoreInteractions(usuarios); verifyNoInteractions(encoder);
    }
    @Test void senhaPropriaPermitida() {
        var usuario = new Usuario(); usuario.setId(99L); usuario.setEmpresaId(1L); usuario.setEmail("teste@example.invalid");
        when(usuarios.findByIdAndEmpresaId(99L, 1L)).thenReturn(Optional.of(usuario));
        when(encoder.encode("Teste1234")).thenReturn("hash-simulado");
        assertEquals(200, senha.definirSenha(99L, Map.of("senha", "Teste1234")).getStatusCode().value());
        assertEquals("hash-simulado", usuario.getSenha()); verify(usuarios).save(usuario);
    }
    @Test void semAutenticacaoNaoConsultaRepositorio() {
        SecurityContextHolder.clearContext();
        assertThrows(IllegalStateException.class, () -> sabor.listar(2L));
        verifyNoInteractions(sabores);
    }
}
