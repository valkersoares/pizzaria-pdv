package br.com.pizzariapdv.service;

import br.com.pizzariapdv.model.Adicional;
import br.com.pizzariapdv.model.AdicionalTamanho;
import br.com.pizzariapdv.model.Tamanho;

import br.com.pizzariapdv.repository.AdicionalRepository;
import br.com.pizzariapdv.repository.AdicionalTamanhoRepository;
import br.com.pizzariapdv.repository.TamanhoRepository;

import br.com.pizzariapdv.security.EmpresaAtual;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

@Service
public class AdicionalTamanhoService {

    private static final BigDecimal PRECO_MAXIMO =
            new BigDecimal("99999999.99");

    private final AdicionalTamanhoRepository repository;
    private final AdicionalRepository adicionalRepository;
    private final TamanhoRepository tamanhoRepository;
    private final EmpresaAtual empresaAtual;

    public AdicionalTamanhoService(
            AdicionalTamanhoRepository repository,
            AdicionalRepository adicionalRepository,
            TamanhoRepository tamanhoRepository,
            EmpresaAtual empresaAtual
    ) {
        this.repository = repository;
        this.adicionalRepository = adicionalRepository;
        this.tamanhoRepository = tamanhoRepository;
        this.empresaAtual = empresaAtual;
    }

    // =====================================================
    // LISTAGEM GERAL
    // =====================================================

    @Transactional(readOnly = true)
    public List<AdicionalTamanho> listar() {

        return repository
                .findByEmpresaIdOrderByAdicionalIdAscTamanhoIdAsc(
                        empresaAtual.id()
                );
    }

    // =====================================================
    // LISTAR PREÇOS DE UM ADICIONAL
    // =====================================================

    @Transactional(readOnly = true)
    public List<AdicionalTamanho> listarPorAdicional(
            Long adicionalId
    ) {

        Long empresaId = empresaAtual.id();

        buscarAdicional(empresaId, adicionalId);

        return repository.findByEmpresaIdAndAdicionalId(
                empresaId,
                adicionalId
        );
    }

    // =====================================================
    // LISTAR PREÇOS POR TAMANHO
    // =====================================================

    @Transactional(readOnly = true)
    public List<AdicionalTamanho> listarPorTamanho(
            Long tamanhoId
    ) {

        Long empresaId = empresaAtual.id();

        buscarTamanho(empresaId, tamanhoId);

        return repository.findByEmpresaIdAndTamanhoId(
                empresaId,
                tamanhoId
        );
    }

    // =====================================================
    // BUSCAR CONFIGURAÇÃO POR ID
    // =====================================================

    @Transactional(readOnly = true)
    public AdicionalTamanho buscar(Long id) {

        return repository
                .findByIdAndEmpresaId(id, empresaAtual.id())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Configuração de preço não encontrada."
                ));
    }

    // =====================================================
    // CADASTRAR OU ATUALIZAR PREÇO
    // =====================================================

    @Transactional
    public AdicionalTamanho salvar(
            Long adicionalId,
            Long tamanhoId,
            BigDecimal preco,
            Boolean ativo
    ) {

        Long empresaId = empresaAtual.id();

        validarPreco(preco);

        buscarAdicional(empresaId, adicionalId);
        buscarTamanho(empresaId, tamanhoId);

        AdicionalTamanho configuracao = repository
                .findByEmpresaIdAndAdicionalIdAndTamanhoId(
                        empresaId,
                        adicionalId,
                        tamanhoId
                )
                .orElseGet(AdicionalTamanho::new);

        configuracao.setEmpresaId(empresaId);
        configuracao.setAdicionalId(adicionalId);
        configuracao.setTamanhoId(tamanhoId);

        configuracao.setPreco(
                preco.setScale(2, RoundingMode.UNNECESSARY)
        );

        if (ativo != null) {
            configuracao.setAtivo(ativo);
        }

        return repository.saveAndFlush(configuracao);
    }

    // =====================================================
    // ALTERAR SITUAÇÃO
    // =====================================================

    @Transactional
    public AdicionalTamanho alterarStatus(
            Long id,
            Boolean ativo
    ) {

        if (ativo == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe a situação da configuração."
            );
        }

        AdicionalTamanho configuracao = buscar(id);

        configuracao.setAtivo(ativo);

        return repository.saveAndFlush(configuracao);
    }

    // =====================================================
    // DESATIVAR PREÇO ESPECÍFICO
    // =====================================================

    @Transactional
    public void desativar(Long id) {

        alterarStatus(id, false);
    }

    // =====================================================
    // RESOLVER PREÇO EFETIVO DO ADICIONAL
    // =====================================================

    @Transactional(readOnly = true)
    public BigDecimal obterPreco(
            Long adicionalId,
            Long tamanhoId
    ) {

        Long empresaId = empresaAtual.id();

        Adicional adicional = buscarAdicional(
                empresaId,
                adicionalId
        );

        if (!Boolean.TRUE.equals(adicional.getAtivo())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Este adicional está desativado."
            );
        }

        // Produtos que não utilizam tamanho
        // continuam utilizando o preço base.

        if (tamanhoId == null) {
            return adicional.getPreco();
        }

        Tamanho tamanho = buscarTamanho(
                empresaId,
                tamanhoId
        );

        if (!Boolean.TRUE.equals(tamanho.getAtivo())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Este tamanho está desativado."
            );
        }

        // Utiliza o preço específico quando existir
        // uma configuração ativa.
        // Caso contrário, utiliza o preço base.

        return repository
                .findByEmpresaIdAndAdicionalIdAndTamanhoIdAndAtivoTrue(
                        empresaId,
                        adicionalId,
                        tamanhoId
                )
                .map(AdicionalTamanho::getPreco)
                .orElse(adicional.getPreco());
    }

    // =====================================================
    // VALIDAR ADICIONAL DA EMPRESA
    // =====================================================

    private Adicional buscarAdicional(
            Long empresaId,
            Long adicionalId
    ) {

        if (adicionalId == null || adicionalId <= 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe um adicional válido."
            );
        }

        return adicionalRepository
                .findByIdAndEmpresaId(
                        adicionalId,
                        empresaId
                )
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Adicional não encontrado."
                ));
    }

    // =====================================================
    // VALIDAR TAMANHO DA EMPRESA
    // =====================================================

    private Tamanho buscarTamanho(
            Long empresaId,
            Long tamanhoId
    ) {

        if (tamanhoId == null || tamanhoId <= 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe um tamanho válido."
            );
        }

        return tamanhoRepository
                .findByIdAndEmpresaId(
                        tamanhoId,
                        empresaId
                )
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Tamanho não encontrado."
                ));
    }

    // =====================================================
    // VALIDAÇÃO MONETÁRIA
    // =====================================================

    private void validarPreco(BigDecimal preco) {

        if (preco == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe o preço do adicional."
            );
        }

        if (preco.compareTo(BigDecimal.ZERO) < 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "O preço não pode ser negativo."
            );
        }

        if (preco.compareTo(PRECO_MAXIMO) > 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "O preço ultrapassa o limite permitido."
            );
        }

        if (preco.stripTrailingZeros().scale() > 2) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "O preço deve possuir até duas casas decimais."
            );
        }
    }
}