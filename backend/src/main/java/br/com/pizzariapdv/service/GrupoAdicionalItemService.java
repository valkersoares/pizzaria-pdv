package br.com.pizzariapdv.service;

import br.com.pizzariapdv.model.Adicional;
import br.com.pizzariapdv.model.GrupoAdicional;
import br.com.pizzariapdv.model.GrupoAdicionalItem;

import br.com.pizzariapdv.repository.AdicionalRepository;
import br.com.pizzariapdv.repository.GrupoAdicionalRepository;
import br.com.pizzariapdv.repository.GrupoAdicionalItemRepository;

import br.com.pizzariapdv.security.EmpresaAtual;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.dao.DataIntegrityViolationException;

import java.util.List;
import java.util.Objects;

@Service
public class GrupoAdicionalItemService {

    private final GrupoAdicionalItemRepository repository;
    private final GrupoAdicionalRepository grupoRepository;
    private final AdicionalRepository adicionalRepository;
    private final EmpresaAtual empresaAtual;

    public GrupoAdicionalItemService(
            GrupoAdicionalItemRepository repository,
            GrupoAdicionalRepository grupoRepository,
            AdicionalRepository adicionalRepository,
            EmpresaAtual empresaAtual
    ) {
        this.repository = repository;
        this.grupoRepository = grupoRepository;
        this.adicionalRepository = adicionalRepository;
        this.empresaAtual = empresaAtual;
    }

    // =====================================================
    // LISTAGEM GERAL
    // =====================================================

    @Transactional(readOnly = true)
    public List<GrupoAdicionalItem> listar() {

        return repository.findByEmpresaId(
                empresaAtual.id()
        );
    }

    // =====================================================
    // LISTAR ITENS DE UM GRUPO
    // =====================================================

    @Transactional(readOnly = true)
    public List<GrupoAdicionalItem> listarPorGrupo(
            Long grupoId
    ) {

        Long empresaId = empresaAtual.id();

        buscarGrupo(empresaId, grupoId);

        return repository
                .findByEmpresaIdAndGrupoIdOrderByOrdemExibicaoAscIdAsc(
                        empresaId,
                        grupoId
                );
    }

    // =====================================================
    // LISTAR ITENS ATIVOS E DISPONÍVEIS
    // =====================================================

    @Transactional(readOnly = true)
    public List<GrupoAdicionalItem> listarAtivosPorGrupo(
            Long grupoId
    ) {

        Long empresaId = empresaAtual.id();

        GrupoAdicional grupo = buscarGrupo(
                empresaId,
                grupoId
        );

        if (!Boolean.TRUE.equals(grupo.getAtivo())) {
            return List.of();
        }

        return repository
                .findByEmpresaIdAndGrupoIdAndAtivoTrueOrderByOrdemExibicaoAscIdAsc(
                        empresaId,
                        grupoId
                )
                .stream()
                .filter(item -> adicionalRepository
                        .findByIdAndEmpresaIdAndAtivoTrue(
                                item.getAdicionalId(),
                                empresaId
                        )
                        .isPresent()
                )
                .toList();
    }

    // =====================================================
    // LISTAR GRUPOS DE UM ADICIONAL
    // =====================================================

    @Transactional(readOnly = true)
    public List<GrupoAdicionalItem> listarPorAdicional(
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
    // BUSCAR VÍNCULO POR ID
    // =====================================================

    @Transactional(readOnly = true)
    public GrupoAdicionalItem buscar(Long id) {

        return buscarItem(
                empresaAtual.id(),
                id
        );
    }

    // =====================================================
    // VINCULAR ADICIONAL AO GRUPO
    // =====================================================

    @Transactional
    public GrupoAdicionalItem vincular(
            Long grupoId,
            Long adicionalId,
            Integer ordemExibicao
    ) {

        Long empresaId = empresaAtual.id();

        GrupoAdicional grupo = buscarGrupo(
                empresaId,
                grupoId
        );

        Adicional adicional = buscarAdicional(
                empresaId,
                adicionalId
        );

        validarDisponibilidade(grupo, adicional);

        validarOrdemExibicao(ordemExibicao);

        GrupoAdicionalItem item = repository
                .findByEmpresaIdAndGrupoIdAndAdicionalId(
                        empresaId,
                        grupoId,
                        adicionalId
                )
                .orElseGet(GrupoAdicionalItem::new);

        if (item.getId() != null &&
                Boolean.TRUE.equals(item.getAtivo())) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Este adicional já está vinculado ao grupo."
            );
        }

        item.setEmpresaId(empresaId);
        item.setGrupoId(grupoId);
        item.setAdicionalId(adicionalId);

        if (ordemExibicao != null) {
            item.setOrdemExibicao(ordemExibicao);
        }

        item.setAtivo(true);

        return persistir(item);
    }

    // =====================================================
    // ATUALIZAR ORDEM DE EXIBIÇÃO
    // =====================================================

    @Transactional
    public GrupoAdicionalItem atualizarOrdem(
            Long id,
            Integer ordemExibicao
    ) {

        if (ordemExibicao == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe a ordem de exibição."
            );
        }

        validarOrdemExibicao(ordemExibicao);

        GrupoAdicionalItem item = buscarItem(
                empresaAtual.id(),
                id
        );

        item.setOrdemExibicao(ordemExibicao);

        return persistir(item);
    }

    // =====================================================
    // ALTERAR STATUS DO VÍNCULO
    // =====================================================

    @Transactional
    public GrupoAdicionalItem alterarStatus(
            Long id,
            Boolean ativo
    ) {

        if (ativo == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe a situação do vínculo."
            );
        }

        Long empresaId = empresaAtual.id();

        GrupoAdicionalItem item = buscarItem(
                empresaId,
                id
        );

        if (Boolean.TRUE.equals(ativo)) {

            GrupoAdicional grupo = buscarGrupo(
                    empresaId,
                    item.getGrupoId()
            );

            Adicional adicional = buscarAdicional(
                    empresaId,
                    item.getAdicionalId()
            );

            validarDisponibilidade(grupo, adicional);
        }

        if (Objects.equals(item.getAtivo(), ativo)) {
            return item;
        }

        item.setAtivo(ativo);

        return persistir(item);
    }

    // =====================================================
    // DESVINCULAR ADICIONAL
    // =====================================================

    @Transactional
    public void desvincular(Long id) {

        alterarStatus(id, false);
    }

    // =====================================================
    // BUSCAR GRUPO DA EMPRESA
    // =====================================================

    private GrupoAdicional buscarGrupo(
            Long empresaId,
            Long grupoId
    ) {

        if (grupoId == null || grupoId <= 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe um grupo válido."
            );
        }

        return grupoRepository
                .findByIdAndEmpresaId(
                        grupoId,
                        empresaId
                )
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Grupo de adicionais não encontrado."
                ));
    }

    // =====================================================
    // BUSCAR ADICIONAL DA EMPRESA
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
    // BUSCAR VÍNCULO DA EMPRESA
    // =====================================================

    private GrupoAdicionalItem buscarItem(
            Long empresaId,
            Long id
    ) {

        if (id == null || id <= 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe um vínculo válido."
            );
        }

        return repository
                .findByIdAndEmpresaId(
                        id,
                        empresaId
                )
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Vínculo não encontrado."
                ));
    }

    // =====================================================
    // VALIDAR DISPONIBILIDADE
    // =====================================================

    private void validarDisponibilidade(
            GrupoAdicional grupo,
            Adicional adicional
    ) {

        if (!Boolean.TRUE.equals(grupo.getAtivo())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "O grupo de adicionais está desativado."
            );
        }

        if (!Boolean.TRUE.equals(adicional.getAtivo())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "O adicional está desativado."
            );
        }
    }

    // =====================================================
    // VALIDAR ORDEM DE EXIBIÇÃO
    // =====================================================

    private void validarOrdemExibicao(
            Integer ordemExibicao
    ) {

        if (ordemExibicao != null &&
                ordemExibicao < 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A ordem de exibição não pode ser negativa."
            );
        }
    }

    // =====================================================
    // PERSISTÊNCIA
    // =====================================================

    private GrupoAdicionalItem persistir(
            GrupoAdicionalItem item
    ) {

        try {

            return repository.saveAndFlush(item);

        } catch (DataIntegrityViolationException e) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Não foi possível salvar o vínculo. Verifique a duplicidade e as restrições dos dados.",
                    e
            );
        }
    }
}