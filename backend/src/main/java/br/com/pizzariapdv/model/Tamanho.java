package br.com.pizzariapdv.model;

import jakarta.persistence.*;
import java.math.BigDecimal;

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

    @Column(nullable = false)
    private Integer fatias = 1;

    // Broto 0.60 · Media 0.80 · Grande 1.00 · Familia 1.30
    @Column(nullable = false, precision = 6, scale = 3)
    private BigDecimal multiplicador = BigDecimal.ONE;

    @Column(nullable = false)
    private Boolean ativo = true;

    @PrePersist
    public void prePersist() {
        if (ativo == null) ativo = true;
        if (fatias == null) fatias = 1;
        if (multiplicador == null) multiplicador = BigDecimal.ONE;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getEmpresaId() { return empresaId; }
    public void setEmpresaId(Long empresaId) { this.empresaId = empresaId; }

    public String getNome() { return nome; }
    public void setNome(String nome) { this.nome = nome; }

    public Integer getFatias() { return fatias; }
    public void setFatias(Integer fatias) { this.fatias = fatias; }

    public BigDecimal getMultiplicador() { return multiplicador; }
    public void setMultiplicador(BigDecimal multiplicador) { this.multiplicador = multiplicador; }

    public Boolean getAtivo() { return ativo; }
    public void setAtivo(Boolean ativo) { this.ativo = ativo; }
}
