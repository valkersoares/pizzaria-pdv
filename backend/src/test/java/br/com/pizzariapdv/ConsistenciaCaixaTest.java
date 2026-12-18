package br.com.pizzariapdv;

import br.com.pizzariapdv.model.*;
import br.com.pizzariapdv.repository.*;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.AfterEach;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import java.util.concurrent.*;
import java.util.List;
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
class ConsistenciaCaixaTest {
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
    private MockHttpSession sessao, segundaSessao;
    @Autowired PlatformTransactionManager txManager;
    @Autowired JdbcTemplate jdbc;
    @Autowired br.com.pizzariapdv.service.EstoqueService estoqueService;
    private Long empresaCriada;
    private TransactionTemplate tx() { return new TransactionTemplate(txManager); }
    private static final String SENHA = "Teste-local-01.3!";

    @BeforeEach void preparar() throws Exception {
        assertEquals("pizzaria_pdv_teste_v4", jdbc.queryForObject("select current_database()", String.class));
        tx().executeWithoutResult(t -> {
            a=empresa(); ua=usuario(a); ub=usuario(a);
            pa=pedido(a); pra=produto(a);
            pra.setControlaEstoque(true); pra.setEstoque(new BigDecimal("10.000")); produtos.saveAndFlush(pra);
            ItemPedido item=new ItemPedido(); item.setPedido(pa); item.setProdutoId(pra.getId());
            item.setQuantidade(1); item.setPrecoUnitario(new BigDecimal("20.00")); item.setTotal(new BigDecimal("20.00"));
            pa.getItens().add(item); pedidos.saveAndFlush(pa);
            reservas.sincronizarReservas(a.getId(),pa.getId());
        });
        empresaCriada=a.getId();
        sessao=login(ua); segundaSessao=login(ub);
        String path="/api/caixa/abrir";
        mvc.perform(csrf(post(path).servletPath(path),sessao).contentType("application/json").content("{\"valor\":50}"))
            .andExpect(status().isOk());
    }
    @AfterEach void limpar() {
        if (empresaCriada == null) return;
        tx().executeWithoutResult(t -> {
            for (String tabela : List.of("fila_impressao", "reservas_estoque", "movimentacoes_estoque", "auditoria_descontos", "auditoria_cancelamentos"))
                jdbc.update("delete from " + tabela + " where empresa_id=?", empresaCriada);
            jdbc.update("delete from pagamentos where pedido_id in (select id from pedidos where empresa_id=?)", empresaCriada);
            jdbc.update("delete from itens_pedido where pedido_id in (select id from pedidos where empresa_id=?)", empresaCriada);
            for (String tabela : List.of("pedidos", "movimentacoes_caixa", "configuracoes_impressao", "auditoria_permissoes", "permissoes_perfil", "autorizacoes_gerenciais", "limites_autorizacao_gerencial", "produtos", "categorias", "usuarios"))
                jdbc.update("delete from " + tabela + " where empresa_id=?", empresaCriada);
            jdbc.update("delete from empresas where id=?", empresaCriada);
        });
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
    private int receber(MockHttpSession session) throws Exception {
        String path="/api/pagamentos";
        return mvc.perform(csrf(post(path).servletPath(path),session).contentType("application/json")
            .content(json.writeValueAsString(Map.of("pedidoId",pa.getId(),"forma","DINHEIRO","valor",20))))
            .andReturn().getResponse().getStatus();
    }
    private List<Integer> simultaneos(Callable<Integer> primeiro, Callable<Integer> segundo) throws Exception {
        ExecutorService pool=Executors.newFixedThreadPool(2);
        CyclicBarrier inicio=new CyclicBarrier(2);
        try {
            Future<Integer> f1=pool.submit(() -> { inicio.await(10,TimeUnit.SECONDS); return primeiro.call(); });
            Future<Integer> f2=pool.submit(() -> { inicio.await(10,TimeUnit.SECONDS); return segundo.call(); });
            return List.of(f1.get(30,TimeUnit.SECONDS),f2.get(30,TimeUnit.SECONDS));
        } finally {
            pool.shutdownNow();
            assertTrue(pool.awaitTermination(35,TimeUnit.SECONDS),"Operacoes nao encerradas");
        }
    }
    private int caixa(String operacao, MockHttpSession session, int valor) throws Exception {
        String path="/api/caixa/"+operacao;
        return mvc.perform(csrf(post(path).servletPath(path),session).contentType("application/json")
            .content(json.writeValueAsString(Map.of(operacao.equals("fechar") ? "valorInformado" : "valor",valor))))
            .andReturn().getResponse().getStatus();
    }
    private int contar(String tipo) {
        return jdbc.queryForObject("select count(*) from movimentacoes_caixa where empresa_id=? and tipo=?",Integer.class,empresaCriada,tipo);
    }
    private void saldo(int esperado) throws Exception {
        String path="/api/caixa/saldo";
        var resposta=mvc.perform(get(path).servletPath(path).session(sessao)).andExpect(status().isOk()).andReturn().getResponse();
        assertEquals(0,BigDecimal.valueOf(esperado).compareTo(json.readTree(resposta.getContentAsString()).get("saldoGaveta").decimalValue()));
    }
    @Test void aberturaSimultaneaTemUmUnicoVencedor() throws Exception {
        assertEquals(200,caixa("fechar",sessao,50));
        var resultados=simultaneos(() -> caixa("abrir",sessao,30), () -> caixa("abrir",segundaSessao,30));
        assertEquals(List.of(200,409),resultados.stream().sorted().toList());
        assertEquals(2,contar("ABERTURA")); assertEquals(1,contar("FECHAMENTO")); saldo(30);
    }
    @Test void sangriasSimultaneasNaoExcedemSaldo() throws Exception {
        var resultados=simultaneos(() -> caixa("sangria",sessao,40), () -> caixa("sangria",segundaSessao,40));
        assertEquals(List.of(200,409),resultados.stream().sorted().toList());
        assertEquals(1,contar("SANGRIA")); saldo(10);
        assertEquals(1,jdbc.queryForObject("select count(*) from historico_financeiro_pdv where empresa_id=? and operacao='SANGRIA' and usuario_id in (?,?) and turno_id is not null and valor=40",Integer.class,empresaCriada,ua.getId(),ub.getId()));
    }
    @Test void suprimentosESangriasPreservamSaldo() throws Exception {
        var resultados=simultaneos(() -> caixa("suprimento",sessao,20), () -> caixa("sangria",segundaSessao,30));
        assertEquals(List.of(200,200),resultados); saldo(40);
        assertEquals(1,contar("SUPRIMENTO")); assertEquals(1,contar("SANGRIA"));
    }
    @Test void fechamentoERecebimentoSaoSerializados() throws Exception {
        var resultados=simultaneos(() -> caixa("fechar",sessao,50), () -> receber(segundaSessao));
        assertEquals(200,resultados.get(0));
        assertTrue(List.of(200,409).contains(resultados.get(1)),resultados.toString());
        assertEquals(1,contar("FECHAMENTO"));
        int recebido=resultados.get(1)==200?20:0;
        assertEquals(0,BigDecimal.valueOf(recebido).compareTo(pagamentos.somarSaldoDoPedido(pa.getId(),a.getId())));
        String descricao=jdbc.queryForObject("select descricao from movimentacoes_caixa where empresa_id=? and tipo='FECHAMENTO'",String.class,empresaCriada);
        assertTrue(descricao.contains("Esperado: "+(50+recebido)+".00"),descricao);
    }
}
