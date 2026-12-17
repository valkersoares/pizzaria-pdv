package br.com.pizzariapdv.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.List;

public record GestaoEmpresa(
    @NotNull Long empresaId, @NotNull @PositiveOrZero Long versao,
    @Valid @NotNull EmpresaRequest cadastro, @Valid @NotNull Preferencias preferencias) {

    public record Preferencias(
        @Size(max=150) String razaoSocial, @Email @Size(max=150) String email,
        @PositiveOrZero @Digits(integer=10,fraction=2) BigDecimal metaMensal,
        @NotNull @Valid Operacao operacao) {}

    public record Operacao(
        @Size(max=140000) String logo,
        @PositiveOrZero @Digits(integer=8,fraction=2) BigDecimal taxa,
        @PositiveOrZero @Digits(integer=8,fraction=2) BigDecimal minimo,
        @Min(1) @Max(1440) Integer prazo,
        @Min(1) @Max(1440) Integer preparo,
        boolean exibirHorario,
        @NotNull @Size(min=7,max=7) List<@NotNull @Valid Dia> semana) {}

    public record Dia(boolean aberto,
        @NotNull @Pattern(regexp="([01][0-9]|2[0-3]):[0-5][0-9]") String inicio,
        @NotNull @Pattern(regexp="([01][0-9]|2[0-3]):[0-5][0-9]") String fim) {}

    public static Preferencias padrao() {
        return new Preferencias("", "", null, new Operacao(null,null,null,null,null,false,
                java.util.Collections.nCopies(7,new Dia(false,"18:00","23:00"))));
    }
}
