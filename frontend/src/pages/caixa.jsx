import { useEffect, useState, useRef, useCallback } from "react";

import {
  Wallet,
  Banknote,
  ArrowDownCircle,
  ArrowUpCircle,
  LockKeyhole,
  UnlockKeyhole,
  RefreshCw,
  ReceiptText,
  CreditCard,
  QrCode,
  Ticket,
  TrendingUp,
  RotateCcw,
  History,
  CheckCircle2,
  AlertTriangle,
  ShoppingCart,
  Clock,
  Search,
} from "lucide-react";

import {
  caixaApi,
  resumoApi,
  pagamentosApi,
  mensagemErro,
  podeGerenciar,
  podeOperarPDV,
  podeEstornar,
} from "../services/api";

import ModalEstorno from "../components/modals/ModalEstorno";

import "../styles/caixa.css";

// ==================================================
// FUNCOES AUXILIARES
// ==================================================

function dinheiro(valor) {
  if (
    valor === null ||
    valor === undefined ||
    !Number.isFinite(Number(valor))
  ) {
    return "—";
  }

  return Number(valor).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function dataHora(valor) {
  if (!valor) return "—";

  const data = new Date(valor);

  if (Number.isNaN(data.getTime())) {
    return "—";
  }

  return data.toLocaleString("pt-BR");
}

function hora(valor) {
  if (!valor) return "—";

  const data = new Date(valor);

  if (Number.isNaN(data.getTime())) {
    return "—";
  }

  return data.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function asLista(dados) {
  if (Array.isArray(dados)) return dados;

  if (Array.isArray(dados?.content)) {
    return dados.content;
  }

  throw new Error("O servidor retornou uma lista inválida.");
}

function validarValor(valor, permitirZero = false) {
  const texto = String(valor ?? "")
    .trim()
    .replace(",", ".");

  if (!/^\d+(\.\d{1,2})?$/.test(texto)) {
    throw new Error("Informe um valor monetário válido.");
  }

  const numero = Number(texto);

  if (
    !Number.isFinite(numero) ||
    numero < 0 ||
    numero > 99999999.99 ||
    (!permitirZero && numero === 0)
  ) {
    throw new Error("O valor informado é inválido.");
  }

  return numero;
}

function nomeModalidade(tipo) {
  switch (tipo) {
    case "BALCAO":
      return "Balcão";

    case "MESA":
      return "Mesa";

    case "DELIVERY":
      return "Delivery";

    default:
      return tipo || "—";
  }
}

function nomeMovimento(tipo) {
  switch (tipo) {
    case "ABERTURA":
      return "Abertura";

    case "FECHAMENTO":
      return "Fechamento";

    case "SANGRIA":
      return "Sangria";

    case "SUPRIMENTO":
      return "Suprimento";

    default:
      return tipo || "—";
  }
}

const FORMAS = [
  {
    chave: "DINHEIRO",
    nome: "Dinheiro",
    icone: Banknote,
  },
  {
    chave: "PIX",
    nome: "Pix",
    icone: QrCode,
  },
  {
    chave: "DEBITO",
    nome: "Cartão de débito",
    icone: CreditCard,
  },
  {
    chave: "CREDITO",
    nome: "Cartão de crédito",
    icone: CreditCard,
  },
  {
    chave: "VOUCHER",
    nome: "Voucher",
    icone: Ticket,
  },
];

// ==================================================
// COMPONENTE DE INDICADOR
// ==================================================

function Indicador({ titulo, valor, descricao, icone: Icone, cor = "neutro" }) {
  return (
    <div className={`cx-card-indicador cx-cor-${cor}`}>
      <div className="cx-indicador-topo">
        <span>{titulo}</span>

        {Icone && (
          <div className="cx-indicador-icone">
            <Icone size={21} />
          </div>
        )}
      </div>

      <strong>{valor}</strong>

      {descricao && <small>{descricao}</small>}
    </div>
  );
}

function LinhaFinanceira({ titulo, valor, destaque = false }) {
  return (
    <div
      className={"cx-linha-financeira" + (destaque ? " cx-linha-destaque" : "")}
    >
      <span>{titulo}</span>
      <strong>{dinheiro(valor)}</strong>
    </div>
  );
}

// ==================================================
// COMPONENTE PRINCIPAL
// ==================================================

export default function Caixa() {
  const [aba, setAba] = useState("GERAL");
  const [turno, setTurno] = useState(null);

  const [turnoConhecido, setTurnoConhecido] = useState(false);

  const [saldo, setSaldo] = useState(null);

  const [resumo, setResumo] = useState(null);

  const [fechadas, setFechadas] = useState([]);

  const [movimentos, setMovimentos] = useState([]);

  const [conferencia, setConferencia] = useState(null);

  const [estornando, setEstornando] = useState(null);

  const [valorAbertura, setValorAbertura] = useState("");

  const [descricaoAbertura, setDescricaoAbertura] = useState("");

  const [valorMov, setValorMov] = useState("");

  const [descricaoMov, setDescricaoMov] = useState("");

  const [valorInformado, setValorInformado] = useState("");

  const [descricaoFechamento, setDescricaoFechamento] = useState("");

  const [buscaPedido, setBuscaPedido] = useState("");

  const [filtroMovimento, setFiltroMovimento] = useState("TODOS");

  const [erro, setErro] = useState("");

  const [erroConsulta, setErroConsulta] = useState("");

  const [aviso, setAviso] = useState("");

  const [ocupado, setOcupado] = useState(false);

  const [carregando, setCarregando] = useState(true);

  const [resultadoIncerto, setResultadoIncerto] = useState(false);

  const [ultimaAtualizacao, setUltimaAtualizacao] = useState(null);

  const operacaoEmCurso = useRef(false);

  const consultaEmCurso = useRef(null);

  const montado = useRef(false);

  const gerente = podeGerenciar();

  const operador = podeOperarPDV();

  const autorizadoEstorno = podeEstornar();

  const caixaAberto = turnoConhecido && turno?.turnoAberto === true;

  // ==================================================
  // CARREGAMENTO DOS DADOS
  // ==================================================

  const carregarTudo = useCallback(async () => {
    if (consultaEmCurso.current) {
      return consultaEmCurso.current;
    }

    const consulta = (async () => {
      setCarregando(true);

      const falhas = [];

      try {
        const resultados = await Promise.allSettled([
          caixaApi.turno(),
          resumoApi.dia(),
          resumoApi.fechadas(),
          caixaApi.listar(),
        ]);

        if (!montado.current) return false;

        const [
          respostaTurno,
          respostaResumo,
          respostaFechadas,
          respostaMovimentos,
        ] = resultados;

        if (respostaTurno.status === "fulfilled") {
          const dados = respostaTurno.value;

          if (typeof dados?.turnoAberto !== "boolean") {
            setTurnoConhecido(false);
            setTurno(null);
            setSaldo(null);

            falhas.push("Situação do turno inválida.");
          } else {
            setTurnoConhecido(true);
            setTurno(dados);

            if (dados.turnoAberto) {
              try {
                const dadosSaldo = await caixaApi.saldo();

                if (montado.current) {
                  setSaldo(dadosSaldo);
                }
              } catch (e) {
                if (montado.current) {
                  setSaldo(null);
                }

                falhas.push("Saldo da gaveta: " + mensagemErro(e));
              }
            } else {
              setSaldo(null);
            }
          }
        } else {
          setTurnoConhecido(false);
          setTurno(null);
          setSaldo(null);

          falhas.push("Turno: " + mensagemErro(respostaTurno.reason));
        }

        if (!montado.current) return false;

        if (respostaResumo.status === "fulfilled") {
          setResumo(respostaResumo.value);
        } else {
          setResumo(null);
          falhas.push("Resumo financeiro indisponível.");
        }

        if (respostaFechadas.status === "fulfilled") {
          try {
            setFechadas(asLista(respostaFechadas.value));
          } catch (e) {
            setFechadas([]);
            falhas.push(mensagemErro(e));
          }
        } else {
          setFechadas([]);
          falhas.push("Vendas finalizadas indisponíveis.");
        }

        if (respostaMovimentos.status === "fulfilled") {
          try {
            setMovimentos(asLista(respostaMovimentos.value));
          } catch (e) {
            setMovimentos([]);
            falhas.push(mensagemErro(e));
          }
        } else {
          setMovimentos([]);
          falhas.push("Histórico indisponível.");
        }

        setErroConsulta(falhas.join(" "));

        if (falhas.length === 0) {
          setUltimaAtualizacao(new Date());
        }

        return falhas.length === 0;
      } catch (e) {
        if (montado.current) {
          setErroConsulta(mensagemErro(e));
        }

        return false;
      } finally {
        if (montado.current) {
          setCarregando(false);
        }
      }
    })();

    consultaEmCurso.current = consulta;

    try {
      return await consulta;
    } finally {
      if (consultaEmCurso.current === consulta) {
        consultaEmCurso.current = null;
      }
    }
  }, []);

  useEffect(() => {
    montado.current = true;

    carregarTudo();

    const intervalo = setInterval(() => {
      if (!operacaoEmCurso.current && document.visibilityState === "visible") {
        carregarTudo();
      }
    }, 30000);

    return () => {
      montado.current = false;
      clearInterval(intervalo);
    };
  }, [carregarTudo]);

  // ==================================================
  // SALDO OFICIAL DO BACKEND
  // ==================================================

  const saldoBruto =
    typeof saldo === "number" || typeof saldo === "string"
      ? saldo
      : (saldo?.saldoGaveta ??
        saldo?.esperadoNaGaveta ??
        saldo?.saldo ??
        saldo?.saldoAtual ??
        null);

  const saldoGaveta =
    saldoBruto !== null &&
    saldoBruto !== "" &&
    Number.isFinite(Number(saldoBruto))
      ? Number(saldoBruto)
      : null;

  const valorInicial = saldo?.valorAbertura ?? turno?.valorAbertura ?? null;

  const vendasDinheiro =
    saldo?.vendasDinheiro ?? saldo?.dinheiroLiquido ?? null;

  const suprimentos = saldo?.suprimentos ?? null;

  const sangrias = saldo?.sangrias ?? null;

  const faturamentoBruto =
    resumo?.faturamentoBruto ?? resumo?.totalBruto ?? null;

  const totalEstornos = resumo?.totalEstornos ?? null;

  const faturamentoLiquido =
    resumo?.faturamentoLiquido ?? resumo?.totalVendido ?? null;

  const porForma = resumo?.porForma ?? resumo?.porFormaPagamento ?? {};

  const operacaoBloqueada =
    ocupado || carregando || resultadoIncerto || !turnoConhecido;

  // ==================================================
  // CONTROLE DAS OPERACOES FINANCEIRAS
  // ==================================================

  async function executarOperacao(operacao, aoSucesso) {
    if (operacaoEmCurso.current || operacaoBloqueada) {
      return;
    }

    operacaoEmCurso.current = true;

    setOcupado(true);
    setErro("");
    setAviso("");

    try {
      const resultado = await operacao();

      aoSucesso?.(resultado);

      await carregarTudo();
    } catch (e) {
      const status = e?.response?.status;

      if (e?.isAxiosError && (!status || status >= 500)) {
        setResultadoIncerto(true);

        setErro(
          "O resultado da operação não pôde ser " +
            "confirmado. Confira o histórico antes " +
            "de realizar outra movimentação.",
        );

        await carregarTudo();
      } else {
        setErro(mensagemErro(e));

        if (status === 409) {
          await carregarTudo();
        }
      }
    } finally {
      operacaoEmCurso.current = false;

      setOcupado(false);
    }
  }

  // ==================================================
  // ABERTURA DE CAIXA
  // ==================================================

  async function abrir(evento) {
    evento.preventDefault();

    if (!operador || caixaAberto || operacaoBloqueada) {
      return;
    }

    let valor;

    try {
      valor = validarValor(valorAbertura, true);
    } catch (e) {
      setErro(e.message);
      return;
    }

    await executarOperacao(
      () =>
        caixaApi.abrir(valor, descricaoAbertura.trim() || "Abertura de caixa"),

      () => {
        setConferencia(null);
        setValorAbertura("");
        setDescricaoAbertura("");

        setAviso("Caixa aberto com " + dinheiro(valor) + ".");
      },
    );
  }

  // ==================================================
  // SANGRIA E SUPRIMENTO
  // ==================================================

  async function lancar(tipo) {
    if (!gerente || !caixaAberto || operacaoBloqueada) {
      return;
    }

    if (tipo !== "sangria" && tipo !== "suprimento") {
      return;
    }

    let valor;

    try {
      valor = validarValor(valorMov);

      if (!descricaoMov.trim()) {
        throw new Error("Informe o motivo da movimentação.");
      }

      if (tipo === "sangria" && saldoGaveta === null) {
        throw new Error("Consulte o saldo da gaveta antes da sangria.");
      }

      if (tipo === "sangria" && valor > saldoGaveta) {
        throw new Error("O valor da sangria supera o saldo da gaveta.");
      }
    } catch (e) {
      setErro(e.message);
      return;
    }

    const nome = tipo === "sangria" ? "Sangria" : "Suprimento";

    if (
      !window.confirm(`Confirmar ${nome.toLowerCase()} de ${dinheiro(valor)}?`)
    ) {
      return;
    }

    await executarOperacao(
      () => caixaApi[tipo](valor, descricaoMov.trim()),

      () => {
        setValorMov("");
        setDescricaoMov("");

        setAviso(nome + " de " + dinheiro(valor) + " registrada com sucesso.");
      },
    );
  }

  // ==================================================
  // FECHAMENTO DO CAIXA
  // ==================================================

  async function fechar(evento) {
    evento.preventDefault();

    if (!operador || !caixaAberto || operacaoBloqueada) {
      return;
    }

    let valor;

    try {
      valor = validarValor(valorInformado, true);

      if (saldoGaveta === null) {
        throw new Error("Atualize o saldo antes de fechar o caixa.");
      }
    } catch (e) {
      setErro(e.message);
      return;
    }

    if (
      !window.confirm(
        "Confirmar o fechamento do caixa com " +
          dinheiro(valor) +
          " em dinheiro físico?",
      )
    ) {
      return;
    }

    await executarOperacao(
      () =>
        caixaApi.fechar(
          valor,
          descricaoFechamento.trim() || "Fechamento de caixa",
        ),

      (resultado) => {
        setConferencia(resultado);
        setValorInformado("");
        setDescricaoFechamento("");

        setAviso("Turno fechado com sucesso.");
      },
    );
  }

  // ==================================================
  // ESTORNO DE VENDA
  // ==================================================

  async function confirmarEstorno(pedidoId, motivo) {
    if (
      !autorizadoEstorno ||
      !caixaAberto ||
      operacaoEmCurso.current ||
      resultadoIncerto
    ) {
      throw new Error("Operação de estorno indisponível.");
    }

    operacaoEmCurso.current = true;

    setOcupado(true);
    setErro("");
    setAviso("");

    try {
      const turnoAtual = await caixaApi.turno();

      if (turnoAtual?.turnoAberto !== true) {
        throw new Error("O caixa está fechado.");
      }

      const resultado = await pagamentosApi.estornar(pedidoId, motivo);

      setAviso("Venda nº " + pedidoId + " estornada com sucesso.");

      setEstornando(null);

      await carregarTudo();

      return resultado;
    } catch (e) {
      const status = e?.response?.status;

      if (e?.isAxiosError && (!status || status >= 500)) {
        setResultadoIncerto(true);

        setErro(
          "Confira o resultado do estorno " +
            "antes de realizar outra operação.",
        );
      }

      throw e;
    } finally {
      operacaoEmCurso.current = false;

      setOcupado(false);
    }
  }

  // ==================================================
  // FILTROS E CONFERENCIA
  // ==================================================

  const vendasFiltradas = fechadas.filter((p) => {
    const texto = buscaPedido.trim().toLowerCase();

    if (!texto) return true;

    return (
      String(p.id).includes(texto) ||
      String(p.clienteNome || "")
        .toLowerCase()
        .includes(texto) ||
      nomeModalidade(p.tipo).toLowerCase().includes(texto)
    );
  });

  const movimentosFiltrados = movimentos
    .filter((m) => filtroMovimento === "TODOS" || m.tipo === filtroMovimento)
    .sort((a, b) => {
      const diferenca =
        new Date(b.criadoEm).getTime() - new Date(a.criadoEm).getTime();

      return diferenca || Number(b.id || 0) - Number(a.id || 0);
    });

  let diferencaPrevista = null;

  try {
    if (valorInformado !== "" && saldoGaveta !== null) {
      const informado = validarValor(valorInformado, true);

      diferencaPrevista =
        (Math.round(informado * 100) - Math.round(saldoGaveta * 100)) / 100;
    }
  } catch {
    diferencaPrevista = null;
  }

  // ==================================================
  // INTERFACE
  // ==================================================

  return (
    <div className="cx-premium">
      {/* CABECALHO */}

      <header className="cx-header-premium">
        <nav className="cx-abas" aria-label="Seções do caixa">
          {[["GERAL", "Visão geral", Wallet], ["MOV", "Movimentações", ArrowDownCircle], ["VENDAS", "Vendas", ReceiptText], ["TURNO", "Turno", Clock], ["HIST", "Histórico", History]].map(([id, nome, Icone]) => (
            <button key={id} type="button" aria-pressed={aba === id} className={aba === id ? "cx-aba ativa" : "cx-aba"} onClick={() => setAba(id)}>
              <Icone size={16} /> {nome}
            </button>
          ))}
        </nav>

        <div className="cx-header-acoes">
          <div className="cx-atualizacao">
        <Clock size={14} />
        Última atualização: {ultimaAtualizacao ? hora(ultimaAtualizacao) : "—"}
      </div>
          <span
            className={
              "cx-status " +
              (!turnoConhecido
                ? "cx-status-incerto"
                : caixaAberto
                  ? "cx-status-aberto"
                  : "cx-status-fechado")
            }
          >
            {caixaAberto ? (
              <UnlockKeyhole size={16} />
            ) : (
              <LockKeyhole size={16} />
            )}

            {!turnoConhecido
              ? "Consultando turno"
              : caixaAberto
                ? "Caixa aberto"
                : "Caixa fechado"}
          </span>

          <button
            type="button"
            className="cx-btn cx-btn-secundario"
            disabled={ocupado || carregando}
            onClick={carregarTudo}
          >
            <RefreshCw size={18} className={carregando ? "cx-girando" : ""} />
            Atualizar
          </button>
        </div>
      </header>

      {/* MENSAGENS */}

      {erro && (
        <div className="cx-alerta cx-alerta-erro">
          <AlertTriangle size={20} />
          <span>{erro}</span>
        </div>
      )}

      {erroConsulta && (
        <div className="cx-alerta cx-alerta-erro">
          <AlertTriangle size={20} />
          <span>{erroConsulta}</span>
        </div>
      )}

      {aviso && (
        <div className="cx-alerta cx-alerta-sucesso">
          <CheckCircle2 size={20} />
          <span>{aviso}</span>
        </div>
      )}

      {resultadoIncerto && (
        <div className="cx-alerta cx-alerta-atencao">
          <AlertTriangle size={22} />

          <div>
            <strong>Operações financeiras bloqueadas</strong>

            <p>
              Confira o histórico, os pedidos e o saldo antes de liberar novas
              operações.
            </p>

            <button
              type="button"
              className="cx-btn cx-btn-secundario"
              disabled={ocupado || carregando}
              onClick={async () => {
                const atualizado = await carregarTudo();

                if (
                  atualizado &&
                  window.confirm(
                    "Você conferiu o resultado " + "da operação anterior?",
                  )
                ) {
                  setResultadoIncerto(false);
                  setErro("");
                }
              }}
            >
              Confirmar conferência
            </button>
          </div>
        </div>
      )}

      {/* INDICADORES */}

      <section className="cx-indicadores">
        <Indicador
          titulo="Faturamento bruto"
          valor={dinheiro(faturamentoBruto)}
          descricao="Recebimentos de hoje"
          icone={TrendingUp}
          cor="verde"
        />

        <Indicador
          titulo="Estornos"
          valor={dinheiro(totalEstornos)}
          descricao="Estornos registrados hoje"
          icone={RotateCcw}
          cor="vermelho"
        />

        <Indicador
          titulo="Faturamento líquido"
          valor={dinheiro(faturamentoLiquido)}
          descricao="Recebimentos menos estornos"
          icone={Wallet}
          cor="azul"
        />

        <Indicador
          titulo="Vendas realizadas"
          valor={resumo?.quantidadeVendas ?? "—"}
          descricao="Pedidos recebidos hoje"
          icone={ShoppingCart}
          cor="neutro"
        />

        <Indicador
          titulo="Saldo da gaveta"
          valor={dinheiro(saldoGaveta)}
          descricao="Saldo oficial do turno atual"
          icone={Banknote}
          cor="amarelo"
        />

        <Indicador
          titulo="Consumo em aberto"
          valor={dinheiro(resumo?.totalEmAberto)}
          descricao={(resumo?.mesasOcupadas ?? "—") + " mesas ocupadas"}
          icone={ReceiptText}
          cor="neutro"
        />
      </section>

      {aba === "GERAL" && (
        <div className="cx-resumo-grid">
      {/* RECEBIMENTOS */}

      <section className="cx-painel">
        <div className="cx-painel-titulo">
          <CreditCard size={21} />

          <div>
            <h2>Recebimentos de hoje</h2>
            <p>Valores líquidos por forma de pagamento</p>
          </div>
        </div>

        <div className="cx-formas-grid">
          {FORMAS.map((forma) => {
            const Icone = forma.icone;

            const valor = porForma[forma.chave] ?? (resumo ? 0 : null);

            return (
              <div className="cx-forma-card" key={forma.chave}>
                <div className="cx-forma-icone">
                  <Icone size={24} />
                </div>

                <span>{forma.nome}</span>

                <strong className={Number(valor) < 0 ? "cx-negativo" : ""}>
                  {dinheiro(valor)}
                </strong>
              </div>
            );
          })}
        </div>
      </section>

      {/* VENDAS POR MODALIDADE */}

      <section className="cx-painel">
        <div className="cx-painel-titulo">
          <ShoppingCart size={21} />

          <div>
            <h2>Vendas por modalidade</h2>
            <p>Movimento financeiro do dia</p>
          </div>
        </div>

        <div className="cx-modalidades-grid">
          <div className="cx-modalidade-card">
            <span>Salão</span>
            <strong>{dinheiro(resumo?.totalMesa)}</strong>
          </div>

          <div className="cx-modalidade-card">
            <span>Balcão</span>
            <strong>{dinheiro(resumo?.totalBalcao)}</strong>
          </div>

          <div className="cx-modalidade-card">
            <span>Delivery</span>
            <strong>{dinheiro(resumo?.totalDelivery)}</strong>
          </div>
        </div>
      </section>

        </div>
      )}

      {aba === "TURNO" && (
        <div className="cx-secao">
      {/* ABERTURA */}

      {turnoConhecido && !caixaAberto && operador && (
        <form className="cx-painel" onSubmit={abrir}>
          <div className="cx-painel-titulo">
            <UnlockKeyhole size={22} />

            <div>
              <h2>Abertura de caixa</h2>
              <p>Informe o dinheiro disponível no início do expediente.</p>
            </div>
          </div>

          <div className="cx-form-grid">
            <label className="cx-campo">
              <span>Valor inicial (R$)</span>

              <input
                type="number"
                min="0"
                step="0.01"
                required
                placeholder="0,00"
                value={valorAbertura}
                disabled={operacaoBloqueada}
                onChange={(e) => setValorAbertura(e.target.value)}
              />
            </label>

            <label className="cx-campo">
              <span>Observação</span>

              <input
                type="text"
                maxLength={500}
                placeholder="Observação da abertura"
                value={descricaoAbertura}
                disabled={operacaoBloqueada}
                onChange={(e) => setDescricaoAbertura(e.target.value)}
              />
            </label>
          </div>

          <div className="cx-form-acoes">
            <button
              type="submit"
              className="cx-btn cx-btn-verde"
              disabled={operacaoBloqueada}
            >
              <UnlockKeyhole size={19} />
              Abrir caixa
            </button>
          </div>
        </form>
      )}

        </div>
      )}

      {aba === "MOV" && (
        <div className="cx-secao">
      {/* TURNO ATUAL */}

      {caixaAberto && (
        <div className="cx-operacoes-grid">
          <section className="cx-painel">
            <div className="cx-painel-titulo">
              <Wallet size={22} />

              <div>
                <h2>Gaveta do caixa</h2>
                <p>Aberto em {dataHora(turno?.inicio ?? turno?.turnoInicio)}</p>
              </div>
            </div>

            <div className="cx-saldo-destaque">
              <span>SALDO ATUAL DA GAVETA</span>

              <strong>{dinheiro(saldoGaveta)}</strong>

              <small>Valor informado pelo servidor</small>
            </div>

            <div className="cx-financeiro-lista">
              <LinhaFinanceira
                titulo="Valor de abertura"
                valor={valorInicial}
              />

              <LinhaFinanceira
                titulo="Recebimentos líquidos em dinheiro"
                valor={vendasDinheiro}
              />

              <LinhaFinanceira titulo="Suprimentos (+)" valor={suprimentos} />

              <LinhaFinanceira titulo="Sangrias (−)" valor={sangrias} />

              <LinhaFinanceira
                titulo="Saldo esperado"
                valor={saldoGaveta}
                destaque
              />
            </div>
          </section>

          {/* MOVIMENTACOES */}

          {gerente && (
            <section className="cx-painel">
              <div className="cx-painel-titulo">
                <ArrowDownCircle size={22} />

                <div>
                  <h2>Sangria e suprimento</h2>
                  <p>Retirada ou reforço de dinheiro</p>
                </div>
              </div>

              <label className="cx-campo">
                <span>Valor da movimentação (R$)</span>

                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="0,00"
                  value={valorMov}
                  disabled={operacaoBloqueada}
                  onChange={(e) => setValorMov(e.target.value)}
                />
              </label>

              <label className="cx-campo">
                <span>Motivo da movimentação *</span>

                <textarea
                  rows={3}
                  maxLength={500}
                  placeholder="Informe o motivo..."
                  value={descricaoMov}
                  disabled={operacaoBloqueada}
                  onChange={(e) => setDescricaoMov(e.target.value)}
                />
              </label>

              <div className="cx-movimento-acoes">
                <button
                  type="button"
                  className="cx-btn cx-btn-vermelho"
                  disabled={operacaoBloqueada || saldoGaveta === null}
                  onClick={() => lancar("sangria")}
                >
                  <ArrowDownCircle size={19} />
                  Sangria
                </button>

                <button
                  type="button"
                  className="cx-btn cx-btn-azul"
                  disabled={operacaoBloqueada}
                  onClick={() => lancar("suprimento")}
                >
                  <ArrowUpCircle size={19} />
                  Suprimento
                </button>
              </div>
            </section>
          )}
        </div>
      )}

        </div>
      )}

      {aba === "TURNO" && (
        <div className="cx-secao">
      {/* FECHAMENTO */}

      {caixaAberto && operador && (
        <form className="cx-painel" onSubmit={fechar}>
          <div className="cx-painel-titulo">
            <LockKeyhole size={22} />

            <div>
              <h2>Fechamento de caixa</h2>
              <p>Confira o dinheiro físico antes de encerrar o expediente.</p>
            </div>
          </div>

          <div className="cx-form-grid">
            <label className="cx-campo">
              <span>Dinheiro contado na gaveta (R$)</span>

              <input
                type="number"
                min="0"
                step="0.01"
                required
                placeholder="0,00"
                value={valorInformado}
                disabled={operacaoBloqueada}
                onChange={(e) => setValorInformado(e.target.value)}
              />
            </label>

            <label className="cx-campo">
              <span>Observação do fechamento</span>

              <input
                type="text"
                maxLength={500}
                placeholder="Observação opcional"
                value={descricaoFechamento}
                disabled={operacaoBloqueada}
                onChange={(e) => setDescricaoFechamento(e.target.value)}
              />
            </label>
          </div>

          {diferencaPrevista !== null && (
            <div
              className={
                "cx-conferencia-previa " +
                (diferencaPrevista === 0
                  ? "cx-confere"
                  : diferencaPrevista > 0
                    ? "cx-sobra"
                    : "cx-falta")
              }
            >
              <span>
                {diferencaPrevista === 0
                  ? "Valores conferem"
                  : diferencaPrevista > 0
                    ? "Sobra prevista"
                    : "Falta prevista"}
              </span>

              <strong>{dinheiro(Math.abs(diferencaPrevista))}</strong>

              <small>
                A conferência definitiva será realizada pelo servidor.
              </small>
            </div>
          )}

          <div className="cx-form-acoes">
            <button
              type="submit"
              className="cx-btn cx-btn-vermelho"
              disabled={operacaoBloqueada || saldoGaveta === null}
            >
              <LockKeyhole size={19} />
              Fechar turno
            </button>
          </div>
        </form>
      )}

      {/* RESULTADO DO FECHAMENTO */}

      {conferencia && (
        <section className="cx-painel">
          <div className="cx-painel-titulo">
            <CheckCircle2 size={22} />

            <div>
              <h2>Conferência do turno</h2>
              <p>Resultado oficial do fechamento</p>
            </div>
          </div>

          <div
            className={
              "cx-resultado-final cx-" +
              String(conferencia.situacao || "neutro").toLowerCase()
            }
          >
            <span>{conferencia.situacao || "Fechado"}</span>

            <strong>{dinheiro(conferencia.diferenca)}</strong>
          </div>

          <div className="cx-financeiro-lista">
            <LinhaFinanceira
              titulo="Abertura do caixa"
              valor={conferencia.valorAbertura}
            />

            <LinhaFinanceira
              titulo="Faturamento bruto do turno"
              valor={conferencia.faturamentoBruto}
            />

            <LinhaFinanceira
              titulo="Estornos do turno"
              valor={conferencia.totalEstornos}
            />

            <LinhaFinanceira
              titulo="Faturamento líquido do turno"
              valor={conferencia.faturamentoLiquido ?? conferencia.vendasTotal}
            />

            <LinhaFinanceira
              titulo="Recebimentos em dinheiro"
              valor={conferencia.recebimentosDinheiro}
            />

            <LinhaFinanceira
              titulo="Estornos em dinheiro"
              valor={conferencia.estornosDinheiro}
            />

            <LinhaFinanceira
              titulo="Suprimentos"
              valor={conferencia.suprimentos}
            />

            <LinhaFinanceira titulo="Sangrias" valor={conferencia.sangrias} />

            <LinhaFinanceira
              titulo="Valor esperado na gaveta"
              valor={conferencia.esperadoNaGaveta}
              destaque
            />

            <LinhaFinanceira
              titulo="Valor informado"
              valor={conferencia.valorInformado}
            />

            <LinhaFinanceira
              titulo="Diferença"
              valor={conferencia.diferenca}
              destaque
            />
          </div>

          <div className="cx-conferencia-formas">
            <h3>Recebimentos líquidos do turno</h3>

            {FORMAS.map((forma) => (
              <LinhaFinanceira
                key={forma.chave}
                titulo={forma.nome}
                valor={conferencia.porForma?.[forma.chave] ?? null}
              />
            ))}
          </div>

          <p className="cx-texto-secundario">
            Vendas: {conferencia.quantidadeVendas ?? "—"}
            {" · "}
            Registros financeiros: {conferencia.quantidadePagamentos ?? "—"}
            {" · "}
            Pedidos estornados: {conferencia.quantidadePedidosEstornados ?? "—"}
          </p>
        </section>
      )}

        </div>
      )}

      {aba === "VENDAS" && (
        <div className="cx-secao">
      {/* VENDAS FINALIZADAS */}

      <section className="cx-painel">
        <div className="cx-painel-cabecalho">
          <div className="cx-painel-titulo">
            <ReceiptText size={22} />

            <div>
              <h2>Vendas finalizadas</h2>
              <p>
                {fechadas.length} pedido(s) retornado(s) no movimento de hoje
              </p>
            </div>
          </div>

          <div className="cx-busca">
            <Search size={18} />

            <input
              type="search"
              placeholder="Buscar pedido ou cliente..."
              value={buscaPedido}
              onChange={(e) => setBuscaPedido(e.target.value)}
            />
          </div>
        </div>

        <div className="cx-tabela-scroll">
          <table className="cx-tabela">
            <thead>
              <tr>
                <th>Pedido</th>
                <th>Hora</th>
                <th>Cliente</th>
                <th>Modalidade</th>
                <th>Pagamento</th>
                <th>Total original</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>

            <tbody>
              {vendasFiltradas.length === 0 && (
                <tr>
                  <td colSpan={8} className="cx-tabela-vazio">
                    {carregando
                      ? "Consultando vendas..."
                      : "Nenhuma venda encontrada."}
                  </td>
                </tr>
              )}

              {vendasFiltradas.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>#{p.id}</strong>
                  </td>

                  <td>{hora(p.finalizadoEm || p.criadoEm)}</td>

                  <td>{p.clienteNome || "Consumidor final"}</td>

                  <td>{nomeModalidade(p.tipo)}</td>

                  <td>
                    {Array.isArray(p.formas) ? p.formas.join(", ") || "—" : "—"}
                  </td>

                  <td className="cx-valor-tabela">{dinheiro(p.total)}</td>

                  <td>
                    <span
                      className={
                        "cx-selo-pedido " +
                        (p.status === "CANCELADO"
                          ? "cx-pedido-cancelado"
                          : p.status === "FINALIZADO"
                            ? "cx-pedido-finalizado"
                            : "")
                      }
                    >
                      {p.status || "—"}
                    </span>
                  </td>

                  <td>
                    {autorizadoEstorno && p.status === "FINALIZADO" && (
                      <button
                        type="button"
                        className="cx-btn cx-btn-estorno"
                        disabled={operacaoBloqueada || !caixaAberto}
                        onClick={() => setEstornando(p)}
                      >
                        <RotateCcw size={15} />
                        Estornar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

        </div>
      )}

      {aba === "HIST" && (
        <div className="cx-secao">
      {/* HISTORICO */}

      <section className="cx-painel">
        <div className="cx-painel-cabecalho">
          <div className="cx-painel-titulo">
            <History size={22} />

            <div>
              <h2>Histórico de movimentações</h2>
              <p>Aberturas, retiradas, reforços e fechamentos</p>
            </div>
          </div>

          <select
            className="cx-filtro"
            value={filtroMovimento}
            onChange={(e) => setFiltroMovimento(e.target.value)}
          >
            <option value="TODOS">Todas as movimentações</option>

            <option value="ABERTURA">Aberturas</option>

            <option value="SANGRIA">Sangrias</option>

            <option value="SUPRIMENTO">Suprimentos</option>

            <option value="FECHAMENTO">Fechamentos</option>
          </select>
        </div>

        <div className="cx-tabela-scroll">
          <table className="cx-tabela">
            <thead>
              <tr>
                <th>Registro</th>
                <th>Data e hora</th>
                <th>Operação</th>
                <th>Descrição</th>
                <th>Usuário</th>
                <th>Valor</th>
              </tr>
            </thead>

            <tbody>
              {movimentosFiltrados.length === 0 && (
                <tr>
                  <td colSpan={6} className="cx-tabela-vazio">
                    {carregando
                      ? "Consultando movimentações..."
                      : "Nenhuma movimentação encontrada."}
                  </td>
                </tr>
              )}

              {movimentosFiltrados.map((m) => (
                <tr key={m.id}>
                  <td>#{m.id}</td>

                  <td>{dataHora(m.criadoEm)}</td>

                  <td>
                    <span
                      className={
                        "cx-tipo-movimento cx-tipo-" +
                        String(m.tipo || "").toLowerCase()
                      }
                    >
                      {nomeMovimento(m.tipo)}
                    </span>
                  </td>

                  <td>{m.descricao || "—"}</td>

                  <td>{m.usuarioNome ?? m.usuarioId ?? "—"}</td>

                  <td
                    className={
                      "cx-valor-tabela " +
                      (m.tipo === "SANGRIA"
                        ? "cx-negativo"
                        : m.tipo === "SUPRIMENTO"
                          ? "cx-positivo"
                          : "")
                    }
                  >
                    {dinheiro(m.valor)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

        </div>
      )}

      {aba === "MOV" && !caixaAberto && <section className="cx-painel"><p>{turnoConhecido ? "Abra um turno para realizar movimentações." : "Situação do turno indisponível."}</p><button type="button" className="cx-btn" onClick={() => setAba("TURNO")}>Consultar turno</button></section>}
      {aba === "TURNO" && (!turnoConhecido || !operador) && !conferencia && <section className="cx-painel"><p>{!turnoConhecido ? "Situação do turno indisponível." : "Seu perfil não permite abrir ou fechar o caixa."}</p></section>}
      {/* MODAL PROFISSIONAL DE ESTORNO */}

      {estornando && (
        <ModalEstorno
          key={estornando.id}
          pedido={estornando}
          caixaAberto={caixaAberto}
          aoFechar={() => {
            if (!operacaoEmCurso.current) {
              setEstornando(null);
            }
          }}
          aoConfirmar={confirmarEstorno}
        />
      )}
    </div>
  );
}
