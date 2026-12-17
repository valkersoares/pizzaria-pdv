import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import "../../styles/consulta-mesa.css";

export default function ConsultaMesa({dados, dinheiro, ocupado, voltar, atualizar}) {
  const ref = useRef(null);
  const { mesa, pedido, linhas, erro } = dados;
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return createPortal(
    <dialog className="consulta-mesa" ref={ref} aria-labelledby="consulta-titulo"
      onCancel={e => {e.preventDefault(); if(!ocupado) voltar();}}>
      <header>
        <h2 id="consulta-titulo">Mesa {mesa.numero}</h2>
        {pedido && <span>Pedido #{pedido.id} · {pedido.status === "PRONTO" ? "Pronto" : "Em preparo"}</span>}
      </header>
      {erro ? <section role="alert"><strong>Atendimento bloqueado</strong><p>{erro}</p></section> :
        <section>
          <p>Somente consulta nesta etapa. Atualize para conferir a situação do pedido.</p>
          {linhas.map((item,i) => <div key={item.id ?? i}>
            <span>{item.quantidade} × {item.produto.nome}
              <small>{[item.tamanho?.nome,...item.adicionais.map(a=>a.nome),item.observacao].filter(Boolean).join(" · ")}</small>
            </span>
            <b>{dinheiro(item.total)}</b>
          </div>)}
          {Number(pedido.desconto)>0 && <div>Desconto<b>− {dinheiro(pedido.desconto)}</b></div>}
          <div><strong>Total do pedido</strong><strong>{dinheiro(pedido.total)}</strong></div>
        </section>}
      <footer>
        <button type="button" disabled={ocupado} onClick={voltar}>Voltar ao mapa</button>
        <button type="button" disabled={ocupado} onClick={atualizar}>{ocupado?"Consultando…":erro?"Tentar novamente":"Atualizar"}</button>
      </footer>
    </dialog>, document.body
  );
}
