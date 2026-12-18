package br.com.pizzariapdv.service;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

final class ValidacaoTexto {
    private ValidacaoTexto() {}

    static void obrigatorio(String valor, String mensagem) {
        if (valor == null || valor.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, mensagem);
        }
    }

    static void limite(String valor, int maximo, String mensagem) {
        if (valor != null) {
            String texto = valor.trim();
            if (texto.codePointCount(0, texto.length()) > maximo) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, mensagem);
            }
        }
    }

    static String opcional(String valor, int maximo, String campo) {
        if (valor == null || valor.isBlank()) return null;
        limite(valor, maximo, campo + " excede o limite de " + maximo + " caracteres.");
        return valor.trim();
    }
}
