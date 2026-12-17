import {executarExclusivo} from "../../utils/atendimento188";
import {inicioEtapa,conferirSaida,pagamento,duracao} from "../../utils/delivery189";
import {usuarioLogado} from "../../services/api";
import useAtendimento188 from "../../hooks/useAtendimento188";
import "../../styles/delivery189.css";
import {financeiro,telefoneBR} from "../../utils/delivery187";
import {JanelaDelivery} from "./ConferenciaDelivery";
import "../../styles/delivery187.css";
import HistoricoDelivery,{diaLocal,PeriodosDelivery} from "./HistoricoDelivery";
import { useEffect, useRef, useState } from "react";
import EquipeDelivery,{emRota} from "./EquipeDelivery";
import "../../styles/delivery190.css";
import { RefreshCw, Search, SlidersHorizontal, ClipboardList, Truck, Wallet } from "lucide-react";
import api, { mensagemErro } from "../../services/api";
import DeliveryImpressao from "./DeliveryImpressao";

import "../../styles/fila-delivery.css";

function normalizar(texto) {
  return String(texto ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

const porPagina = 15;
const moeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
const dataHora = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
});

function etapa(pedido) {
  if (pedido.status === "CANCELADO") {
    const f=financeiro(pedido);
    return f.conferir?"Cancelado · conferir":f.devolvido?"Estornado":"Cancelado";
  }
  if (pedido.entregueEm) return "Entregue";
  if (pedido.status === "FINALIZADO") {
    if (pedido.despachadoEm) return "Em rota";
    if (pedido.aguardandoEnvioDesde) return "Aguardando despacho";
    return "Finalizado sem rastreio";
  }
  if (pedido.status === "ABERTO") return "Em aberto";
  return (
    { EM_PREPARO: "Em preparo", PRONTO: "Pronto", EM_ENTREGA: "Em entrega" }[
      pedido.status
    ] || pedido.status || "Situação não informada"
  );
}

const ativos = ["ABERTO","EM_PREPARO","PRONTO","EM_ENTREGA"];
const etapasDespacho = ["Aguardando despacho", "Em rota"];

function horarioPedido(pedido) {
  return (
    pedido.entregueEm ||
    pedido.despachadoEm ||
    pedido.finalizadoEm ||
    pedido.criadoEm
  );
}

function formatarHorario(horario) {
  const data = new Date(horario || "");
  return Number.isFinite(data.getTime()) ? dataHora.format(data) : "—";
}

export default function PdvDeliveryPedidos({
  aba,
  consultas,
  catalogo={},
  acoesFinanceiras,
  bloqueado,
  aoEditar,
  aoCancelar,
  versao,
  navegar,rotuloNovo,
}) {
  const [inicial] = useState(()=>consultas?.current?.[aba]||{});
  const [janela,exibir]=useState(null);
  const [pedidos, setPedidos] = useState([]);
  const [entregadores, setEntregadores] = useState([]);
  const [erroEntregadores, setErroEntregadores] = useState("");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [acao, setAcao] = useState(false);
  const [busca, setBusca] = useState(inicial.busca??"");
  const [pagina, setPagina] = useState(inicial.pagina??0);
  const [inicio, setInicio] = useState(inicial.inicio??"");
  const [fim, setFim] = useState(inicial.fim??"");
  const [situacaoFiltro, setSituacaoFiltro] = useState(inicial.situacaoFiltro??"");
  const [agora, setAgora] = useState(Date.now);
  const [selecao, setSelecao] = useState(inicial.selecao||{});
  const [cadastro, setCadastro] = useState(null);
  const [filtros,mostrarFiltros]=useState(inicial.filtros??false);
  const [financeiroAberto,mostrarFinanceiro]=useState(false);
  const [impressao, setImpressao] = useState(null);
  const trava = useRef(false);
  const consultaAtual = useRef(0);
  const listaRef = useRef(null);

  const [responsavel,filtrarEquipe]=useState(inicial.responsavel??"");
  const [cobranca,filtrarCobranca]=useState(inicial.cobranca??"");
  const [demora,filtrarEspera]=useState(inicial.demora??false);
  const [limite,definirLimite]=useState(inicial.limite??30);
  const [ultima,registrar]=useState(null);
  const [falha,marcarFalha]=useState(false);
  const pendente=useRef(false);

  async function consultar(silenciosa=false) {
    if(silenciosa===true && (pendente.current || trava.current || janela || impressao || cadastro || bloqueado || document.hidden))return;
    pendente.current=true;
    const consulta = ++consultaAtual.current;
    if(silenciosa!==true){setCarregando(true);setErro("");}
    const [lista, equipe] = await Promise.allSettled([
      api.get("/pedidos", { params: { tipo: "DELIVERY" } }),
      api.get("/entregadores"),
    ]);
    if (consulta !== consultaAtual.current) return;
    if (lista.status === "fulfilled" && Array.isArray(lista.value.data)) {
      setPedidos(lista.value.data.filter(p=>p&&(!p.tipo||p.tipo==="DELIVERY")));
      setAgora(Date.now());
      registrar(new Date());
      marcarFalha(false);
    } else {
      marcarFalha(true);
    }
    if (equipe.status === "fulfilled" && Array.isArray(equipe.value.data)) {
      setErroEntregadores("");
      setEntregadores(equipe.value.data);
    } else {
      setEntregadores([]);
      setErroEntregadores("Não foi possível consultar os entregadores.");
    }
    pendente.current=false;
    setCarregando(false);
  }

  useEffect(() => {
    consultar();
    return () => {
      ++consultaAtual.current;
    };
  }, [versao]);

  const atualizarRef=useRef(null);
  useEffect(()=>{atualizarRef.current=()=>consultar(true)});
  useAtendimento188(()=>atualizarRef.current());
  useEffect(() => {
    const atualizar=()=>atualizarRef.current();
    const timer = aba==="HISTORICO"?null:setInterval(atualizar,30000);
    document.addEventListener("visibilitychange",atualizar);
    return () => {clearInterval(timer);document.removeEventListener("visibilitychange",atualizar)};
  }, [aba]);

  async function executar(operacao, sucesso) {
    if (trava.current || carregando || bloqueado || falha) return;
    trava.current = true;
    setAcao(true);
    setAviso("");
    setErro("");
    try {
      if ((await operacao()) === false) return;
      setAviso(sucesso);
      await consultar();
    } catch (e) {
      await consultar();
      setErro(mensagemErro(e));
    } finally {
      trava.current = false;
      setAcao(false);
    }
  }

  function mover(p,saida){
    const empresa=usuarioLogado()?.empresaId;
    const entregadorId=selecao[p.id]?Number(selecao[p.id]):null;
    const nome=equipePorId.get(String(entregadorId))||"Equipe própria";
    if(!empresa){setErro("Sessão indisponível. Entre novamente.");return;}
    const pergunta=saida?"Despachar o pedido #"+p.id+" com "+nome+"?":"Confirmar a entrega do pedido #"+p.id+" ao cliente?";
    if(!window.confirm(pergunta))return;
    executar(()=>executarExclusivo("delivery."+empresa+"."+p.id,async()=>{
      const url="/pedidos/"+p.id;
      const {data}=await api.get(url);
      conferirSaida(p,data,empresa);
      if(saida){
        const r=await api.patch(url+"/despacho",{entregadorId});
        if(Number(r.data?.id)!==Number(p.id)||!r.data.despachadoEm ||
            (r.data.entregadorId??null)!==entregadorId)
          throw new Error("Saída sem confirmação. Confira a fila antes de repetir.");
        setSelecao(itens=>{const copia={...itens};delete copia[p.id];return copia});
      }else{
        const r=await api.patch(url+"/entrega");
        if(Number(r.data?.pedidoId??r.data?.id)!==Number(p.id)||!r.data.entregueEm)
          throw new Error("Entrega sem confirmação. Consulte o histórico antes de repetir.");
      }
    },"Este pedido já está sendo atualizado em outra aba."),"Pedido #"+p.id+(saida?" em rota.":" entregue."));
  }

  function visualizarImpressao(pedido, tipo) {
    setImpressao({
      pedidoId: pedido.id,
      tipo,
      somenteConsulta: pedido.status === "CANCELADO",
    });
  }

  const [ordem, setOrdem] = useState(inicial.ordem??(aba==="ABERTOS"?"antigos":"recentes"));
  useEffect(()=>{
    if(consultas)consultas.current[aba]={busca,pagina,inicio,fim,situacaoFiltro,ordem,selecao,responsavel,cobranca,demora,limite,filtros};
  },[consultas,aba,busca,pagina,inicio,fim,situacaoFiltro,ordem,selecao,responsavel,cobranca,demora,limite,filtros]);
  const termo = normalizar(busca.trim());
  const digitos = termo.replace(/\D/g, "");
  const cargas=new Map();
  for(const p of pedidos)if(p.entregadorId!=null&&emRota(p))cargas.set(String(p.entregadorId),(cargas.get(String(p.entregadorId))||0)+1);
  const equipePorId = new Map(entregadores.map(e => [String(e.id), e.nome]));
  function corresponde(p) {
    if (termo.startsWith("#")) return String(p.id) === termo.slice(1).trim();
    if (digitos && /^[0-9 ()+.-]*$/.test(termo) &&
        String(p.clienteTelefone || "").replace(/\D/g, "").includes(digitos)) return true;
    const dados = normalizar([p.id,p.clienteNome,p.clienteTelefone,p.enderecoEntrega,
      equipePorId.get(String(p.entregadorId))].join(" "));
    return termo.split(/\s+/).every(t => dados.includes(t));
  }
  const expedicao = aba === "EXPEDICAO";
  const historico = aba === "HISTORICO";
  const base = pedidos.filter((pedido) => {
    const emOperacao = etapasDespacho.includes(etapa(pedido));
    const ativo = ativos.includes(pedido.status) && !pedido.entregueEm;
    if (aba === "ABERTOS") return ativo;
    return expedicao ? emOperacao : !ativo && !emOperacao;
  });
  const situacoes = [...new Set([...base.map(etapa),situacaoFiltro].filter(Boolean))].sort();
  const intervaloInvalido=Boolean(inicio&&fim&&inicio>fim);
  const espera=p=>agora-Date.parse(expedicao?inicioEtapa(p):p.criadoEm)>=limite*60000;
  const equipeId=p=>p.entregadorId!=null?String(p.entregadorId):p.despachadoEm?"propria":"aguardando";
  const equipes=new Map([["aguardando","Sem despacho"],["propria","Equipe própria"]]);
  for(const p of base)if(p.entregadorId!=null)equipes.set(equipeId(p),equipePorId.get(equipeId(p))||"Entregador #"+p.entregadorId);
  if(responsavel&&!equipes.has(responsavel))equipes.set(responsavel,equipePorId.get(responsavel)||"Entregador #"+responsavel);
  const encontrados = base.filter(corresponde).filter(p=>
    (!responsavel||equipeId(p)===responsavel)&&(!cobranca||pagamento(p).id===cobranca)&&(!demora||espera(p)));
  const exibidos = encontrados.filter(p => {
    const dia = diaLocal(p.criadoEm);
    return (!situacaoFiltro || etapa(p) === situacaoFiltro) &&
      (!inicio || (dia && dia >= inicio)) && (!fim || (dia && dia <= fim));
  }).sort((a,b) => {
    if (expedicao) {
      return String(a.despachadoEm || a.aguardandoEnvioDesde || "").localeCompare(
        String(b.despachadoEm || b.aguardandoEnvioDesde || "")) || a.id-b.id;
    }
    const tempo = (Date.parse(a.criadoEm)||Infinity)-(Date.parse(b.criadoEm)||Infinity)||a.id-b.id;
    if(historico){
      if(ordem==="valor")return Number(b.total||0)-Number(a.total||0)||b.id-a.id;
      const data=(Date.parse(a.criadoEm)||0)-(Date.parse(b.criadoEm)||0)||a.id-b.id;
      return ordem==="antigos"?data:-data;
    }
    if (ordem === "prioridade") return Number(espera(b))-Number(espera(a)) || Number(b.status==="PRONTO")-Number(a.status==="PRONTO") || tempo;
    if (ordem === "recentes") return -tempo;
    if (ordem === "prontos") return Number(b.status==="PRONTO") - Number(a.status==="PRONTO") || tempo;
    return tempo;
  });

  const entregues=exibidos.filter(p=>p.entregueEm&&p.status!=="CANCELADO");
  const contagens=new Map();
  if(historico)for(const p of exibidos){
    const chave=etapa(p);
    contagens.set(chave,(contagens.get(chave)||0)+1);
  }
  const paginas = Math.max(1, Math.ceil(exibidos.length / porPagina));
  const atual = Math.min(pagina, paginas - 1);
  const indisponivel = bloqueado || acao || carregando || falha;
  const titulo = {
    ABERTOS: "Pedidos ativos",
    EXPEDICAO: "Despacho e entregas",
    HISTORICO: "Histórico do delivery",
  }[aba];

  function irParaPagina(numero) {
    setPagina(numero);
    if (listaRef.current) {
      listaRef.current.scrollTop=0;
      listaRef.current.closest(".pdvo-conteudo")?.scrollTo(0,0);
    }
  }

  function renderizarPedido(p) {
    const situacao = etapa(p);
    const pg=pagamento(p);
    const entregador = entregadores.find((item) => item.id === p.entregadorId);
    const escolhido=selecao[p.id];
    const indisponivelNaEquipe=!!escolhido&&!entregadores.some(e=>e.ativo&&String(e.id)===String(escolhido));
    const horario = expedicao ? (p.despachadoEm || p.aguardandoEnvioDesde) : horarioPedido(p);
    return (
      <article className="dl-pedido" key={p.id}>
        <div className="dl-pedido-info">
          <small>
            #{p.id}
            {horario ? " · " + formatarHorario(horario) : ""}
          </small>
          <strong>{p.clienteNome || "Cliente sem nome"}</strong>
          {p.clienteTelefone && <span>{telefoneBR(p.clienteTelefone)}</span>}
          {p.enderecoEntrega && <span>{p.enderecoEntrega}</span>}
        </div>
        <div className="dl-pedido-status">
          {expedicao ? (
            <span className="dl-tempo" data-alerta={espera(p)} title="Tempo nesta etapa">
              {duracao(horario, agora) || "—"}
            </span>
          ) : (
            <span className="dl-situacao">{situacao}</span>
          )}
          <strong>{moeda.format(Number(p.total || 0))}</strong>
          <small className="d189-fin" data-pg={pg.id}>{pg.texto}</small>
          {p.despachadoEm && (
            <small>
              {entregador?.nome ||
                (p.entregadorId
                  ? "Entregador #" + p.entregadorId
                  : "Equipe própria")}
            </small>
          )}
        </div>
        <div className="dl-pedido-acoes">
          <button
            type="button"
            className="dl-secundario"
            disabled={indisponivel}
            onClick={()=>exibir({p})}
          >
            Conferir itens
          </button>
          {situacao === "Aguardando despacho" && (
            <>
              <select
                aria-label={`Entregador do pedido ${p.id}`}
                disabled={indisponivel || !!erroEntregadores}
                value={selecao[p.id] || ""}
                onChange={(e) =>
                  setSelecao({ ...selecao, [p.id]: e.target.value })
                }
              >
                <option value="">Equipe própria</option>
                {indisponivelNaEquipe&&<option disabled value={escolhido}>Escolha outro entregador</option>}
                {entregadores
                  .filter((item) => item.ativo)
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.nome}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                disabled={indisponivel||indisponivelNaEquipe||pg.id!=="pago"||!!erroEntregadores}
                onClick={()=>mover(p,true)}
              >
                Despachar
              </button>
            </>
          )}
          {situacao === "Em rota" && (
            <button
              type="button"
              disabled={indisponivel||pg.id!=="pago"}
              onClick={()=>mover(p,false)}
            >
              Confirmar entrega
            </button>
          )}
          {p.status === "FINALIZADO" && (
            <button
              type="button"
              className="dl-secundario"
              disabled={indisponivel}
              onClick={() => visualizarImpressao(p, "CUPOM")}
            >
              Cupom
            </button>
          )}
        </div>
      </article>
    );
  }

  if(aba==="EQUIPE")return <EquipeDelivery lista={entregadores} pedidos={pedidos} atualizar={()=>consultar()}
    horario={formatarHorario} erro={erroEntregadores||(falha?"Não foi possível conferir as rotas. Atualize a lista.":"")}
    ocupado={carregando||bloqueado} editor={cadastro} editar={setCadastro} consultado={ultima}/>;

  const extras=[responsavel,cobranca,demora,inicio,fim,historico&&situacaoFiltro].filter(Boolean).length;
  const filtrado=!!(busca||situacaoFiltro||extras);
  function limpar(){
    setBusca("");setSituacaoFiltro("");filtrarEquipe("");filtrarCobranca("");filtrarEspera(false);
    setInicio("");setFim("");irParaPagina(0);
  }
  const vazia=!exibidos.length&&!carregando&&!falha&&!erro&&!intervaloInvalido;
  const Icone=filtrado?Search:expedicao?Truck:ClipboardList;
  const pendentes=base.filter(p=>corresponde(p)&&(!cobranca||pagamento(p).id===cobranca)&&
    (!situacaoFiltro||etapa(p)===situacaoFiltro)&&espera(p)).length;
  const totalFiltro=exibidos.reduce((s,p)=>p.total==null?NaN:s+Math.round(Number(p.total)*100),0);
  const disponiveis=entregadores.filter(e=>e.ativo&&!cargas.has(String(e.id))).length;
  return (
    <section className={"dl-lista fila-lista d190"+(historico?" d187-history":" d189")} aria-label={titulo}>
      <header className="dl-lista-ferramentas">
        <h3>{carregando?"Consultando…":exibidos.length+(exibidos.length===1?" pedido":" pedidos")}</h3>
        <label className="dl-busca">
          <Search size={16} aria-hidden="true" />
          <input
            aria-label="Pesquisar entregas"
            placeholder="Pedido, cliente, telefone ou endereço" type="search"
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value);
              irParaPagina(0);
            }}
          />
        </label>
        {historico&&<select aria-label="Ordenar histórico" value={ordem} onChange={e=>{setOrdem(e.target.value);irParaPagina(0);}}>
          <option value="recentes">Mais recentes</option><option value="antigos">Mais antigos</option><option value="valor">Maior valor</option>
        </select>}
        <button type="button" aria-expanded={filtros} onClick={()=>mostrarFiltros(!filtros)}>
          <SlidersHorizontal size={15}/>Filtros{extras>0?" ("+extras+")":""}
        </button>
        {filtrado&&<button type="button" onClick={limpar}>Limpar</button>}
        <button type="button" disabled={carregando||acao||bloqueado} onClick={()=>consultar()}>
          <RefreshCw size={15} aria-hidden="true" /> Atualizar
        </button>
        {acoesFinanceiras&&<button type="button" aria-expanded={financeiroAberto} onClick={()=>mostrarFinanceiro(!financeiroAberto)}>
          <Wallet size={15}/>Financeiro</button>}
      </header>
      {financeiroAberto&&<div className="d190-tools" onClick={e=>{if(e.target.closest("button"))mostrarFinanceiro(false)}}>
        <strong>Operações financeiras</strong>{acoesFinanceiras}</div>}

      {!historico && <div className="central-fases fila-pdv" role="group" aria-label="Filtros da fila">
        {!expedicao && base.length>0 && ["",...ativos].map(status => {
          const nome = status ? etapa({status}) : "";
          return <button type="button" key={status} aria-pressed={situacaoFiltro===nome}
            onClick={()=>{setSituacaoFiltro(nome);irParaPagina(0)}}>
            {nome || "Todos"} <b>{encontrados.filter(p=>!status||p.status===status).length}</b>
          </button>;
        })}
        {expedicao && base.length>0 && ["",...etapasDespacho].map(nome=><button key={nome} type="button" aria-pressed={situacaoFiltro===nome}
          onClick={()=>{setSituacaoFiltro(nome);irParaPagina(0)}}>{nome||"Todos"} <b>{encontrados.filter(p=>!nome||etapa(p)===nome).length}</b></button>)}
        {!expedicao&&base.length>0&&<button type="button" aria-pressed={demora} onClick={()=>{filtrarEspera(!demora);irParaPagina(0)}}>Espera ≥ {limite} min <b>{pendentes}</b></button>}
        {expedicao&&ultima&&!erroEntregadores&&<button type="button" onClick={()=>navegar("EQUIPE")}>Entregadores sem rota <b>{falha?"—":disponiveis}</b></button>}
        <small className="d190-time">{ultima?"Consulta às "+ultima.toLocaleTimeString("pt-BR"):"Consultando"} · Auto 30 s</small>
      </div>}
      {filtros&&!historico&&<div className="central-fases d190-tools">
        {expedicao&&<select aria-label="Filtrar entregador" value={responsavel} onChange={e=>{filtrarEquipe(e.target.value);irParaPagina(0)}}>
          <option value="">Todos os entregadores</option>
          {[...equipes].map(([id,nome])=><option key={id} value={id}>{nome} ({base.filter(p=>equipeId(p)===id).length})</option>)}
        </select>}
        <select aria-label="Filtrar pagamento" value={cobranca} onChange={e=>{filtrarCobranca(e.target.value);irParaPagina(0)}}>
          <option value="">Todos os pagamentos</option><option value="pendente">A receber</option>
          <option value="pago">Quitados</option><option value="revisar">Conferir pagamento</option>
        </select>
        {!expedicao && <select aria-label="Ordenar pedidos" value={ordem}
          onChange={e=>{setOrdem(e.target.value);irParaPagina(0)}}>
          <option value="recentes">Mais recentes</option>
          <option value="antigos">Maior espera</option>
          <option value="prioridade">Espera longa e prontos</option>
          <option value="prontos">Prontos primeiro</option>
        </select>}
      </div>}
      {falha&&<p className="dl-mensagem dl-erro" role="alert">Falha na atualização. Os dados podem estar desatualizados. Clique em Atualizar.</p>}
      {filtros&&!historico&&<div className="d189-resumo">
        <label><input type="checkbox" checked={demora} onChange={e=>{filtrarEspera(e.target.checked);irParaPagina(0)}}/>
          {expedicao?"Tempo na etapa":"Espera"} a partir de</label>
        <select aria-label="Limite de espera" value={limite} onChange={e=>{definirLimite(Number(e.target.value));irParaPagina(0)}}>
          {[15,30,45,60,90].map(n=><option key={n} value={n}>{n} min</option>)}
        </select>

      </div>}
      {historico && filtros && (
        <div className="dl-filtros">
          <PeriodosDelivery inicio={inicio} fim={fim} aplicar={(de,ate)=>{setInicio(de);setFim(ate);irParaPagina(0)}}/>
          <label>
            De{" "}
            <input
              type="date"
              value={inicio}
              max={fim || undefined}
              onChange={(e) => {
                setInicio(e.target.value);
                irParaPagina(0);
              }}
            />
          </label>
          <label>
            Até{" "}
            <input
              type="date"
              value={fim}
              min={inicio || undefined}
              onChange={(e) => {
                setFim(e.target.value);
                irParaPagina(0);
              }}
            />
          </label>
          <label>
            Situação{" "}
            <select
              value={situacaoFiltro}
              onChange={(e) => {
                setSituacaoFiltro(e.target.value);
                irParaPagina(0);
              }}
            >
              <option value="">Todas</option>
              {situacoes.map((situacao) => (
                <option key={situacao}>{situacao}</option>
              ))}
            </select>
          </label>
        </div>
      )}

      {historico&&intervaloInvalido&&<div role="alert" className="dl-erro">A data inicial precisa ser anterior ou igual à final.</div>}
      {historico&&exibidos.length>0&&!erro&&!carregando&&!intervaloInvalido&&<div className="d186-summary" role="status">
        {Array.from(contagens,([nome,n])=><span key={nome}>{({Entregue:"Entregues",Cancelado:"Cancelados",Estornado:"Estornados"})[nome]||nome} <b>{n}</b></span>)}
        <span>Valor dos pedidos entregues <b>{entregues.some(p=>p.total==null||!Number.isFinite(Number(p.total)))?"—":moeda.format(entregues.reduce((s,p)=>s+Math.round(Number(p.total)*100),0)/100)}</b></span>
      </div>}
      {erro && (
        <p className="dl-mensagem dl-erro" role="alert">
          {erro}
        </p>
      )}
      {aba === "EXPEDICAO" && erroEntregadores && (
        <p className="dl-mensagem dl-erro" role="alert">
          {erroEntregadores}
        </p>
      )}
      {aviso && (
        <p className="dl-mensagem" role="status">
          {aviso}
        </p>
      )}

      <div
        className="dl-lista-rolagem"
        ref={listaRef}
        role="region"
        aria-label="Resultados da consulta"
        tabIndex={0}
        aria-busy={carregando}
      >
        {carregando&&!exibidos.length&&<p className="dl-vazio">Consultando pedidos…</p>}
        {vazia&&<div className="d190-empty">
          <Icone size={30} strokeWidth={1.6}/>
          <strong>{filtrado?"Nenhum resultado para esses filtros":historico?"Histórico vazio":expedicao?"Nenhuma entrega em andamento":"Nenhum pedido ativo"}</strong>
          <span>{filtrado?"Ajuste a busca ou remova os filtros.":historico?"Os pedidos encerrados aparecem aqui.":expedicao?"Os pedidos quitados aparecem aqui para despacho.":"Salve um pedido de delivery para acompanhar o atendimento."}</span>
          <button disabled={bloqueado} onClick={()=>filtrado?limpar():navegar(expedicao||historico?"ABERTOS":"NOVO")}>
            {filtrado?"Limpar filtros":expedicao||historico?"Ver pedidos ativos":rotuloNovo}
          </button>
        </div>}
        {expedicao && exibidos.length>0 ? (
          <div className="dl-expedicao" data-unica={!!situacaoFiltro}>
            {etapasDespacho.filter(nome=>!situacaoFiltro||nome===situacaoFiltro).map((situacao) => {
              const grupo = exibidos.filter(
                (pedido) => etapa(pedido) === situacao,
              );
              return (
                <section
                  className="dl-etapa" data-rota={situacao==="Em rota"}
                  key={situacao}
                  aria-label={situacao}
                >
                  <h4>
                    {situacao} <span>{grupo.length}</span>
                  </h4>
                  <div
                    className="dl-etapa-pedidos"
                    role="region"
                    aria-label={`Pedidos em ${situacao.toLocaleLowerCase("pt-BR")}`}
                  >
                    {!grupo.length && !erro && (
                      <p className="dl-vazio">
                        {carregando
                          ? "Consultando…"
                          : "Nenhum pedido nesta etapa."}
                      </p>
                    )}
                    {grupo.map(renderizarPedido)}
                  </div>
                </section>
              );
            })}
          </div>
        ) : historico && exibidos.length ? (
          <HistoricoDelivery linhas={exibidos.slice(atual*porPagina,(atual+1)*porPagina)} etapa={etapa}
            catalogo={catalogo} formatarHorario={formatarHorario} moeda={moeda} equipe={equipePorId} indisponivel={indisponivel} visualizar={visualizarImpressao}/>
        ) : exibidos.length>0 && (
          <div className="central-ativos">
            <div className="central-cab"><span>Pedido</span><span>Cliente e endereço</span><span>Tempo</span><span>Etapa</span><span>Pagamento</span><span>Ações</span></div>
            {exibidos.slice(atual*porPagina,(atual+1)*porPagina).map(p=>
              <article key={p.id} className="central-linha" data-pronto={p.status==="PRONTO"}>
                <b>#{p.id}</b>
                <div><strong>{p.clienteNome||"Cliente sem nome"}</strong><small>{[telefoneBR(p.clienteTelefone),p.enderecoEntrega].filter(Boolean).join(" · ")}</small></div>
                <span data-alerta={espera(p)} title={formatarHorario(p.criadoEm)}>{duracao(p.criadoEm,agora)||"—"}</span>
                <span className="central-etapa" data-etapa={p.status}>{etapa(p)}</span>
                <div><b>{p.total==null?"—":moeda.format(Number(p.total))}</b><small className="d189-fin" data-pg={pagamento(p).id}>{pagamento(p).texto}</small></div>
                <div className="central-acoes">
                  <button type="button" disabled={indisponivel} onClick={()=>exibir({p})}>Itens</button>
                  {p.status==="ABERTO"&&<>
                    <button type="button" disabled={indisponivel} onClick={()=>aoEditar(p.id)}>Atender</button>
                    {Array.isArray(p.pagamentos)&&!p.pagamentos.length&&
                      <button type="button" disabled={indisponivel} title="Cancelar pedido" onClick={()=>exibir({p,cancelamento:true})}>Cancelar</button>}
                  </>}
                </div>
              </article>
            )}
          </div>
        )}
      </div>
      {!expedicao && exibidos.length>0 && (!historico||paginas>1) && (
        <footer className="dl-paginacao">
          <span>
            {!historico && <>Total dos pedidos {Number.isSafeInteger(totalFiltro)?moeda.format(totalFiltro/100):"—"}</>}{paginas>1&&<> {historico?"":" · "}Página {atual + 1} de {paginas}</>}
          </span>
          {paginas>1&&<><button
            type="button"
            disabled={atual === 0}
            onClick={() => irParaPagina(atual - 1)}
          >
            Anterior
          </button>
          <button
            type="button"
            disabled={atual + 1 >= paginas}
            onClick={() => irParaPagina(atual + 1)}
          >
            Próxima
          </button></>}
        </footer>
      )}
      {janela&&<JanelaDelivery {...janela} equipe={equipePorId} hora={formatarHorario} catalogo={catalogo}
        fechar={()=>exibir(null)} documentos={()=>{exibir(null);visualizarImpressao(janela.p,"COZINHA")}}
        confirmar={motivo=>{
          const id=janela.p.id;
          exibir(null);
          executar(()=>aoCancelar(id,motivo),"Pedido #"+id+" cancelado.");
        }}/>}
      {impressao && (
        <DeliveryImpressao {...impressao} aoFechar={() => setImpressao(null)} />
      )}
    </section>
  );
}
