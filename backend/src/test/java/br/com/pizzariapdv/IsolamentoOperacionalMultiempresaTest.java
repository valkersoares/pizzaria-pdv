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
class IsolamentoOperacionalMultiempresaTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired EmpresaRepository empresas;
    @Autowired UsuarioRepository usuarios;
    @Autowired PedidoRepository pedidos;
    @Autowired ClienteRepository clientes;
    @Autowired ProdutoRepository produtos;
    @Autowired CategoriaRepository categorias;
    @Autowired PagamentoRepository pagamentos;
    @Autowired PasswordEncoder encoder;
    @Autowired EntityManager em;
    private Empresa a,b;
    private Usuario ua,ub;
    private Pedido pa,pb;
    private Cliente ca,cb;
    private Produto pra,prb;
    private MockHttpSession sessao;
    private static final String SENHA = "Teste-local-01.3!";

    @BeforeEach void preparar() throws Exception {
        assertEquals("pizzaria_pdv_teste_v4", em.createNativeQuery("select current_database()").getSingleResult());
        a=empresa(); b=empresa(); ua=usuario(a); ub=usuario(b);
        pa=pedido(a); pb=pedido(b); ca=cliente(a); cb=cliente(b);
        pra=produto(a); prb=produto(b); em.flush();
        sessao=login(ua);
    }
    private Empresa empresa(){ Empresa e=new Empresa(); e.setNome("IT-"+UUID.randomUUID()); return empresas.saveAndFlush(e); }
    private Usuario usuario(Empresa e){ Usuario u=new Usuario(); u.setEmpresaId(e.getId()); u.setNome("Teste integracao"); u.setEmail(UUID.randomUUID()+"@example.invalid"); u.setPerfil("ADMIN"); u.setSenha(encoder.encode(SENHA)); return usuarios.saveAndFlush(u); }
    private Pedido pedido(Empresa e) {
        Pedido p=new Pedido(); p.setEmpresaId(e.getId()); p.setTipo("BALCAO");
        p.setSubtotal(new BigDecimal("20.00")); p.setTotal(new BigDecimal("20.00"));
        return pedidos.saveAndFlush(p);
    }
    private Cliente cliente(Empresa e) {
        Cliente c=new Cliente(); c.setEmpresaId(e.getId()); c.setNome("IT-"+UUID.randomUUID());
        return clientes.saveAndFlush(c);
    }
    private Produto produto(Empresa e) {
        Categoria c=new Categoria(); c.setEmpresaId(e.getId()); c.setNome("IT-"+UUID.randomUUID());
        categorias.saveAndFlush(c);
        Produto p=new Produto(); p.setEmpresaId(e.getId()); p.setCategoriaId(c.getId());
        p.setNome("IT-"+UUID.randomUUID()); p.setPreco(new BigDecimal("20.00"));
        return produtos.saveAndFlush(p);
    }
    private void lista(String path, Long id) throws Exception {
        mvc.perform(get(path).servletPath(path).session(sessao).param("empresaId",b.getId().toString()))
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].id").value(id.intValue()));
    }
    private void consulta(String path, Long proprio, Long externo) throws Exception {
        String p=path+"/"+proprio;
        mvc.perform(get(p).servletPath(p).session(sessao)).andExpect(status().isOk());
        p=path+"/"+externo;
        mvc.perform(get(p).servletPath(p).session(sessao)).andExpect(status().isNotFound());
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
    @Test void pedidosListagem() throws Exception { lista("/api/pedidos",pa.getId()); }
    @Test void pedidosConsulta() throws Exception { consulta("/api/pedidos",pa.getId(),pb.getId()); }
    @Test void clientesListagem() throws Exception { lista("/api/clientes",ca.getId()); }
    @Test void clientesConsulta() throws Exception { consulta("/api/clientes",ca.getId(),cb.getId()); }
    @Test void produtosListagem() throws Exception { lista("/api/produtos",pra.getId()); }
    @Test void produtosConsulta() throws Exception { consulta("/api/produtos",pra.getId(),prb.getId()); }
    @Test void pedidoExternoNaoAlterado() throws Exception {
        String p="/api/pedidos/"+pb.getId();
        mvc.perform(csrf(put(p).servletPath(p),sessao).contentType("application/json").content("{}"))
            .andExpect(status().isNotFound());
        em.clear(); assertEquals("ABERTO",pedidos.findById(pb.getId()).orElseThrow().getStatus());
    }
    @Test void clienteExternoNaoExcluido() throws Exception {
        String p="/api/clientes/"+cb.getId();
        mvc.perform(csrf(delete(p).servletPath(p),sessao)).andExpect(status().isNotFound());
        em.clear(); assertTrue(clientes.existsById(cb.getId()));
    }
    @Test void resumoFinanceiroExternoBloqueado() throws Exception {
        String p="/api/pagamentos/pedido/"+pa.getId()+"/resumo";
        mvc.perform(get(p).servletPath(p).session(sessao)).andExpect(status().isOk());
        p="/api/pagamentos/pedido/"+pb.getId()+"/resumo";
        mvc.perform(get(p).servletPath(p).session(sessao)).andExpect(status().isNotFound());
    }
    @Test void pagamentoExternoBloqueado() throws Exception {
        String p="/api/pagamentos";
        mvc.perform(csrf(post(p).servletPath(p),sessao).contentType("application/json")
            .content(json.writeValueAsString(Map.of("pedidoId",pb.getId(),"forma","PIX","valor",20))))
            .andExpect(status().isNotFound());
        assertTrue(pagamentos.buscarPorPedidoEEmpresa(pb.getId(),b.getId()).isEmpty());
    }
    @Test void caixaIgnoraEmpresaDoCorpo() throws Exception {
        String p="/api/caixa/abrir";
        mvc.perform(csrf(post(p).servletPath(p),sessao).contentType("application/json")
            .content(json.writeValueAsString(Map.of("empresaId",b.getId(),"valor",50))))
            .andExpect(status().isOk());
        p="/api/caixa/turno";
        mvc.perform(get(p).servletPath(p).session(sessao)).andExpect(status().isOk())
            .andExpect(jsonPath("$.turnoAberto").value(true));
        mvc.perform(get(p).servletPath(p).session(login(ub))).andExpect(status().isOk())
            .andExpect(jsonPath("$.turnoAberto").value(false));
    }
}
