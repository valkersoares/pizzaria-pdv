package br.com.pizzariapdv.service;

import br.com.pizzariapdv.mapper.RelatorioMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import br.com.pizzariapdv.dto.TicketMedioResponse;
import br.com.pizzariapdv.security.EmpresaAtual;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
public class RelatorioService {
    private final CaixaService caixa;
    private final EmpresaAtual empresaAtual;

    public RelatorioService(CaixaService caixa, EmpresaAtual empresaAtual) {
        this.caixa = caixa;
        this.empresaAtual = empresaAtual;
    }

    public Map<String, Object> vendas(LocalDate data) {
        return caixa.relatorioDoDia(empresaAtual.idObrigatorio(), validarData(data, true));
    }

    public TicketMedioResponse ticketMedio(LocalDate data) {
        return RelatorioMapper.ticket(vendas(data));
    }

    public List<Map<String, Object>> maisVendidos(LocalDate data) {
        return caixa.maisVendidos(empresaAtual.idObrigatorio(), validarData(data, false));
    }

    public Map<String, Object> resumo(LocalDate data) {
        Long empresa = empresaAtual.idObrigatorio();
        LocalDate dia = validarData(data, true);
        Map<String, Object> resultado = new LinkedHashMap<>(caixa.relatorioDoDia(empresa, dia));
        resultado.put("maisVendidos", caixa.maisVendidos(empresa, dia));
        resultado.put("regimeFinanceiro", "CAIXA");
        return resultado;
    }

    private LocalDate validarData(
            LocalDate data,
            boolean usarHojeComoPadrao) {

        if (data == null) {

            return usarHojeComoPadrao
                    ? LocalDate.now()
                    : null;
        }

        if (data.isAfter(LocalDate.now())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Nao e permitido consultar datas futuras.");
        }

        return data;
    }
}
