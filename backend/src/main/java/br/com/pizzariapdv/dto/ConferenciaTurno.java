package br.com.pizzariapdv.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record ConferenciaTurno(Cabecalho turno, List<Forma> formas, Forma total,
        BigDecimal dinheiro, BigDecimal suprimentos, BigDecimal sangrias,
        BigDecimal esperado, BigDecimal diferenca, String situacao) {
    public record Cabecalho(Long id, LocalDateTime inicio, BigDecimal inicial, String abriu,
            LocalDateTime fim, BigDecimal informado, String fechou, String observacao,
            LocalDateTime proxima) {}
    public record Forma(String nome, BigDecimal bruto, BigDecimal estornos, BigDecimal liquido) {}
}
