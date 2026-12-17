package br.com.pizzariapdv.dto;
import br.com.pizzariapdv.model.OperacaoPermissao;
public record AutorizacaoGerencialRequest(OperacaoPermissao operacao, String contextoHash, String motivo, String email, String senha) {
 @Override public String toString() { return "AutorizacaoGerencialRequest[credenciais omitidas]"; }
}
