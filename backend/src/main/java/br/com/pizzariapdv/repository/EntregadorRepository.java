package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.Entregador;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface EntregadorRepository extends JpaRepository<Entregador, Long> {

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query(
            "select e from Entregador e where e.id = ?1 and e.empresaId = ?2")
    Optional<Entregador> buscarParaAtualizacao(Long id, Long empresaId);

    List<Entregador> findByEmpresaId(Long empresaId);

    Optional<Entregador> findByIdAndEmpresaId(Long id, Long empresaId);

    List<Entregador> findByEmpresaIdAndAtivoTrue(Long empresaId);
}
