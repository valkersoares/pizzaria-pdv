import { useEffect, useRef, useState } from "react";
import { X, Check, Plus, Minus, Pizza, Search, ReceiptText } from "lucide-react";
import { createPortal } from "react-dom";
import "../../styles/configurador-produto.css";

const moeda = v => Number(v).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const borda = a => String(a.tipo || "").toUpperCase() === "BORDA";
const normalizar = texto => texto.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const mesmo = (a,b) => Number(a.id) === Number(b.id);

export default function ConfiguradorProduto({
  dados, tamanhos, adicionais, aoAlterar, aoFechar, aoConfirmar, modo, ocupado, disponivel, erro
}) {
  const painel = useRef(null);
  const [quantidade, ajustar] = useState(1);
  const [busca, buscar] = useState("");
  useEffect(()=>{
    const dialog = painel.current;
    const anterior = document.activeElement;
    dialog.showModal();
    return ()=>{ dialog.close(); anterior?.focus?.(); };
  },[]);
  const { produto, tamanhoId, escolhidos, observacao } = dados;
  const tamanho = tamanhos.find(t=>Number(t.id)===Number(tamanhoId));
  const precoBase = t => Number(produto.preco || 0)*Number(t?.multiplicador ?? 1);
  const extras = escolhidos.reduce((s,a)=>s+Number(a.preco || 0),0);
  const centavos = Math.round((precoBase(tamanho)+extras+Number.EPSILON)*100);
  const total = centavos*quantidade;
  const limite = Math.max(0,disponivel ?? Infinity);
  const invalido = ocupado || quantidade>limite || !Number.isSafeInteger(total) || total<0 ||
    total>9999999999 || (!!tamanhoId && !tamanho);
  const encontrados = adicionais.filter(a=>normalizar(a.nome || "").includes(normalizar(busca)));
  const grupos = [
    ["Bordas",encontrados.filter(borda)],
    ["Complementos",encontrados.filter(a=>!borda(a))]
  ];
  function alterar(campos){ aoAlterar(v=>({...v,...campos})); }
  function alternar(a){
    alterar({escolhidos:escolhidos.some(e=>mesmo(e,a))
      ? escolhidos.filter(e=>!mesmo(e,a)) : [...escolhidos,a]});
  }
  function confirmar(){ if(!invalido) aoConfirmar(tamanho || null, quantidade); }
  return createPortal(
    <dialog className="cp-dialog" ref={painel} aria-label="Configurar produto"
      onCancel={e=>{e.preventDefault();if(!ocupado)aoFechar();}}
      >
      <header className="cp-head">
        <Pizza size={23}/><h2>{produto.nome}</h2>
        <span>{modo==="MESA"?"Mesa":modo==="DELIVERY"?"Delivery":"Balcão"}</span>
        <button aria-label="Fechar" disabled={ocupado} onClick={aoFechar}><X size={19}/></button>
      </header>
      <div className="cp-body">
        <div className="cp-options">
          {!!tamanhoId && <section>
            <h3>Tamanho</h3>
            <div className="cp-sizes">
              {tamanhos.map(t=><button key={t.id} aria-pressed={Number(t.id)===Number(tamanhoId)}
                onClick={()=>alterar({tamanhoId:t.id})}>
                <strong>{t.nome}</strong><span>{moeda(precoBase(t))}</span>
              </button>)}
            </div>
          </section>}
          {!!adicionais.length && <section>
            <div className="cp-search">
              <h3>Adicionais</h3>
              <label><Search size={15}/><input type="search" placeholder="Buscar adicional" aria-label="Buscar adicional"
                value={busca} onChange={e=>buscar(e.target.value)}/></label>
            </div>
            {grupos.map(([nome,lista])=>lista.length>0 && <div key={nome}>
              <h4>{nome}</h4>
              <div className="cp-items">
                {lista.map(a=>{
                  const ativo=escolhidos.some(e=>mesmo(e,a));
                  return <button key={a.id} aria-pressed={ativo} onClick={()=>alternar(a)}>
                    {ativo?<Check size={16}/>:<Plus size={16}/>}
                    <strong>{a.nome}</strong><span>+ {moeda(a.preco || 0)}</span>
                  </button>;
                })}
              </div>
            </div>)}
            {!encontrados.length && <button className="cp-link" onClick={()=>buscar("")}>Nenhum resultado · Limpar busca</button>}
          </section>}
          <section>
            <h3>Observações para a cozinha <small>{observacao.length}/250</small></h3>
            <textarea aria-label="Observações do produto" maxLength={250} rows={2}
              value={observacao} onChange={e=>alterar({observacao:e.target.value})} placeholder="Ex.: sem cebola"/>
          </section>
        </div>
        <aside className="cp-review">
          <h3><ReceiptText size={18}/>Resumo por unidade</h3>
          <div className="cp-line"><strong>{tamanho?.nome || produto.nome}</strong><b>{moeda(precoBase(tamanho))}</b></div>
          {escolhidos.map(a=><div key={a.id} className="cp-line">
            <span>{a.nome}</span><b>{moeda(a.preco || 0)}</b>
            <button aria-label={"Remover "+a.nome} onClick={()=>{alternar(a);painel.current.querySelector(".cp-confirm")?.focus({preventScroll:true});}}><X size={15}/></button>
          </div>)}
          {escolhidos.length>0 && <button className="cp-link" onClick={()=>{alterar({escolhidos:[]});painel.current.querySelector(".cp-confirm")?.focus({preventScroll:true});}}>Limpar adicionais</button>}
          <div className="cp-unit">Valor unitário <strong>{moeda(centavos/100)}</strong></div>
          {observacao.trim() && <p>{observacao}</p>}
          {quantidade>1 && <p>As {quantidade} unidades terão os mesmos adicionais e observações.</p>}
        </aside>
      </div>
      {(erro || quantidade>limite || total>9999999999) && <div role="alert">{quantidade>limite?"Estoque insuficiente para essa quantidade.":erro || "Valor acima do limite do pedido."}</div>}
      <footer className="cp-foot">
        <div className="cp-step">
          <button aria-label="Diminuir quantidade" disabled={quantidade<=1 || ocupado} onClick={()=>ajustar(n=>n-1)}><Minus size={16}/></button>
          <b aria-label="Quantidade">{quantidade}</b>
          <button aria-label="Aumentar quantidade" disabled={ocupado || quantidade>=limite || centavos*(quantidade+1)>9999999999} onClick={()=>ajustar(n=>n+1)}><Plus size={16}/></button>
        </div>
        <div className="cp-total" aria-live="polite"><small>{Number.isFinite(limite)?limite+" disponíveis · ":""}Total</small><strong>{moeda(total/100)}</strong></div>
        <button className="cp-cancel" disabled={ocupado} onClick={aoFechar}>Cancelar</button>
        <button className="cp-confirm" disabled={invalido} onClick={confirmar}>
          <Check size={17}/>{modo==="MESA"?"Adicionar à comanda":"Adicionar ao pedido"}
        </button>
      </footer>
    </dialog>,document.body);
}
