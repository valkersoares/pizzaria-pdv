import {useEffect, useRef, useState} from "react";
import {createPortal} from "react-dom";
import {Printer, X} from "lucide-react";
import {consultarTurno} from "../services/auditoriaService";
import "./conferenciaTurno.css";

const rotulos = {DINHEIRO:"Dinheiro", PIX:"Pix", DEBITO:"Débito", CREDITO:"Crédito",
  VOUCHER:"Voucher", TOTAL:"Total", OUTRO:"Outros", ABERTO:"Em aberto",
  SEM_FECHAMENTO:"Sem fechamento", SOBRA:"Sobra", FALTA:"Falta", CONFERE:"Confere"};
const brl = new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});
const moeda = v => v == null ? "—" : brl.format(v);
const data = v => new Date(v).toLocaleString("pt-BR");

function Relatorio({dados:d}) {
  const t = d.turno;
  const gaveta = [
    ["Saldo inicial",t.inicial],["Dinheiro líquido",d.dinheiro],
    ["Suprimentos",d.suprimentos],["Sangrias",-d.sangrias || 0],
    ["Saldo esperado",d.esperado],["Saldo informado",t.informado],
    ["Diferença",d.diferenca]
  ];
  return <>
    <div className="ct-periodo">
      <div><small>Abertura</small><strong>{data(t.inicio)}</strong>{t.abriu}</div>
      <div><small>Fechamento</small><strong>{t.fim ? data(t.fim) : rotulos[d.situacao]}</strong>{t.fim && t.fechou}</div>
      <div><small>Conferência</small><strong data-resultado={d.situacao}>{rotulos[d.situacao]}</strong>
        {d.diferenca!=null && moeda(Math.abs(d.diferenca))}</div>
    </div>
    <div className="ct-grade">
      <section>
        <h3>Recebimentos por forma de pagamento</h3>
        <div className="ct-rolar"><table>
          <thead><tr><th>Forma</th><th>Bruto</th><th>Estornos</th><th>Líquido</th></tr></thead>
          <tbody>{[...d.formas,d.total].map(f=><tr key={f.nome}>
            <th scope="row">{rotulos[f.nome]||f.nome}</th><td>{moeda(f.bruto)}</td>
            <td>{moeda(f.estornos)}</td><td>{moeda(f.liquido)}</td>
          </tr>)}</tbody>
        </table></div>
        <p>Dos recebimentos, apenas o dinheiro líquido entra na gaveta.</p>
      </section>
      <section><h3>Dinheiro na gaveta</h3>
        {gaveta.map(([nome,valor])=><div className="ct-valor" key={nome}><span>{nome}</span><b>{moeda(valor)}</b></div>)}
      </section>
    </div>
    {t.observacao && <details><summary>Registro original do fechamento</summary><p>{t.observacao}</p></details>}
  </>;
}

export default function ConferenciaTurno({id,fechar}) {
  const modal=useRef(null);
  const [dados,salvar]=useState(null);
  const [erro,falhar]=useState(false);
  const [tentativa,repetir]=useState(0);
  useEffect(()=>{
    const el=modal.current;
    el.showModal();
    return ()=>el.close();
  },[]);
  useEffect(()=>{
    const ac=new AbortController();
    falhar(false);
    consultarTurno(id,ac.signal).then(d=>{if(!ac.signal.aborted) salvar(d);})
      .catch(()=>{if(!ac.signal.aborted) falhar(true);});
    return ()=>ac.abort();
  },[id,tentativa]);
  return createPortal(<dialog className="ct171" ref={modal} aria-labelledby="ct-titulo" onCancel={fechar}>
    <div className="ct-topo"><h2 id="ct-titulo">Conferência de caixa · Turno #{id}</h2>
      <button aria-label="Fechar" onClick={fechar}><X size={18}/></button></div>
    <div className="ct-conteudo">{dados ? <Relatorio dados={dados}/> : erro ?
      <div role="alert">Não foi possível consultar este turno. <button onClick={()=>repetir(n=>n+1)}>Tentar novamente</button></div>
      : <p role="status">Consultando turno…</p>}</div>
    <div className="ct-rodape"><button onClick={fechar}>Voltar</button>
      <button disabled={!dados} onClick={()=>window.print()}><Printer size={17}/> Imprimir conferência</button></div>
  </dialog>,document.body);
}
