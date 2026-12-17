package br.com.pizzariapdv.mapper;

import br.com.pizzariapdv.dto.*;
import br.com.pizzariapdv.model.Produto;
import br.com.pizzariapdv.model.MovimentacaoEstoque;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public final class ProdutoMapper {
    private ProdutoMapper() {}

    public static ProdutoRequest ler(JsonNode corpo, ObjectMapper mapper) {
        if (corpo == null || !corpo.isObject()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe os dados do produto.");
        }
        try {
            return mapper.treeToValue(corpo, ProdutoRequest.class);
        } catch (com.fasterxml.jackson.core.JsonProcessingException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Dados do produto invalidos.");
        }
    }

    public static ProdutoResponse resposta(Produto p) {
        return new ProdutoResponse(
                p.getId(),
                p.getEmpresaId(),
                p.getCategoriaId(),
                p.getNome(),
                p.getDescricao(),
                p.getCodigoInterno(),
                p.getCodigoBarras(),
                p.getTipoProduto(),
                p.getUnidadeMedida(),
                p.getPreco(),
                p.getCusto(),
                p.getControlaEstoque(),
                p.getEstoque(),
                p.getEstoqueMinimo(),
                p.getAtivo(),
                p.getCriadoEm(),
                p.getAtualizadoEm());
    }

    public static MovimentacaoEstoqueResponse resposta(MovimentacaoEstoque p) {
        return new MovimentacaoEstoqueResponse(
                p.getId(),
                p.getEmpresaId(),
                p.getProdutoId(),
                p.getTipo(),
                p.getQuantidade(),
                p.getSaldoAntes(),
                p.getSaldoDepois(),
                p.getMotivo(),
                p.getPedidoId(),
                p.getCriadoEm());
    }
}
