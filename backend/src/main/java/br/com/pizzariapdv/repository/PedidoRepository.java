package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.Pedido;
import br.com.pizzariapdv.dto.PedidoSaldoConsulta;
import br.com.pizzariapdv.dto.PedidoPendenciaConsulta;
import br.com.pizzariapdv.dto.ProdutoVendidoConsulta;
import org.springframework.data.domain.Pageable;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface PedidoRepository extends JpaRepository<Pedido, Long>, JpaSpecificationExecutor<Pedido> {

    // =====================================================
    // CONSULTAS POR EMPRESA
    // =====================================================

    List<Pedido> findByEmpresaId(Long empresaId);

    Optional<Pedido> findByIdAndEmpresaId(
            Long id,
            Long empresaId);

    boolean existsByIdAndEmpresaId(
            Long id,
            Long empresaId);

    List<Pedido> findByEmpresaIdAndStatus(
            Long empresaId,
            String status);

    List<Pedido> findByEmpresaIdAndStatusIn(
            Long empresaId,
            List<String> status);

    List<Pedido> findByEmpresaIdAndTipo(
            Long empresaId,
            String tipo);

    List<Pedido> findByEmpresaIdAndCriadoEmBetween(
            Long empresaId,
            LocalDateTime inicio,
            LocalDateTime fim);

    // =====================================================
    // CONTROLE DE CONCORRENCIA
    // =====================================================

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        SELECT p
        FROM Pedido p
        WHERE p.id = :pedidoId
        AND p.empresaId = :empresaId
        """)
    Optional<Pedido> buscarParaAtualizacao(
            @Param("pedidoId") Long pedidoId,
            @Param("empresaId") Long empresaId);

    // =====================================================
    // CONTROLE DE MESAS
    // =====================================================

    List<Pedido> findByEmpresaIdAndMesaId(
            Long empresaId,
            Long mesaId);

    List<Pedido> findByEmpresaIdAndMesaIdAndStatus(
            Long empresaId,
            Long mesaId,
            String status);

    List<Pedido> findByEmpresaIdAndMesaIdAndStatusIn(
            Long empresaId,
            Long mesaId,
            List<String> status);

    boolean existsByEmpresaIdAndMesaIdAndStatusIn(
            Long empresaId,
            Long mesaId,
            List<String> status);

    // =====================================================
    // PEDIDOS OPERACIONAIS ATIVOS
    // =====================================================

    @Query("""
        SELECT p
        FROM Pedido p
        WHERE p.empresaId = :empresaId
        AND p.status IN (
            'ABERTO',
            'EM_PREPARO',
            'PRONTO',
            'EM_ENTREGA'
        )
        ORDER BY p.criadoEm ASC, p.id ASC
        """)
    List<Pedido> buscarPedidosAtivos(
            @Param("empresaId") Long empresaId);

    /** Filtros aplicados antes de carregar entidades e suas colecoes. */
    default List<Pedido> buscarPorFiltros(Long empresaId, String status, String tipo, Long mesaId) {
        return findAll((root, query, cb) -> {
            List<Predicate> filtros = new ArrayList<>();
            filtros.add(cb.equal(root.get("empresaId"), empresaId));
            if (status != null) filtros.add(cb.equal(root.get("status"), status));
            if (tipo != null) filtros.add(cb.equal(root.get("tipo"), tipo));
            if (mesaId != null) filtros.add(cb.equal(root.get("mesaId"), mesaId));
            return cb.and(filtros.toArray(Predicate[]::new));
        });
    }

    @Query("""
        SELECT new br.com.pizzariapdv.dto.PedidoPendenciaConsulta(
            p.id, p.tipo, p.status, p.clienteNome, p.mesaId, p.criadoEm, p.total,
            COALESCE(SUM(pg.valor), 0), COUNT(pg.id))
        FROM Pedido p LEFT JOIN p.pagamentos pg ON pg.empresaId = :empresaId
        WHERE p.empresaId = :empresaId
          AND p.status IN ('ABERTO', 'EM_PREPARO', 'PRONTO', 'EM_ENTREGA')
        GROUP BY p.id, p.tipo, p.status, p.clienteNome, p.mesaId, p.criadoEm, p.total
        ORDER BY p.id DESC
        """)
    List<PedidoPendenciaConsulta> buscarPendenciasOperacionais(@Param("empresaId") Long empresaId);

    /** Uma linha por pedido ativo, inclusive quando nao possui pagamentos. */
    @Query("""
        SELECT new br.com.pizzariapdv.dto.PedidoSaldoConsulta(
            p.tipo, p.mesaId, p.total, COALESCE(SUM(pg.valor), 0))
        FROM Pedido p
        LEFT JOIN p.pagamentos pg ON pg.empresaId = :empresaId
        WHERE p.empresaId = :empresaId
        AND p.status IN ('ABERTO', 'EM_PREPARO', 'PRONTO', 'EM_ENTREGA')
        GROUP BY p.id, p.tipo, p.mesaId, p.total, p.criadoEm
        ORDER BY p.criadoEm ASC, p.id ASC
        """)
    List<PedidoSaldoConsulta> buscarSaldosPedidosAtivos(@Param("empresaId") Long empresaId);

    /** Ranking agregado no banco; Pageable limita o resultado, sem consulta de contagem. */
    @Query("""
        SELECT new br.com.pizzariapdv.dto.ProdutoVendidoConsulta(
            i.produtoId, SUM(i.quantidade), SUM(i.total))
        FROM Pedido p JOIN p.itens i
        WHERE p.empresaId = :empresaId
        AND p.status = 'FINALIZADO'
        AND p.finalizadoEm >= :inicio AND p.finalizadoEm < :fim
        AND i.produtoId IS NOT NULL AND i.quantidade > 0
        GROUP BY i.produtoId
        ORDER BY SUM(i.quantidade) DESC, i.produtoId ASC
        """)
    List<ProdutoVendidoConsulta> buscarRankingProdutos(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim,
            Pageable pageable);

    // =====================================================
    // PEDIDOS ATIVOS POR MODALIDADE
    // =====================================================

    @Query("""
        SELECT p
        FROM Pedido p
        WHERE p.empresaId = :empresaId
        AND p.tipo = :tipo
        AND p.status IN (
            'ABERTO',
            'EM_PREPARO',
            'PRONTO',
            'EM_ENTREGA'
        )
        ORDER BY p.criadoEm ASC, p.id ASC
        """)
    List<Pedido> buscarPedidosAtivosPorTipo(
            @Param("empresaId") Long empresaId,
            @Param("tipo") String tipo);

    // =====================================================
    // PEDIDOS ATIVOS COM RECEBIMENTOS
    // =====================================================

    /**
     * Identifica pedidos ativos que possuem
     * pelo menos um recebimento positivo.
     *
     * Inclui pedidos cujos recebimentos possam
     * ter sido posteriormente estornados.
     */
    @Query("""
        SELECT p
        FROM Pedido p
        WHERE p.empresaId = :empresaId
        AND p.status IN (
            'ABERTO',
            'EM_PREPARO',
            'PRONTO',
            'EM_ENTREGA'
        )
        AND EXISTS (
            SELECT pg.id
            FROM Pagamento pg
            WHERE pg.pedido.id = p.id
            AND pg.empresaId = :empresaId
            AND pg.valor > 0
        )
        ORDER BY p.criadoEm ASC, p.id ASC
        """)
    List<Pedido> buscarPedidosAtivosComRecebimentos(
            @Param("empresaId") Long empresaId);

    // =====================================================
    // PEDIDOS COM PAGAMENTO PARCIAL
    // =====================================================

    /**
     * Pedidos ativos cujo saldo liquido recebido
     * e maior que zero e menor que o total.
     *
     * Os estornos reduzem o saldo recebido.
     */
    @Query("""
        SELECT p
        FROM Pedido p
        WHERE p.empresaId = :empresaId
        AND p.status IN (
            'ABERTO',
            'EM_PREPARO',
            'PRONTO',
            'EM_ENTREGA'
        )
        AND (
            SELECT COALESCE(SUM(pg.valor), 0)
            FROM Pagamento pg
            WHERE pg.pedido.id = p.id
            AND pg.empresaId = :empresaId
        ) > 0
        AND (
            SELECT COALESCE(SUM(pg.valor), 0)
            FROM Pagamento pg
            WHERE pg.pedido.id = p.id
            AND pg.empresaId = :empresaId
        ) < p.total
        ORDER BY p.criadoEm ASC, p.id ASC
        """)
    List<Pedido> buscarPedidosComPagamentoParcial(
            @Param("empresaId") Long empresaId);

    // =====================================================
    // PEDIDOS COM SALDO PENDENTE
    // =====================================================

    /**
     * Inclui pedidos sem pagamentos e pedidos
     * parcialmente pagos.
     */
    @Query("""
        SELECT p
        FROM Pedido p
        WHERE p.empresaId = :empresaId
        AND p.status IN (
            'ABERTO',
            'EM_PREPARO',
            'PRONTO',
            'EM_ENTREGA'
        )
        AND p.total > (
            SELECT COALESCE(SUM(pg.valor), 0)
            FROM Pagamento pg
            WHERE pg.pedido.id = p.id
            AND pg.empresaId = :empresaId
        )
        ORDER BY p.criadoEm ASC, p.id ASC
        """)
    List<Pedido> buscarPedidosComSaldoPendente(
            @Param("empresaId") Long empresaId);

    // =====================================================
    // PEDIDOS QUITADOS AINDA ATIVOS
    // =====================================================

    /**
     * Consulta de diagnostico financeiro.
     *
     * Identifica pedidos de valor positivo que
     * possuem saldo recebido igual ao total,
     * mas ainda nao foram finalizados.
     *
     * Nao realiza finalizacao automatica.
     */
    @Query("""
        SELECT p
        FROM Pedido p
        WHERE p.empresaId = :empresaId
        AND p.status IN (
            'ABERTO',
            'EM_PREPARO',
            'PRONTO',
            'EM_ENTREGA'
        )
        AND p.total > 0
        AND p.total = (
            SELECT COALESCE(SUM(pg.valor), 0)
            FROM Pagamento pg
            WHERE pg.pedido.id = p.id
            AND pg.empresaId = :empresaId
        )
        ORDER BY p.criadoEm ASC, p.id ASC
        """)
    List<Pedido> buscarPedidosQuitadosAindaAtivos(
            @Param("empresaId") Long empresaId);

    // =====================================================
    // PEDIDOS COM RECEBIMENTOS ACIMA DO TOTAL
    // =====================================================

    /**
     * Consulta de auditoria.
     *
     * Identifica divergencias entre o valor
     * do pedido e os recebimentos liquidos.
     */
    @Query("""
        SELECT p
        FROM Pedido p
        WHERE p.empresaId = :empresaId
        AND (
            SELECT COALESCE(SUM(pg.valor), 0)
            FROM Pagamento pg
            WHERE pg.pedido.id = p.id
            AND pg.empresaId = :empresaId
        ) > p.total
        ORDER BY p.criadoEm DESC, p.id DESC
        """)
    List<Pedido> buscarPedidosComRecebimentoExcedente(
            @Param("empresaId") Long empresaId);

    // =====================================================
    // PEDIDOS COM SALDO FINANCEIRO NEGATIVO
    // =====================================================

    /**
     * Consulta de auditoria.
     *
     * Identifica pedidos cujos estornos superam
     * os recebimentos registrados.
     */
    @Query("""
        SELECT p
        FROM Pedido p
        WHERE p.empresaId = :empresaId
        AND (
            SELECT COALESCE(SUM(pg.valor), 0)
            FROM Pagamento pg
            WHERE pg.pedido.id = p.id
            AND pg.empresaId = :empresaId
        ) < 0
        ORDER BY p.criadoEm DESC, p.id DESC
        """)
    List<Pedido> buscarPedidosComSaldoFinanceiroNegativo(
            @Param("empresaId") Long empresaId);

    // =====================================================
    // PEDIDOS FINALIZADOS COM DIVERGENCIA FINANCEIRA
    // =====================================================

    /**
     * Identifica pedidos finalizados cujo saldo
     * liquido recebido difere do total registrado.
     */
    @Query("""
        SELECT p
        FROM Pedido p
        WHERE p.empresaId = :empresaId
        AND p.status = 'FINALIZADO'
        AND p.total <> (
            SELECT COALESCE(SUM(pg.valor), 0)
            FROM Pagamento pg
            WHERE pg.pedido.id = p.id
            AND pg.empresaId = :empresaId
        )
        ORDER BY p.finalizadoEm DESC, p.id DESC
        """)
    List<Pedido> buscarFinalizadosComDivergenciaFinanceira(
            @Param("empresaId") Long empresaId);

    // =====================================================
    // PEDIDOS CANCELADOS COM SALDO FINANCEIRO
    // =====================================================

    /**
     * Pedidos cancelados devem possuir saldo
     * financeiro liquido igual a zero.
     */
    @Query("""
        SELECT p
        FROM Pedido p
        WHERE p.empresaId = :empresaId
        AND p.status = 'CANCELADO'
        AND (
            SELECT COALESCE(SUM(pg.valor), 0)
            FROM Pagamento pg
            WHERE pg.pedido.id = p.id
            AND pg.empresaId = :empresaId
        ) <> 0
        ORDER BY p.criadoEm DESC, p.id DESC
        """)
    List<Pedido> buscarCanceladosComSaldoFinanceiro(
            @Param("empresaId") Long empresaId);

    // =====================================================
    // CONSULTAS POR PERIODO - COMPATIBILIDADE
    // =====================================================

    List<Pedido> findByEmpresaIdAndStatusAndCriadoEmBetween(
            Long empresaId,
            String status,
            LocalDateTime inicio,
            LocalDateTime fim);

    List<Pedido> findByEmpresaIdAndStatusInAndCriadoEmBetween(
            Long empresaId,
            List<String> status,
            LocalDateTime inicio,
            LocalDateTime fim);

    // =====================================================
    // PEDIDOS CRIADOS POR PERIODO
    // =====================================================

    @Query("""
        SELECT p
        FROM Pedido p
        WHERE p.empresaId = :empresaId
        AND p.criadoEm >= :inicio
        AND p.criadoEm < :fim
        ORDER BY p.criadoEm DESC, p.id DESC
        """)
    List<Pedido> buscarCriadosPorPeriodo(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // PEDIDOS FINALIZADOS POR PERIODO - COMPATIBILIDADE
    // =====================================================

    @Query("""
        SELECT p
        FROM Pedido p
        WHERE p.empresaId = :empresaId
        AND p.status = :status
        AND p.finalizadoEm >= :inicio
        AND p.finalizadoEm < :fim
        ORDER BY p.finalizadoEm DESC, p.id DESC
        """)
    List<Pedido> buscarFinalizadosPorPeriodo(
            @Param("empresaId") Long empresaId,
            @Param("status") String status,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // VENDAS FINALIZADAS NAO CANCELADAS
    // =====================================================

    @Query("""
        SELECT p
        FROM Pedido p
        WHERE p.empresaId = :empresaId
        AND p.status = 'FINALIZADO'
        AND p.finalizadoEm >= :inicio
        AND p.finalizadoEm < :fim
        ORDER BY p.finalizadoEm DESC, p.id DESC
        """)
    List<Pedido> buscarVendasFinalizadasPorPeriodo(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // HISTORICO DE VENDAS FINALIZADAS
    // =====================================================

    /**
     * Inclui vendas posteriormente canceladas,
     * desde que possuam data de finalizacao.
     *
     * Permite preservar o historico da venda
     * independentemente do estorno posterior.
     */
    @Query("""
        SELECT p
        FROM Pedido p
        WHERE p.empresaId = :empresaId
        AND p.status IN ('FINALIZADO', 'CANCELADO')
        AND p.finalizadoEm >= :inicio
        AND p.finalizadoEm < :fim
        ORDER BY p.finalizadoEm DESC, p.id DESC
        """)
    List<Pedido> buscarHistoricoVendasPorPeriodo(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // QUANTIDADE DE VENDAS FINALIZADAS
    // =====================================================

    @Query("""
        SELECT COUNT(p.id)
        FROM Pedido p
        WHERE p.empresaId = :empresaId
        AND p.status = 'FINALIZADO'
        AND p.finalizadoEm >= :inicio
        AND p.finalizadoEm < :fim
        """)
    Long contarVendasFinalizadas(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // QUANTIDADE HISTORICA DE VENDAS
    // =====================================================

    @Query("""
        SELECT COUNT(p.id)
        FROM Pedido p
        WHERE p.empresaId = :empresaId
        AND p.status IN ('FINALIZADO', 'CANCELADO')
        AND p.finalizadoEm >= :inicio
        AND p.finalizadoEm < :fim
        """)
    Long contarHistoricoVendas(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // VALOR DAS VENDAS FINALIZADAS NAO CANCELADAS
    // =====================================================

    @Query("""
        SELECT COALESCE(SUM(p.total), 0)
        FROM Pedido p
        WHERE p.empresaId = :empresaId
        AND p.status = 'FINALIZADO'
        AND p.finalizadoEm >= :inicio
        AND p.finalizadoEm < :fim
        """)
    BigDecimal somarVendasFinalizadas(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // VALOR HISTORICO DAS VENDAS
    // =====================================================

    /**
     * Soma o valor das vendas originalmente
     * finalizadas no periodo.
     *
     * Inclui vendas posteriormente canceladas.
     *
     * Nao representa o fluxo financeiro liquido.
     */
    @Query("""
        SELECT COALESCE(SUM(p.total), 0)
        FROM Pedido p
        WHERE p.empresaId = :empresaId
        AND p.status IN ('FINALIZADO', 'CANCELADO')
        AND p.finalizadoEm >= :inicio
        AND p.finalizadoEm < :fim
        """)
    BigDecimal somarHistoricoVendas(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // VENDAS FINALIZADAS POR MODALIDADE
    // =====================================================

    @Query("""
        SELECT p.tipo, COUNT(p.id), SUM(p.total)
        FROM Pedido p
        WHERE p.empresaId = :empresaId
        AND p.status = 'FINALIZADO'
        AND p.finalizadoEm >= :inicio
        AND p.finalizadoEm < :fim
        GROUP BY p.tipo
        """)
    List<Object[]> totalizarVendasPorModalidade(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // TAXAS DE SERVICO DAS VENDAS FINALIZADAS
    // =====================================================

    @Query("""
        SELECT COALESCE(SUM(p.taxaServicoValor), 0)
        FROM Pedido p
        WHERE p.empresaId = :empresaId
        AND p.status = 'FINALIZADO'
        AND p.finalizadoEm >= :inicio
        AND p.finalizadoEm < :fim
        """)
    BigDecimal somarTaxasServicoDasVendas(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // TAXAS DE ENTREGA DAS VENDAS FINALIZADAS
    // =====================================================

    @Query("""
        SELECT COALESCE(SUM(p.taxaEntrega), 0)
        FROM Pedido p
        WHERE p.empresaId = :empresaId
        AND p.status = 'FINALIZADO'
        AND p.finalizadoEm >= :inicio
        AND p.finalizadoEm < :fim
        """)
    BigDecimal somarTaxasEntregaDasVendas(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // DESCONTOS GERAIS DAS VENDAS FINALIZADAS
    // =====================================================

    /**
     * Soma somente os descontos gerais dos pedidos.
     *
     * Nao inclui os descontos individuais dos itens.
     */
    @Query("""
        SELECT COALESCE(SUM(p.desconto), 0)
        FROM Pedido p
        WHERE p.empresaId = :empresaId
        AND p.status = 'FINALIZADO'
        AND p.finalizadoEm >= :inicio
        AND p.finalizadoEm < :fim
        """)
    BigDecimal somarDescontosGeraisDasVendas(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // FILA DE RETIRADA DO BALCAO
    // =====================================================

    List<Pedido> findByEmpresaIdAndTipoAndStatusAndEntregueEmIsNullOrderByFinalizadoEmAsc(
            Long empresaId,
            String tipo,
            String status);
}