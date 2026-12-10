import { useEffect, useRef, useState } from "react";
import {
  Printer,
  Save,
  RefreshCw,
  Eye,
  Settings2,
  FileText,
} from "lucide-react";
import api, { mensagemErro } from "../services/api";
import "../styles/impressora.css";

const BASE = "/impressora/configuracao";
const FILA = "/impressora/fila";
const SETORES = ["GERAL", "COZINHA", "CAIXA", "DELIVERY"];
const STATUS = [
  "PENDENTE",
  "PROCESSANDO",
  "ENVIADO",
  "FALHA",
  "INCERTO",
  "CANCELADO",
];
const normalizar = (d) => ({
  descricao: d.descricao || "Impressora",
  modo: d.modo || "ARQUIVO",
  nomeImpressora: d.nomeImpressora || "",
  ip: d.ip || "",
  porta: d.porta ?? 9100,
  larguraBobina: d.larguraBobina ?? 80,
  quantidadeVias: d.quantidadeVias ?? 1,
  ativo: d.ativo ?? true,
  impressaoAutomatica: d.impressaoAutomatica ?? true,
  corteAutomatico: d.corteAutomatico ?? true,
});
const data = (v) => (v ? new Date(v).toLocaleString("pt-BR") : "—");
const rotulo = (v) => String(v || "").replaceAll("_", " ");
export default function Impressora() {
  const [aba, setAba] = useState("config");
  const [setor, setSetor] = useState("GERAL");
  const [configs, setConfigs] = useState([]);
  const [config, setConfig] = useState(null);
  const [salva, setSalva] = useState(null);
  const [dispositivos, setDispositivos] = useState([]);
  const [padrao, setPadrao] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState(null);
  const [filtro, setFiltro] = useState("");
  const [pagina, setPagina] = useState(0);
  const [lista, setLista] = useState({ content: [], totalPages: 0 });
  const [resumo, setResumo] = useState({});
  const [visual, setVisual] = useState(null);
  const lock = useRef(false);
  const alterado = JSON.stringify(config) !== JSON.stringify(salva);
  const herdado = setor !== "GERAL" && !configs.some((c) => c.setor === setor);
  const campo = (k, v) => setConfig((c) => ({ ...c, [k]: v }));
  const aviso = (texto, erro = false) => setMensagem({ texto, erro });
  async function executar(fn) {
    if (lock.current) return;
    lock.current = true;
    setOcupado(true);
    setMensagem(null);
    try {
      await fn();
    } catch (e) {
      aviso(mensagemErro(e), true);
    } finally {
      lock.current = false;
      setOcupado(false);
    }
  }
  async function carregarConfig(s) {
    const [a, b] = await Promise.all([api.get(BASE), api.get(`${BASE}/${s}`)]);
    setConfigs(a.data);
    const c = normalizar(b.data);
    setConfig(c);
    setSalva(c);
    setSetor(s);
  }
  async function dispositivosAtualizar() {
    const { data: d } = await api.get("/impressora/disponiveis");
    setDispositivos(Array.isArray(d.impressoras) ? d.impressoras : []);
    setPadrao(d.impressoraPadrao || "");
    if (d.erro) aviso(d.erro, true);
  }
  async function carregarFila(p = pagina, f = filtro) {
    const [a, b] = await Promise.all([
      api.get(FILA, {
        params: { pagina: p, tamanho: 20, ...(f ? { status: f } : {}) },
      }),
      api.get(`${FILA}/resumo`),
    ]);
    setLista(a.data);
    setResumo(b.data);
    setPagina(p);
    setFiltro(f);
  }
  useEffect(() => {
    executar(async () => {
      await carregarConfig("GERAL");
      await dispositivosAtualizar();
    });
  }, []);
  function trocarSetor(s) {
    if (alterado && !window.confirm("Descartar alterações não salvas?")) return;
    executar(() => carregarConfig(s));
  }
  function trocarAba(a) {
    if (lock.current) return;
    setAba(a);
    if (a === "fila") executar(() => carregarFila(0, filtro));
  }
  async function salvar(e) {
    e.preventDefault();
    await executar(async () => {
      const c = {
        ...config,
        descricao: config.descricao.trim(),
        nomeImpressora: config.nomeImpressora.trim(),
        ip: config.ip.trim(),
        porta: Number(config.porta),
        larguraBobina: Number(config.larguraBobina),
        quantidadeVias: Number(config.quantidadeVias),
      };
      if (!c.descricao || (c.modo === "USB" && !c.nomeImpressora))
        throw new Error("Informe a descrição e a impressora USB.");
      if (c.modo === "REDE" && !/^\d{1,3}(\.\d{1,3}){3}$/.test(c.ip))
        throw new Error("Informe um IPv4 válido.");
      await api.put(`${BASE}/${setor}`, c);
      await carregarConfig(setor);
      aviso("Configuração salva.");
    });
  }
  function testar() {
    executar(async () => {
      const { data: d } = await api.post(`${BASE}/${setor}/teste`);
      aviso(`Teste #${d.id} registrado na fila.`);
    });
  }
  function modelo() {
    const linha = "=".repeat(Number(config.larguraBobina) === 58 ? 32 : 48);
    return [
      "PIZZARIA PDV PRO",
      linha,
      "TESTE DE IMPRESSÃO",
      `Setor: ${setor}`,
      `Bobina: ${config.larguraBobina} mm`,
      data(new Date()),
      linha,
      "Produto de exemplo",
      "TOTAL: R$ 10,00",
      linha,
      "SEM VALOR FISCAL",
    ].join("\n");
  }
  function imprimir(texto, largura = 80) {
    const w = window.open("", "_blank", "width=520,height=720");
    if (!w) {
      aviso("Permita a abertura de janelas para imprimir.", true);
      return;
    }
    const d = w.document;
    d.title = "Documento de impressão";
    const css = d.createElement("style");
    css.textContent = `@page{margin:3mm}body{margin:0;color:#000;background:#fff}pre{width:${largura === 58 ? 50 : 72}mm;max-width:100%;margin:auto;font:9pt monospace;white-space:pre-wrap;overflow-wrap:anywhere}`;
    d.head.append(css);
    const pre = d.createElement("pre");
    pre.textContent = texto;
    d.body.append(pre);
    w.focus();
    w.setTimeout(() => w.print(), 250);
  }
  function acao(item, op) {
    if (lock.current) return;
    const perguntas = {
      reimprimir:
        "Solicitar uma via adicional? Se houver uma solicitação sem confirmação, a mesma chave será reutilizada.",
      cancelar: "Cancelar este documento da fila?",
      recuperar:
        "Confirma que verificou a impressora e que o documento NÃO saiu? Uma nova via será criada.",
      "tentar-novamente": "Tentar enviar novamente?",
    };
    if (!window.confirm(perguntas[op])) return;
    executar(async () => {
      let registro;
      try {
        const resposta = await api.post(
          `${FILA}/${item.id}/${op}`,
          op === "recuperar" ? { confirmouNaoImpressao: true } : {},
        );
        registro = resposta.data;
      } catch (e) {
        const status = e.response?.status;
        if (!status || status >= 500) {
          aviso(
            op === "reimprimir"
              ? "Reimpressão sem confirmação. Consulte o histórico ou repita a mesma solicitação para recuperar o registro."
              : "Operação sem confirmação. Consulte a fila antes de repetir.",
            true,
          );
          return;
        }
        aviso(mensagemErro(e), true);
        return;
      }
      const texto = registro?.id
        ? `Solicitação confirmada: documento #${registro.id}.`
        : "Solicitação respondida pelo servidor.";
      try {
        await carregarFila();
        aviso(texto);
      } catch {
        aviso(
          `${texto} Não foi possível atualizar a fila. Use Atualizar, sem repetir a operação.`,
          true,
        );
      }
    });
  }
  function imprimirVisual() {
    if (!visual) return;
    if (visual.id && visual.status !== "ENVIADO") {
      aviso(
        "Consulte a situação do documento antes de imprimir outra via.",
        true,
      );
      return;
    }
    if (
      visual.id &&
      !window.confirm(
        "Imprimir uma via adicional pelo navegador, fora da fila de impressão?",
      )
    )
      return;
    const largura =
      visual.largura ||
      (visual.conteudo.split("\n").some((linha) => linha.length > 32)
        ? 80
        : 58);
    imprimir(
      visual.id
        ? "VIA ADICIONAL - NAVEGADOR\n\n" + visual.conteudo
        : visual.conteudo,
      largura,
    );
  }
  const btn = "imp-pro-btn secundario";
  return (
    <section className="imp-pro imp-central-v2">
      <header className="imp-pro-header">
        <div className="imp-pro-identidade">
          <Printer size={23} />
          <div>
            <h2>Central de impressão</h2>
            <p>Configuração por setor e acompanhamento de documentos</p>
          </div>
        </div>
        <button
          className={btn}
          disabled={ocupado}
          onClick={() =>
            executar(() =>
              aba === "fila" ? carregarFila() : dispositivosAtualizar(),
            )
          }
        >
          <RefreshCw size={16} /> Atualizar
        </button>
      </header>
      <nav style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <button
          className={
            "imp-pro-btn " + (aba === "config" ? "primario" : "secundario")
          }
          disabled={ocupado}
          onClick={() => trocarAba("config")}
        >
          <Settings2 size={16} /> Configuração
        </button>
        <button
          className={
            "imp-pro-btn " + (aba === "fila" ? "primario" : "secundario")
          }
          disabled={ocupado}
          onClick={() => trocarAba("fila")}
        >
          <FileText size={16} /> Fila e histórico
        </button>
      </nav>
      {mensagem && (
        <div
          role={mensagem.erro ? "alert" : "status"}
          className={"imp-pro-mensagem " + (mensagem.erro ? "erro" : "sucesso")}
          style={{ padding: "6px 10px", fontSize: 13 }}
        >
          {mensagem.texto}
          <button className={btn} onClick={() => setMensagem(null)}>
            ×
          </button>
        </div>
      )}
      {aba === "config" && (
        <>
          <div className="imp-pro-modos" style={{ marginBottom: 12 }}>
            {SETORES.map((s) => (
              <button
                key={s}
                disabled={ocupado}
                className={"imp-pro-modo " + (s === setor ? "ativo" : "")}
                onClick={() => trocarSetor(s)}
              >
                <Printer size={16} />
                <div>
                  <strong>{s}</strong>
                  <small>
                    {configs.find((c) => c.setor === s)?.modo ||
                      "Configuração geral"}
                  </small>
                </div>
              </button>
            ))}
          </div>
          {config ? (
            <div className="imp-pro-grade">
              <form className="imp-pro-painel" onSubmit={salvar}>
                <div className="imp-pro-painel-titulo">
                  <h3>{setor} · Configuração</h3>
                </div>
                {herdado && (
                  <small>
                    Utilizando configuração geral. Salve para criar uma
                    configuração própria.
                  </small>
                )}
                <fieldset className="imp-pro-campos" disabled={ocupado}>
                  <div className="imp-pro-campo">
                    <label>
                      Descrição
                      <input
                        required
                        maxLength={100}
                        value={config.descricao}
                        onChange={(e) => campo("descricao", e.target.value)}
                      />
                    </label>
                  </div>
                  <div className="imp-pro-campo">
                    <label>
                      Conexão
                      <select
                        value={config.modo}
                        onChange={(e) => campo("modo", e.target.value)}
                      >
                        <option value="ARQUIVO">Arquivo (teste)</option>
                        <option value="USB">USB / impressora instalada</option>
                        <option value="REDE">Rede TCP/IP</option>
                      </select>
                    </label>
                  </div>
                  {config.modo === "USB" && (
                    <div className="imp-pro-campo">
                      <label>
                        Impressora
                        <select
                          required
                          value={config.nomeImpressora}
                          onChange={(e) =>
                            campo("nomeImpressora", e.target.value)
                          }
                        >
                          <option value="">Selecione</option>
                          {[
                            ...new Set([
                              ...dispositivos,
                              ...(config.nomeImpressora
                                ? [config.nomeImpressora]
                                : []),
                            ]),
                          ].map((n) => (
                            <option key={n}>{n}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                  )}
                  {config.modo === "REDE" && (
                    <div className="imp-pro-linha">
                      <div className="imp-pro-campo">
                        <label>
                          IPv4
                          <input
                            required
                            value={config.ip}
                            onChange={(e) => campo("ip", e.target.value)}
                          />
                        </label>
                      </div>
                      <div className="imp-pro-campo">
                        <label>
                          Porta
                          <input
                            type="number"
                            min="1"
                            max="65535"
                            required
                            value={config.porta}
                            onChange={(e) => campo("porta", e.target.value)}
                          />
                        </label>
                      </div>
                    </div>
                  )}
                  <div className="imp-pro-linha">
                    <div className="imp-pro-campo">
                      <label>
                        Bobina
                        <select
                          value={config.larguraBobina}
                          onChange={(e) =>
                            campo("larguraBobina", Number(e.target.value))
                          }
                        >
                          <option value={58}>58 mm</option>
                          <option value={80}>80 mm</option>
                        </select>
                      </label>
                    </div>
                    <div className="imp-pro-campo">
                      <label>
                        Vias
                        <input
                          type="number"
                          min="1"
                          max="5"
                          required
                          value={config.quantidadeVias}
                          onChange={(e) =>
                            campo("quantidadeVias", e.target.value)
                          }
                        />
                      </label>
                    </div>
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
                    {[
                      ["ativo", "Ativa"],
                      ["impressaoAutomatica", "Automática"],
                      ["corteAutomatico", "Corte automático"],
                    ].map(([k, t]) => (
                      <label key={k}>
                        <input
                          type="checkbox"
                          checked={config[k]}
                          onChange={(e) => campo(k, e.target.checked)}
                        />{" "}
                        {t}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className="imp-pro-rodape">
                  <small>
                    {alterado
                      ? "Alterações não salvas"
                      : "Configuração carregada"}
                  </small>
                  <button
                    type="button"
                    className={btn}
                    disabled={ocupado || !alterado}
                    onClick={() => setConfig({ ...salva })}
                  >
                    Restaurar
                  </button>
                  <button
                    className="imp-pro-btn primario"
                    disabled={ocupado || (!alterado && !herdado)}
                  >
                    <Save size={16} /> Salvar
                  </button>
                </div>
              </form>
              <aside className="imp-pro-lateral">
                <section className="imp-pro-painel">
                  <h3>Dispositivos do servidor</h3>
                  <div className="imp-pro-dispositivos">
                    {dispositivos.length ? (
                      dispositivos.map((n) => (
                        <div className="imp-pro-dispositivo" key={n}>
                          <Printer size={16} />
                          <span>
                            {n}
                            {n === padrao ? " · Padrão" : ""}
                          </span>
                          <button
                            className={btn}
                            disabled={ocupado}
                            onClick={() =>
                              setConfig((c) => ({
                                ...c,
                                modo: "USB",
                                nomeImpressora: n,
                              }))
                            }
                          >
                            Selecionar
                          </button>
                        </div>
                      ))
                    ) : (
                      <p>Nenhum dispositivo localizado.</p>
                    )}
                  </div>
                </section>
                <section className="imp-pro-painel">
                  <h3>Teste e visualização</h3>
                  <div className="imp-pro-testes">
                    <button
                      className={btn}
                      onClick={() =>
                        setVisual({
                          conteudo: modelo(),
                          largura: config.larguraBobina,
                        })
                      }
                    >
                      <Eye size={16} /> Visualizar modelo
                    </button>
                    <button
                      className={btn}
                      onClick={() => imprimir(modelo(), config.larguraBobina)}
                    >
                      Imprimir pelo navegador
                    </button>
                    <button
                      className="imp-pro-btn primario"
                      disabled={ocupado || alterado || !config.ativo}
                      onClick={testar}
                    >
                      <Printer size={16} /> Enviar teste
                    </button>
                    <small>
                      Envio não confirma saída física. Modo arquivo gera texto
                      no servidor.
                    </small>
                  </div>
                </section>
              </aside>
            </div>
          ) : (
            <p>
              Configuração não carregada.{" "}
              <button
                className={btn}
                onClick={() => executar(() => carregarConfig(setor))}
              >
                Tentar novamente
              </button>
            </p>
          )}
        </>
      )}
      {aba === "fila" && (
        <section className="imp-pro-painel">
          <div className="imp-pro-resumo-grade">
            {STATUS.map((s) => (
              <button
                key={s}
                className={btn}
                disabled={ocupado}
                onClick={() => executar(() => carregarFila(0, s))}
              >
                {s}: {resumo[s.toLowerCase()] ?? "—"}
              </button>
            ))}
          </div>
          <div className="imp-pro-linha" style={{ margin: "12px 0" }}>
            <label>
              Status{" "}
              <select
                value={filtro}
                disabled={ocupado}
                onChange={(e) =>
                  executar(() => carregarFila(0, e.target.value))
                }
              >
                <option value="">Todos</option>
                {STATUS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>
          <div style={{ overflow: "auto", maxHeight: "52vh" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: 13,
                textAlign: "left",
              }}
            >
              <thead>
                <tr>
                  {[
                    "ID / Pedido",
                    "Documento",
                    "Setor",
                    "Status",
                    "Data",
                    "Ações",
                  ].map((t) => (
                    <th key={t} style={{ padding: 8 }}>
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lista.content.map((i) => (
                  <tr key={i.id} style={{ borderTop: "1px solid #8884" }}>
                    <td style={{ padding: 8 }}>
                      #{i.id} / {i.pedidoId ?? "—"}
                    </td>
                    <td>{rotulo(i.tipoDocumento)}</td>
                    <td>{i.setor}</td>
                    <td>
                      {i.status === "ENVIADO" &&
                      /\.txt$/i.test(i.impressoraDestino || "")
                        ? "ARQUIVO GERADO"
                        : i.status}
                      {i.reimpressao && (
                        <small style={{ display: "block" }}>
                          Via adicional de #{i.impressaoOrigemId}
                        </small>
                      )}
                      {i.ultimoErro && (
                        <small style={{ display: "block", maxWidth: 180 }}>
                          {i.ultimoErro}
                        </small>
                      )}
                    </td>
                    <td>{data(i.criadoEm)}</td>
                    <td>
                      <div
                        style={{ display: "flex", flexWrap: "wrap", gap: 4 }}
                      >
                        <button
                          className={btn}
                          disabled={ocupado}
                          onClick={() =>
                            executar(async () => {
                              const { data: d } = await api.get(
                                `${FILA}/${i.id}`,
                              );
                              setVisual(d);
                            })
                          }
                        >
                          Ver
                        </button>
                        {i.status === "ENVIADO" && (
                          <button
                            className={btn}
                            disabled={ocupado}
                            onClick={() => acao(i, "reimprimir")}
                          >
                            Reimprimir
                          </button>
                        )}
                        {i.status === "FALHA" && (
                          <button
                            className={btn}
                            disabled={ocupado}
                            onClick={() => acao(i, "tentar-novamente")}
                          >
                            Tentar novamente
                          </button>
                        )}
                        {i.status === "INCERTO" && (
                          <button
                            className={btn}
                            disabled={ocupado}
                            onClick={() => acao(i, "recuperar")}
                          >
                            Recuperar
                          </button>
                        )}
                        {["PENDENTE", "FALHA"].includes(i.status) && (
                          <button
                            className={btn}
                            disabled={ocupado}
                            onClick={() => acao(i, "cancelar")}
                          >
                            Cancelar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!lista.content.length && <p>Nenhum documento encontrado.</p>}
          </div>
          <div className="imp-pro-rodape">
            <button
              className={btn}
              disabled={ocupado || pagina === 0}
              onClick={() => executar(() => carregarFila(pagina - 1))}
            >
              Anterior
            </button>
            <span>
              Página {pagina + 1} de {Math.max(1, lista.totalPages)}
            </span>
            <button
              className={btn}
              disabled={ocupado || pagina + 1 >= lista.totalPages}
              onClick={() => executar(() => carregarFila(pagina + 1))}
            >
              Próxima
            </button>
          </div>
        </section>
      )}
      {visual && (
        <div className="imp-pro-modal-fundo">
          <section
            className="imp-pro-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Documento de impressão"
          >
            <header className="imp-pro-modal-header">
              <h3>
                {visual.id ? `Documento #${visual.id}` : "Modelo de teste"}
              </h3>
            </header>
            <div className="imp-pro-modal-corpo">
              <pre className="imp-pro-cupom">{visual.conteudo}</pre>
            </div>
            <footer className="imp-pro-modal-rodape">
              <button className={btn} onClick={() => setVisual(null)}>
                Fechar
              </button>
              <button
                className="imp-pro-btn primario"
                disabled={Boolean(visual.id && visual.status !== "ENVIADO")}
                onClick={imprimirVisual}
              >
                Imprimir / PDF
              </button>
            </footer>
          </section>
        </div>
      )}
    </section>
  );
}
