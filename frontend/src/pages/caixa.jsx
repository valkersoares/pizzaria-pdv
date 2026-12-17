import useAtendimento188 from "../hooks/useAtendimento188";
import { nivelCancelamento, cancelarComAutorizacao, permissoesFinanceiras, permiteSolicitar, movimentarComAutorizacao, estornarComAutorizacao } from '../services/autorizacaoGerencial';
import { useOutletContext } from "react-router-dom";
import { useEffect, useState, useRef, useCallback } from "react";

import {
  SlidersHorizontal, ArrowUp,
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

import api from "../services/api";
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

function CancelamentosCaixa() {
  const hoje = new Date();
  const dataLocal = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  const [inicio, setInicio] = useState(dataLocal(new Date(hoje.getFullYear(), hoje.getMonth(), 1)));
  const [fim, setFim] = useState(dataLocal(hoje));
  const [tipo, setTipo] = useState("");
  const [operador, setOperador] = useState("");
  const [lista, setLista] = useState([]);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    let ativo = true;
    setLista([]); setErro("");
    if (!inicio || !fim || inicio > fim) { setOcupado(false); setErro("Informe um período válido."); return; }
    setOcupado(true);
    api.get("/pedidos/cancelamentos", {params:{inicio,fim}}).then(({data}) => { if (ativo) setLista(Array.isArray(data)?data:[]); }).catch(e => { if (ativo) setErro(mensagemErro(e)); }).finally(() => { if (ativo) setOcupado(false); });
    return () => { ativo = false; };
  }, [inicio,fim]);
  const filtrados = lista.filter(p => (!tipo || p.modalidade === tipo) && (!operador || p.operador === operador));
  return <section className="cx-painel cx-pendencias cx-cancelamentos">
    <div className="cx-painel-titulo"><History size={21}/><div><h2>Cancelamentos</h2><p>{filtrados.length} registros · Auditoria a partir da implantação</p></div></div>
    <div className="cx-pend-filtros"><label>De <input type="date" value={inicio} onChange={e=>setInicio(e.target.value)}/></label><label>Até <input type="date" value={fim} onChange={e=>setFim(e.target.value)}/></label><select aria-label="Modalidade" value={tipo} onChange={e=>setTipo(e.target.value)}><option value="">Todas as modalidades</option>{["BALCAO","MESA","DELIVERY"].map(t=><option key={t} value={t}>{nomeModalidade(t)}</option>)}</select><select aria-label="Operador" value={operador} onChange={e=>setOperador(e.target.value)}><option value="">Todos os operadores</option>{[...new Set(lista.map(p=>p.operador))].map(o=><option key={o}>{o}</option>)}</select></div>
    {erro && <p role="alert" className="cx-pend-erro">{erro}</p>}
    <div className="cx-tabela-scroll"><table className="cx-tabela"><thead><tr>{["Pedido","Modalidade","Data","Operador","Motivo","Total","Recebido","Estornado","Situação","Reservas"].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{filtrados.map(p=><tr key={p.id}><td data-label="Pedido">#{p.pedidoId}</td><td data-label="Modalidade">{nomeModalidade(p.modalidade)}</td><td data-label="Data">{dataHora(p.canceladoEm)}</td><td data-label="Operador">{p.operador}</td><td data-label="Motivo" className="cx-motivo-auditoria">{p.motivo}</td><td data-label="Total">{dinheiro(p.valorPedido)}</td><td data-label="Recebido">{dinheiro(p.valorRecebido)}</td><td data-label="Estornado">{dinheiro(p.valorEstornado)}</td><td data-label="Situação">{String(p.situacaoFinanceira).replaceAll("_"," ")}</td><td data-label="Reservas">{p.reservasLiberadas ? "Liberadas" : "Não confirmadas"}</td></tr>)}{!filtrados.length && <tr><td colSpan={10}>{ocupado ? "Carregando..." : "Nenhum registro encontrado."}</td></tr>}</tbody></table></div>
  </section>;
}

function PendenciasCaixa({ aoAlterar, gerente }) {
  const [nivelCancelar, setNivelCancelar] = useState("BLOQUEADO");
  useEffect(() => { let ativo=true; nivelCancelamento().then(n=>{if(ativo)setNivelCancelar(n);}).catch(()=>{}); return ()=>{ativo=false;}; }, []);
  const contexto = useOutletContext();
  function retomar(p) {
    try {
      sessionStorage.setItem("pizzaria.pdv.retomada", JSON.stringify({ id: p.id, tipo: p.tipo, expira: Date.now() + 30000 }));
      contexto.selecionarModulo(p.tipo);
    } catch (e) { setErro(mensagemErro(e)); }
  }
  const [lista, setLista] = useState([]);
  const [busca, setBusca] = useState("");
  const [tipo, setTipo] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [detalhe, setDetalhe] = useState(null);
  const [confirmar, setConfirmar] = useState(null);
  const [motivo, setMotivo] = useState("");
  const trava = useRef(false);
  const carregar = useCallback(async () => {
    setErro("");
    try { const { data } = await api.get("/pedidos/pendencias"); setLista(Array.isArray(data) ? data : []); }
    catch (e) { setErro(mensagemErro(e)); }
  }, []);
  useEffect(() => { carregar(); }, [carregar]);
  async function operar(fn) {
    if (trava.current) return;
    trava.current = true; setOcupado(true); setErro("");
    try { await fn(); } catch (e) { setErro(mensagemErro(e)); }
    finally { trava.current = false; setOcupado(false); }
  }
  const filtrados = lista.filter(p => (!tipo || p.tipo === tipo) && `${p.id} ${p.clienteNome || "Consumidor final"}`.toLowerCase().includes(busca.trim().toLowerCase()));
  return <section className="cx-painel cx-pendencias">
    <div className="cx-painel-titulo"><AlertTriangle size={21}/><div><h2>Pedidos pendentes</h2><p>{lista.length} pedidos ativos · {filtrados.length} exibidos · Consulte antes de cancelar</p></div></div>
    <div className="cx-pend-filtros"><input aria-label="Buscar pedido ou cliente" placeholder="Pedido ou cliente" value={busca} onChange={e => setBusca(e.target.value)}/><select aria-label="Modalidade" value={tipo} onChange={e => setTipo(e.target.value)}><option value="">Todas as modalidades</option><option value="BALCAO">Balcão</option><option value="MESA">Mesa</option><option value="DELIVERY">Delivery</option></select><button className="cx-btn" disabled={ocupado} onClick={() => operar(carregar)}>Atualizar</button></div>
    {erro && <p role="alert" className="cx-pend-erro">{erro}</p>}
    {confirmar && <div className="cx-pend-confirm" role="alert"><strong>Cancelar pedido #{confirmar.id}?</strong><p>O sistema liberará as reservas e registrará o cancelamento, incluindo aviso à cozinha.</p><textarea aria-label="Motivo do cancelamento" placeholder="Informe o motivo obrigatório" maxLength={500} value={motivo} onChange={e => setMotivo(e.target.value)} disabled={ocupado}/><button className="cx-btn cx-btn-vermelho" disabled={ocupado || !motivo.trim()} onClick={() => operar(async () => { if (!await cancelarComAutorizacao(confirmar.id, motivo)) return; setConfirmar(null); setDetalhe(null); await carregar(); await aoAlterar(); })}>Confirmar cancelamento</button> <button className="cx-btn" disabled={ocupado} onClick={() => setConfirmar(null)}>Voltar</button></div>}
    {detalhe && <div className="cx-pend-confirm"><strong>Produtos do pedido #{detalhe.id}</strong> <button className="cx-btn" onClick={() => setDetalhe(null)}>Fechar detalhes</button><ul>{(detalhe.itens || []).map((i, n) => <li key={i.id ?? n}>{i.quantidade} × {i.produtoNome || i.produto?.nome || `Produto ${i.produtoId ?? ""}`}</li>)}</ul></div>}
    <div className="cx-tabela-scroll"><table className="cx-tabela"><thead><tr>{["Pedido", "Modalidade", "Cliente", "Criação", "Situação", "Total", "Pago", "Pendente", "Ações"].map(t => <th key={t}>{t}</th>)}</tr></thead><tbody>{filtrados.map(p => <tr key={p.id}><td data-label="Pedido">#{p.id}</td><td data-label="Modalidade">{nomeModalidade(p.tipo)}</td><td data-label="Cliente">{p.clienteNome || "Consumidor final"}</td><td data-label="Criação">{dataHora(p.criadoEm)}{Date.now() - new Date(p.criadoEm).getTime() >= 86400000 && <small className="cx-pend-antigo">Mais de 24 h</small>}</td><td data-label="Situação"><span className="cx-pend-status">{String(p.status || "").replaceAll("_", " ")}</span></td><td data-label="Total">{dinheiro(p.total)}</td><td data-label="Pago">{dinheiro(p.valorPago)}</td><td data-label="Pendente">{dinheiro(p.saldoPendente == null ? null : Math.max(0, Number(p.saldoPendente)))}</td><td data-label="Ações"><button className="cx-btn" disabled={ocupado} onClick={() => operar(async () => { const {data} = await api.get(`/pedidos/${p.id}`); setDetalhe(data); })}>Detalhes</button> {contexto?.selecionarModulo && p.status === "ABERTO" && p.cancelamentoDireto === true && ["BALCAO", "MESA", "DELIVERY"].includes(p.tipo) && <button className="cx-btn" disabled={ocupado || !!confirmar} onClick={() => retomar(p)}>Retomar</button>} {["PERMITIDO", "AUTORIZACAO"].includes(nivelCancelar) && p.cancelamentoDireto === true ? <button className="cx-btn cx-btn-estorno" disabled={ocupado || !!confirmar} onClick={() => { setMotivo(""); setConfirmar(p); }}>Cancelar</button> : p.possuiRegistrosFinanceiros ? <small>Requer estorno</small> : null}</td></tr>)}{!filtrados.length && <tr><td colSpan={9}>Nenhum pedido encontrado.</td></tr>}</tbody></table></div>
  </section>;
}

export default function Caixa() {
  const [niveisFinanceiros,setNiveisFinanceiros]=useState({});
  useEffect(()=>{let ativo=true; permissoesFinanceiras().then(v=>{if(ativo)setNiveisFinanceiros(v);}).catch(()=>{});return()=>{ativo=false;};},[]);
  const permiteEstorno=permiteSolicitar(niveisFinanceiros.ESTORNAR_PAGAMENTO) && permiteSolicitar(niveisFinanceiros.CANCELAR_PEDIDO);
  const [aba, setAba] = useState("GERAL");
  const [filtros, mostrarFiltros] = useState(true);
  const [pesquisa, pesquisar] = useState("");
  const [de, iniciar] = useState("");
  const [ate, finalizar] = useState("");
  const topo = useRef(null);
  const voltar = () => topo.current?.scrollIntoView({block:"start"});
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

  const autorizadoEstorno = permiteEstorno;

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

  useAtendimento188(()=>{if(!operacaoEmCurso.current) carregarTudo();});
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
    if (!permiteSolicitar(niveisFinanceiros[tipo.toUpperCase()]) || !caixaAberto || operacaoBloqueada) {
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
      () => movimentarComAutorizacao(tipo, valor, descricaoMov.trim()),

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
        movimentarComAutorizacao(
          "fechar", valor,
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

      const resultado = await estornarComAutorizacao(pedidoId, motivo);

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

  const normalizar = v => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
  const termo = normalizar(pesquisa);
  const movimentosFiltrados = movimentos.slice()
    .filter(m => {
      if(aba==="GERAL") return true;
      const dia = String(m.criadoEm || "").slice(0,10);
      return (!de || dia >= de) && (!ate || dia <= ate) &&
        (!termo || normalizar(["#"+m.id, m.descricao, m.usuarioNome, "#"+m.usuarioId, nomeMovimento(m.tipo)].join(" ")).includes(termo));
    })
    .filter((m) => aba==="GERAL" || filtroMovimento === "TODOS" || m.tipo === filtroMovimento)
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

  const secoes = [["GERAL", "Visão geral", Wallet], ["MOV", "Movimentações", ArrowDownCircle], ["VENDAS", "Vendas", ReceiptText], ["TURNO", "Turno", Clock], ["HIST", "Histórico", History], ["PEND", "Pendências", AlertTriangle], ...(gerente ? [["CANCEL", "Cancelamentos", History]] : [])];
  const gaveta = (
      <section className="cx-painel cx-gaveta-resumo">
        <div className="cx-painel-titulo"><Wallet size={21}/><div><h2>Composição da gaveta</h2><p>{caixaAberto ? "Abertura · "+dataHora(turno?.inicio ?? turno?.turnoInicio) : "Turno atual"}</p></div></div>
        {caixaAberto ? <div className="cx-financeiro-lista">
          <LinhaFinanceira titulo="Valor de abertura" valor={valorInicial}/>
          <LinhaFinanceira titulo="Recebimentos líquidos em dinheiro" valor={vendasDinheiro}/>
          <LinhaFinanceira titulo="Suprimentos" valor={suprimentos}/>
          <LinhaFinanceira titulo="Sangrias" valor={sangrias}/>
          <LinhaFinanceira titulo="Saldo esperado" valor={saldoGaveta} destaque/>
        </div> : <p className="cx-texto-secundario">{turnoConhecido ? "Nenhum turno aberto." : "Situação do turno indisponível."}</p>}
      </section>
  );
  return (
    <div ref={topo} data-aba={aba} data-filtros={filtros} className={`cx-premium cx-operacional-v91${["PEND", "CANCEL"].includes(aba) ? " cx-aba-pendencias" : ""}`}>
      {/* CABECALHO */}

      <header className="cx-header-premium">
        <select aria-label="Seção do caixa" className="cx-nav-mobile" value={aba} onChange={e=>{setAba(e.target.value);mostrarFiltros(true);}}>
          {secoes.map(([id,nome])=><option key={id} value={id}>{nome}</option>)}
        </select>
        <nav className="cx-abas" aria-label="Seções do caixa">
          {secoes.map(([id, nome, Icone]) => (
            <button key={id} type="button" aria-pressed={aba === id} className={aba === id ? "cx-aba ativa" : "cx-aba"} onClick={() => {setAba(id);mostrarFiltros(true);}}>
              <Icone size={16} /> {nome}{id === "PEND" && resumo?.pedidosComSaldoPendente != null && <span className="cx-pend-badge" title="Pedidos com saldo pendente">{resumo.pedidosComSaldoPendente}</span>}
            </button>
          ))}
        </nav>

        <div className="cx-header-acoes">
          {["HIST","VENDAS","CANCEL","PEND"].includes(aba) &&
            <button className="cx-btn" aria-expanded={filtros} onClick={()=>mostrarFiltros(!filtros)}>
              <SlidersHorizontal size={15}/>{filtros ? "Ocultar filtros" : "Mostrar filtros"}
            </button>}
          <div className="cx-atualizacao">
        <Clock size={14} />
        Atualizado às {ultimaAtualizacao ? hora(ultimaAtualizacao) : "—"}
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

      {aba==="GERAL" && <section className="cx-indicadores" aria-label="Indicadores financeiros">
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
          cor="liquido"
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
      </section>}

      {aba === "CANCEL" && gerente && <CancelamentosCaixa />}
      {aba === "PEND" && <PendenciasCaixa aoAlterar={carregarTudo} gerente={gerente} />}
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

      {gaveta}
        </div>
      )}

      {aba === "TURNO" && turnoConhecido && !caixaAberto && operador && (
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
      {aba==="MOV" && caixaAberto && (
        <div className="cx-operacoes-grid">
          {gaveta}
          {/* MOVIMENTACOES */}

          {(permiteSolicitar(niveisFinanceiros.SANGRIA) || permiteSolicitar(niveisFinanceiros.SUPRIMENTO)) && (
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
                {permiteSolicitar(niveisFinanceiros.SANGRIA) && <button
                  type="button"
                  className="cx-btn cx-btn-vermelho"
                  disabled={operacaoBloqueada || saldoGaveta === null}
                  onClick={() => lancar("sangria")}
                >
                  <ArrowDownCircle size={19} />
                  Sangria
                </button>}

                {permiteSolicitar(niveisFinanceiros.SUPRIMENTO) && <button
                  type="button"
                  className="cx-btn cx-btn-verde"
                  disabled={operacaoBloqueada}
                  onClick={() => lancar("suprimento")}
                >
                  <ArrowUpCircle size={19} />
                  Suprimento
                </button>}
              </div>
            </section>
          )}
        </div>
      )}
      {aba==="TURNO" && (
        <div className="cx-operacoes-grid">
          {caixaAberto && gaveta}
          {caixaAberto && operador && !permiteSolicitar(niveisFinanceiros.FECHAR_CAIXA) &&
            <section className="cx-painel">Fechamento indisponível. Verifique as permissões do operador.</section>}
      {/* FECHAMENTO */}

      {caixaAberto && operador && permiteSolicitar(niveisFinanceiros.FECHAR_CAIXA) && (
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
                {vendasFiltradas.length} de {fechadas.length} pedidos de hoje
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
                  <td data-label="Pedido">
                    <strong>#{p.id}</strong>
                  </td>

                  <td data-label="Hora">{hora(p.finalizadoEm || p.criadoEm)}</td>

                  <td data-label="Cliente">{p.clienteNome || "Consumidor final"}</td>

                  <td data-label="Modalidade">{nomeModalidade(p.tipo)}</td>

                  <td data-label="Pagamento">
                    {Array.isArray(p.formas) ? p.formas.join(", ") || "—" : "—"}
                  </td>

                  <td data-label="Total original" className="cx-valor-tabela">{dinheiro(p.total)}</td>

                  <td data-label="Status">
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

                  <td data-label="Ações">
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

      {(aba === "HIST" || aba==="GERAL") && (
        <div className="cx-secao">
      {/* HISTORICO */}

      <section className="cx-painel">
        <div className="cx-painel-cabecalho">
          <div className="cx-painel-titulo">
            <History size={22} />

            <div>
              <h2>{aba==="GERAL"?"Últimas movimentações":"Histórico de movimentações"}</h2>
              {aba==="HIST" && <p aria-live="polite">{movimentosFiltrados.length} de {movimentos.length} registros carregados</p>}
            </div>
          </div>

          {aba==="GERAL" ? <button className="cx-btn" onClick={()=>{pesquisar("");iniciar("");finalizar("");setFiltroMovimento("TODOS");mostrarFiltros(true);setAba("HIST");voltar();}}>Ver histórico</button> :
          <div className="cx-hist-filtros">
            <label>Busca<input type="search" placeholder="Registro, operador ou descrição" value={pesquisa} onChange={e=>pesquisar(e.target.value)}/></label>
            <label>De<input type="date" value={de} max={ate} onChange={e=>iniciar(e.target.value)}/></label>
            <label>Até<input type="date" value={ate} min={de} onChange={e=>finalizar(e.target.value)}/></label>
            <label>Operação<select
            className="cx-filtro"
            value={filtroMovimento}
            onChange={(e) => setFiltroMovimento(e.target.value)}
          >
            <option value="TODOS">Todas as movimentações</option>

            <option value="ABERTURA">Aberturas</option>

            <option value="SANGRIA">Sangrias</option>

            <option value="SUPRIMENTO">Suprimentos</option>

            <option value="FECHAMENTO">Fechamentos</option>
          </select></label>
          <button className="cx-btn" onClick={()=>{pesquisar("");iniciar("");finalizar("");setFiltroMovimento("TODOS");}}>Limpar</button>
          </div>}
        </div>
        {aba==="HIST" && de && ate && de>ate && <p role="alert">A data inicial deve ser anterior ou igual à final.</p>}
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

              {(aba==="GERAL"?movimentosFiltrados.slice(0,5):movimentosFiltrados).map((m) => (
                <tr key={m.id}>
                  <td data-label="Registro">#{m.id}</td>

                  <td data-label="Data e hora">{dataHora(m.criadoEm)}</td>

                  <td data-label="Operação">
                    <span
                      className={
                        "cx-tipo-movimento cx-tipo-" +
                        String(m.tipo || "").toLowerCase()
                      }
                    >
                      {nomeMovimento(m.tipo)}
                    </span>
                  </td>

                  <td data-label="Descrição">{m.tipo==="FECHAMENTO" && m.descricao?.includes(" | Esperado: ") ?
                    <details><summary>{m.descricao.split(" | Esperado: ")[0]} · Ver fechamento</summary>
                      {m.descricao.split(" | ").slice(1).map((v,i)=><div key={i}>{v}</div>)}
                    </details> : m.descricao || "—"}</td>

                  <td data-label="Usuário">{m.usuarioNome ?? m.usuarioId ?? "—"}</td>

                  <td data-label="Valor"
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

      {["HIST","PEND","CANCEL","VENDAS"].includes(aba) &&
        <button className="cx-btn cx-topo" onClick={voltar}><ArrowUp size={15}/>Voltar ao topo</button>}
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
