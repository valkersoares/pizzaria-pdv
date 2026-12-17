import {conta} from "../../utils/atendimento188";
import { Search, RefreshCw, X, ConciergeBell, CalendarClock, CirclePlus } from "lucide-react";
import "../../styles/mapa-mesas.css";

const filtros = [["TODAS","Todas"],["LIVRE","Livres"],["OCUPADA","Ocupadas"],["RESERVADA","Reservadas"]];
const etapas = {EM_PREPARO:"Em preparo", PRONTO:"Pronto"};
const nomes = {LIVRE:"Livre", OCUPADA:"Ocupada", RESERVADA:"Reservada"};

export default function MapaMesas({
  mesas, pedidos, filtro, filtrar, busca, buscar, bloqueado,
  atualizar, abrir, dinheiro, tempo, children,
}) {
  const porMesa = new Map();
  for (const pedido of pedidos) {
    if (pedido.mesaId == null) continue;
    const id = Number(pedido.mesaId);
    if (!porMesa.has(id)) porMesa.set(id, []);
    porMesa.get(id).push(pedido);
  }

  const dados = mesas.map(mesa => {
    const lista = porMesa.get(Number(mesa.id)) || [];
    const status = lista.length ? "OCUPADA" : String(mesa.status || "INDEFINIDA").toUpperCase();
    const valor = lista.reduce((total,p) => total + Number(p.total || 0), 0);
    const quantidade = lista.every(p => Array.isArray(p.itens))
      ? lista.reduce((s,p) => s + p.itens.reduce((n,i) => n + Number(i.quantidade || 0), 0), 0)
      : null;
    return {mesa, unica:lista.length===1, status, valor, quantidade, pedido:lista[0], etapa:lista.length===1 ? lista[0].status : null};
  });
  const contar = tipo => tipo === "TODAS" ? dados.length : dados.filter(d => d.status === tipo || (etapas[tipo] && d.etapa === tipo)).length;
  const ocupacao = dados.length ? contar("OCUPADA") / dados.length : 0;
  const normalizar = n => String(n).trim().toLowerCase().replace(/^0+(?=\d)/, "");
  const termo = normalizar(busca);
  const visiveis = dados.filter(({mesa,status,etapa}) =>
    (filtro === "TODAS" || status === filtro || (etapas[filtro] && etapa === filtro)) && normalizar(mesa.numero).includes(termo)
  ).sort((a,b) => String(a.mesa.numero).localeCompare(String(b.mesa.numero),"pt-BR",{numeric:true}));

  return (
    <section className="sala03" aria-label="Mapa de mesas">
      <div className="sala03-barra">
        <div role="group" aria-label="Situação das mesas">
          {[...filtros,...Object.entries(etapas).filter(([id])=>contar(id)||id===filtro)].map(([id,nome]) =>
            <button key={id} type="button" aria-pressed={id === filtro} onClick={() => filtrar(id)}>
              {nome} <b>{contar(id)}</b>
            </button>)}
        </div>
        <label className="sala03-busca">
          <Search size={16}/>
          <input aria-label="Buscar mesa" placeholder="Buscar mesa" value={busca}
            onChange={e => buscar(e.target.value)} />
          {busca && <button type="button" aria-label="Limpar pesquisa" onClick={() => buscar("")}><X size={15}/></button>}
        </label>
        <button type="button" disabled={bloqueado} onClick={atualizar} title="Atualizar mesas" aria-label="Atualizar mesas">
          <RefreshCw size={16}/>
        </button>
        {children}
      </div>
      <div className="sala03-grid">
        {visiveis.map(({mesa,unica,status,valor,pedido,quantidade}) => {
          const Icone = status === "OCUPADA" ? ConciergeBell : status === "RESERVADA" ? CalendarClock : CirclePlus;
          const info = pedido ? [tempo(pedido.criadoEm), quantidade === null ? "" : quantidade + (quantidade === 1 ? " item" : " itens")].filter(Boolean).join(" · ") : "";
          const legenda = nomes[status] || status;
          const valores = pedido && unica ? conta(pedido) : null;
          const texto = valores?.invalida ? "Conferir saldo" : valores?.pago>0 ? "Saldo " + dinheiro(valores.saldo) : pedido ? dinheiro(valor) : legenda;
          const titulo = ["Mesa " + mesa.numero, legenda, etapas[pedido?.status], pedido && texto, info].filter(Boolean).join(" · ");
          return (
            <button key={mesa.id} type="button" className="sala03-mesa" data-status={status}
              aria-label={titulo} title={titulo} disabled={bloqueado} onClick={() => abrir(mesa)}>
              <strong>{mesa.numero}</strong>
              {etapas[pedido?.status] ? <b className="fase-mesa">{etapas[pedido.status]}</b> : <Icone size={20} strokeWidth={1.6} aria-hidden="true"/>}
              <span>{texto}</span>
              {pedido && <small>{tempo(pedido.criadoEm) || "Ocupada"}</small>}
            </button>
          );
        })}
      </div>
      {!visiveis.length && <div className="sala03-vazio">
        {dados.length ? "Nenhuma mesa corresponde aos filtros." : "Nenhuma mesa cadastrada."}
        {(busca || filtro !== "TODAS") && <button type="button" onClick={()=>{buscar("");filtrar("TODAS")}}>Limpar filtros</button>}
      </div>}
      <div className="sala03-resumo">
        <span aria-live="polite">{visiveis.length} de {dados.length} mesas</span>
        <span>Ocupação <b>{ocupacao.toLocaleString("pt-BR",{style:"percent",maximumFractionDigits:1})}</b></span>
        <span>Consumo em aberto <b>{dinheiro(dados.reduce((s,d)=>s+d.valor,0))}</b></span>
      </div>
    </section>
  );
}
