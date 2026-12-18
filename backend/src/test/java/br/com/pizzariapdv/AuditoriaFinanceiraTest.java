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
    "spring.flyway.enabled=false",
    "impressao.fila.habilitada=false"
})
@AutoConfigureMockMvc
@Transactional
class AuditoriaFinanceiraTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired EmpresaRepository empresas;
    @Autowired UsuarioRepository usuarios;
    @Autowired PasswordEncoder encoder;
    @Autowired EntityManager em;
    @Autowired MovimentacaoCaixaRepository movimentos;
    private Empresa empresa;
    private static final String SENHA = "Teste-local-01.10!";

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
    private static final String PATH = "/api/auditoria/financeiro";
    private MovimentacaoCaixa movimento(Usuario u, String tipo, String valor, Long turno) {
        MovimentacaoCaixa m = new MovimentacaoCaixa();
        m.setEmpresaId(u.getEmpresaId()); m.setUsuarioId(u.getId());
        m.setTipo(tipo); m.setValor(new BigDecimal(valor)); m.setTurnoCaixaId(turno);
        m.setDescricao("Auditoria teste");
        return movimentos.saveAndFlush(m);
    }
    @Test void historicoIsoladoComOperadorETurno() throws Exception {
        Usuario admin = usuario("ADMIN");
        MovimentacaoCaixa abertura = movimento(admin,"ABERTURA","100",null);
        movimento(admin,"SANGRIA","15",abertura.getId());
        Empresa outra = new Empresa(); outra.setNome("IT-"+UUID.randomUUID());
        empresa = empresas.saveAndFlush(outra);
        Usuario externo = usuario("ADMIN");
        movimento(externo,"ABERTURA","999",null);
        mvc.perform(get(PATH).servletPath(PATH).session(login(admin)).param("operacao","SANGRIA"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1))
            .andExpect(jsonPath("$.registros[0].usuarioId").value(admin.getId().intValue()))
            .andExpect(jsonPath("$.registros[0].turnoId").value(abertura.getId().intValue()))
            .andExpect(jsonPath("$.financeiro.sangrias").value(15));
        mvc.perform(get(PATH).servletPath(PATH).session(login(admin)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(2));
    }
    @Test void paginacaoPreservaTotais() throws Exception {
        Usuario admin = usuario("ADMIN");
        MovimentacaoCaixa abertura = movimento(admin,"ABERTURA","100",null);
        movimento(admin,"SUPRIMENTO","20",abertura.getId());
        MockHttpSession s = login(admin);
        mvc.perform(get(PATH).servletPath(PATH).session(s).param("tamanho","1"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(2))
            .andExpect(jsonPath("$.temProxima").value(true))
            .andExpect(jsonPath("$.financeiro.suprimentos").value(20));
        mvc.perform(get(PATH).servletPath(PATH).session(s).param("tamanho","1").param("pagina","1"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.temProxima").value(false));
    }
    @Test void gerenteNaoConsultaAuditoria() throws Exception { leitura("GERENTE",PATH,403); }
    @Test void atendenteNaoConsultaAuditoria() throws Exception { leitura("ATENDENTE",PATH,403); }
    @Test void cozinhaNaoConsultaAuditoria() throws Exception { leitura("COZINHA",PATH,403); }
    @Test void consultaNaoPermiteCache() throws Exception {
        mvc.perform(get(PATH).servletPath(PATH).session(login(usuario("ADMIN"))))
            .andExpect(status().isOk()).andExpect(header().string("Cache-Control",org.hamcrest.Matchers.containsString("no-store")));
    }
    @Test void rejeitaPaginacaoInvalida() throws Exception {
        mvc.perform(get(PATH).servletPath(PATH).session(login(usuario("ADMIN"))).param("tamanho","101"))
            .andExpect(status().isBadRequest());
    }
    @Test void filtroNaoExecutaSql() throws Exception {
        Usuario admin = usuario("ADMIN"); movimento(admin,"ABERTURA","100",null);
        mvc.perform(get(PATH).servletPath(PATH).session(login(admin)).param("busca","' OR 1=1 --"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(0));
    }
}
