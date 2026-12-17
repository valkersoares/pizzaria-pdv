package br.com.pizzariapdv.service;

import br.com.pizzariapdv.dto.RelatorioPeriodo;
import br.com.pizzariapdv.repository.RelatorioPeriodoRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

@Service
@Transactional(readOnly=true, isolation=Isolation.REPEATABLE_READ)
@PreAuthorize("hasAnyRole('ADMIN','GERENTE')")
public class RelatorioPeriodoService {
    private final EmpresaAtual sessao;
    private final RelatorioPeriodoRepository repo;
    public RelatorioPeriodoService(EmpresaAtual sessao, RelatorioPeriodoRepository repo) {
        this.sessao=sessao;
        this.repo=repo;
    }

    public RelatorioPeriodo consultar(LocalDate inicio, LocalDate fim) {
        if (inicio==null || fim==null || inicio.isAfter(fim) || fim.isAfter(LocalDate.now())
                || inicio.getYear()<2 || ChronoUnit.DAYS.between(inicio,fim)>=366)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Informe um período de até 366 dias, sem datas futuras.");
        Long empresa=sessao.idObrigatorio();
        long dias=ChronoUnit.DAYS.between(inicio,fim)+1;
        return new RelatorioPeriodo(repo.consultar(empresa,inicio,fim,true),
                repo.consultar(empresa,inicio.minusDays(dias),inicio.minusDays(1),false));
    }
}
