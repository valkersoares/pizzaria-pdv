import {duracao} from "../../utils/delivery189";
import {useEffect,useRef,useState} from "react";
import {X,Printer} from "lucide-react";
import {financeiro,telefoneBR,dinheiro,reais,lerHistoricoPedido} from "../../utils/delivery187";

const formas={PIX:"Pix",DINHEIRO:"Dinheiro",CREDITO:"Crédito",DEBITO:"Débito",VOUCHER:"Voucher"};
const nome=(lista,id,prefixo)=>lista?.find(x=>Number(x.id)===Number(id))?.nome||prefixo+" #"+id;

export function ConferenciaDelivery({p,catalogo,equipe,hora}){
  const f=financeiro(p);
  const {observacao,eventos}=lerHistoricoPedido(p);
  const responsavel=equipe.get(String(p.entregadorId))||(p.entregadorId?"Entregador #"+p.entregadorId:p.despachadoEm?"Equipe própria":"—");
  const linhas=[["Subtotal bruto",dinheiro(p.subtotalBruto)],["Descontos",dinheiro(p.descontoTotal)],
    ["Entrega",dinheiro(p.taxaEntrega)],[p.status==="CANCELADO"?"Valor original":"Total do pedido",dinheiro(p.total)],
    ["Recebido",reais(f.bruto)],["Estornado",reais(f.devolvido)],["Líquido",reais(f.liquido)]];
  if(f.pendente>0)linhas.push(["A receber",reais(f.pendente)]);
  return <div className="d187-review">
    <section><h4>Itens do pedido</h4>
      {!p.itens?.length&&<p>Itens não informados.</p>}
      {p.itens?.map((it,i)=><div key={it.id??i} className="d187-entry">
        <div><strong>{it.quantidade} × {nome(catalogo.produtos,it.produtoId,"Produto")}</strong><b>{dinheiro(it.total)}</b></div>
        <small>{[it.tamanhoId&&nome(catalogo.tamanhos,it.tamanhoId,"Tamanho"),...(it.adicionais||[]).map(a=>
          (a.quantidade>1?a.quantidade+" × ":"")+nome(catalogo.adicionais,a.adicionalId,"Adicional")),it.observacao].filter(Boolean).join(" · ")}</small>
      </div>)}
      {observacao&&<p><strong>Observação</strong><br/>{observacao}</p>}
      {eventos.map((ev,i)=><div className="d187-event" key={i}>
        <strong>{ev.titulo}</strong>
        <time dateTime={ev.data}>{hora(ev.data)}</time>
        <p>{ev.encerramento&&<b>Motivo </b>}{ev.detalhes}</p>
      </div>)}
      <h4>Pagamentos</h4>
      <b data-alerta={f.conferir}>{f.situacao}</b>
      {p.pagamentos?.filter(Boolean).map((r,i)=><div key={r.id??i} className="d187-entry">
        <div><span>{Number(r.valor)<0?"Estorno · ":""}{formas[r.forma]||r.forma||"Forma não informada"}</span><b>{dinheiro(r.valor)}</b></div>
        <small>{[hora(r.pagoEm),r.troco>0&&"Troco "+dinheiro(r.troco),!eventos.some(ev=>ev.titulo==="Estorno registrado"&&ev.detalhes===r.motivoEstorno)&&r.motivoEstorno].filter(Boolean).join(" · ")}</small>
      </div>)}
    </section>
    <section><h4>Resumo financeiro</h4>
      {linhas.map(([k,v])=><div key={k} className="d187-value"><span>{k}</span><b>{v}</b></div>)}
    </section>
    <section><h4>Entrega</h4>
      <strong>{p.clienteNome||"Cliente sem nome"}</strong>
      <p>{telefoneBR(p.clienteTelefone)||"Telefone não informado"}<br/>{p.enderecoEntrega}</p>
      {[["Entregador",responsavel],["Criação",hora(p.criadoEm)],["Finalização",hora(p.finalizadoEm)],
        ...(p.aguardandoEnvioDesde?[["Aguardando despacho",hora(p.aguardandoEnvioDesde)]]:[]),
        ["Despacho",hora(p.despachadoEm)],["Entrega",hora(p.entregueEm)],
        ...[["Espera pelo despacho",duracao(p.aguardandoEnvioDesde,p.despachadoEm)],
            ["Tempo em rota",duracao(p.despachadoEm,p.entregueEm)],
            ["Tempo total",duracao(p.criadoEm,p.entregueEm)]].filter(([,tempo])=>tempo)].filter(([k,v])=>p.status!=="CANCELADO"||v!=="—").map(([k,v])=>
          <div key={k} className="d187-value"><span>{k}</span><b>{v}</b></div>)}
    </section>
  </div>
}

export function JanelaDelivery({p,cancelamento,fechar,confirmar,documentos,...props}){
  const ref=useRef(null);
  const [motivo,escrever]=useState("");
  useEffect(()=>{const el=ref.current;el.showModal();return ()=>el.close()},[]);
  return <dialog className="d187-dialog" ref={ref} aria-labelledby="d187-title" onCancel={e=>{e.preventDefault();fechar()}}>
    <header><strong id="d187-title">{cancelamento?"Cancelar pedido":"Pedido"} #{p.id}</strong>
      <button type="button" aria-label="Fechar" onClick={fechar}><X size={18}/></button></header>
    {cancelamento?<div className="d187-reason">
      <p>{p.clienteNome||"Cliente sem nome"} · {dinheiro(p.total)}</p>
      <label>Motivo do cancelamento<textarea value={motivo} onChange={e=>escrever(e.target.value)} maxLength={500} rows={3} required/></label>
      <small>{motivo.length} de 500 caracteres</small>
    </div>:<ConferenciaDelivery {...props} p={p}/>}
    <footer><button type="button" onClick={fechar}>Voltar</button>
      {cancelamento?<button type="button" className="d187-primary" disabled={!motivo.trim()} onClick={()=>confirmar(motivo.trim())}>Confirmar cancelamento</button>:
      <button type="button" onClick={documentos}><Printer size={15}/> Documentos</button>}
    </footer>
  </dialog>
}
