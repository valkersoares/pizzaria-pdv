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
class IntegridadeFinanceiraTest {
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
    @Autowired br.com.pizzariapdv.service.ReservaEstoqueService reservas;
    @Autowired MovimentacaoEstoqueRepository movimentos;
    private Empresa a,b;
    private Usuario ua,ub;
    private Pedido pa,pb;
    private Cliente ca,cb;
    private Produto pra,prb;
    private MockHttpSession sessao;
    private static final String SENHA = "Teste-local-01.3!";

    @BeforeEach void preparar() throws Exception {
        assertEquals("pizzaria_pdv_teste_v4", em.createNativeQuery("select current_database()").getSingleResult());
        a=empresa(); ua=usuario(a);
        pa=pedido(a);
        pra=produto(a); em.flush();
        pra.setControlaEstoque(true); pra.setEstoque(new BigDecimal("10.000")); produtos.saveAndFlush(pra);
        ItemPedido item=new ItemPedido(); item.setPedido(pa); item.setProdutoId(pra.getId());
        item.setQuantidade(1); item.setPrecoUnitario(new BigDecimal("20.00")); item.setTotal(new BigDecimal("20.00"));
        pa.getItens().add(item); pedidos.saveAndFlush(pa);
        reservas.sincronizarReservas(a.getId(),pa.getId());
        sessao=login(ua);
        String path="/api/caixa/abrir";
        mvc.perform(csrf(post(path).servletPath(path),sessao).contentType("application/json").content("{\"valor\":50}"))
            .andExpect(status().isOk());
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
    private MockHttpServletRequestBuilder csrf(MockHttpServletRequestBuilder r, MockHttpSession s) throws Exception {
        JsonNode token=json.readTree(mvc.perform(get("/api/csrf").servletPath("/api/csrf").session(s)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        return r.session(s).header(token.get("headerName").asText(),token.get("token").asText());
    }
    private MockHttpSession login(Usuario u) throws Exception {
        MockHttpSession s=new MockHttpSession();
        return (MockHttpSession)mvc.perform(csrf(post("/api/login").servletPath("/api/login"),s).contentType("application/json").content(json.writeValueAsString(Map.of("email",u.getEmail(),"senha",SENHA))))
            .andExpect(status().isOk()).andReturn().getRequest().getSession(false);
    }
    private org.springframework.test.web.servlet.ResultActions receber(String endpoint, int valor, String chave) throws Exception {
        String path="/api/pagamentos"+endpoint;
        Object corpo=chave==null ? Map.of("pedidoId",pa.getId(),"forma","PIX","valor",valor)
            : Map.of("pedidoId",pa.getId(),"chaveIdempotencia",chave,"pagamentos",java.util.List.of(Map.of("forma","PIX","valor",valor)));
        return mvc.perform(csrf(post(path).servletPath(path),sessao).contentType("application/json").content(json.writeValueAsString(corpo)));
    }
    private void conferir(int saldo,int registros,int estoque,int baixas,String statusPedido) {
        em.flush(); em.clear();
        assertEquals(0,BigDecimal.valueOf(saldo).compareTo(pagamentos.somarSaldoDoPedido(pa.getId(),a.getId())));
        assertEquals(registros,pagamentos.buscarPorPedidoEEmpresa(pa.getId(),a.getId()).size());
        assertEquals(0,BigDecimal.valueOf(estoque).compareTo(produtos.findById(pra.getId()).orElseThrow().getEstoque()));
        assertEquals(baixas,movimentos.findByEmpresaIdAndPedidoIdAndTipo(a.getId(),pa.getId(),"VENDA").size());
        assertEquals(statusPedido,pedidos.findById(pa.getId()).orElseThrow().getStatus());
    }
    @Test void quitacaoBaixaUmaVez() throws Exception {
        receber("",20,null).andExpect(status().isOk());
        conferir(20,1,9,1,"FINALIZADO");
        receber("",20,null).andExpect(status().isConflict());
        conferir(20,1,9,1,"FINALIZADO");
    }
    @Test void repeticaoComChaveNaoDuplica() throws Exception {
        receber("/quitacao",20,"quitacao-1").andExpect(status().isOk()).andExpect(jsonPath("$.repeticaoIdempotente").value(false));
        receber("/quitacao",20,"quitacao-1").andExpect(status().isOk()).andExpect(jsonPath("$.repeticaoIdempotente").value(true));
        conferir(20,1,9,1,"FINALIZADO");
    }
    @Test void chaveComValorDiferenteRejeitada() throws Exception {
        receber("/parcial",5,"parcial-1").andExpect(status().isOk());
        receber("/parcial",6,"parcial-1").andExpect(status().isConflict());
        conferir(5,1,10,0,"ABERTO");
    }
    @Test void parcialNaoBaixaAteQuitacao() throws Exception {
        receber("/parcial",5,"parcial-1").andExpect(status().isOk());
        conferir(5,1,10,0,"ABERTO");
        receber("/quitacao",15,"quitacao-1").andExpect(status().isOk());
        conferir(20,2,9,1,"FINALIZADO");
    }
    @Test void excessoNaoAlteraSaldoOuEstoque() throws Exception {
        receber("/parcial",21,"excesso-1").andExpect(status().isBadRequest());
        conferir(0,0,10,0,"ABERTO");
    }
    @Test void quitacaoInsuficienteNaoAlteraSaldoOuEstoque() throws Exception {
        receber("/quitacao",19,"insuficiente-1").andExpect(status().isBadRequest());
        conferir(0,0,10,0,"ABERTO");
    }
}
