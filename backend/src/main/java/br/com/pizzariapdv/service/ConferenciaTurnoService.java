package br.com.pizzariapdv.service;

import br.com.pizzariapdv.dto.ConferenciaTurno;
import br.com.pizzariapdv.dto.ConferenciaTurno.*;
import br.com.pizzariapdv.model.*;
import br.com.pizzariapdv.repository.*;
import br.com.pizzariapdv.security.EmpresaAtual;
import java.math.BigDecimal;
import static java.math.BigDecimal.ZERO;
import java.time.LocalDateTime;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@Service
@PreAuthorize("hasRole('ADMIN')")
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
public class ConferenciaTurnoService {
    private final ConferenciaTurnoRepository turnos;
    private final PagamentoRepository pagamentos;
    private final MovimentacaoCaixaRepository movimentos;
    private final EmpresaAtual sessao;

    public ConferenciaTurnoService(ConferenciaTurnoRepository turnos, PagamentoRepository pagamentos,
            MovimentacaoCaixaRepository movimentos, EmpresaAtual sessao) {
        this.turnos = turnos;
        this.pagamentos = pagamentos;
        this.movimentos = movimentos;
        this.sessao = sessao;
    }

    public ConferenciaTurno consultar(Long id) {
        Long empresa = sessao.idObrigatorio();
        Cabecalho t = turnos.buscar(empresa, id).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Turno não encontrado."));
        LocalDateTime limite = t.fim()!=null ? t.fim() :
                t.proxima()!=null ? t.proxima() : LocalDateTime.now();
        // Para dados antigos sem vínculo, limitar o período como no fechamento.
        var pg = new ArrayList<>(pagamentos.buscarPorTurnoCaixa(empresa, id));
        pg.addAll(pagamentos.buscarSemTurnoPorPeriodo(empresa, t.inicio(), limite));
        var mov = new ArrayList<>(movimentos.buscarMovimentacoesDoTurno(empresa, id));
        mov.addAll(movimentos.buscarSemTurnoPorPeriodo(empresa, t.inicio(), limite));
        return calcular(t, pg, mov);
    }

    private static Forma somar(Forma f, BigDecimal valor) {
        return new Forma(f.nome(), f.bruto().add(valor.max(ZERO)),
                f.estornos().subtract(valor.min(ZERO)), f.liquido().add(valor));
    }

    public static ConferenciaTurno calcular(Cabecalho t, List<Pagamento> pg, List<MovimentacaoCaixa> mov) {
        Map<String,Forma> formas = new LinkedHashMap<>();
        for (String nome : List.of("DINHEIRO","PIX","DEBITO","CREDITO","VOUCHER"))
            formas.put(nome, new Forma(nome,ZERO,ZERO,ZERO));
        Forma total = new Forma("TOTAL",ZERO,ZERO,ZERO);
        for (Pagamento p : pg) {
            String nome = Objects.toString(p.getForma(),"").trim().toUpperCase(Locale.ROOT);
            if (nome.isBlank()) nome = "OUTRO";
            BigDecimal valor = Objects.requireNonNullElse(p.getValor(),ZERO);
            formas.put(nome, somar(formas.getOrDefault(nome,new Forma(nome,ZERO,ZERO,ZERO)),valor));
            total = somar(total,valor);
        }
        BigDecimal dinheiro = formas.get("DINHEIRO").liquido();
        BigDecimal suprimentos = ZERO, sangrias = ZERO;
        for (var m : mov) {
            if ("SUPRIMENTO".equals(m.getTipo())) suprimentos = suprimentos.add(m.getValor());
            if ("SANGRIA".equals(m.getTipo())) sangrias = sangrias.add(m.getValor());
        }
        BigDecimal esperado = t.inicial().add(dinheiro).add(suprimentos).subtract(sangrias);
        BigDecimal diferenca = t.informado()==null ? null : t.informado().subtract(esperado);
        String situacao = diferenca==null ? (t.proxima()==null ? "ABERTO" : "SEM_FECHAMENTO")
                : diferenca.signum()==0 ? "CONFERE" : diferenca.signum()>0 ? "SOBRA" : "FALTA";
        return new ConferenciaTurno(t,List.copyOf(formas.values()),total,dinheiro,suprimentos,
                sangrias,esperado,diferenca,situacao);
    }
}
