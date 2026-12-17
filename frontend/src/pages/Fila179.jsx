import {useState} from "react";
import {estados,setores,titulo,data,vazio} from "../services/impressao179";

export default function Fila179({fila,ocupado,acao,ver}){
  const {d,consulta:q,consultar,auto,automatico,erro,hora,carregando}=fila;
  const [f,definir]=useState(q);
  const aplicar=campos=>{const n={...f,pagina:0,...campos};definir(n);consultar(n);};
  const colunas=["Documento","Pedido","Setor","Situação","Destino","Criado em","Ações"];
  return <>
    <div className="i-estados" aria-label="Totais da empresa">
      {Object.entries({"":"Todos",...estados}).map(([s,n])=><button key={s} disabled={ocupado} aria-pressed={q.status===s}
        onClick={()=>{definir({...q,status:s,pagina:0});consultar({...q,status:s,pagina:0});}}>
        {n}<b data-estado={s}>{d?.resumo[s.toLowerCase()||"total"]??"—"}</b></button>)}
    </div>
    <section>
      <form className="i-filtros" onSubmit={e=>{e.preventDefault();aplicar({});}}>
        <label>Setor<select value={f.setor} onChange={e=>definir({...f,setor:e.target.value})}>
          <option value="">Todos os setores</option>{Object.entries(setores).map(([s,n])=><option key={s} value={s}>{n}</option>)}
        </select></label>
        {["pedido","documento"].map(k=><label key={k}>{k==="pedido"?"Pedido":"Documento"}<input placeholder="Número" inputMode="numeric" pattern="[1-9][0-9]*" maxLength={18} value={f[k]} onChange={e=>definir({...f,[k]:e.target.value})}/></label>)}
        <button type="button" onClick={()=>aplicar(vazio)} disabled={ocupado}>Limpar</button>
        <button className="i-prim" disabled={ocupado}>Filtrar</button>
        <label className="i-check"><input type="checkbox" checked={auto} onChange={e=>automatico(e.target.checked)}/>Atualizar a cada 15 s</label>
      </form>
      <div className="i-info"><span>{d?d.totalElements+(d.totalElements===1?" resultado":" resultados")+" · Os totais acima incluem todos os setores e pedidos.":""}</span>
        <span role="status">{carregando?"Consultando…":hora?"Consulta às "+hora:""}</span></div>
      {erro&&<p role="alert">{erro}</p>}
      {d&&!d.processamentoHabilitado&&<p role="alert">Processamento automático desativado no servidor. Confira impressao.fila.habilitada antes de enviar.</p>}
      {d&&<><table><thead><tr>{colunas.map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>
        {d.content.map(i=><tr key={i.id}>{[
          <><b>#{i.id}</b><small>{i.tipoDocumento?.replaceAll("_"," ")}</small>{i.impressaoOrigemId&&<small>Via de #{i.impressaoOrigemId}</small>}</>,
          i.pedidoId?"#"+i.pedidoId:"—",setores[i.setor]||i.setor,
          <><b data-estado={i.status}>{titulo(i)}</b>{i.ultimoErro&&<small>{i.ultimoErro}</small>}</>,
          i.impressoraDestino||"—",data(i.criadoEm),
          <div className="i-botoes">
            <button disabled={ocupado} onClick={()=>ver(i.id)}>Ver</button>
            {Object.entries({ENVIADO:["reimprimir","Reimprimir"],INCERTO:["recuperar","Recuperar"],FALHA:["tentar-novamente","Tentar novamente"]}).map(([s,[op,t]])=>i.status===s&&<button key={s} disabled={ocupado||carregando} onClick={()=>acao(i,op)}>{t}</button>)}
            {["PENDENTE","FALHA"].includes(i.status)&&<button disabled={ocupado||carregando} onClick={()=>acao(i,"cancelar")}>Cancelar</button>}
          </div>
        ].map((v,j)=><td key={j} data-label={colunas[j]}>{v}</td>)}</tr>)}
      </tbody></table>
      {!d.content.length&&<p>Nenhum documento encontrado.</p>}
      <footer><small>Enviado indica aceite pelo destino. Confira a saída física antes de repetir.</small>
        <button disabled={ocupado||q.pagina===0} onClick={()=>consultar({...q,pagina:q.pagina-1})}>Anterior</button>
        Página {q.pagina+1} de {Math.max(1,d.totalPages)}
        <button disabled={ocupado||q.pagina+1>=d.totalPages} onClick={()=>consultar({...q,pagina:q.pagina+1})}>Próxima</button>
      </footer></>}
    </section>
  </>;
}
