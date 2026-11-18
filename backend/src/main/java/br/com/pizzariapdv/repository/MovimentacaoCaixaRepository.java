package br.com.pizzariapdv.repository;

import br.com.pizzariapdv.model.MovimentacaoCaixa;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface MovimentacaoCaixaRepository extends JpaRepository<MovimentacaoCaixa, Long> {

    List<MovimentacaoCaixa> findByEmpresaId(Long empresaId);

    List<MovimentacaoCaixa> findByEmpresaIdAndTipo(Long empresaId, String tipo);

    List<MovimentacaoCaixa> findByEmpresaIdAndCriadoEmBetween(Long empresaId, LocalDateTime inicio, LocalDateTime fim);

    List<MovimentacaoCaixa> findByEmpresaIdAndCriadoEmAfterOrderByCriadoEmAsc(Long empresaId, LocalDateTime inicio);

    // Ultima movimentacao de um tipo (usada para achar o turno aberto)
    List<MovimentacaoCaixa> findTop20ByEmpresaIdAndTipoOrderByCriadoEmDesc(Long empresaId, String tipo);
}
