package br.com.pizzariapdv.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record ProdutoResponse(
        Long id,
        Long empresaId,
        Long categoriaId,
        String nome,
        String descricao,
        String codigoInterno,
        String codigoBarras,
        String tipoProduto,
        String unidadeMedida,
        BigDecimal preco,
        BigDecimal custo,
        Boolean controlaEstoque,
        BigDecimal estoque,
        BigDecimal estoqueMinimo,
        Boolean ativo,
        LocalDateTime criadoEm,
        LocalDateTime atualizadoEm) {}
