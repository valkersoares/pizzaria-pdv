package br.com.pizzariapdv.mapper;

import br.com.pizzariapdv.dto.ClienteRequest;
import br.com.pizzariapdv.dto.ClienteResponse;
import br.com.pizzariapdv.model.Cliente;

public final class ClienteMapper {
    private ClienteMapper() {}

    public static void aplicar(Cliente cliente, ClienteRequest dados) {
        cliente.setNome(dados.nome().trim());
        cliente.setTelefone(limpar(dados.telefone()));
        cliente.setEndereco(limpar(dados.endereco()));
        cliente.setComplemento(limpar(dados.complemento()));
        cliente.setBairro(limpar(dados.bairro()));
    }

    private static String limpar(String valor) {
        return valor == null ? null : valor.trim();
    }

    public static ClienteResponse resposta(Cliente c) {
        return new ClienteResponse(c.getId(), c.getEmpresaId(), c.getNome(), c.getTelefone(),
                c.getEndereco(), c.getComplemento(), c.getBairro(), c.getCriadoEm());
    }
}
