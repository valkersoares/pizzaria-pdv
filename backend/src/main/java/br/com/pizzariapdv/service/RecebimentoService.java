package br.com.pizzariapdv.service;

import br.com.pizzariapdv.dto.PagamentoRequest.*;
import br.com.pizzariapdv.dto.PagamentoResponse;
import br.com.pizzariapdv.mapper.PagamentoMapper;
import org.springframework.stereotype.Service;
import br.com.pizzariapdv.repository.PedidoRepository;
import br.com.pizzariapdv.repository.PagamentoRepository;
import org.springframework.transaction.annotation.Transactional;
import java.util.LinkedHashMap;
import br.com.pizzariapdv.security.EmpresaAtual;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class RecebimentoService {
    private final PagamentoService pagamentoService;
    private final EstornoService estornoService;
    private final EmpresaAtual empresaAtual;
    private final PedidoRepository pedidoRepository;
    private final PagamentoRepository pagamentoRepository;
    private final BloqueioFinanceiroService bloqueioFinanceiroService;

    public RecebimentoService(
            PagamentoService pagamentoService,
            EstornoService estornoService,
            EmpresaAtual empresaAtual,
            PedidoRepository pedidoRepository,
            PagamentoRepository pagamentoRepository,
            BloqueioFinanceiroService bloqueioFinanceiroService) {

        this.pagamentoService = pagamentoService;
        this.estornoService = estornoService;
        this.empresaAtual = empresaAtual;
        this.pedidoRepository = pedidoRepository;
        this.pagamentoRepository = pagamentoRepository;
        this.bloqueioFinanceiroService = bloqueioFinanceiroService;
    }

    @Transactional(readOnly = true)
    public List<PagamentoResponse> listar(
            Long pedidoId) {

        Long empresaId = empresaAtual.idObrigatorio();

        if (pedidoId != null) {
            validarPedidoId(pedidoId);
        }

        return pagamentoService.listar(
                empresaId,
                pedidoId).stream().map(PagamentoMapper::resposta).toList();
    }

    // =====================================================
    // PAGAMENTO UNICO
    // POST /api/pagamentos
    // =====================================================

    public Map<String, Object> registrar(
            RequisicaoPagamento dados) {

        Long empresaId = empresaAtual.idObrigatorio();

        if (dados == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe os dados do pagamento.");
        }

        validarPedidoId(dados.pedidoId());

        validarForma(dados.forma());

        Map<String, Object> resultado =
                pagamentoService.registrarPagamento(
                        empresaId,
                        dados.pedidoId(),
                        dados.forma(),
                        dados.valor(),
                        dados.valorRecebido());

        return resultado;
    }

    // =====================================================
    // PAGAMENTO COMBINADO
    // POST /api/pagamentos/combinado
    // =====================================================

    public Map<String, Object> registrarCombinado(
            RequisicaoPagamentoCombinado dados) {

        Long empresaId = empresaAtual.idObrigatorio();

        if (dados == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe os dados do pagamento.");
        }

        validarPedidoId(dados.pedidoId());

        if (dados.pagamentos() == null
                || dados.pagamentos().isEmpty()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe os pagamentos.");
        }

        List<PagamentoService.DadosPagamento> pagamentos =
                new ArrayList<>();

        for (ItemPagamento item : dados.pagamentos()) {

            if (item == null) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Existe um pagamento invalido na lista.");
            }

            validarForma(item.forma());

            if (item.valor() == null
                    || item.valor().signum() <= 0) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Informe um valor positivo para cada pagamento.");
            }

            pagamentos.add(
                    PagamentoMapper.converter(item));
        }

        Map<String, Object> resultado =
                pagamentoService.registrarPagamentoCombinado(
                        empresaId,
                        dados.pedidoId(),
                        pagamentos);

        return resultado;
    }

    // =====================================================
    // ESTORNO FINANCEIRO
    // POST /api/pagamentos/{pedidoId}/estornar
    // =====================================================

    public Map<String, Object> estornar(

            Long pedidoId,

            RequisicaoEstorno dados,

            Authentication authentication) {

        validarPermissaoEstorno(authentication);

        Long empresaId = empresaAtual.idObrigatorio();

        validarPedidoId(pedidoId);

        if (dados == null
                || dados.motivo() == null
                || dados.motivo().isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe o motivo do estorno.");
        }

        String motivo = dados.motivo().trim();

        if (motivo.length() > 500) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "O motivo deve possuir no maximo 500 caracteres.");
        }

        Map<String, Object> resultado =
                estornoService.estornarPedido(
                        empresaId,
                        pedidoId,
                        motivo);

        return resultado;
    }
    @Transactional
    public Map<String, Object> resumo(Long pedidoId) {
        Long empresaId = empresaAtual.idObrigatorio();
        validarPedidoId(pedidoId);
        // Leitura consistente com as operacoes financeiras concorrentes.
        bloqueioFinanceiroService.bloquear(empresaId);
        var pedido = pedidoRepository.findByIdAndEmpresaId(pedidoId, empresaId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Pedido nao encontrado."));
        BigDecimal bruto = pagamentoRepository.somarRecebimentosDoPedido(pedidoId, empresaId);
        BigDecimal estornos = pagamentoRepository.somarEstornosDoPedido(pedidoId, empresaId);
        BigDecimal saldo = bruto.subtract(estornos);
        BigDecimal total = pedido.getTotal();
        boolean cancelado = "CANCELADO".equals(pedido.getStatus());
        boolean finalizado = "FINALIZADO".equals(pedido.getStatus());
        boolean inconsistente = saldo.signum() < 0 || saldo.compareTo(total) > 0
                || (cancelado && saldo.signum() != 0)
                || (finalizado && saldo.compareTo(total) != 0)
                || (!cancelado && !finalizado && total.signum() > 0 && saldo.compareTo(total) == 0);
        Map<String, Object> resultado = new LinkedHashMap<>();
        resultado.put("pedidoId", pedidoId);
        resultado.put("status", pedido.getStatus());
        resultado.put("total", total);
        resultado.put("totalRecebido", bruto);
        resultado.put("totalEstornado", estornos);
        resultado.put("totalPago", saldo);
        resultado.put("saldoPendente", cancelado ? BigDecimal.ZERO.setScale(2) : total.subtract(saldo).max(BigDecimal.ZERO));
        resultado.put("saldoInconsistente", inconsistente);
        resultado.put("quitado", !cancelado && !inconsistente && total.signum() > 0 && saldo.compareTo(total) == 0);
        return resultado;
    }

    public Map<String, Object> registrarParcial(
            RequisicaoRecebimento dados) {
        var pagamentos = validarRecebimento(dados);
        return pagamentoService.registrarPagamentoParcial(
                empresaAtual.idObrigatorio(), dados.pedidoId(), pagamentos,
                dados.chaveIdempotencia().trim());
    }

    public Map<String, Object> quitar(
            RequisicaoRecebimento dados) {
        var pagamentos = validarRecebimento(dados);
        return pagamentoService.registrarPagamentoCombinado(
                empresaAtual.idObrigatorio(), dados.pedidoId(), pagamentos,
                dados.chaveIdempotencia().trim());
    }

    public Map<String, Object> estornarParcial(
            RequisicaoEstornoParcial dados,
            Authentication authentication) {
        validarPermissaoEstorno(authentication);
        if (dados == null) throw requisicaoInvalida("Informe os dados do estorno.");
        validarPedidoId(dados.pedidoId());
        if (dados.pagamentoId() == null || dados.pagamentoId() <= 0)
            throw requisicaoInvalida("Informe um pagamentoId valido.");
        if (dados.valor() == null || dados.valor().signum() <= 0)
            throw requisicaoInvalida("Informe um valor positivo.");
        if (dados.motivo() == null || dados.motivo().isBlank() || dados.motivo().trim().length() > 500)
            throw requisicaoInvalida("Informe um motivo de ate 500 caracteres.");
        validarChave(dados.chaveIdempotencia());
        return estornoService.estornarPagamentoParcial(
                empresaAtual.idObrigatorio(), dados.pedidoId(), dados.pagamentoId(),
                dados.valor(), dados.motivo().trim(), dados.chaveIdempotencia().trim());
    }

    private List<PagamentoService.DadosPagamento> validarRecebimento(RequisicaoRecebimento dados) {
        if (dados == null) throw requisicaoInvalida("Informe os dados do pagamento.");
        validarPedidoId(dados.pedidoId());
        validarChave(dados.chaveIdempotencia());
        if (dados.pagamentos() == null || dados.pagamentos().isEmpty())
            throw requisicaoInvalida("Informe os pagamentos.");
        List<PagamentoService.DadosPagamento> pagamentos = new ArrayList<>();
        for (ItemPagamento item : dados.pagamentos()) {
            if (item == null || item.valor() == null || item.valor().signum() <= 0)
                throw requisicaoInvalida("Informe um valor positivo para cada pagamento.");
            validarForma(item.forma());
            pagamentos.add(PagamentoMapper.converter(item));
        }
        return pagamentos;
    }

    private void validarChave(String chave) {
        if (chave == null || chave.isBlank() || chave.trim().length() > 100)
            throw requisicaoInvalida("Informe uma chave de idempotencia de ate 100 caracteres.");
    }

    private ResponseStatusException requisicaoInvalida(String mensagem) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, mensagem);
    }

    // =====================================================
    // VALIDACAO DO PEDIDO
    // =====================================================

    private void validarPedidoId(Long pedidoId) {

        if (pedidoId == null || pedidoId <= 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe um pedidoId valido.");
        }
    }

    // =====================================================
    // VALIDACAO DA FORMA DE PAGAMENTO
    // =====================================================

    private void validarForma(String forma) {

        if (forma == null || forma.isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informe a forma de pagamento.");
        }
    }

    // =====================================================
    // CONTROLE DE PERMISSAO PARA ESTORNOS
    // =====================================================

    private void validarPermissaoEstorno(
            Authentication authentication) {

        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication instanceof AnonymousAuthenticationToken) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Usuario nao autenticado.");
        }

        boolean autorizado =
                authentication.getAuthorities()
                        .stream()
                        .anyMatch(authority ->
                                "ROLE_ADMIN".equals(
                                        authority.getAuthority())

                                || "ROLE_GERENTE".equals(
                                        authority.getAuthority())
                                || "ROLE_ATENDENTE".equals(authority.getAuthority()));

        if (!autorizado) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Perfil sem acesso a estornos.");
        }
    }
}
