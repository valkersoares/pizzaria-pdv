import {conta} from "../../utils/atendimento188";
import { useState, useRef } from "react";
import {
  Plus,
  Minus,
  Star,
  Printer,
  CreditCard,
  Save,
  MessageSquare,
  Percent,
  Trash2,
  ArrowLeft,
  CheckCircle2,
  Users,
  ArrowRightLeft,
  Receipt,
  Utensils,
  ClipboardList,
  X,
} from "lucide-react";
import "../../styles/atendimento-mesa-v2.css";
import Cardapio183 from "./Cardapio183";
import useCardapio183 from "../../hooks/useCardapio183";
import "../../styles/atendimento185.css";

export default function AtendimentoMesa(p) {
  const {pago, saldo, invalida} = conta(p.pedido,p.total);
  const c = useCardapio183(p);
  const [aba, setAba] = useState("pedido");
  const [catalogo, setCatalogo] = useState(true);
  const [operacao, setOperacao] = useState("");
  const pesquisa = useRef(null);
  const dadosEntrega=useRef(null);
  const [conferir,mostrarPendencias]=useState(false);
  const faltam=p.pendenciasEntrega||[];
  function receberPedido(){
    if(!faltam.length)return p.receber();
    setAba("pedido");
    mostrarPendencias(true);
    requestAnimationFrame(()=>{
      const campo=dadosEntrega.current?.querySelector('[aria-invalid="true"]');
      campo?.scrollIntoView({block:"center"});
      campo?.focus({preventScroll:true});
    });
  }
  function focar() {
    if (pesquisa.current) {pesquisa.current.focus(); pesquisa.current.select(); return;}
    setCatalogo(true);
    requestAnimationFrame(() => {
      pesquisa.current?.focus();
      pesquisa.current?.select();
    });
  }
  const b = p.bloqueado;
  const [grupoAberto, setGrupoAberto] = useState(null);

  const grupos = [];
  const mapa = new Map();
  p.itens.forEach((it, i) => {

    const chave =
      it.jaGravado &&
      !Number(it.descontoValor) &&
      !Number(it.descontoPercentual)
        ? JSON.stringify([
            it.produto.id,
            it.tamanho,
            it.adicionais,
            it.observacao,
            it.precoUnitario,
            it.status ?? null,
          ])
        : `individual-${i}`;
    let g = mapa.get(chave);
    if (!g) {
      g = { chave, indices: [], quantidade: 0, total: 0 };
      mapa.set(chave, g);
      grupos.push(g);
    }
    g.indices.push(i);
    g.quantidade += Number(it.quantidade);
    g.total += Number(it.total);
  });
  const unidades = p.itens.reduce((n, it) => n + Number(it.quantidade), 0);

  function incluir(x){
    if(b||!(p.saldo(x)>=1000))return;
    p.adicionar(x);
    setAba("pedido");
  }
  return (
    <section className={"mesa-v2 mv32"+(p.canal?" av-pedido":"")}>
      {!p.canal && <header className="mv-bar">
        <button onClick={p.voltar} disabled={b}>
          <ArrowLeft size={16} /> Mesas
        </button>
        <h2>Mesa {p.mesa.numero}</h2>
{p.pedido && <span className="mv-ticket">
          Pedido #{p.pedido.id}
        </span>}
        <button
          className="mv-guests"
          title="Alterar número de pessoas"
          disabled={b}
          onClick={() => {
            setAba("operacoes");
            setOperacao("pessoas");
          }}
        >
          <Users size={15} /> {p.pessoas}{" "}
          {Number(p.pessoas) === 1 ? "pessoa" : "pessoas"}
        </button>
        <span className="mv-state" data-pendente={p.pendente} role="status">
          <CheckCircle2 size={14} />
          {p.pendente
            ? "Alterações pendentes"
            : p.pedido
              ? "Registrada"
              : "Nova comanda"}
        </span>
        <button
          onClick={() => (catalogo ? setCatalogo(false) : focar())}
          aria-expanded={catalogo}
        >
          <Utensils size={15} />
          {catalogo ? "Ocultar cardápio" : "Abrir cardápio"}
        </button>
      </header>}

      <div className={"mv-work" + (catalogo ? "" : " mv-full")}>
        <main className="mv-order">
          {p.canal && aba==="pedido" && <div className="av-cliente" ref={dadosEntrega}>
            {p.dadosCliente}
            {conferir&&faltam.length>0&&<small role="alert" className="d186-aviso">Para receber, confira {faltam.join(", ")}.</small>}
          </div>}
          <nav className="mv-tabs">
            {[
              ["pedido", "Comanda"],
              ["consumo", "Consumo"],
              ["conta", "Conferência"],
              ["operacoes", "Operações"],
            ].map(([id, label]) => (
              <button
                key={id}
                aria-pressed={aba === id}
                onClick={() => setAba(id)}
              >
                {label}
                {id === "pedido" && (
                  <span className="mv-count">{unidades}</span>
                )}
              </button>
            ))}
            {p.canal&&<div className="at185-actions">
              {p.pedido&&p.canal==="Balcão"&&<b>Pedido #{p.pedido.id}</b>}
              {p.pendente&&<span role="status">Não salvo</span>}
              <button type="button" aria-expanded={catalogo} onClick={()=>catalogo?setCatalogo(false):focar()}
                aria-label={catalogo?"Ocultar cardápio":"Abrir cardápio"} title={catalogo?"Ocultar cardápio":"Abrir cardápio"}>
                <Utensils size={15}/><span>{catalogo?"Ocultar cardápio":"Abrir cardápio"}</span>
              </button>
            </div>}
          </nav>
          <div className="mv-content" key={aba} ref={aba==="pedido"?p.listaRef:null}>
            {aba === "pedido" &&
              grupoAberto &&
              grupos.some(
                (g) => g.chave === grupoAberto && g.indices.length > 1,
              ) && (
                <button
                  className="mv-collapse"
                  onClick={() => setGrupoAberto(null)}
                >
                  Agrupar lançamentos
                </button>
              )}
            {aba === "pedido" ? (p.itens.length>0 && <table>
                <thead>
                  <tr>
                    <th>Produto</th>
                    <th>Qtd.</th>
                    <th>Unitário</th>
                    <th>Total</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {grupos.flatMap((g) =>
                    g.indices.length > 1 && grupoAberto !== g.chave
                      ? [
                          <tr key={g.chave}>
                            <td>
                              <strong>
                                {p.itens[g.indices[0]].produto.nome}
                              </strong>
                              <small>
                                {[
                                  p.itens[g.indices[0]].tamanho?.nome,
                                  ...(
                                    p.itens[g.indices[0]].adicionais || []
                                  ).map((a) => a.nome),
                                  p.itens[g.indices[0]].observacao,
                                ]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </small>
                            </td>
                            <td>
                              <div className="mv-qty">
                                <b>{g.quantidade}</b>
                              </div>
                            </td>
                            <td>
                              {p.dinheiro(p.itens[g.indices[0]].precoUnitario)}
                            </td>
                            <td>
                              <strong>{p.dinheiro(g.total)}</strong>
                            </td>
                            <td>
                              <button
                                onClick={() => setGrupoAberto(g.chave)}
                                className="mv-expand"
                              >
                                Detalhar
                              </button>
                            </td>
                          </tr>,
                        ]
                      : g.indices.map((i) => {
                          const it = p.itens[i];
                          return (
                            <tr key={it.id || `novo-${i}`}>
                              <td>
                                <strong>{it.produto.nome}</strong>
                                <small>
                                  {[
                                    it.tamanho?.nome,
                                    ...(it.adicionais || []).map((a) => a.nome),
                                    it.observacao,
                                  ]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </small>
                                <span
                                  className={
                                    "mv-tag " + (it.jaGravado ? "saved" : "new")
                                  }
                                >
                                  {it.jaGravado ? "Registrado" : "Pendente"}
                                </span>
                              </td>
                              <td>
                                <div className="mv-qty">
                                  {!it.jaGravado && (
                                    <button
                                      disabled={b || it.quantidade <= 1}
                                      onClick={() => p.qtd(i, -1)}
                                      aria-label="Diminuir"
                                    >
                                      <Minus size={13} />
                                    </button>
                                  )}
                                  <b>{it.quantidade}</b>
                                  {!it.jaGravado && (
                                    <button
                                      disabled={b}
                                      onClick={() => p.qtd(i, 1)}
                                      aria-label="Aumentar"
                                    >
                                      <Plus size={13} />
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td>{p.dinheiro(it.precoUnitario)}</td>
                              <td>
                                <strong>{p.dinheiro(it.total)}</strong>
                                {it.descontoValor > 0 && (
                                  <small>
                                    Desc. {p.dinheiro(it.descontoValor)}
                                  </small>
                                )}
                              </td>
                              <td>
                                <div className="mv-actions">
                                  <button
                                    disabled={b}
                                    title="Observação"
                                    onClick={() => p.observacao(i, it)}
                                  >
                                    <MessageSquare size={15} />
                                  </button>
                                  <button
                                    disabled={b}
                                    title="Desconto"
                                    onClick={() => p.descontoItem(i)}
                                  >
                                    <Percent size={15} />
                                  </button>
                                  <button
                                    disabled={b}
                                    title="Cancelar ou remover"
                                    onClick={() => p.cancelar(i)}
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        }),
                  )}
                </tbody>
              </table>
            ) : aba === "consumo" ? (
              p.consumo
            ) : aba === "conta" ? (
              <div className="mv-detail">
                <h3>Conferência da conta</h3>
                <p>
                  Subtotal bruto <b>{p.dinheiro(p.subtotal)}</b>
                </p>
                <p>
                  Descontos <b>{p.dinheiro(p.descontos + p.desconto)}</b>
                </p>
                {p.taxa!=null && <p>Entrega <b>{p.dinheiro(p.taxa)}</b></p>}
                <p>
                  Total <b>{p.dinheiro(p.total)}</b>
                </p>
                {invalida ? <p role="alert">Confira os pagamentos antes de receber.</p> : pago>0 && <>
                  <p>Já pago <b>{p.dinheiro(pago)}</b></p>
                  <p>Saldo a pagar <b>{p.dinheiro(saldo)}</b></p>
                </>}
                {p.canal ? <>
                  <p>Cliente <b>{p.identificacao || "Consumidor final"}</b></p>
                  {p.telefone && <p>Telefone <b>{p.telefone}</b></p>}
                  {p.endereco && <p>Endereço <b>{p.endereco}</b></p>}
                </> : <><p>
                  {pago>0?"Saldo por pessoa":"Estimativa por pessoa"}{" "}
                  <b>
                    {!invalida && Number(p.pessoas) > 0
                      ? p.dinheiro(saldo / Number(p.pessoas))
                      : "—"}
                  </b>
                </p>
                <small>
                  Estimativa informativa, não registra pagamentos separados.
                </small></>}
              </div>
            ) : p.canal ? p.operacoes : (
              <div className="mv-operation">
                <header>
                  <h3>Gerenciar atendimento</h3>
                  <p>Selecione a operação desejada.</p>
                </header>
                <div className="mv-operation-grid">
                  <button onClick={() => setOperacao("pessoas")}>
                    <Users />
                    <span>
                      <strong>Pessoas na mesa</strong>
                      <small>
                        {p.pessoas}{" "}
                        {Number(p.pessoas) === 1 ? "pessoa" : "pessoas"}
                      </small>
                    </span>
                  </button>
                  <button
                    disabled={b || !p.pedido}
                    onClick={() => setOperacao("transferir")}
                  >
                    <ArrowRightLeft />
                    <span>
                      <strong>Transferir mesa</strong>
                      <small>Mover atendimento</small>
                    </span>
                  </button>
                  <button
                    disabled={b || !p.itens.length}
                    onClick={p.descontoGeral}
                  >
                    <Percent />
                    <span>
                      <strong>Desconto geral</strong>
                      <small>Ajustar valor da conta</small>
                    </span>
                  </button>
                  <button
                    disabled={b || !p.pedido || p.pendente}
                    onClick={p.cupom}
                  >
                    <Printer />
                    <span>
                      <strong>Imprimir cupom</strong>
                      <small>Comanda registrada</small>
                    </span>
                  </button>
                  {p.estorno && (
                    <button disabled={b} onClick={p.estorno}>
                      <Receipt />
                      <span>
                        <strong>Estornar venda</strong>
                        <small>Operação financeira</small>
                      </span>
                    </button>
                  )}
                </div>
                {operacao && (
                  <div className="mv-operation-form">
                    <button
                      className="mv-close"
                      onClick={() => setOperacao("")}
                      aria-label="Fechar operação"
                    >
                      <X size={16} />
                    </button>
                    {operacao === "pessoas" ? (
                      <label>
                        Pessoas na mesa
                        <input
                          type="number"
                          min="1"
                          value={p.pessoas}
                          disabled={b}
                          onChange={(e) => p.setPessoas(e.target.value)}
                          onBlur={() => {
                            if (
                              !Number.isSafeInteger(Number(p.pessoas)) ||
                              Number(p.pessoas) < 1
                            )
                              p.setPessoas(1);
                          }}
                        />
                        <small>Quantidade informada nesta sessão.</small>
                      </label>
                    ) : (
                      <label>
                        Mesa de destino
                        <select
                          value=""
                          disabled={b || !p.pedido}
                          onChange={(e) => {
                            const m = p.mesas.find(
                              (x) => String(x.id) === e.target.value,
                            );
                            if (
                              m &&
                              window.confirm(
                                `Transferir para mesa ${m.numero}?`,
                              )
                            )
                              p.transferir(m);
                          }}
                        >
                          <option value="">Selecionar mesa livre</option>
                          {p.mesas
                            .filter(
                              (m) =>
                                m.id !== p.mesa.id && p.situacao(m) === "LIVRE",
                            )
                            .map((m) => (
                              <option key={m.id} value={m.id}>
                                Mesa {m.numero}
                              </option>
                            ))}
                        </select>
                      </label>
                    )}
                  </div>
                )}
              </div>
            )}
            {aba === "pedido" && !p.itens.length && (
              <div className="mv-empty at185-empty">
                {c.atalhos.length?<div className="c183-rapido">
                  <strong><Star size={16}/> Favoritos</strong>
                  <div>{c.atalhos.slice(0,6).map(x=><button key={x.id} disabled={b||!(p.saldo(x)>=1000)} onClick={()=>incluir(x)}>
                    <b>{x.nome}</b><small>{!(p.saldo(x)>=1000)?"Indisponível":(p.configuravel(x)?"A partir de ":"")+p.dinheiro(x.preco)}</small>
                  </button>)}</div></div>:<><span className="at185-icon"><ClipboardList size={26} /></span>
                <strong>Comanda vazia</strong>
                <small>Adicione o primeiro produto pelo cardápio.</small></>}
                <button onClick={focar}>
                  <Plus size={16} /> {catalogo?"Buscar produto":"Abrir cardápio"}
                </button>
              </div>
            )}
          </div>
        </main>
        {catalogo && (
          <div className="mv-rail">
            <Cardapio183 p={p} c={c} pesquisa={pesquisa} incluir={incluir} voltar={()=>setAba("pedido")}/>
          </div>
        )}{" "}
      </div>
      <footer className="mv-footer">
        <div className="mv-summary">
          <span className="at185-value">
            Subtotal <b>{p.dinheiro(p.subtotal)}</b>
          </span>
          <span className="at185-value">
            Descontos <b>{p.dinheiro(p.descontos + p.desconto)}</b>
          </span>
          {p.taxa!=null && <span className="at185-value">Entrega <b>{p.dinheiro(p.taxa)}</b></span>}
          {pago>0 && <span className="at185-value">Já pago <b>{p.dinheiro(pago)}</b></span>}
          <span className="mv-total" aria-live="polite">
            <span>{invalida?"Conferir saldo":pago>0?"Saldo a pagar":"Total a pagar"}</span>
            <b>{invalida?"—":p.dinheiro(saldo)}</b>
          </span>
        </div>
        <div className="mv-tools">
          <button
            disabled={b || !p.itens.length || (!!p.pedido && !p.pendente)}
            onClick={p.salvar}
          >
            <Save size={16} /> Salvar
          </button>
          <button
            disabled={b || !p.pedido || (p.canal ? p.impedirCozinha : p.novos.length > 0)}
            onClick={p.cozinha}
          >
            <Printer size={16} /> Cozinha
          </button>
          <button
            className="mv-pay"
            disabled={b || !p.itens.length || p.impedirPagamento}
            onClick={receberPedido}
          >
            <CreditCard size={17} /> Receber
          </button>
        </div>
      </footer>
    </section>
  );
}
