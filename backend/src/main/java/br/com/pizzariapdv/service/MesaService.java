package br.com.pizzariapdv.service;

import br.com.pizzariapdv.model.Mesa;
import br.com.pizzariapdv.repository.MesaRepository;
import br.com.pizzariapdv.repository.PedidoRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import br.com.pizzariapdv.dto.MesaRequest;
import br.com.pizzariapdv.dto.MesaResponse;
import br.com.pizzariapdv.mapper.MesaMapper;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class MesaService {
    private static final Set<String> STATUS_VALIDOS = Set.of(
            "LIVRE",
            "OCUPADA",
            "RESERVADA"
    );

    private static final List<String> STATUS_PEDIDOS_ATIVOS = List.of(
            "ABERTO",
            "EM_PREPARO",
            "PRONTO",
            "EM_ENTREGA"
    );

    private final MesaRepository repository;
    private final PedidoRepository pedidoRepository;
    private final EmpresaAtual empresaAtual;
    private final BloqueioFinanceiroService bloqueioFinanceiroService;

    public MesaService(
            MesaRepository repository,
            PedidoRepository pedidoRepository,
            EmpresaAtual empresaAtual,
            BloqueioFinanceiroService bloqueioFinanceiroService) {

        this.repository = repository;
        this.pedidoRepository = pedidoRepository;
        this.empresaAtual = empresaAtual;
        this.bloqueioFinanceiroService = bloqueioFinanceiroService;
    }

    @Transactional(readOnly = true)
    public List<MesaResponse> listar(String status) {
        Long empresa = empresaAtual.idObrigatorio();
        List<Mesa> mesas = status == null || status.isBlank()
                ? repository.findByEmpresaId(empresa)
                : repository.findByEmpresaIdAndStatus(empresa, validarStatus(status));
        return mesas.stream().map(MesaMapper::resposta).toList();
    }

    @Transactional(readOnly = true)
    public MesaResponse buscar(Long id) {
        return MesaMapper.resposta(buscarMesa(id, empresaAtual.idObrigatorio()));
    }

    private Long bloquearEmpresa() {
        Long empresa = empresaAtual.idObrigatorio();
        bloqueioFinanceiroService.bloquear(empresa);
        return empresa;
    }

    @Transactional
    public MesaResponse criar(MesaRequest dados) {
        Long empresa = bloquearEmpresa();
        Mesa mesa = new Mesa();
        mesa.setEmpresaId(empresa);
        return salvar(mesa, dados);
    }

    @Transactional
    public MesaResponse atualizar(Long id, MesaRequest dados) {
        Long empresa = bloquearEmpresa();
        return salvar(buscarMesa(id, empresa), dados);
    }

    private MesaResponse salvar(Mesa mesa, MesaRequest dados) {
        if (dados == null) throw erro("Informe os dados da mesa.");
        String status = validarStatus(dados.getStatus());
        validarNumeroECapacidade(dados);
        Long empresa = mesa.getEmpresaId();
        boolean duplicada = repository.findByEmpresaIdAndNumero(empresa, dados.getNumero())
                .stream().anyMatch(m -> !m.getId().equals(mesa.getId()));
        if (duplicada) throw conflito("Ja existe uma mesa com esse numero.");
        if (mesa.getId() != null) validarAlteracaoStatus(empresa, mesa.getId(), status);
        MesaMapper.aplicar(mesa, dados, status);
        return MesaMapper.resposta(repository.saveAndFlush(mesa));
    }

    @Transactional
    public MesaResponse mudarStatus(Long id, String status) {
        Long empresa = bloquearEmpresa();
        Mesa mesa = buscarMesa(id, empresa);
        String novoStatus = validarStatus(status);
        validarAlteracaoStatus(empresa, id, novoStatus);
        mesa.setStatus(novoStatus);
        return MesaMapper.resposta(repository.saveAndFlush(mesa));
    }

    @Transactional
    public void apagar(Long id) {
        Long empresa = bloquearEmpresa();
        Mesa mesa = buscarMesa(id, empresa);

        if (possuiPedidosAtivos(empresa, id)) {

            throw conflito(
                    "Nao e permitido excluir uma mesa "
                    + "com pedidos em aberto.");
        }

        boolean possuiHistorico =
                !pedidoRepository.findByEmpresaIdAndMesaId(
                        empresa,
                        id).isEmpty();

        if (possuiHistorico) {

            throw conflito(
                    "Esta mesa possui historico de pedidos "
                    + "e nao pode ser excluida.");
        }

        if ("OCUPADA".equals(mesa.getStatus())
                || "RESERVADA".equals(mesa.getStatus())) {

            throw conflito(
                    "Libere a mesa antes de exclui-la.");
        }

        repository.delete(mesa);

        repository.flush();
    }

    // =====================================================
    // VALIDAR ALTERACAO DE STATUS
    // =====================================================

    private void validarAlteracaoStatus(
            Long empresa,
            Long mesaId,
            String novoStatus) {

        boolean possuiPedidos =
                possuiPedidosAtivos(
                        empresa,
                        mesaId);

        if (possuiPedidos
                && !"OCUPADA".equals(novoStatus)) {

            throw conflito(
                    "Esta mesa possui pedidos em aberto. "
                    + "Finalize ou cancele os pedidos "
                    + "antes de alterar seu status.");
        }
    }

    // =====================================================
    // VERIFICAR PEDIDOS ATIVOS
    // =====================================================

    private boolean possuiPedidosAtivos(
            Long empresa,
            Long mesaId) {

        return pedidoRepository
                .existsByEmpresaIdAndMesaIdAndStatusIn(
                        empresa,
                        mesaId,
                        STATUS_PEDIDOS_ATIVOS);
    }

    // =====================================================
    // BUSCAR MESA DA EMPRESA AUTENTICADA
    // =====================================================

    private Mesa buscarMesa(
            Long id,
            Long empresa) {

        if (id == null || id <= 0) {
            throw erro("Identificador da mesa invalido.");
        }
        return repository.findByIdAndEmpresaId(id, empresa)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Mesa nao encontrada."));
    }

    // =====================================================
    // VALIDAR NUMERO E CAPACIDADE
    // =====================================================

    private void validarNumeroECapacidade(MesaRequest mesa) {

        if (mesa.getNumero() == null
                || mesa.getNumero() <= 0) {

            throw erro(
                    "Informe um numero valido para a mesa.");
        }

        if (mesa.getCapacidade() == null
                || mesa.getCapacidade() <= 0) {

            throw erro(
                    "A capacidade da mesa deve ser positiva.");
        }
    }

    // =====================================================
    // VALIDAR STATUS
    // =====================================================

    private String validarStatus(String status) {

        if (status == null || status.isBlank()) {

            throw erro("Informe o status da mesa.");
        }

        String normalizado =
                status.trim().toUpperCase(Locale.ROOT);

        if (!STATUS_VALIDOS.contains(normalizado)) {

            throw erro(
                    "Status invalido. Utilize LIVRE, "
                    + "OCUPADA ou RESERVADA.");
        }

        return normalizado;
    }

    // =====================================================
    // UTILITARIOS DE ERRO
    // =====================================================

    private ResponseStatusException erro(String mensagem) {

        return new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                mensagem);
    }

    private ResponseStatusException conflito(String mensagem) {

        return new ResponseStatusException(
                HttpStatus.CONFLICT,
                mensagem);
    }
}
