package br.com.pizzariapdv.controller;

import br.com.pizzariapdv.model.Produto;
import br.com.pizzariapdv.model.MovimentacaoEstoque;
import br.com.pizzariapdv.repository.ProdutoRepository;
import br.com.pizzariapdv.repository.PedidoRepository;
import br.com.pizzariapdv.service.ReservaEstoqueService;
import br.com.pizzariapdv.repository.CategoriaRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Set;
import java.util.Locale;
import java.util.Objects;
import br.com.pizzariapdv.security.EmpresaAtual;
import br.com.pizzariapdv.service.EstoqueService;
import br.com.pizzariapdv.service.BloqueioFinanceiroService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/produtos")
public class ProdutoController {

    private final ProdutoRepository repository;
    private final PedidoRepository pedidoRepository;
    private final ReservaEstoqueService reservaEstoqueService;
    private final CategoriaRepository categoriaRepository;
    private final ObjectMapper objectMapper;
    private final EmpresaAtual empresaAtual;
    private final EstoqueService estoqueService;
    private final BloqueioFinanceiroService bloqueioFinanceiroService;

    public ProdutoController(
            ProdutoRepository repository,
            CategoriaRepository categoriaRepository,
            ObjectMapper objectMapper,
            EmpresaAtual empresaAtual,
            EstoqueService estoqueService,
            BloqueioFinanceiroService bloqueioFinanceiroService,
            PedidoRepository pedidoRepository,
            ReservaEstoqueService reservaEstoqueService) {

        this.repository = repository;
        this.pedidoRepository = pedidoRepository;
        this.reservaEstoqueService = reservaEstoqueService;
        this.categoriaRepository = categoriaRepository;
        this.objectMapper = objectMapper;
        this.empresaAtual = empresaAtual;
        this.estoqueService = estoqueService;
        this.bloqueioFinanceiroService = bloqueioFinanceiroService;
    }

    // =====================================================
    // DTO DE MOVIMENTACAO
    // =====================================================

    public record DadosMovimentacao(
            BigDecimal quantidade,
            String motivo) {
    }

    // =====================================================
    // LISTAR PRODUTOS
    // =====================================================

    @GetMapping
    @Transactional(readOnly = true)
    public List<Produto> listar(
            @RequestParam(required = false) Long categoriaId) {

        Long empresa = empresaAtual.idObrigatorio();

        if (categoriaId != null) {

            return repository.findByEmpresaIdAndCategoriaId(
                    empresa,
                    categoriaId);
        }

        return repository.findByEmpresaId(empresa);
    }

    // =====================================================
    // BUSCAR PRODUTO
    // =====================================================

    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public ResponseEntity<Produto> buscar(
            @PathVariable Long id) {

        Long empresa = empresaAtual.idObrigatorio();

        return repository.findByIdAndEmpresaId(id, empresa)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    // =====================================================
    // DISPONIBILIDADE DE ESTOQUE
    // =====================================================

    @GetMapping("/estoque/disponibilidade")
    @Transactional(isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ, readOnly = true)
    public List<Map<String, Object>> listarDisponibilidade() {
        Long empresa = empresaAtual.idObrigatorio();
        return repository.findByEmpresaId(empresa).stream()
                .map(produto -> reservaEstoqueService.consultarDisponibilidade(
                        empresa, produto.getId()))
                .toList();
    }

    @GetMapping("/{id}/estoque/disponibilidade")
    @Transactional(isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ, readOnly = true)
    public Map<String, Object> consultarDisponibilidade(@PathVariable Long id) {
        return reservaEstoqueService.consultarDisponibilidade(
                empresaAtual.idObrigatorio(), id);
    }

    // =====================================================
    // CADASTRAR PRODUTO
    // =====================================================

    @PostMapping
    @Transactional
    public Produto criar(
            @RequestBody JsonNode corpo) {

        Long empresa = empresaAtual.idObrigatorio();

        bloqueioFinanceiroService.bloquear(empresa);

        Produto dados = lerProduto(corpo);
        validarProduto(dados);

        BigDecimal estoqueInicial =
                validarQuantidade(dados.getEstoque());

        validarCategoria(empresa, dados.getCategoriaId(), null);
        Produto produto = new Produto();
        aplicarDadosComerciais(empresa, produto, dados, corpo);

        produto.setEmpresaId(empresa);
        produto.setCategoriaId(dados.getCategoriaId());
        produto.setNome(dados.getNome().trim());
        produto.setDescricao(dados.getDescricao());
        produto.setPreco(validarValor(dados.getPreco()));
        produto.setCusto(validarValor(dados.getCusto()));

        produto.setControlaEstoque(
                Boolean.TRUE.equals(dados.getControlaEstoque()));

        produto.setEstoque(BigDecimal.ZERO.setScale(3));

        produto.setEstoqueMinimo(
                validarQuantidade(dados.getEstoqueMinimo()));

        produto.setAtivo(
                dados.getAtivo() == null
                        || dados.getAtivo());

        if (estoqueInicial.signum() > 0
                && !Boolean.TRUE.equals(produto.getControlaEstoque())) {

            throw erro(
                    "Habilite o controle de estoque "
                    + "para informar um saldo inicial.");
        }

        Produto salvo = repository.saveAndFlush(produto);

        if (estoqueInicial.signum() > 0) {

            estoqueService.movimentarManual(
                    empresa,
                    salvo.getId(),
                    "ENTRADA",
                    estoqueInicial,
                    "Estoque inicial do cadastro");
        }

        return salvo;
    }

    // =====================================================
    // ATUALIZAR PRODUTO
    // =====================================================

    @PutMapping("/{id}")
    @Transactional
    public ResponseEntity<Produto> atualizar(

            @PathVariable Long id,

            @RequestBody JsonNode corpo) {

        Long empresa = empresaAtual.idObrigatorio();

        bloqueioFinanceiroService.bloquear(empresa);

        Produto produto = buscarParaAtualizacao(
                empresa,
                id);

        Produto dados = lerProduto(corpo);
        validarProduto(dados);

        validarCategoria(empresa, dados.getCategoriaId(), produto.getCategoriaId());
        if (corpo.hasNonNull("controlaEstoque")) {
            boolean controleAtual = Boolean.TRUE.equals(produto.getControlaEstoque());
            boolean novoControle = Boolean.TRUE.equals(dados.getControlaEstoque());

            if (controleAtual && !novoControle) {
                reservaEstoqueService.validarDesativacaoControleEstoque(empresa, id);
                if (produto.getEstoque().signum() != 0) {
                    throw erro("Zere o saldo por movimentacao antes de desativar o controle de estoque.");
                }
            }

            if (!controleAtual && novoControle) {
                // O bloqueio da empresa permanece ativo durante toda a transacao.
                // Pedidos existentes sem reservas devem ser encerrados antes da ativacao.
                boolean possuiPedidoAtivo = pedidoRepository.buscarPedidosAtivos(empresa)
                        .stream()
                        .anyMatch(pedido -> pedido.getItens().stream()
                                .anyMatch(item -> id.equals(item.getProdutoId())));
                if (possuiPedidoAtivo) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Encerre os pedidos ativos que possuem este produto antes de habilitar o controle de estoque.");
                }
                reservaEstoqueService.validarDesativacaoControleEstoque(empresa, id);
            }
        }
        aplicarDadosComerciais(empresa, produto, dados, corpo);

        produto.setCategoriaId(dados.getCategoriaId());
        produto.setNome(dados.getNome().trim());
        produto.setDescricao(dados.getDescricao());
        produto.setPreco(validarValor(dados.getPreco()));
        if (corpo.has("custo")) {
            produto.setCusto(validarValor(dados.getCusto()));
        }

        if (corpo.hasNonNull("controlaEstoque")) {

            produto.setControlaEstoque(
                    dados.getControlaEstoque());
        }

        if (corpo.hasNonNull("estoqueMinimo")) {

            produto.setEstoqueMinimo(
                    validarQuantidade(
                            dados.getEstoqueMinimo()));
        }

        if (corpo.hasNonNull("ativo")) {

            produto.setAtivo(dados.getAtivo());
        }

        // O saldo de estoque nao deve ser alterado
        // diretamente pelo cadastro do produto.

        return ResponseEntity.ok(
                repository.saveAndFlush(produto));
    }

    // =====================================================
    // DESATIVAR PRODUTO
    // =====================================================

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<Void> desativar(
            @PathVariable Long id) {

        Long empresa = empresaAtual.idObrigatorio();

        bloqueioFinanceiroService.bloquear(empresa);

        Produto produto = buscarParaAtualizacao(
                empresa,
                id);

        produto.setAtivo(false);

        repository.saveAndFlush(produto);

        return ResponseEntity.noContent().build();
    }

    // =====================================================
    // ENTRADA DE ESTOQUE
    // =====================================================

    @PostMapping("/{id}/estoque/entrada")
    public ResponseEntity<Map<String, Object>> entrada(

            @PathVariable Long id,

            @RequestBody DadosMovimentacao dados) {

        return movimentar(
                id,
                "ENTRADA",
                dados);
    }

    // =====================================================
    // SAIDA DE ESTOQUE
    // =====================================================

    @PostMapping("/{id}/estoque/saida")
    public ResponseEntity<Map<String, Object>> saida(

            @PathVariable Long id,

            @RequestBody DadosMovimentacao dados) {

        return movimentar(
                id,
                "SAIDA",
                dados);
    }

    // =====================================================
    // AJUSTE DE ESTOQUE
    // =====================================================

    @PostMapping("/{id}/estoque/ajuste")
    public ResponseEntity<Map<String, Object>> ajuste(

            @PathVariable Long id,

            @RequestBody DadosMovimentacao dados) {

        return movimentar(
                id,
                "AJUSTE",
                dados);
    }

    // =====================================================
    // PROCESSAR MOVIMENTACAO MANUAL
    // =====================================================

    private ResponseEntity<Map<String, Object>> movimentar(

            Long produtoId,

            String tipo,

            DadosMovimentacao dados) {

        Long empresa = empresaAtual.idObrigatorio();

        if (dados == null
                || dados.quantidade() == null) {

            throw erro(
                    "Informe a quantidade da movimentacao.");
        }

        Map<String, Object> resultado =
                estoqueService.movimentarManual(
                        empresa,
                        produtoId,
                        tipo,
                        dados.quantidade(),
                        dados.motivo());

        return ResponseEntity.ok(resultado);
    }

    // =====================================================
    // HISTORICO DE ESTOQUE DO PRODUTO
    // =====================================================

    @GetMapping("/{id}/estoque/historico")
    @Transactional(readOnly = true)
    public List<MovimentacaoEstoque> historico(
            @PathVariable Long id) {

        Long empresa = empresaAtual.idObrigatorio();

        repository.findByIdAndEmpresaId(id, empresa)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Produto nao encontrado."));

        return estoqueService.listarHistorico(
                empresa,
                id);
    }

    // =====================================================
    // HISTORICO GERAL DE ESTOQUE
    // =====================================================

    @GetMapping("/estoque/historico")
    public List<MovimentacaoEstoque> historicoGeral() {

        Long empresa = empresaAtual.idObrigatorio();

        return estoqueService.listarHistorico(
                empresa,
                null);
    }

    // =====================================================
    // PRODUTOS COM ESTOQUE BAIXO
    // =====================================================

    @GetMapping("/estoque/baixo")
    public List<Produto> estoqueBaixo() {

        Long empresa = empresaAtual.idObrigatorio();

        return estoqueService.listarEstoqueBaixo(
                empresa);
    }

    // =====================================================
    // BUSCAR PRODUTO COM BLOQUEIO
    // =====================================================

    private Produto buscarParaAtualizacao(

            Long empresa,

            Long produtoId) {

        if (produtoId == null || produtoId <= 0) {

            throw erro("Identificador de produto invalido.");
        }

        return repository.buscarParaAtualizacao(
                        produtoId,
                        empresa)

                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Produto nao encontrado."));
    }

    // =====================================================
    // VALIDAR CADASTRO
    // =====================================================

    private Produto lerProduto(JsonNode corpo) {
        if (corpo == null || !corpo.isObject()) {
            throw erro("Informe os dados do produto.");
        }
        try {
            return objectMapper.treeToValue(corpo, Produto.class);
        } catch (com.fasterxml.jackson.core.JsonProcessingException e) {
            throw erro("Dados do produto invalidos.");
        }
    }

    private void validarCategoria(Long empresa, Long categoriaId, Long anterior) {
        if (!categoriaRepository.existsByIdAndEmpresaId(categoriaId, empresa)) {
            throw erro("Categoria inexistente nesta empresa.");
        }
        if (!Objects.equals(categoriaId, anterior)
                && !categoriaRepository.existsByIdAndEmpresaIdAndAtivoTrue(categoriaId, empresa)) {
            throw erro("Selecione uma categoria ativa.");
        }
    }

    private void aplicarDadosComerciais(Long empresa, Produto produto,
            Produto dados, JsonNode corpo) {
        if (corpo.has("codigoInterno")) {
            String codigo = normalizarCodigo(dados.getCodigoInterno());
            if (codigo != null) {
                repository.buscarPorCodigoInterno(empresa, codigo).ifPresent(outro -> {
                    if (!Objects.equals(outro.getId(), produto.getId())) {
                        throw new ResponseStatusException(HttpStatus.CONFLICT, "Codigo interno ja cadastrado.");
                    }
                });
            }
            produto.setCodigoInterno(codigo);
        }
        if (corpo.has("codigoBarras")) {
            String codigo = normalizarCodigo(dados.getCodigoBarras());
            if (codigo != null) {
                repository.buscarPorCodigoBarras(empresa, codigo).ifPresent(outro -> {
                    if (!Objects.equals(outro.getId(), produto.getId())) {
                        throw new ResponseStatusException(HttpStatus.CONFLICT, "Codigo de barras ja cadastrado.");
                    }
                });
            }
            produto.setCodigoBarras(codigo);
        }
        if (corpo.has("tipoProduto")) {
            String tipo = validarOpcao(dados.getTipoProduto(), Set.of(
                    "NAO_CLASSIFICADO", "REVENDA", "PRODUCAO_PROPRIA", "COMBO", "INSUMO"), "Tipo de produto");
            produto.setTipoProduto(tipo);
        }
        if (corpo.has("unidadeMedida")) {
            String unidade = validarOpcao(dados.getUnidadeMedida(), Set.of(
                    "UN", "KG", "G", "L", "ML", "CX", "PCT"), "Unidade de medida");
            if (!Objects.equals(unidade, produto.getUnidadeMedida())
                    && produto.getEstoque().signum() != 0) {
                throw erro("Nao altere a unidade de medida enquanto houver saldo em estoque.");
            }
            produto.setUnidadeMedida(unidade);
        }
    }

    private String normalizarCodigo(String valor) {
        if (valor == null || valor.isBlank()) return null;
        String codigo = valor.strip();
        if (codigo.length() > 50) throw erro("O codigo deve possuir ate 50 caracteres.");
        return codigo;
    }

    private String validarOpcao(String valor, Set<String> permitidos, String campo) {
        String normalizado = valor == null ? "" : valor.strip().toUpperCase(Locale.ROOT);
        if (!permitidos.contains(normalizado)) throw erro(campo + " invalido.");
        return normalizado;
    }

    private void validarProduto(Produto produto) {

        if (produto == null) {

            throw erro("Informe os dados do produto.");
        }

        if (produto.getNome() == null
                || produto.getNome().isBlank()) {

            throw erro("Informe o nome do produto.");
        }

        if (produto.getNome().trim().length() > 150) {

            throw erro(
                    "O nome deve possuir ate 150 caracteres.");
        }

        if (produto.getDescricao() != null && produto.getDescricao().length() > 255) {
            throw erro("A descricao deve possuir ate 255 caracteres.");
        }

        if (produto.getCategoriaId() == null
                || produto.getCategoriaId() <= 0) {

            throw erro("Informe uma categoria valida.");
        }

        if (produto.getPreco() == null) {

            throw erro("Informe o preco do produto.");
        }

        validarValor(produto.getPreco());
        validarValor(produto.getCusto());
    }

    // =====================================================
    // VALIDAR VALORES MONETARIOS
    // =====================================================

    private BigDecimal validarValor(BigDecimal valor) {

        return validarDecimal(
                valor,
                2,
                new BigDecimal("99999999.99"));
    }

    // =====================================================
    // VALIDAR QUANTIDADES
    // =====================================================

    private BigDecimal validarQuantidade(BigDecimal valor) {

        return validarDecimal(
                valor,
                3,
                new BigDecimal("9999999.999"));
    }

    private BigDecimal validarDecimal(

            BigDecimal valor,

            int escala,

            BigDecimal limite) {

        if (valor == null) {

            return BigDecimal.ZERO.setScale(escala);
        }

        if (valor.signum() < 0) {

            throw erro("Valores negativos nao sao permitidos.");
        }

        if (valor.compareTo(limite) > 0) {

            throw erro("Valor acima do limite permitido.");
        }

        try {

            return valor.setScale(
                    escala,
                    RoundingMode.UNNECESSARY);

        } catch (ArithmeticException e) {

            throw erro("Precisao decimal invalida.");
        }
    }

    // =====================================================
    // UTILITARIOS DE ERRO
    // =====================================================

    private ResponseStatusException erro(String mensagem) {

        return new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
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
                        "status", exception.getStatusCode().value()));
    }
}