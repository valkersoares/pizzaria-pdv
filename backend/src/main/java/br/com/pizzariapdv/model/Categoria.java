package br.com.pizzariapdv.model;

import jakarta.persistence.*;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "categorias")
public class Categoria {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "empresa_id", nullable = false)
    private Long empresaId;

    @Column(nullable = false, length = 100)
    private String nome;

    private String descricao;

    // Categorias marcadas aqui (ex.: Pizzas Salgadas) pedem tamanho no PDV
    @Column(name = "tem_tamanho", nullable = false)
    private Boolean temTamanho = false;

    @Column(nullable = false)
    private Boolean ativo = true;

    // Relacionamento opcional: usamos apenas o empresaId para manter o CRUD simples.
    @Transient
    private List<Produto> produtos = new ArrayList<>();

    @PrePersist
    public void prePersist() {
        if (ativo == null) ativo = true;
        if (temTamanho == null) temTamanho = false;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getEmpresaId() { return empresaId; }
    public void setEmpresaId(Long empresaId) { this.empresaId = empresaId; }

    public String getNome() { return nome; }
    public void setNome(String nome) { this.nome = nome; }

    public String getDescricao() { return descricao; }
    public void setDescricao(String descricao) { this.descricao = descricao; }

    public Boolean getTemTamanho() { return temTamanho; }
    public void setTemTamanho(Boolean temTamanho) { this.temTamanho = temTamanho; }

    public Boolean getAtivo() { return ativo; }
    public void setAtivo(Boolean ativo) { this.ativo = ativo; }

    public List<Produto> getProdutos() { return produtos; }
    public void setProdutos(List<Produto> produtos) { this.produtos = produtos; }
}
