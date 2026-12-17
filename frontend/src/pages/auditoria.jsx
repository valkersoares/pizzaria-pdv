import ConferenciaTurno from "./ConferenciaTurno";
import { useEffect, useState, useRef } from "react";
import { SlidersHorizontal, ArrowUp, Printer, Download, History, RefreshCw, Search, ChevronLeft, ChevronRight } from "lucide-react";
import { consultarHistorico } from "../services/auditoriaService";
import "./auditoria.css";
import { exportar } from "./auditoriaExportar";
const pessoa=(nome,id)=>(nome||"Usuário")+" #"+id;

const eventos = ["ABERTURA","FECHAMENTO","SANGRIA","SUPRIMENTO","DESCONTO","REDUCAO_DESCONTO","ESTORNO_TOTAL","ESTORNO_PARCIAL","ESTORNO_LEGADO","SALDO_ANTERIOR"];
const rotulos = {
  DESCONTO:"Desconto concedido", REDUCAO_DESCONTO:"Redução de desconto",
  ESTORNO_LEGADO:"Estorno sem classificação", SALDO_ANTERIOR:"Saldo de desconto anterior",
  DEBITO:"Débito", CREDITO:"Crédito", PIX:"Pix",
  AUTORIZACAO:"Exige autorização", NAO_UTILIZADA:"Não utilizada", APLICAR_DESCONTO:"Aplicar desconto",
  ALTERAR_PRECO:"Alterar preço", ACOMPANHAR_PRODUCAO:"Acompanhar produção", BALCAO:"Balcão",
  SUPRIMENTO:"Suprimento", ADMIN:"Administrador", SEM_PAGAMENTO:"Sem pagamento"
};
function texto(v) {
  if (!v) return "—";
  return rotulos[v] || v[0] + v.slice(1).toLowerCase().replaceAll("_"," ");
}
function data(v) {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString("pt-BR", /Z$|[+-]\d\d:\d\d$/.test(v)?{timeZone:"America/Sao_Paulo"}:{});
}
const moeda = v => v == null ? "—" : Number(v).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const abas = {
  financeiro: {
    titulo:"Financeiro",
    colunas:["Data e hora","Operação","Referência","Operador","Valor","Descrição"],
    linha:r=>[data(r.criadoEm),texto(r.operacao),
      r.pedidoId?"Pedido #"+r.pedidoId:r.turnoId?"Turno #"+r.turnoId:"—",
      r.usuarioId?pessoa(r.operador,r.usuarioId):"Não registrado",moeda(r.valor),r.descricao||"—"],
    detalhes:r=>[["Registro",r.ordem],["Turno",r.turnoId?"#"+r.turnoId:"—"],
      ["Pagamento original",r.pagamentoId?"#"+r.pagamentoId:"—"],["Forma",texto(r.forma)],
      ["Desconto antes",moeda(r.anterior)],["Desconto depois",moeda(r.atual)]]
  },
  cancelamentos: {
    titulo:"Cancelamentos",
    colunas:["Data e hora","Pedido","Operador","Motivo","Valor do pedido"],
    linha:r=>[data(r.canceladoEm),"#"+r.pedidoId+" · "+texto(r.modalidade),r.operador,r.motivo,moeda(r.valorPedido)],
    detalhes:r=>[["ID do operador","#"+r.usuarioId],["Recebido",moeda(r.valorRecebido)],["Estornado",moeda(r.valorEstornado)],["Situação financeira",texto(r.situacaoFinanceira)],["Reservas liberadas",r.reservasLiberadas?"Sim":"Não"]]
  },
  permissoes: {
    titulo:"Permissões",
    colunas:["Data e hora","Alterado por","Perfil","Operação","Antes","Depois"],
    linha:r=>[data(r.criadoEm),pessoa(r.operador,r.usuarioId),texto(r.perfil),texto(r.operacao),texto(r.nivelAnterior),texto(r.nivelNovo)]
  },
  autorizacoes: {
    titulo:"Autorizações gerenciais",
    colunas:["Data e hora","Operação","Solicitante","Autorizador","Motivo","Situação"],
    linha:r=>[data(r.criadoEm),texto(r.operacao),pessoa(r.solicitante,r.solicitanteId),pessoa(r.autorizador,r.autorizadorId),r.motivo,texto(r.situacao)],
    detalhes:r=>[["Expiração",data(r.expiraEm)],["Utilização",data(r.utilizadoEm)]]
  }
};
const operacoes="REGISTRAR_PEDIDO RECEBER_PAGAMENTO CANCELAR_PEDIDO ESTORNAR_PAGAMENTO APLICAR_DESCONTO ALTERAR_PRECO ABRIR_CAIXA FECHAR_CAIXA SANGRIA SUPRIMENTO REIMPRIMIR ACOMPANHAR_PRODUCAO".split(" ");
const canais=["BALCAO","MESA","DELIVERY","RETIRADA"];
function Tabela({aba,registros}){
  const [aberto,abrir]=useState(null);
  const [turno,verTurno]=useState(null);
  return <><table aria-label={aba.titulo}><thead><tr>{aba.colunas.map(c=><th key={c}>{c}</th>)}{aba.detalhes&&<th>Consulta</th>}</tr></thead>
    {registros.map((r,i)=><tbody key={i}><tr>
      {aba.linha(r).map((v,j)=>{
        const chave=aba.colunas[j];
        const nivel=aba===abas.financeiro&&j===1?r.operacao:chave==="Situação"?r.situacao:chave==="Depois"?r.nivelNovo:null;
        if(aba===abas.financeiro && j===5 && r.operacao==="FECHAMENTO" && r.turnoId){
          const status=v.match(/ \| Situacao: (CONFERE|SOBRA|FALTA)/)?.[1];
          return <td key={j} data-label={chave}>{[v.split(" | Esperado: ")[0],texto(status)].filter(x=>x&&x!=="—").join(" · ")}</td>;
        }
        return <td key={j} data-label={chave}>{nivel?<span className="aud-nivel" data-nivel={nivel}>{v}</span>:v}</td>;
      })}
      {aba.detalhes&&<td>{aba===abas.financeiro && r.turnoId && ["ABERTURA","FECHAMENTO"].includes(r.operacao)
        ? <button onClick={()=>verTurno(r.turnoId)}>Conferir turno</button>
        : <button aria-expanded={aberto===i} onClick={()=>abrir(aberto===i?null:i)}>{aberto===i?"Recolher":"Detalhes"}</button>}</td>}
    </tr>{aberto===i&&<tr><td colSpan={aba.colunas.length+1}><dl>{aba.detalhes(r).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></td></tr>}</tbody>)}
  </table>{turno&&<ConferenciaTurno id={turno} fechar={()=>verTurno(null)}/>}</>;
}
export default function Auditoria(){
  const [q,setQ]=useState({tipo:new URLSearchParams(window.location.search).get("aba")==="permissoes"?"permissoes":"financeiro",pagina:0,tamanho:30,filtros:{}});
  const {tipo,pagina,tamanho,filtros}=q;
  const aba=abas[tipo], cancel=tipo==="cancelamentos";
  const [dados,salvar]=useState(null),[erro,falhar]=useState("");
  const [editando,editar]=useState(false),[progresso,marcar]=useState(null);
  const ocupado=progresso!==null;
  const tarefa=useRef(null),form=useRef(null);
  const topo=useRef(null);
  const [mostrar,exibir]=useState(()=>!window.matchMedia("(max-width: 620px)").matches);
  const quantidade=Object.keys(filtros).length;
  function voltar(){
    topo.current?.focus({preventScroll:true});
    topo.current?.scrollIntoView({block:"start"});
  }
  function mudar(campos){
    if(campos.pagina!==undefined && topo.current?.getBoundingClientRect().top<0) voltar();
    salvar(null); falhar(""); editar(false);
    setQ(s=>({...s,...campos}));
  }
  useEffect(()=>{
    const ctrl=new AbortController();
    consultarHistorico(q.tipo,q.pagina,q.tamanho,ctrl.signal,q.filtros).then(d=>{
      if(!ctrl.signal.aborted) salvar(d);
    }).catch(e=>{
      if(!ctrl.signal.aborted) falhar(e.response?.status===403?"Acesso restrito ao administrador.":"Falha na consulta. Tente atualizar o histórico.");
    });
    return ()=>{ctrl.abort();tarefa.current?.abort();};
  },[q]);
  async function gerar(formato){
    const ctrl=new AbortController();
    tarefa.current=ctrl;
    marcar(0); falhar("");
    try{await exportar(formato,tipo,aba,filtros,dados.total,ctrl.signal,marcar);}
    catch(e){if(!ctrl.signal.aborted) falhar(e.message?.startsWith("O histórico")?e.message:"Não foi possível gerar o relatório. Tente novamente.");}
    finally{marcar(null);}
  }
  function aplicar(e){
    e.preventDefault();
    const novos=Object.fromEntries([...new FormData(form.current)].filter(([,v])=>v.trim()));
    mudar({pagina:0,filtros:novos});
  }
  const desativado=ocupado||editando||!dados?.total;
  return <section className="aud-pdv" ref={topo} tabIndex={-1}>
    <div className="aud-bar aud-topo"><h1><History size={19}/>Auditoria</h1>
    <nav aria-label="Históricos">{Object.entries(abas).map(([id,a])=><button key={id} disabled={ocupado} aria-pressed={tipo===id} onClick={()=>{if(id!==tipo)mudar({tipo:id,pagina:0,filtros:{}});}}>{a.titulo}</button>)}</nav>

      <div><button aria-controls="aud-campos" aria-expanded={mostrar} onClick={()=>exibir(!mostrar)}><SlidersHorizontal size={15}/>Filtros{editando?" *":quantidade?" ("+quantidade+")":""}</button>
      <button disabled={desativado} onClick={()=>gerar("print")}><Printer size={16}/>Imprimir</button>
      <button disabled={desativado} onClick={()=>gerar("csv")}><Download size={16}/>Exportar CSV</button>
      <button disabled={ocupado} onClick={()=>{if(!form.current.checkValidity()){exibir(true);requestAnimationFrame(()=>form.current.reportValidity());}else form.current.requestSubmit();}}><RefreshCw size={16}/>Atualizar</button></div>
    </div>

    <form hidden={!mostrar} id="aud-campos" ref={form} key={tipo} className="aud-filtros" onChange={()=>editar(true)} onSubmit={aplicar}>
      <label>Busca no histórico<input type="search" name="busca" placeholder={tipo==="financeiro"?"Pedido, turno ou descrição":cancel?"Pedido ou motivo":"Operação ou histórico"} maxLength={200}/></label>
      <label>De<input type="date" name="inicio" onChange={e=>{form.current.elements.fim.min=e.target.value;}}/></label>
      <label>Até<input type="date" name="fim"/></label>
      <label>{tipo==="autorizacoes"?"Solicitante ou autorizador":"Operador"}<input name="operador" placeholder="Nome ou #ID" maxLength={200}/></label>
      <label>{cancel?"Modalidade":"Operação"}<select name="operacao"><option value="">Todas</option>{(tipo==="financeiro"?eventos:cancel?canais:operacoes).map(op=><option key={op} value={op}>{texto(op)}</option>)}</select></label>
      <button disabled={ocupado} type="button" onClick={()=>{form.current.reset();form.current.elements.fim.min="";mudar({pagina:0,filtros:{}});}}>Limpar</button>
      <button disabled={ocupado} type="submit"><Search size={15}/>Filtrar</button>
    </form>
    <div className="aud-resumo" aria-live="polite">
      {erro?<span role="alert">{erro}</span>:ocupado?<><span>Preparando {progresso} de {dados.total}</span><button onClick={()=>tarefa.current.abort()}>Cancelar</button></>:editando?<span>Filtros alterados. Clique em Atualizar para aplicar.</span>:dados?<><span>Registros <b>{dados.total}</b></span>
      {dados.financeiro&&<>
        <span>Suprimentos <b>{moeda(dados.financeiro.suprimentos)}</b></span>
        <span>Sangrias <b>{moeda(dados.financeiro.sangrias)}</b></span>
        <span>Descontos concedidos <b>{moeda(dados.financeiro.descontos)}</b></span>
        <span>Reduções <b>{moeda(dados.financeiro.reducoes)}</b></span>
        <span>Estornos <b>{moeda(dados.valorEstornado)}</b></span>
      </>}
      {cancel&&<><span>Pedidos cancelados <b>{moeda(dados.valorCancelado)}</b></span><span>Valor estornado <b>{moeda(dados.valorEstornado)}</b></span></>}</>:<span>Consultando histórico…</span>}
    </div>
    <div className="aud-list">{dados&&(dados.registros.length?<Tabela aba={aba} registros={dados.registros}/>:<p role="status">Nenhum registro encontrado.</p>)}</div>
    <div className="aud-bar">
      <label>Por página<select disabled={ocupado||editando} value={tamanho} onChange={e=>mudar({tamanho:Number(e.target.value),pagina:0})}>{[15,30,50,100].map(n=><option key={n}>{n}</option>)}</select></label>
      <button onClick={voltar}><ArrowUp size={15}/>Voltar ao topo</button>
      <div><button aria-label="Página anterior" disabled={!pagina||ocupado||editando} onClick={()=>mudar({pagina:pagina-1})}><ChevronLeft size={17}/></button>
      Página {pagina+1}{dados?" de "+Math.max(1,Math.ceil(dados.total/tamanho)):""}<button aria-label="Próxima página" disabled={!dados?.temProxima||ocupado||editando} onClick={()=>mudar({pagina:pagina+1})}><ChevronRight size={17}/></button></div>
    </div>
  </section>;
}
