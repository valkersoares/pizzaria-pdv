package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.Mesa;
import br.com.pizzariapdv.dto.MesaStatusConsulta;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MesaRepository extends JpaRepository<Mesa, Long> {

    Optional<Mesa> findByIdAndEmpresaId(Long id, Long empresaId);

    List<Mesa> findByEmpresaId(Long empresaId);

    @Query("""
        SELECT new br.com.pizzariapdv.dto.MesaStatusConsulta(UPPER(m.status), COUNT(m.id))
        FROM Mesa m WHERE m.empresaId = :empresaId
        GROUP BY UPPER(m.status)
        """)
    List<MesaStatusConsulta> contarPorStatus(@Param("empresaId") Long empresaId);

    List<Mesa> findByEmpresaIdAndStatus(Long empresaId, String status);

    List<Mesa> findByEmpresaIdAndNumero(Long empresaId, Integer numero);
}
