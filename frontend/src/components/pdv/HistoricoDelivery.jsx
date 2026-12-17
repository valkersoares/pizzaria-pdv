import {ConferenciaDelivery} from "./ConferenciaDelivery";
import {financeiro} from "../../utils/delivery187";
import {Fragment,useState} from "react";
import {ChevronDown,ChevronUp} from "lucide-react";

export function diaLocal(valor){
  const d=new Date(valor||"");
  if(!Number.isFinite(d.getTime()))return "";
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
}
function periodo(n){
  const hoje=new Date(),inicio=new Date(hoje);
  inicio.setDate(hoje.getDate()-n+1);
  return [diaLocal(inicio),diaLocal(hoje)];
}
export function PeriodosDelivery({inicio,fim,aplicar}){
  return <div className="d186-periodos" role="group" aria-label="Período de criação">
    {[1,7,30].map(n=>{
      const [de,ate]=periodo(n);
      return <button type="button" key={n} aria-pressed={inicio===de&&fim===ate}
        onClick={()=>aplicar(...periodo(n))}>{n===1?"Hoje":n+" dias"}</button>;
    })}
  </div>;
}
export default function HistoricoDelivery({catalogo,linhas,etapa,formatarHorario,moeda,equipe,indisponivel,visualizar}){
  const [aberto,abrir]=useState(null);
  return <table className="dl-historico d186-table" aria-label="Histórico de pedidos">
    <thead><tr>{["Pedido","Cliente e endereço","Criado em","Situação","Valor do pedido","Ações"].map(t=><th scope="col" key={t}>{t}</th>)}</tr></thead>
    <tbody>{linhas.map(p=>{
      const expandido=aberto===p.id;
      const cancelado=p.status==="CANCELADO";
      const f=financeiro(p);
      const valor=p.total!=null&&Number.isFinite(Number(p.total))?moeda.format(Number(p.total)):"—";
      return <Fragment key={p.id}>
        <tr className="d186-row" data-expandido={expandido}>
          <th scope="row"><button type="button" aria-expanded={expandido} aria-label={"Detalhes do pedido "+p.id}
            onClick={()=>abrir(expandido?null:p.id)}>{expandido?<ChevronUp size={15}/>:<ChevronDown size={15}/>}#{p.id}</button></th>
          <td><strong>{p.clienteNome||"Cliente sem nome"}</strong><small>{p.enderecoEntrega}</small></td>
          <td>{formatarHorario(p.criadoEm)}</td>
          <td><span className="dl-situacao" data-status={cancelado?"cancelado":p.entregueEm?"entregue":"pago"}>{etapa(p)}</span>
            {f.conferir&&!cancelado&&<small>Conferir pagamentos</small>}
            {!cancelado&&f.devolvido>0&&<small>Com estorno</small>}</td>
          <td><b>{valor}</b></td>
          <td><div className="dl-pedido-acoes">
            <button type="button" disabled={indisponivel} aria-label={"Documentos do pedido "+p.id}
              onClick={()=>visualizar(p,cancelado?(f.devolvido?"ESTORNO":"COZINHA"):"CUPOM")}>Documentos</button>
          </div></td>
        </tr>
        {expandido&&<tr className="d186-extra"><td colSpan={6}>
          <ConferenciaDelivery p={p} catalogo={catalogo} equipe={equipe} hora={formatarHorario}/>
        </td></tr>}
      </Fragment>
    })}</tbody>
  </table>
}
