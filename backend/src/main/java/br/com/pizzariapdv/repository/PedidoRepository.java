package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.Pedido;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface PedidoRepository extends JpaRepository<Pedido, Long> {

    // =====================================================
    // CONSULTAS POR EMPRESA
    // =====================================================

    List<Pedido> findByEmpresaId(Long empresaId);

    Optional<Pedido> findByIdAndEmpresaId(
            Long id,
            Long empresaId);

    List<Pedido> findByEmpresaIdAndStatus(
            Long empresaId,
            String status);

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
    // CONSULTAS POR PERIODO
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
    // PEDIDOS FINALIZADOS POR PERIODO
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
    // FILA DE RETIRADA DO BALCAO
    // =====================================================

    List<Pedido> findByEmpresaIdAndTipoAndStatusAndEntregueEmIsNullOrderByFinalizadoEmAsc(
            Long empresaId,
            String tipo,
            String status);
}