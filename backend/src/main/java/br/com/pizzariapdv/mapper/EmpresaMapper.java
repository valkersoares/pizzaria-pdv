package br.com.pizzariapdv.mapper;

import br.com.pizzariapdv.dto.GestaoEmpresa;
import br.com.pizzariapdv.dto.EmpresaRequest;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.core.JsonProcessingException;
import br.com.pizzariapdv.dto.EmpresaResposta;
import br.com.pizzariapdv.model.Empresa;

public final class EmpresaMapper {
    private static final ObjectMapper JSON=new ObjectMapper();

    public static GestaoEmpresa.Preferencias preferencias(Empresa e){
        if(e.getConfiguracaoGestao()==null)return GestaoEmpresa.padrao();
        try{return JSON.readValue(e.getConfiguracaoGestao(),GestaoEmpresa.Preferencias.class);}
        catch(JsonProcessingException ex){throw new IllegalStateException("Erro ao ler preferências.",ex);}
    }

    public static void gravarPreferencias(Empresa e, GestaoEmpresa.Preferencias preferencias){
        try{e.setConfiguracaoGestao(JSON.writeValueAsString(preferencias));}
        catch(JsonProcessingException ex){throw new IllegalStateException("Erro ao salvar preferências.",ex);}
    }

    private EmpresaMapper() {}

    public static EmpresaResposta resposta(Empresa e) {
        return new EmpresaResposta(e.getId(), e.getNome(), e.getCnpj(), e.getTelefone(),
                e.getEndereco(), e.getAtivo(), e.getCriadoEm(),preferencias(e).operacao());
    }

    public static void aplicar(Empresa e, EmpresaRequest dados) {
        e.setNome(dados.nome().strip());
        e.setCnpj(limpar(dados.cnpj()));
        e.setTelefone(limpar(dados.telefone()));
        e.setEndereco(limpar(dados.endereco()));
    }

    private static String limpar(String texto) {
        return texto == null || texto.isBlank() ? null : texto.strip();
    }
}
