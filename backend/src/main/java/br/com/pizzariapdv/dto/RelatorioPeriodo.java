package br.com.pizzariapdv.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record RelatorioPeriodo(Periodo atual, Periodo anterior) {
    public record Periodo(LocalDate inicio, LocalDate fim, Caixa caixa, Vendas vendas,
            Cancelamentos cancelamentos, Movimentos movimentos, List<Grupo> formas,
            List<Grupo> modalidades, List<Produto> produtos, List<Faixa> faixas) {}
    public record Faixa(String dia, int hora, long quantidade, BigDecimal valor) {}
    public record Caixa(BigDecimal bruto, BigDecimal estornos, BigDecimal liquido, BigDecimal troco,
            long registros, long estornados) {}
    public record Vendas(long quantidade, BigDecimal valor, BigDecimal descontos, BigDecimal ticket) {}
    public record Cancelamentos(long quantidade, BigDecimal valor) {}
    public record Movimentos(long quantidade, BigDecimal suprimentos, BigDecimal sangrias) {}
    public record Grupo(String nome, BigDecimal bruto, BigDecimal estornos, BigDecimal liquido) {}
    public record Produto(Long id, String nome, long quantidade, BigDecimal valor) {}
}
