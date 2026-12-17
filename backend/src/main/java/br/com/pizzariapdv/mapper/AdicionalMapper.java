package br.com.pizzariapdv.mapper;

import br.com.pizzariapdv.dto.AdicionalRequest;
import br.com.pizzariapdv.dto.AdicionalResponse;
import br.com.pizzariapdv.model.Adicional;
import java.util.Locale;

public final class AdicionalMapper {
    private AdicionalMapper() {}

    public static AdicionalResponse resposta(Adicional a) {
        return new AdicionalResponse(a.getId(), a.getEmpresaId(), a.getNome(), a.getDescricao(),
                a.getTipo(), a.getPreco(), a.getQuantidadeMaxima(), a.getOrdemExibicao(),
                a.getAtivo(), a.getCriadoEm(), a.getAtualizadoEm());
    }

    public static void copiar(Adicional origem, Adicional destino) {
        destino.setNome(origem.getNome());
        destino.setDescricao(origem.getDescricao());
        destino.setTipo(origem.getTipo());
        destino.setPreco(origem.getPreco());
        destino.setQuantidadeMaxima(origem.getQuantidadeMaxima());
        destino.setOrdemExibicao(origem.getOrdemExibicao());
        destino.setAtivo(origem.getAtivo());
    }

    public static void aplicarDados(
            Adicional adicional,
            AdicionalRequest dados
    ) {

        if (dados.nome() != null) {
            adicional.setNome(dados.nome().trim());
        }

        if (dados.descricao() != null) {

            String descricao = dados.descricao().trim();

            adicional.setDescricao(
                    descricao.isEmpty() ? null : descricao
            );
        }

        if (dados.tipo() != null) {
            adicional.setTipo(
                    dados.tipo().trim().toUpperCase(Locale.ROOT)
            );
        }

        if (dados.preco() != null) {
            adicional.setPreco(dados.preco());
        }

        if (dados.quantidadeMaxima() != null) {
            adicional.setQuantidadeMaxima(
                    dados.quantidadeMaxima()
            );
        }

        if (dados.ordemExibicao() != null) {
            adicional.setOrdemExibicao(
                    dados.ordemExibicao()
            );
        }

        if (dados.ativo() != null) {
            adicional.setAtivo(dados.ativo());
        }
    }
}
