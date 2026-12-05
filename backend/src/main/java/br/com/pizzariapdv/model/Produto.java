package br.com.pizzariapdv.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "produtos")
public class Produto {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "empresa_id", nullable = false)
    private Long empresaId;

    @Column(name = "categoria_id", nullable = false)
    private Long categoriaId;

    @Column(nullable = false, length = 150)
    private String nome;

    @Column(length = 255)
    private String descricao;

    // =====================================================
    // IDENTIFICACAO COMERCIAL
    // =====================================================

    @Column(name = "codigo_interno", length = 50)
    private String codigoInterno;

    @Column(name = "codigo_barras", length = 50)
    private String codigoBarras;

    @Column(name = "tipo_produto", nullable = false, length = 30)
    private String tipoProduto = "NAO_CLASSIFICADO";

    @Column(name = "unidade_medida", nullable = false, length = 15)
    private String unidadeMedida = "UN";

    // =====================================================
    // PRECIFICACAO
    // =====================================================

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal preco;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal custo = BigDecimal.ZERO;

    // =====================================================
    // CONTROLE DE ESTOQUE
    // =====================================================

    @Column(name = "controla_estoque", nullable = false)
    private Boolean controlaEstoque = false;

    @Column(nullable = false, precision = 10, scale = 3)
    private BigDecimal estoque = BigDecimal.ZERO;

    @Column(name = "estoque_minimo", nullable = false,
            precision = 10, scale = 3)
    private BigDecimal estoqueMinimo = BigDecimal.ZERO;

    // =====================================================
    // SITUACAO E AUDITORIA
    // =====================================================

    @Column(nullable = false)
    private Boolean ativo = true;

    @Column(name = "criado_em", nullable = false)
    private LocalDateTime criadoEm;

    @Column(name = "atualizado_em")
    private LocalDateTime atualizadoEm;

    // =====================================================
    // CICLO DE VIDA
    // =====================================================

    @PrePersist
    public void prePersist() {

        if (criadoEm == null) {
            criadoEm = LocalDateTime.now();
        }

        if (ativo == null) {
            ativo = true;
        }

        if (custo == null) {
            custo = BigDecimal.ZERO;
        }

        if (controlaEstoque == null) {
            controlaEstoque = false;
        }

        if (estoque == null) {
            estoque = BigDecimal.ZERO;
        }

        if (estoqueMinimo == null) {
            estoqueMinimo = BigDecimal.ZERO;
        }

        if (tipoProduto == null || tipoProduto.isBlank()) {
            tipoProduto = "NAO_CLASSIFICADO";
        }

        if (unidadeMedida == null || unidadeMedida.isBlank()) {
            unidadeMedida = "UN";
        }
    }

    @PreUpdate
    public void preUpdate() {
        atualizadoEm = LocalDateTime.now();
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

    public Long getEmpresaId() {
        return empresaId;
    }

    public void setEmpresaId(Long empresaId) {
        this.empresaId = empresaId;
    }

    public Long getCategoriaId() {
        return categoriaId;
    }

    public void setCategoriaId(Long categoriaId) {
        this.categoriaId = categoriaId;
    }

    public String getNome() {
        return nome;
    }

    public void setNome(String nome) {
        this.nome = nome;
    }

    public String getDescricao() {
        return descricao;
    }

    public void setDescricao(String descricao) {
        this.descricao = descricao;
    }

    public String getCodigoInterno() {
        return codigoInterno;
    }

    public void setCodigoInterno(String codigoInterno) {
        this.codigoInterno = codigoInterno;
    }

    public String getCodigoBarras() {
        return codigoBarras;
    }

    public void setCodigoBarras(String codigoBarras) {
        this.codigoBarras = codigoBarras;
    }

    public String getTipoProduto() {
        return tipoProduto;
    }

    public void setTipoProduto(String tipoProduto) {
        this.tipoProduto = tipoProduto;
    }

    public String getUnidadeMedida() {
        return unidadeMedida;
    }

    public void setUnidadeMedida(String unidadeMedida) {
        this.unidadeMedida = unidadeMedida;
    }

    public BigDecimal getPreco() {
        return preco;
    }

    public void setPreco(BigDecimal preco) {
        this.preco = preco;
    }

    public BigDecimal getCusto() {
        return custo;
    }

    public void setCusto(BigDecimal custo) {
        this.custo = custo;
    }

    public Boolean getControlaEstoque() {
        return controlaEstoque;
    }

    public void setControlaEstoque(Boolean controlaEstoque) {
        this.controlaEstoque = controlaEstoque;
    }

    public BigDecimal getEstoque() {
        return estoque;
    }

    public void setEstoque(BigDecimal estoque) {
        this.estoque = estoque;
    }

    public BigDecimal getEstoqueMinimo() {
        return estoqueMinimo;
    }

    public void setEstoqueMinimo(BigDecimal estoqueMinimo) {
        this.estoqueMinimo = estoqueMinimo;
    }

    public Boolean getAtivo() {
        return ativo;
    }

    public void setAtivo(Boolean ativo) {
        this.ativo = ativo;
    }

    public LocalDateTime getCriadoEm() {
        return criadoEm;
    }

    public void setCriadoEm(LocalDateTime criadoEm) {
        this.criadoEm = criadoEm;
    }

    public LocalDateTime getAtualizadoEm() {
        return atualizadoEm;
    }

    public void setAtualizadoEm(LocalDateTime atualizadoEm) {
        this.atualizadoEm = atualizadoEm;
    }
}