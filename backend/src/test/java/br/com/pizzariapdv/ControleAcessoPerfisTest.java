package br.com.pizzariapdv;

import br.com.pizzariapdv.model.*;
import br.com.pizzariapdv.repository.*;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;
import java.util.Map;
import java.math.BigDecimal;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:postgresql://localhost:5432/pizzaria_pdv_teste_v4",
    "spring.jpa.hibernate.ddl-auto=validate",
    "spring.flyway.enabled=true",
    "impressao.fila.habilitada=false"
})
@AutoConfigureMockMvc
@Transactional
class ControleAcessoPerfisTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired EmpresaRepository empresas;
    @Autowired UsuarioRepository usuarios;
    @Autowired PasswordEncoder encoder;
    @Autowired EntityManager em;
    private Empresa empresa;
    private static final String SENHA = "Teste-local-01.5!";

    @BeforeEach void preparar() {
        assertEquals("pizzaria_pdv_teste_v4", em.createNativeQuery("select current_database()").getSingleResult());
        Empresa e = new Empresa(); e.setNome("IT-"+UUID.randomUUID());
        empresa = empresas.saveAndFlush(e);
    }
    private Usuario usuario(String perfil) {
        Usuario u = new Usuario(); u.setEmpresaId(empresa.getId());
        u.setNome("Teste perfil"); u.setEmail(UUID.randomUUID()+"@example.invalid");
        u.setPerfil(perfil); u.setSenha(encoder.encode(SENHA));
        return usuarios.saveAndFlush(u);
    }
    private void leitura(String perfil, String path, int esperado) throws Exception {
        mvc.perform(get(path).servletPath(path).session(login(usuario(perfil))))
            .andExpect(status().is(esperado));
    }
    private void bloqueiaPost(String perfil, String path) throws Exception {
        mvc.perform(csrf(post(path).servletPath(path),login(usuario(perfil)))
            .contentType("application/json").content("{}"))
            .andExpect(status().isForbidden());
    }
    private MockHttpServletRequestBuilder csrf(MockHttpServletRequestBuilder r, MockHttpSession s) throws Exception {
        JsonNode token=json.readTree(mvc.perform(get("/api/csrf").servletPath("/api/csrf").session(s)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        return r.session(s).header(token.get("headerName").asText(),token.get("token").asText());
    }
    private MockHttpSession login(Usuario u) throws Exception {
        MockHttpSession s=new MockHttpSession();
        return (MockHttpSession)mvc.perform(csrf(post("/api/login").servletPath("/api/login"),s).contentType("application/json").content(json.writeValueAsString(Map.of("email",u.getEmail(),"senha",SENHA))))
            .andExpect(status().isOk()).andReturn().getRequest().getSession(false);
    }
    @Test void adminConsultaUsuarios() throws Exception { leitura("ADMIN","/api/usuarios",200); }
    @Test void gerenteNaoConsultaUsuarios() throws Exception { leitura("GERENTE","/api/usuarios",403); }
    @Test void atendenteNaoConsultaUsuarios() throws Exception { leitura("ATENDENTE","/api/usuarios",403); }
    @Test void cozinhaNaoConsultaUsuarios() throws Exception { leitura("COZINHA","/api/usuarios",403); }
    @Test void gerenteNaoAdministraPermissoes() throws Exception { leitura("GERENTE","/api/permissoes",403); }
    @Test void atendenteConsultaPropriasPermissoes() throws Exception { leitura("ATENDENTE","/api/permissoes/minhas",200); }
    @Test void cozinhaConsultaCardapio() throws Exception { leitura("COZINHA","/api/produtos",200); }
    @Test void cozinhaNaoConsultaCaixa() throws Exception { leitura("COZINHA","/api/caixa/turno",403); }
    @Test void cozinhaNaoRecebePagamento() throws Exception { bloqueiaPost("COZINHA","/api/pagamentos"); }
    @Test void atendenteNaoCadastraProduto() throws Exception { bloqueiaPost("ATENDENTE","/api/produtos"); }
    @Test void gerenteNaoSolicitaAutorizacaoComoAtendente() throws Exception { bloqueiaPost("GERENTE","/api/caixa/autorizacoes-gerenciais"); }
    @Test void anonimoNaoConsultaUsuarios() throws Exception {
        mvc.perform(get("/api/usuarios").servletPath("/api/usuarios")).andExpect(status().isUnauthorized());
    }
    @Test void escritaSemCsrfBloqueada() throws Exception {
        mvc.perform(post("/api/produtos").servletPath("/api/produtos").session(login(usuario("ADMIN")))
            .contentType("application/json").content("{}")).andExpect(status().isForbidden());
    }
    @Test void sessaoRevogadaAoDesativarUsuario() throws Exception {
        Usuario u=usuario("ADMIN"); MockHttpSession sessao=login(u);
        u.setAtivo(false); usuarios.saveAndFlush(u); em.clear();
        mvc.perform(get("/api/usuarios").servletPath("/api/usuarios").session(sessao)).andExpect(status().isUnauthorized());
    }
    @Test void sessaoRevogadaAoAlterarPerfil() throws Exception {
        Usuario u=usuario("ADMIN"); MockHttpSession sessao=login(u);
        u.setPerfil("ATENDENTE"); usuarios.saveAndFlush(u); em.clear();
        mvc.perform(get("/api/usuarios").servletPath("/api/usuarios").session(sessao)).andExpect(status().isUnauthorized());
    }

    @Test void prontidaoPublicaComBancoReal() throws Exception {
        mvc.perform(get("/api/health/ready").servletPath("/api/health/ready"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("pronto"));
    }
    @Test void interfaceReactPermiteAtualizarRotasSemLiberarApi() throws Exception {
        for (String rota : java.util.List.of("/pdv", "/login", "/usuarios", "/permissoes", "/auditoria")) {
            mvc.perform(get(rota).servletPath(rota)).andExpect(status().isOk())
                .andExpect(forwardedUrl("/index.html"));
        }
        mvc.perform(get("/api/usuarios").servletPath("/api/usuarios")).andExpect(status().isUnauthorized());
    }
}
