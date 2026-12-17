package br.com.pizzariapdv.dto;

import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
import static org.springframework.format.annotation.DateTimeFormat.ISO.DATE;

public record FiltroAuditoria(@DateTimeFormat(iso = DATE) LocalDate inicio,
        @DateTimeFormat(iso = DATE) LocalDate fim, String operador, String operacao, String busca) {}
