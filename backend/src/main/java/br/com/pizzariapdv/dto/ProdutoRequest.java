package br.com.pizzariapdv.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.math.BigDecimal;
import java.util.Set;
import java.util.HashSet;

@JsonIgnoreProperties(ignoreUnknown = true)
public class ProdutoRequest {
    // Omissão preserva o valor atual. Um código explicitamente nulo limpa o campo.
    private final Set<String> presentes = new HashSet<>();
    public boolean informado(String campo) { return presentes.contains(campo); }

    private Long categoriaId;
    public Long getCategoriaId() { return categoriaId; }
    public void setCategoriaId(Long valor) {
        presentes.add("categoriaId");
        categoriaId = valor;
    }

    private String nome;
    public String getNome() { return nome; }
    public void setNome(String valor) {
        presentes.add("nome");
        nome = valor;
    }

    private String descricao;
    public String getDescricao() { return descricao; }
    public void setDescricao(String valor) {
        presentes.add("descricao");
        descricao = valor;
    }

    private String codigoInterno;
    public String getCodigoInterno() { return codigoInterno; }
    public void setCodigoInterno(String valor) {
        presentes.add("codigoInterno");
        codigoInterno = valor;
    }

    private String codigoBarras;
    public String getCodigoBarras() { return codigoBarras; }
    public void setCodigoBarras(String valor) {
        presentes.add("codigoBarras");
        codigoBarras = valor;
    }

    private String tipoProduto;
    public String getTipoProduto() { return tipoProduto; }
    public void setTipoProduto(String valor) {
        presentes.add("tipoProduto");
        tipoProduto = valor;
    }

    private String unidadeMedida;
    public String getUnidadeMedida() { return unidadeMedida; }
    public void setUnidadeMedida(String valor) {
        presentes.add("unidadeMedida");
        unidadeMedida = valor;
    }

    private BigDecimal preco;
    public BigDecimal getPreco() { return preco; }
    public void setPreco(BigDecimal valor) {
        presentes.add("preco");
        preco = valor;
    }

    private BigDecimal custo;
    public BigDecimal getCusto() { return custo; }
    public void setCusto(BigDecimal valor) {
        presentes.add("custo");
        custo = valor;
    }

    private Boolean controlaEstoque;
    public Boolean getControlaEstoque() { return controlaEstoque; }
    public void setControlaEstoque(Boolean valor) {
        presentes.add("controlaEstoque");
        controlaEstoque = valor;
    }

    private BigDecimal estoque;
    public BigDecimal getEstoque() { return estoque; }
    public void setEstoque(BigDecimal valor) {
        presentes.add("estoque");
        estoque = valor;
    }

    private BigDecimal estoqueMinimo;
    public BigDecimal getEstoqueMinimo() { return estoqueMinimo; }
    public void setEstoqueMinimo(BigDecimal valor) {
        presentes.add("estoqueMinimo");
        estoqueMinimo = valor;
    }

    private Boolean ativo;
    public Boolean getAtivo() { return ativo; }
    public void setAtivo(Boolean valor) {
        presentes.add("ativo");
        ativo = valor;
    }

}
