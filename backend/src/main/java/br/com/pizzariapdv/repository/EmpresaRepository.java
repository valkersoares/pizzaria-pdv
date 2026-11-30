package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.Empresa;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface EmpresaRepository
        extends JpaRepository<Empresa, Long> {

    // =====================================================
    // BLOQUEIO TRANSACIONAL DA EMPRESA
    // =====================================================

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        SELECT e
        FROM Empresa e
        WHERE e.id = :empresaId
        """)
    Optional<Empresa> buscarParaAtualizacao(
            @Param("empresaId") Long empresaId);

}