package br.com.pizzariapdv.service;

import br.com.pizzariapdv.dto.*;
import br.com.pizzariapdv.mapper.ProdutoMapper;
import org.springframework.stereotype.Service;
import java.util.Optional;
import br.com.pizzariapdv.model.Produto;
import br.com.pizzariapdv.repository.ProdutoRepository;
import br.com.pizzariapdv.repository.PedidoRepository;
import br.com.pizzariapdv.repository.CategoriaRepository;
import java.util.Set;
import java.util.Locale;
import java.util.Objects;
import br.com.pizzariapdv.security.EmpresaAtual;

import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;

@Service

public class ProdutoService {

    private final ProdutoRepository repository;
    private final PedidoRepository pedidoRepository;
    private final ReservaEstoqueService reservaEstoqueService;
    private final CategoriaRepository categoriaRepository;
    private final EmpresaAtual empresaAtual;
    private final EstoqueService estoqueService;
    private final BloqueioFinanceiroService bloqueioFinanceiroService;

    public ProdutoService(
            ProdutoRepository repository,
            CategoriaRepository categoriaRepository,
            EmpresaAtual empresaAtual,
            EstoqueService estoqueService,
            BloqueioFinanceiroService bloqueioFinanceiroService,
            PedidoRepository pedidoRepository,
            ReservaEstoqueService reservaEstoqueService) {

        this.repository = repository;
        this.pedidoRepository = pedidoRepository;
        this.reservaEstoqueService = reservaEstoqueService;
        this.categoriaRepository = categoriaRepository;
        this.empresaAtual = empresaAtual;
        this.estoqueService = estoqueService;
        this.bloqueioFinanceiroService = bloqueioFinanceiroService;
    }

    @Transactional(readOnly = true)
    public List<ProdutoResponse> listar(
            Long categoriaId) {

        Long empresa = empresaAtual.idObrigatorio();

        if (categoriaId != null) {

            return repository.findByEmpresaIdAndCategoriaId(
                    empresa,
                    categoriaId).stream().map(ProdutoMapper::resposta).toList();
        }

        return repository.findByEmpresaId(empresa).stream().map(ProdutoMapper::resposta).toList();
    }

    @Transactional(readOnly = true)
    public Optional<ProdutoResponse> buscar(
            Long id) {

        Long empresa = empresaAtual.idObrigatorio();

        return repository.findByIdAndEmpresaId(id, empresa)
                .map(ProdutoMapper::resposta);
    }

    @Transactional(isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ, readOnly = true)
    public List<Map<String, Object>> listarDisponibilidade() {
        return reservaEstoqueService.listarDisponibilidade(empresaAtual.idObrigatorio());
    }

    @Transactional(isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ, readOnly = true)
    public Map<String, Object> consultarDisponibilidade(Long id) {
        return reservaEstoqueService.consultarDisponibilidade(
                empresaAtual.idObrigatorio(), id);
    }

    @Transactional
    public ProdutoResponse criar(
            ProdutoRequest dados) {

        Long empresa = empresaAtual.idObrigatorio();

        bloqueioFinanceiroService.bloquear(empresa);

        validarProduto(dados);

        BigDecimal estoqueInicial =
                validarQuantidade(dados.getEstoque());

        validarCategoria(empresa, dados.getCategoriaId(), null);
        Produto produto = new Produto();
        aplicarDadosComerciais(empresa, produto, dados);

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

        return ProdutoMapper.resposta(salvo);
    }

    @Transactional
    public ProdutoResponse atualizar(

            Long id,

            ProdutoRequest dados) {

        Long empresa = empresaAtual.idObrigatorio();

        bloqueioFinanceiroService.bloquear(empresa);

        Produto produto = buscarParaAtualizacao(
                empresa,
                id);

        validarProduto(dados);

        validarCategoria(empresa, dados.getCategoriaId(), produto.getCategoriaId());
        if (dados.getControlaEstoque() != null) {
            boolean controleAtual = Boolean.TRUE.equals(produto.getControlaEstoque());
            boolean novoControle = Boolean.TRUE.equals(dados.getControlaEstoque());

            if (controleAtual && !novoControle) {
                reservaEstoqueService.validarDesativacaoControleEstoque(empresa, id);
                if (produto.getEstoque().signum() != 0) {
                    throw erro("Zere o saldo por movimentacao antes de desativar o controle de estoque.");
                }
            }

            if (!controleAtual && novoControle) {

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
        aplicarDadosComerciais(empresa, produto, dados);

        produto.setCategoriaId(dados.getCategoriaId());
        produto.setNome(dados.getNome().trim());
        produto.setDescricao(dados.getDescricao());
        produto.setPreco(validarValor(dados.getPreco()));
        if (dados.informado("custo")) {
            produto.setCusto(validarValor(dados.getCusto()));
        }

        if (dados.getControlaEstoque() != null) {

            produto.setControlaEstoque(
                    dados.getControlaEstoque());
        }

        if (dados.getEstoqueMinimo() != null) {

            produto.setEstoqueMinimo(
                    validarQuantidade(
                            dados.getEstoqueMinimo()));
        }

        if (dados.getAtivo() != null) {

            produto.setAtivo(dados.getAtivo());
        }

        return ProdutoMapper.resposta(
                repository.saveAndFlush(produto));
    }

    @Transactional
    public void desativar(
            Long id) {

        Long empresa = empresaAtual.idObrigatorio();

        bloqueioFinanceiroService.bloquear(empresa);

        Produto produto = buscarParaAtualizacao(
                empresa,
                id);

        produto.setAtivo(false);

        repository.saveAndFlush(produto);

    }
    public Map<String, Object> movimentar(

            Long produtoId,

            String tipo,

            MovimentacaoProdutoRequest dados) {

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

        return resultado;
    }

    @Transactional(readOnly = true)
    public List<MovimentacaoEstoqueResponse> historico(
            Long id) {

        Long empresa = empresaAtual.idObrigatorio();

        repository.findByIdAndEmpresaId(id, empresa)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Produto nao encontrado."));

        return estoqueService.listarHistorico(
                empresa,
                id).stream().map(ProdutoMapper::resposta).toList();
    }

    public List<MovimentacaoEstoqueResponse> historicoGeral() {

        Long empresa = empresaAtual.idObrigatorio();

        return estoqueService.listarHistorico(
                empresa,
                null).stream().map(ProdutoMapper::resposta).toList();
    }

    public List<ProdutoResponse> estoqueBaixo() {

        Long empresa = empresaAtual.idObrigatorio();

        return estoqueService.listarEstoqueBaixo(
                empresa).stream().map(ProdutoMapper::resposta).toList();
    }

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
            ProdutoRequest dados) {
        if (dados.informado("codigoInterno")) {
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
        if (dados.informado("codigoBarras")) {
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
        if (dados.informado("tipoProduto")) {
            String tipo = validarOpcao(dados.getTipoProduto(), Set.of(
                    "NAO_CLASSIFICADO", "REVENDA", "PRODUCAO_PROPRIA", "COMBO", "INSUMO"), "Tipo de produto");
            produto.setTipoProduto(tipo);
        }
        if (dados.informado("unidadeMedida")) {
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

    private void validarProduto(ProdutoRequest produto) {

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

    private BigDecimal validarValor(BigDecimal valor) {

        return validarDecimal(
                valor,
                2,
                new BigDecimal("99999999.99"));
    }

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

    private ResponseStatusException erro(String mensagem) {

        return new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                mensagem);
    }

}
