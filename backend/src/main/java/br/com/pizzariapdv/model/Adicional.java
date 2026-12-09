package br.com.pizzariapdv.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "adicionais")
public class Adicional {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "empresa_id", nullable = false)
    private Long empresaId;

    @Column(nullable = false, length = 100)
    private String nome;

    @Column(length = 250)
    private String descricao;

    // BORDA ou COMPLEMENTO
    @Column(nullable = false, length = 20)
    private String tipo = "COMPLEMENTO";

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal preco = BigDecimal.ZERO;

    @Column(name = "quantidade_maxima")
    private Integer quantidadeMaxima = 1;

    @Column(name = "ordem_exibicao")
    private Integer ordemExibicao = 0;

    @Column(nullable = false)
    private Boolean ativo = true;

    @Column(name = "criado_em", updatable = false)
    private LocalDateTime criadoEm;

    @Column(name = "atualizado_em")
    private LocalDateTime atualizadoEm;

    // =====================================================
    // CICLO DE VIDA
    // =====================================================

    @PrePersist
    public void prePersist() {
        aplicarPadroes();

        LocalDateTime agora = LocalDateTime.now();

        if (criadoEm == null) {
            criadoEm = agora;
        }

        atualizadoEm = agora;
    }

    @PreUpdate
    public void preUpdate() {
        aplicarPadroes();
        atualizadoEm = LocalDateTime.now();
    }

    private void aplicarPadroes() {

        if (ativo == null) {
            ativo = true;
        }

        if (preco == null) {
            preco = BigDecimal.ZERO;
        }

        if (tipo == null || tipo.isBlank()) {
            tipo = "COMPLEMENTO";
        }

        if (quantidadeMaxima == null) {
            quantidadeMaxima = 1;
        }

        if (ordemExibicao == null) {
            ordemExibicao = 0;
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

    public Long getEmpresaId() {
        return empresaId;
    }

    public void setEmpresaId(Long empresaId) {
        this.empresaId = empresaId;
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

    public String getTipo() {
        return tipo;
    }

    public void setTipo(String tipo) {
        this.tipo = tipo;
    }

    public BigDecimal getPreco() {
        return preco;
    }

    public void setPreco(BigDecimal preco) {
        this.preco = preco;
    }

    public Integer getQuantidadeMaxima() {
        return quantidadeMaxima == null ? 1 : quantidadeMaxima;
    }

    public void setQuantidadeMaxima(Integer quantidadeMaxima) {
        this.quantidadeMaxima = quantidadeMaxima;
    }

    public Integer getOrdemExibicao() {
        return ordemExibicao == null ? 0 : ordemExibicao;
    }

    public void setOrdemExibicao(Integer ordemExibicao) {
        this.ordemExibicao = ordemExibicao;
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