package br.com.pizzariapdv.service;

import br.com.pizzariapdv.model.GrupoAdicional;
import br.com.pizzariapdv.repository.GrupoAdicionalRepository;
import br.com.pizzariapdv.security.EmpresaAtual;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.dao.DataIntegrityViolationException;

import java.util.List;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class GrupoAdicionalService {

    private final GrupoAdicionalRepository repository;
    private final EmpresaAtual empresaAtual;

    public GrupoAdicionalService(
            GrupoAdicionalRepository repository,
            EmpresaAtual empresaAtual
    ) {
        this.repository = repository;
        this.empresaAtual = empresaAtual;
    }

    // =====================================================
    // LISTAGEM GERAL
    // =====================================================

    @Transactional(readOnly = true)
    public List<GrupoAdicional> listar() {

        return repository
                .findByEmpresaIdOrderByOrdemExibicaoAscNomeAsc(
                        empresaAtual.id()
                );
    }

    // =====================================================
    // LISTAR GRUPOS ATIVOS
    // =====================================================

    @Transactional(readOnly = true)
    public List<GrupoAdicional> listarAtivos() {

        return repository
                .findByEmpresaIdAndAtivoTrueOrderByOrdemExibicaoAscNomeAsc(
                        empresaAtual.id()
                );
    }

    // =====================================================
    // LISTAR GRUPOS INATIVOS
    // =====================================================

    @Transactional(readOnly = true)
    public List<GrupoAdicional> listarInativos() {

        return repository
                .findByEmpresaIdAndAtivoFalseOrderByOrdemExibicaoAscNomeAsc(
                        empresaAtual.id()
                );
    }

    // =====================================================
    // PESQUISAR POR NOME
    // =====================================================

    @Transactional(readOnly = true)
    public List<GrupoAdicional> pesquisar(String nome) {

        if (nome == null || nome.isBlank()) {
            return listar();
        }

        return repository
                .findByEmpresaIdAndNomeContainingIgnoreCaseOrderByOrdemExibicaoAscNomeAsc(
                        empresaAtual.id(),
                        nome.trim()
                );
    }

    // =====================================================
    // BUSCAR GRUPO POR ID
    // =====================================================

    @Transactional(readOnly = true)
    public GrupoAdicional buscar(Long id) {

        return buscarGrupo(empresaAtual.id(), id);
    }

    // =====================================================
    // CADASTRAR GRUPO
    // =====================================================

    @Transactional
    public GrupoAdicional cadastrar(GrupoAdicional dados) {

        Long empresaId = empresaAtual.id();

        validarDados(dados);

        String nome = dados.getNome().trim();

        if (repository.existsByEmpresaIdAndNomeIgnoreCase(
                empresaId,
                nome
        )) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Já existe um grupo de adicionais com este nome."
            );
        }

        GrupoAdicional grupo = new GrupoAdicional();

        grupo.setEmpresaId(empresaId);

        aplicarDados(grupo, dados);

        return persistir(grupo);
    }

    // =====================================================
    // ATUALIZAR GRUPO
    // =====================================================

    @Transactional
    public GrupoAdicional atualizar(
            Long id,
            GrupoAdicional dados
    ) {

        Long empresaId = empresaAtual.id();

        GrupoAdicional grupo = buscarGrupo(
                empresaId,
                id
        );

        validarDados(dados);

        String nome = dados.getNome().trim();

        if (repository.existsByEmpresaIdAndNomeIgnoreCaseAndIdNot(
                empresaId,
                nome,
                id
        )) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Já existe outro grupo com este nome."
            );
        }

        aplicarDados(grupo, dados);

        return persistir(grupo);
    }

    // =====================================================
    // ALTERAR STATUS
    // =====================================================

    @Transactional
    public GrupoAdicional alterarStatus(
            Long id,
            Boolean ativo
    ) {

        if (ativo == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe a situação do grupo."
            );
        }

        GrupoAdicional grupo = buscarGrupo(
                empresaAtual.id(),
                id
        );

        grupo.setAtivo(ativo);

        return persistir(grupo);
    }

    // =====================================================
    // EXCLUSÃO LÓGICA
    // =====================================================

    @Transactional
    public void desativar(Long id) {

        alterarStatus(id, false);
    }

    // =====================================================
    // INDICADORES ADMINISTRATIVOS
    // =====================================================

    @Transactional(readOnly = true)
    public Map<String, Long> resumo() {

        Long empresaId = empresaAtual.id();

        Map<String, Long> resumo = new LinkedHashMap<>();

        resumo.put(
                "total",
                repository.countByEmpresaId(empresaId)
        );

        resumo.put(
                "ativos",
                repository.countByEmpresaIdAndAtivoTrue(empresaId)
        );

        resumo.put(
                "inativos",
                repository.countByEmpresaIdAndAtivoFalse(empresaId)
        );

        resumo.put(
                "obrigatorios",
                repository.countByEmpresaIdAndObrigatorioTrue(
                        empresaId
                )
        );

        resumo.put(
                "opcionais",
                repository.countByEmpresaIdAndObrigatorioFalse(
                        empresaId
                )
        );

        resumo.put(
                "obrigatoriosAtivos",
                repository.countByEmpresaIdAndObrigatorioTrueAndAtivoTrue(
                        empresaId
                )
        );

        return resumo;
    }

    // =====================================================
    // BUSCAR GRUPO DA EMPRESA
    // =====================================================

    private GrupoAdicional buscarGrupo(
            Long empresaId,
            Long id
    ) {

        if (id == null || id <= 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe um grupo válido."
            );
        }

        return repository
                .findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Grupo de adicionais não encontrado."
                ));
    }

    // =====================================================
    // APLICAR DADOS
    // =====================================================

    private void aplicarDados(
            GrupoAdicional grupo,
            GrupoAdicional dados
    ) {

        grupo.setNome(dados.getNome().trim());

        String descricao = dados.getDescricao();

        grupo.setDescricao(
                descricao == null || descricao.isBlank()
                        ? null
                        : descricao.trim()
        );

        grupo.setObrigatorio(
                Boolean.TRUE.equals(dados.getObrigatorio())
        );

        grupo.setQuantidadeMinima(
                dados.getQuantidadeMinima()
        );

        grupo.setQuantidadeMaxima(
                dados.getQuantidadeMaxima()
        );

        grupo.setOrdemExibicao(
                dados.getOrdemExibicao() == null
                        ? 0
                        : dados.getOrdemExibicao()
        );

        if (dados.getAtivo() != null) {
            grupo.setAtivo(dados.getAtivo());
        }
    }

    // =====================================================
    // VALIDAR DADOS DO GRUPO
    // =====================================================

    private void validarDados(GrupoAdicional dados) {

        if (dados == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe os dados do grupo."
            );
        }

        // -------------------------------------------------
        // NOME
        // -------------------------------------------------

        if (dados.getNome() == null ||
                dados.getNome().isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe o nome do grupo."
            );
        }

        if (dados.getNome().trim().length() > 100) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "O nome deve possuir até 100 caracteres."
            );
        }

        // -------------------------------------------------
        // DESCRIÇÃO
        // -------------------------------------------------

        if (dados.getDescricao() != null &&
                dados.getDescricao().trim().length() > 250) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A descrição deve possuir até 250 caracteres."
            );
        }

        // -------------------------------------------------
        // QUANTIDADES
        // -------------------------------------------------

        Integer minima = dados.getQuantidadeMinima();
        Integer maxima = dados.getQuantidadeMaxima();

        boolean obrigatorio =
                Boolean.TRUE.equals(dados.getObrigatorio());

        if (minima == null || minima < 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A quantidade mínima deve ser igual ou maior que zero."
            );
        }

        if (maxima == null || maxima < 1) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A quantidade máxima deve ser igual ou maior que um."
            );
        }

        if (maxima < minima) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A quantidade máxima não pode ser menor que a mínima."
            );
        }

        // -------------------------------------------------
        // GRUPO OBRIGATÓRIO
        // -------------------------------------------------

        if (obrigatorio && minima < 1) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Grupos obrigatórios devem possuir quantidade mínima de pelo menos um."
            );
        }

        // -------------------------------------------------
        // GRUPO OPCIONAL
        // -------------------------------------------------

        if (!obrigatorio && minima != 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Grupos opcionais devem possuir quantidade mínima igual a zero."
            );
        }

        // -------------------------------------------------
        // ORDEM DE EXIBIÇÃO
        // -------------------------------------------------

        if (dados.getOrdemExibicao() != null &&
                dados.getOrdemExibicao() < 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A ordem de exibição não pode ser negativa."
            );
        }
    }

    // =====================================================
    // PERSISTÊNCIA
    // =====================================================

    private GrupoAdicional persistir(GrupoAdicional grupo) {

        try {

            return repository.saveAndFlush(grupo);

        } catch (DataIntegrityViolationException e) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Não foi possível salvar o grupo. Verifique a duplicidade e as restrições dos dados.",
                    e
            );
        }
    }
}