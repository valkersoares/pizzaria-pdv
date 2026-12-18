package br.com.pizzariapdv;

import br.com.pizzariapdv.model.*;
import br.com.pizzariapdv.repository.*;
import br.com.pizzariapdv.security.UsuarioPrincipal;
import br.com.pizzariapdv.service.DashboardService;
import br.com.pizzariapdv.service.ResumoService;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:postgresql://localhost:5432/pizzaria_pdv_teste_v4",
    "spring.jpa.hibernate.ddl-auto=validate",
    "spring.flyway.enabled=true",
    "impressao.fila.habilitada=false"
})
@AutoConfigureMockMvc
@Transactional
class ConsultasOperacionaisTest {
    @Autowired EmpresaRepository empresas;
    @Autowired CategoriaRepository categorias;
    @Autowired ProdutoRepository produtos;
    @Autowired PedidoRepository pedidos;
    @Autowired MesaRepository mesas;
    @Autowired PagamentoRepository pagamentos;
    @Autowired DashboardService dashboard;
    @Autowired ResumoService resumo;
    @Autowired br.com.pizzariapdv.service.PedidoService pedidoService;
    @Autowired EntityManager em;

    private Long a, b;
    private LocalDate dia;

    @BeforeEach void preparar() {
        assertEquals("pizzaria_pdv_teste_v4", em.createNativeQuery("select current_database()").getSingleResult());
        a = empresa(); b = empresa();
        dia = LocalDate.now().minusDays(1);
    }

    private Long empresa() {
        Empresa e = new Empresa(); e.setNome("IT-" + UUID.randomUUID());
        return empresas.saveAndFlush(e).getId();
    }

    private Produto produto(Long empresa, String nome) {
        Categoria c = new Categoria(); c.setEmpresaId(empresa); c.setNome("IT-" + UUID.randomUUID());
        categorias.saveAndFlush(c);
        Produto p = new Produto(); p.setEmpresaId(empresa); p.setCategoriaId(c.getId());
        p.setNome(nome); p.setPreco(new BigDecimal("10.00"));
        return produtos.saveAndFlush(p);
    }

    private Pedido pedido(Long empresa, String tipo, String status, LocalDateTime data, int valor, Long mesaId) {
        Pedido p = new Pedido(); p.setEmpresaId(empresa); p.setTipo(tipo); p.setStatus(status);
        p.setCriadoEm(data.minusHours(1)); p.setMesaId(mesaId);
        p.setSubtotal(BigDecimal.valueOf(valor)); p.setTotal(BigDecimal.valueOf(valor));
        if ("FINALIZADO".equals(status) || "CANCELADO".equals(status)) p.setFinalizadoEm(data);
        return pedidos.saveAndFlush(p);
    }

    private void item(Pedido pedido, Produto produto, int quantidade) {
        ItemPedido i = new ItemPedido(); i.setPedido(pedido); i.setProdutoId(produto.getId());
        i.setQuantidade(quantidade); i.setPrecoUnitario(new BigDecimal("10.00"));
        i.setTotal(BigDecimal.valueOf(10L * quantidade));
        pedido.getItens().add(i); pedidos.saveAndFlush(pedido);
    }

    private Mesa mesa(Long empresa, int numero, String status) {
        Mesa m = new Mesa(); m.setEmpresaId(empresa); m.setNumero(numero); m.setStatus(status);
        return mesas.saveAndFlush(m);
    }

    private Pagamento pagamento(Pedido pedido, int valor, Pagamento original) {
        Pagamento p = new Pagamento(); p.setPedido(pedido); p.setForma("PIX");
        p.setValor(BigDecimal.valueOf(valor)); p.setPagoEm(dia.atTime(12, 0));
        if (original != null) { p.setPagamentoOriginalId(original.getId()); p.setMotivoEstorno("Teste"); }
        return pagamentos.saveAndFlush(p);
    }

    private void limpar() { em.flush(); em.clear(); }
    private void moeda(String esperado, Object atual) {
        assertInstanceOf(BigDecimal.class, atual);
        assertEquals(0, new BigDecimal(esperado).compareTo((BigDecimal) atual));
    }

    @Test void rankingAgregaItensEExcluiOutrasEmpresasCanceladosEOutraData() {
        Produto x = produto(a, "Produto X"), y = produto(a, "Produto Y"), z = produto(b, "Externo");
        Pedido p = pedido(a, "BALCAO", "FINALIZADO", dia.atStartOfDay(), 40, null);
        item(p, x, 3); item(p, y, 1);
        item(pedido(a, "BALCAO", "FINALIZADO", dia.atTime(18, 0), 20, null), x, 2);
        item(pedido(a, "BALCAO", "CANCELADO", dia.atTime(12, 0), 90, null), y, 9);
        item(pedido(a, "BALCAO", "FINALIZADO", dia.plusDays(1).atStartOfDay(), 80, null), y, 8);
        item(pedido(b, "BALCAO", "FINALIZADO", dia.atTime(12, 0), 100, null), z, 10);
        limpar();
        var r = dashboard.dashboard(a, dia, dia);
        assertEquals(2, r.quantidadeVendasFinalizadasPeriodo()); moeda("60", r.valorVendasFinalizadasPeriodo());
        moeda("30", r.ticketMedioFinalizadasPeriodo());
        assertEquals(2, r.maisVendidos().size());
        var primeiro = r.maisVendidos().get(0);
        assertEquals(x.getId(), primeiro.get("produtoId")); assertEquals("Produto X", primeiro.get("produtoNome"));
        assertEquals(5L, primeiro.get("quantidadeVendida")); moeda("50", primeiro.get("valorTotal"));
        assertEquals(y.getId(), r.maisVendidos().get(1).get("produtoId"));
    }

    @Test void rankingLimitaDezEDesempataPorId() {
        List<Long> ids = new ArrayList<>();
        Pedido p = pedido(a, "BALCAO", "FINALIZADO", dia.atTime(12, 0), 110, null);
        for (int i = 0; i < 11; i++) {
            Produto produto = produto(a, "Produto " + i); ids.add(produto.getId()); item(p, produto, 1);
        }
        limpar();
        var ranking = dashboard.dashboard(a, dia, dia).maisVendidos();
        assertEquals(10, ranking.size());
        assertEquals(ids.stream().sorted().limit(10).toList(), ranking.stream().map(m -> (Long)m.get("produtoId")).toList());
    }

    @Test void ocupacaoAgregadaPorEmpresa() {
        mesa(a, 1, "LIVRE"); mesa(a, 2, "OCUPADA"); mesa(a, 3, "RESERVADA");
        mesa(b, 1, "OCUPADA"); limpar();
        var r = dashboard.dashboard(a, dia, dia).mesas();
        assertEquals(3L, r.get("total")); assertEquals(1L, r.get("livres"));
        assertEquals(1L, r.get("ocupadas")); assertEquals(1L, r.get("outras"));
        moeda("33.33", r.get("percentualOcupacao"));
    }

    @Test void dashboardSemRegistrosMantemValoresZero() {
        limpar();
        var r = dashboard.dashboard(a, dia, dia);
        assertEquals(0, r.quantidadeVendasFinalizadasPeriodo()); moeda("0", r.valorVendasFinalizadasPeriodo());
        moeda("0", r.ticketMedioFinalizadasPeriodo()); assertTrue(r.maisVendidos().isEmpty());
        assertEquals(0L, r.mesas().get("total")); moeda("0", r.mesas().get("percentualOcupacao"));
    }

    private Map<String,Object> resumoEmpresa(Long empresa) {
        var anterior = SecurityContextHolder.getContext();
        var contexto = SecurityContextHolder.createEmptyContext();
        var principal = new UsuarioPrincipal("teste@example.invalid", "teste", List.of(), 1L, empresa, "Teste");
        contexto.setAuthentication(new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities()));
        try { SecurityContextHolder.setContext(contexto); return resumo.dia(dia); }
        finally { SecurityContextHolder.setContext(anterior); }
    }

    @Test void resumoAgrupaSaldoLiquidoSemDuplicarPedidosEMesas() {
        Mesa m = mesa(a, 1, "OCUPADA");
        Pedido parcial = pedido(a, "MESA", "ABERTO", dia.atTime(12, 0), 100, m.getId());
        Pagamento pg = pagamento(parcial, 30, null); pagamento(parcial, 20, null); pagamento(parcial, -10, pg);
        pedido(a, "BALCAO", "PRONTO", dia.atTime(12, 0), 25, null);
        Pedido pago = pedido(a, "DELIVERY", "EM_PREPARO", dia.atTime(12, 0), 20, null);
        pagamento(pago, 20, null);
        pedido(a, "BALCAO", "FINALIZADO", dia.atTime(12, 0), 90, null);
        pedido(b, "BALCAO", "ABERTO", dia.atTime(12, 0), 1000, null);
        limpar();
        var r = resumoEmpresa(a);
        moeda("85", r.get("totalEmAberto")); assertEquals(3, r.get("pedidosEmAberto"));
        assertEquals(2, r.get("pedidosComSaldoPendente")); assertEquals(1, r.get("mesasOcupadas"));
        Map<?,?> modalidades = (Map<?,?>) r.get("pendenciasPorModalidade");
        moeda("60", modalidades.get("MESA")); moeda("25", modalidades.get("BALCAO")); moeda("0", modalidades.get("DELIVERY"));
        moeda("70", r.get("faturamentoBruto")); moeda("10", r.get("totalEstornos")); moeda("60", r.get("faturamentoLiquido"));
    }

    @Test void resumoSemPedidosNaoCriaPendencias() {
        pedido(b, "BALCAO", "ABERTO", dia.atTime(12, 0), 100, null); limpar();
        var r = resumoEmpresa(a);
        moeda("0", r.get("totalEmAberto")); assertEquals(0, r.get("pedidosEmAberto"));
        assertEquals(0, r.get("pedidosComSaldoPendente")); assertEquals(0, r.get("mesasOcupadas"));
    }
    @Test void filtrosPedidosRespeitamEmpresaStatusTipoEMesa() {
        Mesa m = mesa(a, 12, "OCUPADA");
        Pedido alvo = pedido(a, "MESA", "ABERTO", dia.atTime(12, 0), 100, m.getId());
        pedido(a, "BALCAO", "ABERTO", dia.atTime(12, 0), 30, null);
        pedido(a, "MESA", "FINALIZADO", dia.atTime(12, 0), 30, null);
        pedido(b, "MESA", "ABERTO", dia.atTime(12, 0), 30, null);
        limpar();
        assertEquals(List.of(alvo.getId()), pedidos.buscarPorFiltros(a,"ABERTO","MESA",m.getId()).stream().map(Pedido::getId).toList());
        assertEquals(3, pedidos.buscarPorFiltros(a,null,null,null).size());
        assertEquals(2, pedidos.buscarPorFiltros(a,"ABERTO",null,null).size());
    }

    @Test void pendenciasDiferenciamAusenciaDeRegistroDeSaldoZerado() {
        Pedido sem = pedido(a,"BALCAO","ABERTO",dia.atTime(12,0),100,null);
        Pedido estornado = pedido(a,"BALCAO","ABERTO",dia.atTime(12,0),100,null);
        Pagamento original = pagamento(estornado,20,null); pagamento(estornado,-20,original);
        Pedido parcial = pedido(a,"DELIVERY","PRONTO",dia.atTime(12,0),80,null);
        pagamento(parcial,30,null);
        pedido(a,"BALCAO","FINALIZADO",dia.atTime(12,0),20,null);
        pedido(b,"BALCAO","ABERTO",dia.atTime(12,0),100,null);
        limpar();
        var anterior=SecurityContextHolder.getContext();
        var contexto=SecurityContextHolder.createEmptyContext();
        var principal=new UsuarioPrincipal("teste@example.invalid","teste",List.of(),1L,a,"Teste");
        contexto.setAuthentication(new UsernamePasswordAuthenticationToken(principal,null,principal.getAuthorities()));
        try {
            SecurityContextHolder.setContext(contexto);
            var linhas=pedidoService.listarPendencias();
            assertEquals(List.of(parcial.getId(),estornado.getId(),sem.getId()),linhas.stream().map(m->m.get("id")).toList());
            moeda("50",linhas.get(0).get("saldoPendente"));
            moeda("0",linhas.get(1).get("valorPago"));
            assertEquals(true,linhas.get(1).get("possuiRegistrosFinanceiros"));
            assertEquals(false,linhas.get(1).get("cancelamentoDireto"));
            assertEquals(false,linhas.get(2).get("possuiRegistrosFinanceiros"));
            assertEquals(true,linhas.get(2).get("cancelamentoDireto"));
        } finally { SecurityContextHolder.setContext(anterior); }
    }
}
