package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.Mesa;
import br.com.pizzariapdv.repository.MesaRepository;
import br.com.pizzariapdv.repository.PedidoRepository;
import br.com.pizzariapdv.security.EmpresaAtual;
import br.com.pizzariapdv.service.BloqueioFinanceiroService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/mesas")
public class MesaController {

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

    public MesaController(
            MesaRepository repository,
            PedidoRepository pedidoRepository,
            EmpresaAtual empresaAtual,
            BloqueioFinanceiroService bloqueioFinanceiroService) {

        this.repository = repository;
        this.pedidoRepository = pedidoRepository;
        this.empresaAtual = empresaAtual;
        this.bloqueioFinanceiroService = bloqueioFinanceiroService;
    }

    // =====================================================
    // LISTAR MESAS
    // =====================================================

    @GetMapping
    @Transactional(readOnly = true)
    public List<Mesa> listar(
            @RequestParam(required = false) String status) {

        Long empresa = empresaAtual.idObrigatorio();

        if (status != null && !status.isBlank()) {

            String statusNormalizado = validarStatus(status);

            return repository.findByEmpresaIdAndStatus(
                    empresa,
                    statusNormalizado);
        }

        return repository.findByEmpresaId(empresa);
    }

    // =====================================================
    // BUSCAR MESA
    // =====================================================

    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public ResponseEntity<Mesa> buscar(
            @PathVariable Long id) {

        Long empresa = empresaAtual.idObrigatorio();

        Mesa mesa = buscarMesa(id, empresa);

        return ResponseEntity.ok(mesa);
    }

    // =====================================================
    // CADASTRAR MESA
    // =====================================================

    @PostMapping
    @Transactional
    public ResponseEntity<Mesa> criar(
            @RequestBody Mesa dados) {

        Long empresa = empresaAtual.idObrigatorio();

        bloqueioFinanceiroService.bloquear(empresa);

        if (dados == null) {
            throw erro("Informe os dados da mesa.");
        }

        String status = validarStatus(dados.getStatus());

        validarNumeroECapacidade(dados);

        boolean duplicada =
                !repository.findByEmpresaIdAndNumero(
                        empresa,
                        dados.getNumero()).isEmpty();

        if (duplicada) {

            throw conflito(
                    "Ja existe uma mesa com esse numero.");
        }

        Mesa mesa = new Mesa();

        mesa.setEmpresaId(empresa);
        mesa.setNumero(dados.getNumero());
        mesa.setCapacidade(dados.getCapacidade());
        mesa.setStatus(status);

        return ResponseEntity.ok(
                repository.saveAndFlush(mesa));
    }

    // =====================================================
    // ATUALIZAR MESA
    // =====================================================

    @PutMapping("/{id}")
    @Transactional
    public ResponseEntity<Mesa> atualizar(

            @PathVariable Long id,

            @RequestBody Mesa dados) {

        Long empresa = empresaAtual.idObrigatorio();

        bloqueioFinanceiroService.bloquear(empresa);

        Mesa mesa = buscarMesa(id, empresa);

        if (dados == null) {
            throw erro("Informe os dados da mesa.");
        }

        String novoStatus = validarStatus(dados.getStatus());

        validarNumeroECapacidade(dados);

        boolean duplicada =
                repository.findByEmpresaIdAndNumero(
                        empresa,
                        dados.getNumero())
                        .stream()
                        .anyMatch(m ->
                                !m.getId().equals(id));

        if (duplicada) {

            throw conflito(
                    "Ja existe uma mesa com esse numero.");
        }

        validarAlteracaoStatus(
                empresa,
                id,
                novoStatus);

        mesa.setNumero(dados.getNumero());
        mesa.setCapacidade(dados.getCapacidade());
        mesa.setStatus(novoStatus);

        return ResponseEntity.ok(
                repository.saveAndFlush(mesa));
    }

    // =====================================================
    // ALTERAR STATUS DA MESA
    // =====================================================

    @PatchMapping("/{id}/status")
    @Transactional
    public ResponseEntity<Mesa> mudarStatus(

            @PathVariable Long id,

            @RequestBody Map<String, String> corpo) {

        Long empresa = empresaAtual.idObrigatorio();

        bloqueioFinanceiroService.bloquear(empresa);

        Mesa mesa = buscarMesa(id, empresa);

        if (corpo == null) {
            throw erro("Informe o status da mesa.");
        }

        String novoStatus =
                validarStatus(corpo.get("status"));

        validarAlteracaoStatus(
                empresa,
                id,
                novoStatus);

        mesa.setStatus(novoStatus);

        return ResponseEntity.ok(
                repository.saveAndFlush(mesa));
    }

    // =====================================================
    // EXCLUIR MESA
    // =====================================================

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<Void> apagar(
            @PathVariable Long id) {

        Long empresa = empresaAtual.idObrigatorio();

        bloqueioFinanceiroService.bloquear(empresa);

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

        return ResponseEntity.noContent().build();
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

        return repository.findById(id)

                .filter(mesa ->
                        empresa.equals(mesa.getEmpresaId()))

                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Mesa nao encontrada."));
    }

    // =====================================================
    // VALIDAR NUMERO E CAPACIDADE
    // =====================================================

    private void validarNumeroECapacidade(Mesa mesa) {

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

    // =====================================================
    // TRATAMENTO PADRONIZADO DE ERROS
    // =====================================================

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, Object>> tratarErro(
            ResponseStatusException exception) {

        String mensagem = exception.getReason();

        if (mensagem == null || mensagem.isBlank()) {

            mensagem =
                    "Nao foi possivel concluir a operacao.";
        }

        return ResponseEntity
                .status(exception.getStatusCode())
                .body(Map.of(
                        "erro", mensagem,
                        "status",
                        exception.getStatusCode().value()));
    }
}