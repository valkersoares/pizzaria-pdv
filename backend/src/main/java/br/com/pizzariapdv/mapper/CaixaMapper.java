package br.com.pizzariapdv.mapper;

import br.com.pizzariapdv.dto.CaixaRequest;
import br.com.pizzariapdv.dto.CaixaResponse;
import br.com.pizzariapdv.model.MovimentacaoCaixa;
import com.fasterxml.jackson.databind.JsonNode;
import java.math.BigDecimal;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public final class CaixaMapper {
    private CaixaMapper() {}

    public static CaixaRequest ler(JsonNode corpo, String campo) {
        if (corpo == null || !corpo.isObject()) {
            throw invalido("Corpo da requisicao invalido.");
        }
        BigDecimal valor = null;
        if (corpo.hasNonNull(campo)) {
            try {
                valor = new BigDecimal(corpo.get(campo).asText());
            } catch (NumberFormatException e) {
                throw invalido("Valor monetario invalido: " + campo);
            }
        }
        if (corpo.hasNonNull("descricao") && !corpo.get("descricao").isTextual()) {
            throw invalido("Descricao invalida.");
        }
        String descricao = corpo.path("descricao").asText(null);
        if (descricao != null && descricao.length() > 500) {
            throw invalido("Descricao deve possuir no maximo 500 caracteres.");
        }
        return new CaixaRequest(valor, descricao);
    }

    private static ResponseStatusException invalido(String mensagem) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, mensagem);
    }

    public static CaixaResponse movimento(MovimentacaoCaixa m) {
        return new CaixaResponse(m.getId(), m.getEmpresaId(), m.getUsuarioId(), m.getTurnoCaixaId(),
                m.getTipo(), m.getValor(), m.getDescricao(), m.getCriadoEm());
    }

    public static CaixaResponse.Registro registro(MovimentacaoCaixa m, String mensagem) {
        return new CaixaResponse.Registro(m.getId(), m.getTipo(), m.getValor(), mensagem);
    }

    public static Map<String, Object> turno(MovimentacaoCaixa abertura) {
        if (abertura == null) return Map.of("turnoAberto", false, "mensagem", "Nenhum turno aberto.");
        return Map.of("turnoAberto", true, "idAbertura", abertura.getId(),
                "inicio", abertura.getCriadoEm(), "valorAbertura", abertura.getValor(),
                "usuarioId", abertura.getUsuarioId() == null ? 0L : abertura.getUsuarioId());
    }
}
