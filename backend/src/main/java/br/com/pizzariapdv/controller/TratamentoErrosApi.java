package br.com.pizzariapdv.controller;

import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice(basePackages = "br.com.pizzariapdv.controller")
public class TratamentoErrosApi {
    private static final Logger LOG = LoggerFactory.getLogger(TratamentoErrosApi.class);

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, Object>> tratarStatus(ResponseStatusException e) {
        int status = e.getStatusCode().value();
        String mensagem = e.getReason();
        if (e.getStatusCode().is5xxServerError()) {
            LOG.error("Falha interna na API", e);
            mensagem = "Nao foi possivel concluir a operacao.";
        } else if (mensagem == null || mensagem.isBlank()) {
            mensagem = switch (status) {
                case 400 -> "Dados invalidos.";
                case 401 -> "Autenticacao necessaria.";
                case 403 -> "Acesso negado.";
                case 404 -> "Registro nao encontrado.";
                case 409 -> "Conflito na operacao.";
                default -> "Operacao nao permitida.";
            };
        }
        return ResponseEntity.status(e.getStatusCode()).headers(e.getHeaders())
                .body(Map.of("erro", mensagem, "status", status));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> tratarValidacao(MethodArgumentNotValidException e) {
        return invalido("Verifique os campos obrigatorios e os limites informados.");
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, Object>> tratarJson(HttpMessageNotReadableException e) {
        return invalido("Corpo da requisicao invalido.");
    }

    @ExceptionHandler({MethodArgumentTypeMismatchException.class, MissingServletRequestParameterException.class})
    public ResponseEntity<Map<String, Object>> tratarParametro(Exception e) {
        return invalido("Parametro informado invalido ou ausente.");
    }

    private ResponseEntity<Map<String, Object>> invalido(String mensagem) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(Map.of("erro", mensagem, "status", 400));
    }
}
