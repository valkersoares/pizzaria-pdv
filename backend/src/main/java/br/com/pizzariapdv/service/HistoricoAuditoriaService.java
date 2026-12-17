package br.com.pizzariapdv.service;

import br.com.pizzariapdv.dto.HistoricoAuditoria;
import br.com.pizzariapdv.dto.FiltroAuditoria;
import org.springframework.transaction.annotation.Isolation;
import br.com.pizzariapdv.repository.HistoricoAuditoriaRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@PreAuthorize("hasRole('ADMIN')")
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
public class HistoricoAuditoriaService {
    private final HistoricoAuditoriaRepository repo;
    private final EmpresaAtual sessao;

    public HistoricoAuditoriaService(HistoricoAuditoriaRepository repo, EmpresaAtual sessao) {
        this.repo = repo;
        this.sessao = sessao;
    }

    public HistoricoAuditoria<?> consultar(String tipo, int pagina, int tamanho, FiltroAuditoria filtro) {
        if (pagina < 0 || tamanho < 1 || tamanho > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Use página a partir de 0 e tamanho de 1 a 100.");
        }
        if (!List.of("cancelamentos", "permissoes", "autorizacoes", "financeiro").contains(tipo)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Histórico inexistente.");
        }
        if (filtro.inicio() != null && filtro.fim() != null && filtro.inicio().isAfter(filtro.fim())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Período inválido.");
        }
        for (String campo : new String[]{filtro.busca(), filtro.operador(), filtro.operacao()}) {
            if (campo != null && campo.length() > 200)
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Filtro muito longo.");
        }
        return repo.consultar(sessao.idObrigatorio(), tipo, pagina, tamanho, filtro);
    }
}
