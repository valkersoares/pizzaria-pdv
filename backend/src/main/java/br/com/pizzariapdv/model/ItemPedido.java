package br.com.pizzariapdv.model;

import com.fasterxml.jackson.annotation.JsonBackReference;
import com.fasterxml.jackson.annotation.JsonManagedReference;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "itens_pedido")
public class ItemPedido {

    private static final BigDecimal CEM = new BigDecimal("100");

    // =====================================================
    // IDENTIFICAÇÃO
    // =====================================================

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "pedido_id", nullable = false)
    @JsonBackReference
    private Pedido pedido;

    @Column(name = "produto_id", nullable = false)
    private Long produtoId;

    @Column(name = "tamanho_id")
    private Long tamanhoId;

    // =====================================================
    // QUANTIDADE E PREÇO
    // =====================================================

    @Column(nullable = false)
    private Integer quantidade = 1;

    @Column(
        name = "preco_unitario",
        nullable = false,
        precision = 10,
        scale = 2
    )
    private BigDecimal precoUnitario = BigDecimal.ZERO;

    // =====================================================
    // DESCONTO INDIVIDUAL
    // =====================================================

    @Column(
        name = "desconto_valor",
        precision = 10,
        scale = 2
    )
    private BigDecimal descontoValor = BigDecimal.ZERO;

    @Column(
        name = "desconto_percentual",
        precision = 5,
        scale = 2
    )
    private BigDecimal descontoPercentual = BigDecimal.ZERO;

    // =====================================================
    // TOTAL LÍQUIDO DO ITEM
    // =====================================================

    /**
     * Preço unitário × quantidade,
     * menos o desconto individual.
     *
     * O preço unitário já deve considerar o tamanho
     * e os adicionais aplicáveis.
     */
    @Column(
        nullable = false,
        precision = 10,
        scale = 2
    )
    private BigDecimal total = BigDecimal.ZERO;

    // =====================================================
    // OBSERVAÇÃO
    // =====================================================

    private String observacao;

    // =====================================================
    // SABORES
    // =====================================================

    @OneToMany(
        mappedBy = "itemPedido",
        cascade = CascadeType.ALL,
        orphanRemoval = true
    )
    @JsonManagedReference
    private List<ItemSabor> sabores = new ArrayList<>();

    // =====================================================
    // ADICIONAIS
    // =====================================================

    @OneToMany(
        mappedBy = "itemPedido",
        cascade = CascadeType.ALL,
        orphanRemoval = true
    )
    @JsonManagedReference
    private List<ItemAdicional> adicionais = new ArrayList<>();

    // =====================================================
    // INICIALIZAÇÃO
    // =====================================================

    @PrePersist
    public void prePersist() {

        if (quantidade == null || quantidade < 1) {
            quantidade = 1;
        }

        if (precoUnitario == null) {
            precoUnitario = BigDecimal.ZERO;
        }

        if (descontoValor == null) {
            descontoValor = BigDecimal.ZERO;
        }

        if (descontoPercentual == null) {
            descontoPercentual = BigDecimal.ZERO;
        }

        if (total == null) {
            total = BigDecimal.ZERO;
        }
    }

    // =====================================================
    // VALOR BRUTO
    // =====================================================

    @Transient
    public BigDecimal getValorBruto() {

        BigDecimal preco = precoUnitario == null
            ? BigDecimal.ZERO
            : precoUnitario;

        int qtd = quantidade == null
            ? 1
            : quantidade;

        return preco
            .multiply(BigDecimal.valueOf(qtd))
            .setScale(2, RoundingMode.HALF_UP);
    }

    // =====================================================
    // APLICAR DESCONTO EM REAIS
    // =====================================================

    public void aplicarDescontoValor(BigDecimal valor) {

        validarBaseCalculo();

        BigDecimal desconto = valor == null
            ? BigDecimal.ZERO
            : valor;

        if (desconto.signum() < 0) {
            throw new IllegalArgumentException(
                "O desconto não pode ser negativo."
            );
        }

        desconto = desconto.setScale(
            2,
            RoundingMode.HALF_UP
        );

        BigDecimal bruto = getValorBruto();

        if (desconto.compareTo(bruto) > 0) {
            throw new IllegalArgumentException(
                "O desconto não pode superar o valor do item."
            );
        }

        this.descontoValor = desconto;

        this.descontoPercentual = BigDecimal.ZERO;

        recalcularTotal();
    }

    // =====================================================
    // APLICAR DESCONTO PERCENTUAL
    // =====================================================

    public void aplicarDescontoPercentual(
        BigDecimal percentual
    ) {

        validarBaseCalculo();

        BigDecimal taxa = percentual == null
            ? BigDecimal.ZERO
            : percentual;

        if (
            taxa.signum() < 0 ||
            taxa.compareTo(CEM) > 0
        ) {
            throw new IllegalArgumentException(
                "O percentual deve estar entre 0 e 100."
            );
        }

        this.descontoPercentual = taxa.setScale(
            2,
            RoundingMode.HALF_UP
        );

        this.descontoValor = BigDecimal.ZERO;

        recalcularTotal();
    }

    // =====================================================
    // REMOVER DESCONTO
    // =====================================================

    public void removerDesconto() {

        validarBaseCalculo();

        this.descontoValor = BigDecimal.ZERO;

        this.descontoPercentual = BigDecimal.ZERO;

        recalcularTotal();
    }

    // =====================================================
    // RECALCULAR TOTAL DO ITEM
    // =====================================================

    public void recalcularTotal() {

        validarBaseCalculo();

        BigDecimal bruto = getValorBruto();

        BigDecimal percentual = getDescontoPercentual();

        BigDecimal desconto = getDescontoValor();

        if (
            percentual.signum() < 0 ||
            percentual.compareTo(CEM) > 0
        ) {
            throw new IllegalArgumentException(
                "Percentual de desconto inválido."
            );
        }

        if (desconto.signum() < 0) {
            throw new IllegalArgumentException(
                "O desconto não pode ser negativo."
            );
        }

        // Quando houver desconto percentual,
        // recalcula o desconto em reais.

        if (percentual.signum() > 0) {

            desconto = bruto
                .multiply(percentual)
                .divide(
                    CEM,
                    2,
                    RoundingMode.HALF_UP
                );
        }

        desconto = desconto.setScale(
            2,
            RoundingMode.HALF_UP
        );

        if (desconto.compareTo(bruto) > 0) {
            throw new IllegalArgumentException(
                "O desconto não pode superar o valor bruto."
            );
        }

        this.descontoValor = desconto;

        this.total = bruto
            .subtract(desconto)
            .setScale(
                2,
                RoundingMode.HALF_UP
            );
    }

    // =====================================================
    // VALIDAÇÃO FINANCEIRA
    // =====================================================

    private void validarBaseCalculo() {

        if (quantidade == null || quantidade < 1) {
            throw new IllegalArgumentException(
                "A quantidade deve ser maior que zero."
            );
        }

        if (
            precoUnitario == null ||
            precoUnitario.signum() < 0
        ) {
            throw new IllegalArgumentException(
                "Preço unitário inválido."
            );
        }
    }

    // =====================================================
    // GETTERS E SETTERS
    // =====================================================

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Pedido getPedido() {
        return pedido;
    }

    public void setPedido(Pedido pedido) {
        this.pedido = pedido;
    }

    public Long getProdutoId() {
        return produtoId;
    }

    public void setProdutoId(Long produtoId) {
        this.produtoId = produtoId;
    }

    public Long getTamanhoId() {
        return tamanhoId;
    }

    public void setTamanhoId(Long tamanhoId) {
        this.tamanhoId = tamanhoId;
    }

    public Integer getQuantidade() {
        return quantidade;
    }

    public void setQuantidade(Integer quantidade) {
        this.quantidade = quantidade;
    }

    public BigDecimal getPrecoUnitario() {
        return precoUnitario;
    }

    public void setPrecoUnitario(
        BigDecimal precoUnitario
    ) {
        this.precoUnitario = precoUnitario;
    }

    public BigDecimal getDescontoValor() {

        return descontoValor == null
            ? BigDecimal.ZERO
            : descontoValor;
    }

    public void setDescontoValor(
        BigDecimal descontoValor
    ) {

        this.descontoValor = descontoValor == null
            ? BigDecimal.ZERO
            : descontoValor;
    }

    public BigDecimal getDescontoPercentual() {

        return descontoPercentual == null
            ? BigDecimal.ZERO
            : descontoPercentual;
    }

    public void setDescontoPercentual(
        BigDecimal descontoPercentual
    ) {

        this.descontoPercentual =
            descontoPercentual == null
                ? BigDecimal.ZERO
                : descontoPercentual;
    }

    public BigDecimal getTotal() {
        return total;
    }

    public void setTotal(BigDecimal total) {
        this.total = total;
    }

    public String getObservacao() {
        return observacao;
    }

    public void setObservacao(String observacao) {
        this.observacao = observacao;
    }

    public List<ItemSabor> getSabores() {
        return sabores;
    }

    public void setSabores(List<ItemSabor> sabores) {

        this.sabores = sabores == null
            ? new ArrayList<>()
            : sabores;

        for (ItemSabor s : this.sabores) {
            s.setItemPedido(this);
        }
    }

    public List<ItemAdicional> getAdicionais() {
        return adicionais;
    }

    public void setAdicionais(
        List<ItemAdicional> adicionais
    ) {

        this.adicionais = adicionais == null
            ? new ArrayList<>()
            : adicionais;

        for (ItemAdicional a : this.adicionais) {
            a.setItemPedido(this);
        }
    }
}