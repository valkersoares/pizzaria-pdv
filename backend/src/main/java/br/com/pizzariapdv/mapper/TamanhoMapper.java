package br.com.pizzariapdv.mapper;

import br.com.pizzariapdv.dto.TamanhoRequest;
import br.com.pizzariapdv.dto.TamanhoResponse;
import br.com.pizzariapdv.model.Tamanho;

public final class TamanhoMapper {
    private TamanhoMapper() {}

    public static TamanhoResponse resposta(Tamanho t) {
        return new TamanhoResponse(t.getId(), t.getEmpresaId(), t.getNome(), t.getDescricao(),
                t.getDiametroCm(), t.getFatias(), t.getMaxSabores(), t.getMultiplicador(),
                t.getOrdemExibicao(), t.getAtivo(), t.getCriadoEm(), t.getAtualizadoEm());
    }

    public static void aplicarDados(
            Tamanho tamanho,
            TamanhoRequest dados
    ) {
        if (dados.nome() != null) {
            tamanho.setNome(dados.nome().trim());
        }

        if (dados.descricao() != null) {

            String descricao = dados.descricao().trim();

            tamanho.setDescricao(
                    descricao.isEmpty() ? null : descricao
            );
        }

        if (dados.diametroCm() != null) {
            tamanho.setDiametroCm(dados.diametroCm());
        }

        if (dados.fatias() != null) {
            tamanho.setFatias(dados.fatias());
        }

        if (dados.maxSabores() != null) {
            tamanho.setMaxSabores(dados.maxSabores());
        }

        if (dados.multiplicador() != null) {
            tamanho.setMultiplicador(dados.multiplicador());
        }

        if (dados.ordemExibicao() != null) {
            tamanho.setOrdemExibicao(dados.ordemExibicao());
        }

        if (dados.ativo() != null) {
            tamanho.setAtivo(dados.ativo());
        }
    }
}
