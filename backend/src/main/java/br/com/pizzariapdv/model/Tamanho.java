package br.com.pizzariapdv.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "tamanhos")
public class Tamanho {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "empresa_id", nullable = false)
    private Long empresaId;

    @Column(nullable = false, length = 50)
    private String nome;

    @Column(length = 250)
    private String descricao;

    @Column(name = "diametro_cm", precision = 5, scale = 2)
    private BigDecimal diametroCm;

    @Column(nullable = false)
    private Integer fatias = 1;

    @Column(name = "max_sabores")
    private Integer maxSabores = 1;

    @Column(nullable = false, precision = 6, scale = 3)
    private BigDecimal multiplicador = BigDecimal.ONE;

    @Column(name = "ordem_exibicao")
    private Integer ordemExibicao = 0;

    @Column(nullable = false)
    private Boolean ativo = true;

    @Column(name = "criado_em", updatable = false)
    private LocalDateTime criadoEm;

    @Column(name = "atualizado_em")
    private LocalDateTime atualizadoEm;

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

        if (fatias == null) {
            fatias = 1;
        }

        if (multiplicador == null) {
            multiplicador = BigDecimal.ONE;
        }

        if (maxSabores == null) {
            maxSabores = 1;
        }

        if (ordemExibicao == null) {
            ordemExibicao = 0;
        }
    }

    // GETTERS E SETTERS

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

    public BigDecimal getDiametroCm() {
        return diametroCm;
    }

    public void setDiametroCm(BigDecimal diametroCm) {
        this.diametroCm = diametroCm;
    }

    public Integer getFatias() {
        return fatias;
    }

    public void setFatias(Integer fatias) {
        this.fatias = fatias;
    }

    public Integer getMaxSabores() {
        return maxSabores == null ? 1 : maxSabores;
    }

    public void setMaxSabores(Integer maxSabores) {
        this.maxSabores = maxSabores;
    }

    public BigDecimal getMultiplicador() {
        return multiplicador;
    }

    public void setMultiplicador(BigDecimal multiplicador) {
        this.multiplicador = multiplicador;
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