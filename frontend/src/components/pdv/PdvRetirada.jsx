import { useState, useEffect, useRef } from "react";
import {
  Search,
  RefreshCw,
  PackageCheck,
  Clock,
  Wallet,
  AlertTriangle,
  Check,
  RotateCcw,
} from "lucide-react";
import { createPortal } from "react-dom";
import api from "../../services/api";
import "../../styles/pdv-retirada.css";

const moeda = (v) =>
  Number(v || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
const espera = (p, agora) => {
  const t = new Date(p.finalizadoEm || p.criadoEm || "").getTime();
  return Number.isFinite(t)
    ? Math.max(0, Math.floor((agora - t) / 60000))
    : null;
};
export default function PdvRetirada({
  pedidos = [],
  bloqueado,
  aoAtualizar,
  aoEntregar,
  aoEstornar,
  aoConsultarEstorno,
  aoImprimir,
}) {
  const [aba, setAba] = useState("FILA");
  const [historico, setHistorico] = useState([]);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [selecionado, setSelecionado] = useState(null);
  const [detalhe, setDetalhe] = useState(null);
  const [erroDetalhe, setErroDetalhe] = useState("");
  const [cupom, setCupom] = useState(null);
  const [erroCupom, setErroCupom] = useState("");
  const [carregandoCupom, setCarregandoCupom] = useState(false);
  const seqCupom = useRef(0);
  async function visualizarCupom(id) {
    const seq = ++seqCupom.current;
    fecharDetalhes();
    setCupom({ id, texto: null });
    setErroCupom("");
    setCarregandoCupom(true);
    try {
      const r = await api.get(`/impressora/cupom/${id}`, {
        responseType: "text",
      });
      if (typeof r.data !== "string" || !r.data.trim()) throw new Error();
      if (seq === seqCupom.current) setCupom({ id, texto: r.data });
    } catch {
      if (seq === seqCupom.current)
        setErroCupom("Não foi possível consultar o cupom.");
    } finally {
      if (seq === seqCupom.current) setCarregandoCupom(false);
    }
  }
  function fecharCupom() {
    ++seqCupom.current;
    setCupom(null);
    setCarregandoCupom(false);
  }
  function imprimirNavegador() {
    if (!cupom?.texto) return;
    const janela = window.open("", "_blank", "width=520,height=720");
    if (!janela) {
      setErroCupom("Permita janelas pop-up para imprimir.");
      return;
    }
    janela.opener = null;
    const doc = janela.document;
    doc.title = `Cupom #${cupom.id}`;
    const css = doc.createElement("style");
    css.textContent =
      "@page{margin:4mm} body{margin:0;color:#000;background:#fff} pre{font:11px monospace;white-space:pre-wrap;overflow-wrap:anywhere;width:72mm;max-width:100%;margin:0 auto}";
    doc.head.appendChild(css);
    const pre = doc.createElement("pre");
    pre.textContent = cupom.texto;
    doc.body.appendChild(pre);
    janela.focus();
    janela.print();
  }
  useEffect(() => {
    if (!cupom) return;
    const f = (e) => {
      if (e.key === "Escape") fecharCupom();
    };
    document.addEventListener("keydown", f);
    return () => document.removeEventListener("keydown", f);
  }, [cupom]);
  const sequencia = useRef(0);
  async function abrirDetalhes(p) {
    const seq = ++sequencia.current;
    setSelecionado(p);
    setDetalhe(null);
    setErroDetalhe("");
    try {
      const r = await api.get(`/pedidos/${p.id}`);
      if (Number(r.data?.id) !== Number(p.id) || !Array.isArray(r.data.itens))
        throw new Error("Resposta sem lista de itens");
      if (seq === sequencia.current) setDetalhe(r.data);
    } catch {
      if (seq === sequencia.current)
        setErroDetalhe(
          "Não foi possível carregar os itens do pedido. Tente novamente.",
        );
    }
  }
  function fecharDetalhes() {
    ++sequencia.current;
    setSelecionado(null);
    setDetalhe(null);
    setErroDetalhe("");
  }
  useEffect(() => {
    if (!selecionado) return;
    const anterior = document.activeElement;
    function teclado(e) {
      if (e.key === "Escape") fecharDetalhes();
      if (e.key === "Tab") {
        const botoes = [
          ...document.querySelectorAll(
            ".prt-order-dialog button:not(:disabled)",
          ),
        ];
        if (!botoes.length) return;
        const primeiro = botoes[0],
          ultimo = botoes[botoes.length - 1];
        if (e.shiftKey && document.activeElement === primeiro) {
          e.preventDefault();
          ultimo.focus();
        } else if (!e.shiftKey && document.activeElement === ultimo) {
          e.preventDefault();
          primeiro.focus();
        }
      }
    }
    document.addEventListener("keydown", teclado);
    return () => {
      document.removeEventListener("keydown", teclado);
      if (anterior?.isConnected) anterior.focus();
    };
  }, [selecionado]);
  const [pagina, setPagina] = useState(0);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState("TODOS");
  const [ordem, setOrdem] = useState("RECENTES");
  const [inicio, setInicio] = useState("");
  const [fim, setFim] = useState("");
  useEffect(() => {
    setPagina(0);
    fecharDetalhes();
  }, [aba]);
  useEffect(() => {
    setPagina(0);
  }, [busca, filtro, ordem, inicio, fim]);
  async function consultar() {
    setCarregando(true);
    setErro("");
    try {
      const r = await api.get("/pedidos", { params: { tipo: "BALCAO" } });
      if (!Array.isArray(r.data)) throw new Error();
      setHistorico(r.data);
    } catch {
      setHistorico([]);
      setErro("Não foi possível consultar o histórico.");
    } finally {
      setCarregando(false);
    }
  }
  useEffect(() => {
    if (aba !== "FILA") consultar();
  }, [aba]);
  const [agora, setAgora] = useState(Date.now);
  const [acao, setAcao] = useState(false);
  const trava = useRef(false);
  useEffect(() => {
    const timer = setInterval(() => setAgora(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  const linhas = pedidos.map((p) => ({ ...p, espera: espera(p, agora) }));
  const atrasados = linhas.filter(
    (p) => p.espera !== null && p.espera >= 15,
  ).length;
  const conhecidos = linhas.filter((p) => p.espera !== null);
  const media = conhecidos.length
    ? Math.round(
        conhecidos.reduce((s, p) => s + p.espera, 0) / conhecidos.length,
      )
    : null;
  const termo = busca.trim().replace(/^#/, "").toLocaleLowerCase("pt-BR");
  const fonte =
    aba === "FILA"
      ? linhas
      : historico.filter(
          (p) =>
            aba === "TODOS" ||
            (aba === "ENTREGUES"
              ? p.status === "FINALIZADO" && p.entregueEm
              : p.status === "CANCELADO"),
        );
  const visiveis = fonte
    .filter(
      (p) =>
        (aba !== "FILA" ||
          filtro !== "ATRASADOS" ||
          (p.espera !== null && p.espera >= 15)) &&
        `${p.id} ${p.clienteNome || ""}`
          .toLocaleLowerCase("pt-BR")
          .includes(termo),
    )
    .filter((p) => {
      if (aba === "FILA") return true;
      const dia = String(p.criadoEm || "").slice(0, 10);
      return (!inicio || dia >= inicio) && (!fim || dia <= fim);
    })
    .sort((a, b) =>
      aba === "FILA"
        ? (b.espera ?? -1) - (a.espera ?? -1)
        : ordem === "VALOR"
          ? Number(b.total || 0) - Number(a.total || 0)
          : ordem === "ANTIGOS"
            ? String(a.criadoEm || "").localeCompare(String(b.criadoEm || ""))
            : String(b.criadoEm || "").localeCompare(String(a.criadoEm || "")),
    );
  const paginas = Math.max(1, Math.ceil(visiveis.length / 20));
  const paginaAtual = Math.min(pagina, paginas - 1);
  const ocupado = bloqueado || acao || carregando;
  async function executar(fn) {
    if (ocupado || trava.current) return;
    trava.current = true;
    setAcao(true);
    try {
      await fn();
    } finally {
      trava.current = false;
      setAcao(false);
    }
  }
  return (
    <section className="prt-work prt-v7" aria-label="Central de retirada">
      <header className="prt-heading">
        <div>
          <h2>Central de retirada</h2>
        </div>
        {aoConsultarEstorno && (
          <button type="button" disabled={ocupado} onClick={aoConsultarEstorno}>
            <RotateCcw size={15} /> Consultar estorno
          </button>
        )}
      </header>
      <div className="prt-metrics">
        {[
          [PackageCheck, "Aguardando", linhas.length],
          [AlertTriangle, "Espera ≥ 15 min", atrasados],
          [Clock, "Espera média", media === null ? "—" : `${media} min`],
          [
            Wallet,
            "Valor aguardando retirada",
            moeda(linhas.reduce((s, p) => s + Number(p.total || 0), 0)),
          ],
        ].map(([Icon, label, valor]) => (
          <div className="prt-metric" key={label}>
            <Icon size={19} />
            <div>
              <span>{label}</span>
              <strong>{valor}</strong>
            </div>
          </div>
        ))}
      </div>
      <nav className="prt-tabs" aria-label="Consultas de retirada">
        {[
          ["FILA", "Aguardando retirada"],
          ["ENTREGUES", "Entregues"],
          ["TODOS", "Todos os pedidos"],
          ["CANCELADOS", "Cancelados / estornados"],
        ].map(([id, nome]) => (
          <button
            key={id}
            type="button"
            aria-pressed={aba === id}
            disabled={ocupado}
            onClick={() => {
              setAba(id);
              setFiltro("TODOS");
              setErro("");
            }}
          >
            {nome}
          </button>
        ))}
      </nav>
      {erro && (
        <div role="alert" className="prt-error">
          {erro}
        </div>
      )}
      <div className="prt-body">
        <div className="prt-list">
          <div className="prt-toolbar">
            <label className="prt-search">
              <Search size={17} />
              <input
                aria-label="Pesquisar pedido ou cliente"
                placeholder="Número do pedido ou cliente"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
            </label>
            {aba === "FILA" ? (
              <select
                aria-label="Filtrar pedidos"
                value={filtro}
                onChange={(e) => setFiltro(e.target.value)}
              >
                <option value="TODOS">Todos os pedidos</option>
                <option value="ATRASADOS">Espera prolongada</option>
              </select>
            ) : (
              <>
                <label className="prt-date">
                  De
                  <input
                    type="date"
                    value={inicio}
                    onChange={(e) => setInicio(e.target.value)}
                  />
                </label>
                <label className="prt-date">
                  Até
                  <input
                    type="date"
                    value={fim}
                    min={inicio || undefined}
                    onChange={(e) => setFim(e.target.value)}
                  />
                </label>
                <select
                  aria-label="Ordenação"
                  value={ordem}
                  onChange={(e) => setOrdem(e.target.value)}
                >
                  <option value="RECENTES">Mais recentes</option>
                  <option value="ANTIGOS">Mais antigos</option>
                  <option value="VALOR">Maior valor</option>
                </select>
                <button
                  onClick={() => {
                    setInicio("");
                    setFim("");
                    setBusca("");
                    setOrdem("RECENTES");
                  }}
                >
                  Limpar
                </button>
              </>
            )}
            <button
              type="button"
              disabled={ocupado}
              onClick={() => executar(aba === "FILA" ? aoAtualizar : consultar)}
            >
              <RefreshCw size={15} /> Atualizar
            </button>
          </div>
          <div
            className="prt-table-scroll"
            role="region"
            aria-label="Lista de pedidos"
            tabIndex={0}
          >
            <table>
              <thead>
                <tr>
                  <th>Pedido</th>
                  <th>Cliente</th>
                  <th>{aba === "FILA" ? "Espera" : "Data"}</th>
                  <th>Valor total</th>
                  <th>Situação</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {visiveis
                  .slice(paginaAtual * 20, paginaAtual * 20 + 20)
                  .map((p) => (
                    <tr key={p.id}>
                      <td>
                        <strong>#{p.id}</strong>
                      </td>
                      <td>{p.clienteNome || "Consumidor final"}</td>
                      <td className={p.espera >= 15 ? "prt-warning" : ""}>
                        {aba !== "FILA"
                          ? p.criadoEm
                            ? new Date(p.criadoEm).toLocaleString("pt-BR")
                            : "—"
                          : p.espera === null
                            ? "—"
                            : `${p.espera} min`}
                      </td>
                      <td>{moeda(p.total)}</td>
                      <td>
                        <span
                          className={`prt-status prt-status-${p.status === "CANCELADO" ? "cancelado" : p.entregueEm && p.status === "FINALIZADO" ? "entregue" : p.status === "ABERTO" ? "aberto" : "fila"}`}
                        >
                          {p.entregueEm && p.status === "FINALIZADO"
                            ? "Entregue"
                            : aba === "FILA" || p.status === "FINALIZADO"
                              ? "Aguardando retirada"
                              : p.status === "CANCELADO"
                                ? "Cancelado"
                                : p.status === "ABERTO"
                                  ? "Em aberto"
                                  : p.status}
                        </span>
                      </td>
                      <td>
                        <div className="prt-actions">
                          <button
                            type="button"
                            disabled={ocupado}
                            onClick={() => abrirDetalhes(p)}
                          >
                            Detalhes
                          </button>
                          {aoImprimir &&
                            (p.status === "FINALIZADO" || aba === "FILA") && (
                              <button
                                type="button"
                                disabled={ocupado}
                                onClick={() => visualizarCupom(p.id)}
                              >
                                Cupom
                              </button>
                            )}
                          {aba === "FILA" && (
                            <button
                              type="button"
                              className="prt-deliver"
                              disabled={ocupado}
                              onClick={() =>
                                executar(() => {
                                  if (
                                    window.confirm(
                                      `Confirmar retirada do pedido #${p.id}?`,
                                    )
                                  )
                                    return aoEntregar(p);
                                })
                              }
                            >
                              <Check size={15} /> Entregar
                            </button>
                          )}
                          {aba === "FILA" && aoEstornar && (
                            <button
                              type="button"
                              className="prt-refund"
                              disabled={ocupado}
                              onClick={() => aoEstornar(p.id)}
                            >
                              Estornar
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
            {!visiveis.length && (
              <div className="prt-empty">
                <PackageCheck size={30} />
                <strong>
                  {carregando
                    ? "Consultando pedidos…"
                    : "Nenhum pedido encontrado"}
                </strong>
                <span>
                  {!carregando &&
                    (aba === "FILA" && !linhas.length
                      ? "Os pedidos pagos aparecem aqui até a entrega."
                      : "Confira os filtros da consulta.")}
                </span>
              </div>
            )}
          </div>
          <footer className="prt-count">
            <span>
              {visiveis.length} pedidos · Página {paginaAtual + 1} de {paginas}
            </span>
            <div className="prt-pagination">
              <button
                disabled={paginaAtual === 0}
                onClick={() => setPagina(paginaAtual - 1)}
              >
                Anterior
              </button>
              <button
                disabled={paginaAtual + 1 >= paginas}
                onClick={() => setPagina(paginaAtual + 1)}
              >
                Próxima
              </button>
            </div>
          </footer>
        </div>
      </div>
      {cupom &&
        createPortal(
          <div className="prt-order-overlay">
            <section
              className="prt-order-dialog prt-cupom-dialog"
              role="dialog"
              aria-modal="true"
              aria-label="Visualização do cupom"
            >
              <header className="prt-order-header">
                <div>
                  <small>COMPROVANTE</small>
                  <h2>Cupom #{cupom.id}</h2>
                </div>
                <button autoFocus onClick={fecharCupom}>
                  Fechar ×
                </button>
              </header>
              <div className="prt-order-content">
                {erroCupom && <p role="alert">{erroCupom}</p>}
                {carregandoCupom ? (
                  <p>Consultando cupom…</p>
                ) : cupom.texto ? (
                  <pre className="prt-cupom-paper">{cupom.texto.trimEnd()}</pre>
                ) : (
                  <button onClick={() => visualizarCupom(cupom.id)}>
                    Tentar novamente
                  </button>
                )}
              </div>
              <footer className="prt-order-footer">
                <div>
                  <small>
                    Selecione a impressora no navegador ou use o equipamento
                    configurado.
                  </small>
                </div>
                <div>
                  <button disabled={!cupom.texto} onClick={imprimirNavegador}>
                    Imprimir / PDF
                  </button>
                  {aoImprimir && (
                    <button
                      disabled={ocupado || !cupom.texto}
                      onClick={() => executar(() => aoImprimir(cupom.id))}
                    >
                      Impressão direta
                    </button>
                  )}
                </div>
              </footer>
            </section>
          </div>,
          document.body,
        )}
      {selecionado &&
        createPortal(
          <div
            className="prt-order-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget) fecharDetalhes();
            }}
          >
            <section
              className="prt-order-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="prt-order-title"
            >
              <header className="prt-order-header">
                <div>
                  <small>CONSULTA DE VENDA</small>
                  <h2 id="prt-order-title">Pedido #{selecionado.id}</h2>
                </div>
                <button autoFocus type="button" onClick={fecharDetalhes}>
                  Fechar ×
                </button>
              </header>
              <div className="prt-order-content">
                <div className="prt-order-info">
                  <div>
                    <small>Cliente</small>
                    <strong>
                      {detalhe?.clienteNome ||
                        selecionado.clienteNome ||
                        "Consumidor final"}
                    </strong>
                  </div>
                  <div>
                    <small>Data da venda</small>
                    <strong>
                      {selecionado.criadoEm
                        ? new Date(selecionado.criadoEm).toLocaleString("pt-BR")
                        : "—"}
                    </strong>
                  </div>
                  <div>
                    <small>Situação</small>
                    <strong>
                      {selecionado.status === "FINALIZADO"
                        ? selecionado.entregueEm
                          ? "Entregue"
                          : "Aguardando retirada"
                        : selecionado.status || "—"}
                    </strong>
                  </div>
                </div>
                <h3>Produtos do pedido</h3>
                {erroDetalhe ? (
                  <div role="alert">
                    {erroDetalhe}{" "}
                    <button onClick={() => abrirDetalhes(selecionado)}>
                      Tentar novamente
                    </button>
                  </div>
                ) : !detalhe ? (
                  <p>Carregando itens…</p>
                ) : (
                  <div className="prt-order-table">
                    <table>
                      <thead>
                        <tr>
                          <th>Produto</th>
                          <th>Qtd.</th>
                          <th>Unitário</th>
                          <th>Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detalhe.itens.map((i, n) => (
                          <tr key={i.id ?? n}>
                            <td>
                              <strong>
                                {i.produtoNome ||
                                  i.produto?.nome ||
                                  `Produto #${i.produtoId}`}
                              </strong>
                              {i.tamanhoNome && <small>{i.tamanhoNome}</small>}
                              {Array.isArray(i.adicionais) &&
                                i.adicionais.map((a, k) => (
                                  <small key={k}>
                                    {a.adicionalNome ||
                                      a.nome ||
                                      `Adicional #${a.adicionalId}`}
                                  </small>
                                ))}
                              {i.observacao && (
                                <small>Obs.: {i.observacao}</small>
                              )}
                            </td>
                            <td>{i.quantidade}</td>
                            <td>
                              {i.precoUnitario == null
                                ? "—"
                                : moeda(i.precoUnitario)}
                            </td>
                            <td>{moeda(i.total)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {!detalhe.itens.length && <p>Pedido sem itens.</p>}
                  </div>
                )}
              </div>
              <footer className="prt-order-footer">
                <div>
                  <small>Total do pedido</small>
                  <strong>{moeda(detalhe?.total ?? selecionado.total)}</strong>
                </div>
                <div>
                  {aoImprimir &&
                    (selecionado.status === "FINALIZADO" || aba === "FILA") && (
                      <button
                        disabled={ocupado}
                        onClick={() => visualizarCupom(selecionado.id)}
                      >
                        Visualizar cupom
                      </button>
                    )}
                  <button onClick={fecharDetalhes}>Voltar</button>
                </div>
              </footer>
            </section>
          </div>,
          document.body,
        )}
    </section>
  );
}
