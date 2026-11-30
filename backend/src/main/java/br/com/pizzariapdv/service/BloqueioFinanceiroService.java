package br.com.pizzariapdv.service;

import br.com.pizzariapdv.model.Empresa;
import br.com.pizzariapdv.repository.EmpresaRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class BloqueioFinanceiroService {

    private final EmpresaRepository empresaRepository;

    public BloqueioFinanceiroService(
            EmpresaRepository empresaRepository) {

        this.empresaRepository = empresaRepository;
    }

    // =====================================================
    // BLOQUEIO FINANCEIRO POR EMPRESA
    // =====================================================

    @Transactional(propagation = Propagation.MANDATORY)
    public void bloquear(Long empresaId) {

        validarEmpresaId(empresaId);

        Empresa empresa = empresaRepository
                .buscarParaAtualizacao(empresaId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Empresa nao encontrada."));

        if (!Boolean.TRUE.equals(empresa.getAtivo())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Empresa inativa. Operacao nao permitida.");
        }
    }

    // =====================================================
    // VALIDACAO DO IDENTIFICADOR
    // =====================================================

    private void validarEmpresaId(Long empresaId) {

        if (empresaId == null || empresaId <= 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Identificador da empresa invalido.");
        }
    }
}