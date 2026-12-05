package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.Pagamento;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface PagamentoRepository
        extends JpaRepository<Pagamento, Long> {

    // =====================================================
    // CONSULTAS LEGADAS - COMPATIBILIDADE
    // =====================================================

    List<Pagamento> findByPedidoId(Long pedidoId);

    boolean existsByPedidoId(Long pedidoId);

    // =====================================================
    // IDENTIFICACAO E SEGURANCA MULTIEMPRESA
    // =====================================================

    Optional<Pagamento> findByIdAndEmpresaId(
            Long id,
            Long empresaId);

    boolean existsByIdAndEmpresaId(
            Long id,
            Long empresaId);

    boolean existsByPedidoIdAndEmpresaId(
            Long pedidoId,
            Long empresaId);

    @Query("""
        SELECT p
        FROM Pagamento p
        JOIN FETCH p.pedido pedido
        WHERE p.id = :pagamentoId
        AND p.empresaId = :empresaId
        """)
    Optional<Pagamento> buscarPorIdEEmpresa(
            @Param("pagamentoId") Long pagamentoId,
            @Param("empresaId") Long empresaId);

    // =====================================================
    // PAGAMENTOS DE UM PEDIDO
    // =====================================================

    @Query("""
        SELECT p
        FROM Pagamento p
        JOIN FETCH p.pedido pedido
        WHERE pedido.id = :pedidoId
        AND p.empresaId = :empresaId
        ORDER BY p.pagoEm ASC, p.id ASC
        """)
    List<Pagamento> buscarPorPedidoEEmpresa(
            @Param("pedidoId") Long pedidoId,
            @Param("empresaId") Long empresaId);

    // =====================================================
    // SALDO FINANCEIRO DO PEDIDO
    // =====================================================

    /**
     * Soma liquida dos recebimentos e estornos.
     *
     * Recebimentos positivos.
     * Estornos negativos.
     *
     * Nao representa o saldo restante a pagar.
     */
    @Query("""
        SELECT COALESCE(SUM(p.valor), 0)
        FROM Pagamento p
        WHERE p.pedido.id = :pedidoId
        AND p.empresaId = :empresaId
        """)
    BigDecimal somarSaldoDoPedido(
            @Param("pedidoId") Long pedidoId,
            @Param("empresaId") Long empresaId);

    // =====================================================
    // TOTAL DE RECEBIMENTOS DO PEDIDO
    // =====================================================

    @Query("""
        SELECT COALESCE(SUM(p.valor), 0)
        FROM Pagamento p
        WHERE p.pedido.id = :pedidoId
        AND p.empresaId = :empresaId
        AND p.valor > 0
        """)
    BigDecimal somarRecebimentosDoPedido(
            @Param("pedidoId") Long pedidoId,
            @Param("empresaId") Long empresaId);

    // =====================================================
    // TOTAL DE ESTORNOS DO PEDIDO
    // =====================================================

    /**
     * Retorna o total estornado como valor positivo.
     */
    @Query("""
        SELECT COALESCE(SUM(-p.valor), 0)
        FROM Pagamento p
        WHERE p.pedido.id = :pedidoId
        AND p.empresaId = :empresaId
        AND p.valor < 0
        """)
    BigDecimal somarEstornosDoPedido(
            @Param("pedidoId") Long pedidoId,
            @Param("empresaId") Long empresaId);

    // =====================================================
    // PAGAMENTOS ORIGINAIS DO PEDIDO
    // =====================================================

    @Query("""
        SELECT p
        FROM Pagamento p
        WHERE p.pedido.id = :pedidoId
        AND p.empresaId = :empresaId
        AND p.valor > 0
        ORDER BY p.pagoEm ASC, p.id ASC
        """)
    List<Pagamento> buscarRecebimentosDoPedido(
            @Param("pedidoId") Long pedidoId,
            @Param("empresaId") Long empresaId);

    // =====================================================
    // ESTORNOS DO PEDIDO
    // =====================================================

    @Query("""
        SELECT p
        FROM Pagamento p
        WHERE p.pedido.id = :pedidoId
        AND p.empresaId = :empresaId
        AND p.valor < 0
        ORDER BY p.pagoEm ASC, p.id ASC
        """)
    List<Pagamento> buscarEstornosDoPedido(
            @Param("pedidoId") Long pedidoId,
            @Param("empresaId") Long empresaId);

    // =====================================================
    // ESTORNOS VINCULADOS AO PAGAMENTO ORIGINAL
    // =====================================================

    @Query("""
        SELECT p
        FROM Pagamento p
        WHERE p.empresaId = :empresaId
        AND p.pedido.id = :pedidoId
        AND p.pagamentoOriginalId = :pagamentoOriginalId
        AND p.valor < 0
        ORDER BY p.pagoEm ASC, p.id ASC
        """)
    List<Pagamento> buscarEstornosDoPagamentoOriginal(
            @Param("empresaId") Long empresaId,
            @Param("pedidoId") Long pedidoId,
            @Param("pagamentoOriginalId")
            Long pagamentoOriginalId);

    /**
     * Retorna o total ja estornado do pagamento
     * original como valor positivo.
     */
    @Query("""
        SELECT COALESCE(SUM(-p.valor), 0)
        FROM Pagamento p
        WHERE p.empresaId = :empresaId
        AND p.pedido.id = :pedidoId
        AND p.pagamentoOriginalId = :pagamentoOriginalId
        AND p.valor < 0
        """)
    BigDecimal somarEstornosDoPagamentoOriginal(
            @Param("empresaId") Long empresaId,
            @Param("pedidoId") Long pedidoId,
            @Param("pagamentoOriginalId")
            Long pagamentoOriginalId);

    // =====================================================
    // ESTORNOS HISTORICOS SEM VINCULO ORIGINAL
    // =====================================================

    /**
     * Identifica estornos anteriores a V4 que nao
     * possuem referencia ao pagamento original.
     */
    @Query("""
        SELECT p
        FROM Pagamento p
        WHERE p.empresaId = :empresaId
        AND p.pedido.id = :pedidoId
        AND p.valor < 0
        AND p.pagamentoOriginalId IS NULL
        ORDER BY p.pagoEm ASC, p.id ASC
        """)
    List<Pagamento> buscarEstornosSemVinculoOriginal(
            @Param("empresaId") Long empresaId,
            @Param("pedidoId") Long pedidoId);

    // =====================================================
    // CONTROLE DE IDEMPOTENCIA
    // =====================================================

    /**
     * Recupera todos os pagamentos pertencentes
     * a uma mesma operacao financeira.
     *
     * Uma operacao pode possuir varios pagamentos,
     * diferenciados pela sequencia da operacao.
     */
    @Query("""
        SELECT p
        FROM Pagamento p
        WHERE p.empresaId = :empresaId
        AND p.pedido.id = :pedidoId
        AND p.chaveIdempotencia = :chaveIdempotencia
        ORDER BY p.sequenciaOperacao ASC, p.id ASC
        """)
    List<Pagamento> buscarPorChaveIdempotencia(
            @Param("empresaId") Long empresaId,
            @Param("pedidoId") Long pedidoId,
            @Param("chaveIdempotencia")
            String chaveIdempotencia);

    boolean existsByEmpresaIdAndPedidoIdAndChaveIdempotencia(
            Long empresaId,
            Long pedidoId,
            String chaveIdempotencia);

    Optional<Pagamento>
        findByEmpresaIdAndPedidoIdAndChaveIdempotenciaAndSequenciaOperacao(
            Long empresaId,
            Long pedidoId,
            String chaveIdempotencia,
            Integer sequenciaOperacao);

    // =====================================================
    // PAGAMENTOS DA EMPRESA
    // =====================================================

    @Query("""
        SELECT p
        FROM Pagamento p
        JOIN FETCH p.pedido pedido
        WHERE p.empresaId = :empresaId
        ORDER BY p.pagoEm DESC, p.id DESC
        """)
    List<Pagamento> buscarPorEmpresa(
            @Param("empresaId") Long empresaId);

    // =====================================================
    // PAGAMENTOS POR PERIODO
    // =====================================================

    @Query("""
        SELECT p
        FROM Pagamento p
        JOIN FETCH p.pedido pedido
        WHERE p.empresaId = :empresaId
        AND p.pagoEm >= :inicio
        AND p.pagoEm < :fim
        ORDER BY p.pagoEm DESC, p.id DESC
        """)
    List<Pagamento> buscarPorPeriodo(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // PAGAMENTOS POR TURNO DE CAIXA
    // =====================================================

    @Query("""
        SELECT p
        FROM Pagamento p
        JOIN FETCH p.pedido pedido
        WHERE p.empresaId = :empresaId
        AND p.turnoCaixaId = :turnoCaixaId
        ORDER BY p.pagoEm ASC, p.id ASC
        """)
    List<Pagamento> buscarPorTurnoCaixa(
            @Param("empresaId") Long empresaId,
            @Param("turnoCaixaId") Long turnoCaixaId);

    // =====================================================
    // RECEBIMENTOS DO TURNO
    // =====================================================

    @Query("""
        SELECT COALESCE(SUM(p.valor), 0)
        FROM Pagamento p
        WHERE p.empresaId = :empresaId
        AND p.turnoCaixaId = :turnoCaixaId
        AND p.valor > 0
        """)
    BigDecimal somarRecebimentosDoTurno(
            @Param("empresaId") Long empresaId,
            @Param("turnoCaixaId") Long turnoCaixaId);

    // =====================================================
    // ESTORNOS DO TURNO
    // =====================================================

    /**
     * Retorna o total estornado como valor positivo.
     */
    @Query("""
        SELECT COALESCE(SUM(-p.valor), 0)
        FROM Pagamento p
        WHERE p.empresaId = :empresaId
        AND p.turnoCaixaId = :turnoCaixaId
        AND p.valor < 0
        """)
    BigDecimal somarEstornosDoTurno(
            @Param("empresaId") Long empresaId,
            @Param("turnoCaixaId") Long turnoCaixaId);

    // =====================================================
    // SALDO FINANCEIRO LIQUIDO DO TURNO
    // =====================================================

    @Query("""
        SELECT COALESCE(SUM(p.valor), 0)
        FROM Pagamento p
        WHERE p.empresaId = :empresaId
        AND p.turnoCaixaId = :turnoCaixaId
        """)
    BigDecimal somarSaldoDoTurno(
            @Param("empresaId") Long empresaId,
            @Param("turnoCaixaId") Long turnoCaixaId);

    // =====================================================
    // SALDO DO TURNO POR FORMA DE PAGAMENTO
    // =====================================================

    @Query("""
        SELECT COALESCE(SUM(p.valor), 0)
        FROM Pagamento p
        WHERE p.empresaId = :empresaId
        AND p.turnoCaixaId = :turnoCaixaId
        AND p.forma = :forma
        """)
    BigDecimal somarSaldoDoTurnoPorForma(
            @Param("empresaId") Long empresaId,
            @Param("turnoCaixaId") Long turnoCaixaId,
            @Param("forma") String forma);

    @Query("""
        SELECT p.forma, SUM(p.valor)
        FROM Pagamento p
        WHERE p.empresaId = :empresaId
        AND p.turnoCaixaId = :turnoCaixaId
        GROUP BY p.forma
        """)
    List<Object[]> saldoDoTurnoPorForma(
            @Param("empresaId") Long empresaId,
            @Param("turnoCaixaId") Long turnoCaixaId);

    // =====================================================
    // PAGAMENTOS HISTORICOS SEM TURNO
    // =====================================================

    /**
     * Consulta de compatibilidade para registros
     * anteriores a vinculacao explicita dos turnos.
     */
    @Query("""
        SELECT p
        FROM Pagamento p
        JOIN FETCH p.pedido pedido
        WHERE p.empresaId = :empresaId
        AND p.turnoCaixaId IS NULL
        AND p.pagoEm >= :inicio
        AND p.pagoEm < :fim
        ORDER BY p.pagoEm ASC, p.id ASC
        """)
    List<Pagamento> buscarSemTurnoPorPeriodo(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // PAGAMENTOS POR OPERADOR
    // =====================================================

    @Query("""
        SELECT p
        FROM Pagamento p
        JOIN FETCH p.pedido pedido
        WHERE p.empresaId = :empresaId
        AND p.usuarioId = :usuarioId
        AND p.pagoEm >= :inicio
        AND p.pagoEm < :fim
        ORDER BY p.pagoEm DESC, p.id DESC
        """)
    List<Pagamento> buscarPorOperadorEPeriodo(
            @Param("empresaId") Long empresaId,
            @Param("usuarioId") Long usuarioId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // FATURAMENTO LIQUIDO - COMPATIBILIDADE
    // =====================================================

    /**
     * Representa o fluxo liquido de recebimentos
     * no periodo, incluindo pagamentos parciais.
     */
    @Query("""
        SELECT COALESCE(SUM(p.valor), 0)
        FROM Pagamento p
        WHERE p.empresaId = :empresaId
        AND p.pagoEm >= :inicio
        AND p.pagoEm < :fim
        """)
    BigDecimal somarFaturamento(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // FATURAMENTO BRUTO - COMPATIBILIDADE
    // =====================================================

    @Query("""
        SELECT COALESCE(SUM(p.valor), 0)
        FROM Pagamento p
        WHERE p.empresaId = :empresaId
        AND p.pagoEm >= :inicio
        AND p.pagoEm < :fim
        AND p.valor > 0
        """)
    BigDecimal somarFaturamentoBruto(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // TOTAL ESTORNADO - COMPATIBILIDADE
    // =====================================================

    /**
     * Mantem o retorno negativo da consulta original.
     *
     * Os consumidores existentes podem depender
     * dessa convencao.
     */
    @Query("""
        SELECT COALESCE(SUM(p.valor), 0)
        FROM Pagamento p
        WHERE p.empresaId = :empresaId
        AND p.pagoEm >= :inicio
        AND p.pagoEm < :fim
        AND p.valor < 0
        """)
    BigDecimal somarEstornos(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // PEDIDOS DISTINTOS COM MOVIMENTO FINANCEIRO
    // =====================================================

    @Query("""
        SELECT COUNT(DISTINCT p.pedido.id)
        FROM Pagamento p
        WHERE p.empresaId = :empresaId
        AND p.pagoEm >= :inicio
        AND p.pagoEm < :fim
        """)
    Long contarPedidosPagos(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // PEDIDOS DISTINTOS COM RECEBIMENTOS POSITIVOS
    // =====================================================

    /**
     * Conta pedidos com recebimentos no periodo.
     *
     * Nao representa necessariamente vendas
     * finalizadas no mesmo periodo.
     */
    @Query("""
        SELECT COUNT(DISTINCT p.pedido.id)
        FROM Pagamento p
        WHERE p.empresaId = :empresaId
        AND p.pagoEm >= :inicio
        AND p.pagoEm < :fim
        AND p.valor > 0
        """)
    Long contarVendasComRecebimento(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // QUANTIDADE DE PEDIDOS COM ESTORNOS
    // =====================================================

    @Query("""
        SELECT COUNT(DISTINCT p.pedido.id)
        FROM Pagamento p
        WHERE p.empresaId = :empresaId
        AND p.pagoEm >= :inicio
        AND p.pagoEm < :fim
        AND p.valor < 0
        """)
    Long contarPedidosEstornados(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // FATURAMENTO POR FORMA DE PAGAMENTO
    // =====================================================

    @Query("""
        SELECT p.forma, SUM(p.valor)
        FROM Pagamento p
        WHERE p.empresaId = :empresaId
        AND p.pagoEm >= :inicio
        AND p.pagoEm < :fim
        GROUP BY p.forma
        """)
    List<Object[]> faturamentoPorForma(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // FATURAMENTO POR MODALIDADE DE ATENDIMENTO
    // =====================================================

    @Query("""
        SELECT p.pedido.tipo, SUM(p.valor)
        FROM Pagamento p
        WHERE p.empresaId = :empresaId
        AND p.pagoEm >= :inicio
        AND p.pagoEm < :fim
        GROUP BY p.pedido.tipo
        """)
    List<Object[]> faturamentoPorModalidade(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // TOTAL DE TROCO POR PERIODO
    // =====================================================

    @Query("""
        SELECT COALESCE(SUM(p.troco), 0)
        FROM Pagamento p
        WHERE p.empresaId = :empresaId
        AND p.pagoEm >= :inicio
        AND p.pagoEm < :fim
        AND p.valor > 0
        """)
    BigDecimal somarTroco(
            @Param("empresaId") Long empresaId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim);

    // =====================================================
    // TOTAL DE TROCO POR TURNO
    // =====================================================

    @Query("""
        SELECT COALESCE(SUM(p.troco), 0)
        FROM Pagamento p
        WHERE p.empresaId = :empresaId
        AND p.turnoCaixaId = :turnoCaixaId
        AND p.valor > 0
        """)
    BigDecimal somarTrocoDoTurno(
            @Param("empresaId") Long empresaId,
            @Param("turnoCaixaId") Long turnoCaixaId);
}