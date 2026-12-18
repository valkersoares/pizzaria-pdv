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
class IsolamentoMultiempresaIntegracaoTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired EmpresaRepository empresas;
    @Autowired UsuarioRepository usuarios;
    @Autowired SaborRepository sabores;
    @Autowired PasswordEncoder encoder;
    @Autowired EntityManager em;
    private Empresa a,b;
    private Usuario ua,ub;
    private Sabor sa,sb;
    private MockHttpSession sessao;
    private static final String SENHA = "Teste-local-01.3!";

    @BeforeEach void preparar() throws Exception {
        assertEquals("pizzaria_pdv_teste_v4", em.createNativeQuery("select current_database()").getSingleResult());
        a=empresa(); b=empresa(); ua=usuario(a); ub=usuario(b);
        sa=sabor(a); sb=sabor(b); em.flush();
        sessao=login(ua);
    }
    private Empresa empresa(){ Empresa e=new Empresa(); e.setNome("IT-"+UUID.randomUUID()); return empresas.saveAndFlush(e); }
    private Usuario usuario(Empresa e){ Usuario u=new Usuario(); u.setEmpresaId(e.getId()); u.setNome("Teste integracao"); u.setEmail(UUID.randomUUID()+"@example.invalid"); u.setPerfil("ADMIN"); u.setSenha(encoder.encode(SENHA)); return usuarios.saveAndFlush(u); }
    private Sabor sabor(Empresa e){ Sabor s=new Sabor(); s.setEmpresaId(e.getId()); s.setNome("IT-"+UUID.randomUUID()); return sabores.saveAndFlush(s); }
    private MockHttpServletRequestBuilder api(MockHttpServletRequestBuilder r,String path){ return r.servletPath(path); }
    private MockHttpServletRequestBuilder csrf(MockHttpServletRequestBuilder r, MockHttpSession s) throws Exception {
        JsonNode token=json.readTree(mvc.perform(get("/api/csrf").servletPath("/api/csrf").session(s)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        return r.session(s).header(token.get("headerName").asText(),token.get("token").asText());
    }
    private MockHttpSession login(Usuario u) throws Exception {
        MockHttpSession s=new MockHttpSession();
        return (MockHttpSession)mvc.perform(csrf(post("/api/login").servletPath("/api/login"),s).contentType("application/json").content(json.writeValueAsString(Map.of("email",u.getEmail(),"senha",SENHA))))
            .andExpect(status().isOk()).andReturn().getRequest().getSession(false);
    }
    @Test void listagemIgnoraEmpresaInformada() throws Exception {
        mvc.perform(get("/api/sabores").servletPath("/api/sabores").session(sessao).param("empresaId",b.getId().toString()))
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].id").value(sa.getId().intValue()));
        mvc.perform(get("/api/sabores").servletPath("/api/sabores").session(login(ub)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].id").value(sb.getId().intValue()));
    }
    @Test void consultaPropriaEExterna() throws Exception {
        String p="/api/sabores/"+sa.getId(); mvc.perform(get(p).servletPath(p).session(sessao)).andExpect(status().isOk());
        p="/api/sabores/"+sb.getId(); mvc.perform(get(p).servletPath(p).session(sessao)).andExpect(status().isNotFound());
    }
    @Test void cadastroIgnoraEmpresaExterna() throws Exception {
        String nome="IT-"+UUID.randomUUID();
        mvc.perform(csrf(post("/api/sabores").servletPath("/api/sabores"),sessao).contentType("application/json").content(json.writeValueAsString(Map.of("nome",nome,"empresaId",b.getId())))).andExpect(status().isOk());
        em.flush(); em.clear(); assertTrue(sabores.existsByEmpresaIdAndNome(a.getId(),nome)); assertFalse(sabores.existsByEmpresaIdAndNome(b.getId(),nome));
    }
    @Test void cadastroSemNomeRejeitado() throws Exception {
        String p="/api/sabores";
        mvc.perform(csrf(post(p).servletPath(p),sessao).contentType("application/json").content("{\"nome\":\"   \"}"))
            .andExpect(status().isBadRequest());
    }
    @Test void contratoSaborPreservaCampos() throws Exception {
        String p="/api/sabores/"+sa.getId();
        mvc.perform(get(p).servletPath(p).session(sessao)).andExpect(status().isOk())
            .andExpect(jsonPath("$.id").value(sa.getId().intValue()))
            .andExpect(jsonPath("$.empresaId").value(a.getId().intValue()))
            .andExpect(jsonPath("$.nome").value(sa.getNome()))
            .andExpect(jsonPath("$.ativo").value(true));
    }
    @Test void alteracaoEExclusaoExternasBloqueadas() throws Exception {
        String p="/api/sabores/"+sb.getId(); String nome=sb.getNome();
        mvc.perform(csrf(put(p).servletPath(p),sessao).contentType("application/json").content("{\"nome\":\"indevido\"}")).andExpect(status().isNotFound());
        mvc.perform(csrf(delete(p).servletPath(p),sessao)).andExpect(status().isNotFound());
        em.flush(); em.clear(); Sabor salvo=sabores.findById(sb.getId()).orElseThrow(); assertEquals(nome,salvo.getNome()); assertTrue(salvo.getAtivo());
    }
    @Test void senhaExternaNaoAlterada() throws Exception {
        String p="/api/usuarios/"+ub.getId()+"/senha"; String hash=ub.getSenha();
        mvc.perform(csrf(post(p).servletPath(p),sessao).contentType("application/json").content("{\"senha\":\"NovaSenhaTeste123!\"}")).andExpect(status().isNotFound());
        em.flush(); em.clear(); assertEquals(hash,usuarios.findById(ub.getId()).orElseThrow().getSenha());
    }
    @Test void semAutenticacao() throws Exception {
        mvc.perform(get("/api/sabores").servletPath("/api/sabores")).andExpect(status().isUnauthorized());
    }
}
