import {useEffect,useRef} from "react";
import {Star,TrendingUp,Plus,Minus,Search,Utensils,X} from "lucide-react";
import "../../styles/cardapio183.css";

export default function Cardapio183({p,c,pesquisa,incluir,voltar}){
  const lista=useRef(null);
  const b=p.bloqueado;
  useEffect(()=>{

    if(lista.current)lista.current.scrollTop=0;
  },[c.busca,c.cat,c.filtro,c.disponivel]);
  const top=c.filtro==="top";
  const pendente=top&&!c.top.ids&&!c.top.erro;

  const categorias=p.categorias.filter(x=>x.ativo!==false&&p.produtos.some(y=>y.ativo!==false&&Number(y.categoriaId)===Number(x.id)));
  const compactas=categorias.length<=4 && categorias.reduce((n,x)=>n+String(x.nome??"").length,0)<=38;
  return <aside className="mv-catalog c183">
    <header><strong><Utensils size={16}/>Cardápio</strong>
      <label><input type="checkbox" checked={c.disponivel} onChange={e=>c.limitar(e.target.checked)}/> Só disponíveis</label>
      <small>{c.produtos.length} {c.produtos.length===1?"produto":"produtos"}</small>
    </header>
    <div className="mv-find">
      <div className="mv-search"><Search size={16}/>
        <input ref={pesquisa} value={c.busca} onChange={e=>c.buscar(e.target.value)}
          placeholder="Nome ou código" title="Código interno ou de barras" aria-label="Buscar produto"/>
        {c.busca&&<button type="button" aria-label="Limpar pesquisa" onClick={()=>{c.buscar("");pesquisa.current?.focus();}}><X size={15}/></button>}
      </div>
      {!compactas&&c.filtro==="todos"&&<select aria-label="Categoria" value={c.cat} onChange={e=>c.selecionarCategoria(e.target.value)}>
        <option value="">Categorias</option>
        {categorias.map(x=><option key={x.id} value={x.id}>{x.nome}</option>)}
      </select>}
    </div>
    <div className="c183-filtros">
      <button aria-pressed={c.filtro==="todos"} onClick={()=>c.escolher("todos")}>Todos</button>
      <button aria-pressed={c.filtro==="fav"} onClick={()=>c.escolher("fav")}><Star size={14}/>Favoritos</button>
      <button aria-pressed={top} onClick={()=>c.escolher("top")}><TrendingUp size={15}/>Mais vendidos</button>
    </div>
    {top?<div className="c183-info">Últimos 30 dias · Por quantidade em pedidos finalizados</div>:
      c.filtro==="todos"&&compactas&&categorias.length>0&&<div className="c183-cats">
        {categorias.map(x=><button key={x.id} aria-pressed={c.cat===String(x.id)}
          onClick={()=>c.selecionarCategoria(c.cat===String(x.id)?"":String(x.id))}>{x.nome}</button>)}
      </div>}
    {c.falhaLocal&&<div role="alert" className="c183-info">Favoritos disponíveis apenas nesta tela. O navegador bloqueou a gravação.</div>}
    <div className="c183-lista" ref={lista}>
      {c.produtos.map(x=>{
        const saldo=p.saldo(x), falta=!(saldo>=1000), fav=c.favoritos.includes(x.id);
        const linhas=p.itens.map((it,j)=>({it,j})).filter(({it})=>Number(it.produto.id)===Number(x.id));
        const qt=linhas.reduce((s,{it})=>s+Number(it.quantidade),0);
        const editaveis=linhas.filter(({it})=>!it.jaGravado);
        const livre=editaveis.length===1?editaveis[0]:null;
        const texto=falta?(saldo==null?"Estoque não verificado":"Indisponível"):Number.isFinite(saldo)?Math.floor(saldo/1000)+" disp.":"";
        return <div className="c183-item" data-incluido={qt>0} data-falta={falta} key={x.id}>
          <button className="c183-star" aria-pressed={fav} aria-label={"Favorito "+x.nome}
            title={fav?"Remover dos favoritos":"Favoritar neste navegador"} onClick={()=>c.estrela(x.id)}>
            <Star size={16} fill={fav?"currentColor":"none"}/></button>
          <button className="c183-prod" disabled={b||falta} onClick={()=>incluir(x)} aria-label={"Adicionar "+x.nome}>
            <span><b>{x.nome}</b><small>{[p.categoriaProduto(x)?.nome,texto].filter(Boolean).join(" · ")}</small></span>
            <span>{p.configuravel(x)&&<small>A partir de</small>}<b>{p.dinheiro(x.preco)}</b></span>
          </button>
          {qt>0&&<button aria-label={"Diminuir "+x.nome} disabled={b||!livre}
            title={livre?"Reduzir a quantidade pendente":"Altere a linha desejada na comanda"}
            onClick={()=>{voltar();if(livre.it.quantidade>1)p.qtd(livre.j,-1);else p.cancelar(livre.j);}}><Minus size={15}/></button>}
          {qt>0&&<b className="c183-qt" title="Total na comanda">{qt}</b>}
          <button className="c183-mais" disabled={b||falta} onClick={()=>incluir(x)} aria-label={"Mais uma unidade de "+x.nome}><Plus size={17}/></button>
        </div>;
      })}
      {!c.produtos.length&&<div className="c183-vazio" role="status">
        {pendente?"Consultando vendas…":top&&c.top.erro?"Não foi possível consultar as vendas.":top&&!c.top.ids?.length?"Nenhuma venda finalizada nos últimos 30 dias.":c.filtro==="fav"&&!c.atalhos.length?"Use a estrela ao lado do produto para favoritar neste navegador.":"Nenhum produto encontrado."}
        {top&&c.top.erro&&<button onClick={c.tentar}>Tentar novamente</button>}
        {!pendente&&<button onClick={c.limpar}>Limpar filtros</button>}
      </div>}
    </div>
  </aside>;
}
