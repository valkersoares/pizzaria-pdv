import { useEffect, useRef, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import api, { mensagemErro } from "../../services/api";
import DeliveryImpressao from "./DeliveryImpressao";

const porPagina = 15;
const moeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
const dataHora = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
});

function etapa(pedido) {
  if (pedido.status === "CANCELADO") return "Cancelado / estornado";
  if (pedido.entregueEm) return "Entregue";
  if (pedido.status === "FINALIZADO") {
    if (pedido.despachadoEm) return "Em rota";
    if (pedido.aguardandoEnvioDesde) return "Aguardando despacho";
    return "Pago sem acompanhamento";
  }
  if (pedido.status === "ABERTO") return "Em aberto";
  return (
    { EM_PREPARO: "Em preparo", PRONTO: "Pronto", EM_ENTREGA: "Em entrega" }[
      pedido.status
    ] || pedido.status
  );
}

const etapasDespacho = ["Aguardando despacho", "Em rota"];

function horarioPedido(pedido) {
  return (
    pedido.entregueEm ||
    pedido.despachadoEm ||
    pedido.finalizadoEm ||
    pedido.criadoEm
  );
}

function formatarHorario(horario) {
  const data = new Date(horario || "");
  return Number.isFinite(data.getTime()) ? dataHora.format(data) : "—";
}

function tempoNaEtapa(horario, agora) {
  const inicio = new Date(horario || "").getTime();
  if (!Number.isFinite(inicio)) return null;
  const minutos = Math.max(0, Math.floor((agora - inicio) / 60000));
  return minutos < 60
    ? `${minutos} min`
    : `${Math.floor(minutos / 60)} h ${minutos % 60} min`;
}

export default function PdvDeliveryPedidos({
  aba,
  bloqueado,
  aoEditar,
  aoCancelar,
  versao,
  gerencia,
}) {
  const [pedidos, setPedidos] = useState([]);
  const [entregadores, setEntregadores] = useState([]);
  const [erroEntregadores, setErroEntregadores] = useState("");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [acao, setAcao] = useState(false);
  const [busca, setBusca] = useState("");
  const [pagina, setPagina] = useState(0);
  const [inicio, setInicio] = useState("");
  const [fim, setFim] = useState("");
  const [situacaoFiltro, setSituacaoFiltro] = useState("");
  const [agora, setAgora] = useState(Date.now);
  const [selecao, setSelecao] = useState({});
  const [cadastro, setCadastro] = useState(false);
  const [impressao, setImpressao] = useState(null);
  const trava = useRef(false);
  const consultaAtual = useRef(0);
  const listaRef = useRef(null);

  async function consultar() {
    const consulta = ++consultaAtual.current;
    setCarregando(true);
    setErro("");
    setErroEntregadores("");
    const [lista, equipe] = await Promise.allSettled([
      api.get("/pedidos", { params: { tipo: "DELIVERY" } }),
      api.get("/entregadores"),
    ]);
    if (consulta !== consultaAtual.current) return;
    if (lista.status === "fulfilled" && Array.isArray(lista.value.data)) {
      setPedidos(lista.value.data);
    } else {
      setErro("Não foi possível atualizar os pedidos.");
    }
    if (equipe.status === "fulfilled" && Array.isArray(equipe.value.data)) {
      setEntregadores(equipe.value.data);
    } else {
      setEntregadores([]);
      setErroEntregadores("Não foi possível consultar os entregadores.");
    }
    setCarregando(false);
  }

  useEffect(() => {
    consultar();
    return () => {
      ++consultaAtual.current;
    };
  }, [versao]);

  useEffect(() => {
    if (aba !== "EXPEDICAO") return;
    const timer = setInterval(() => setAgora(Date.now()), 30000);
    return () => clearInterval(timer);
  }, [aba]);

  async function executar(operacao, sucesso) {
    if (trava.current || carregando || bloqueado) return;
    trava.current = true;
    setAcao(true);
    setAviso("");
    setErro("");
    try {
      if ((await operacao()) === false) return;
      setAviso(sucesso);
      await consultar();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      trava.current = false;
      setAcao(false);
    }
  }

  function visualizarImpressao(pedido, tipo) {
    setImpressao({
      pedidoId: pedido.id,
      tipo,
      somenteConsulta: pedido.status === "CANCELADO",
    });
  }

  const termo = busca.trim().replace(/^#/, "").toLocaleLowerCase("pt-BR");
  const expedicao = aba === "EXPEDICAO";
  const historico = aba === "HISTORICO";
  const base = pedidos.filter((pedido) => {
    const emOperacao = etapasDespacho.includes(etapa(pedido));
    if (aba === "ABERTOS") return pedido.status === "ABERTO";
    return expedicao ? emOperacao : pedido.status !== "ABERTO" && !emOperacao;
  });
  const situacoes = [...new Set(base.map(etapa))].sort();
  const exibidos = base
    .filter((pedido) => {
      const dia = String(horarioPedido(pedido) || "").slice(0, 10);
      return (
        (!situacaoFiltro || etapa(pedido) === situacaoFiltro) &&
        (!inicio || (dia && dia >= inicio)) &&
        (!fim || (dia && dia <= fim)) &&
        [
          pedido.id,
          pedido.clienteNome,
          pedido.clienteTelefone,
          pedido.enderecoEntrega,
        ]
          .join(" ")
          .toLocaleLowerCase("pt-BR")
          .includes(termo)
      );
    })
    .sort((a, b) =>
      expedicao
        ? String(a.despachadoEm || a.aguardandoEnvioDesde).localeCompare(
            String(b.despachadoEm || b.aguardandoEnvioDesde),
          ) || a.id - b.id
        : String(horarioPedido(b) || "").localeCompare(
            String(horarioPedido(a) || ""),
          ) || b.id - a.id,
    );

  const paginas = Math.max(1, Math.ceil(exibidos.length / porPagina));
  const atual = Math.min(pagina, paginas - 1);
  const indisponivel = bloqueado || acao || carregando;
  const titulo = {
    ABERTOS: "Pedidos em aberto",
    EXPEDICAO: "Despacho e entregas",
    HISTORICO: "Histórico do delivery",
  }[aba];

  function irParaPagina(numero) {
    setPagina(numero);
    if (listaRef.current) listaRef.current.scrollTop = 0;
  }

  function renderizarPedido(p) {
    const situacao = etapa(p);
    const entregador = entregadores.find((item) => item.id === p.entregadorId);
    const horario = horarioPedido(p);
    return (
      <article className="dl-pedido" key={p.id}>
        <div className="dl-pedido-info">
          <small>
            #{p.id}
            {horario ? " · " + formatarHorario(horario) : ""}
          </small>
          <strong>{p.clienteNome || "Cliente sem nome"}</strong>
          {p.clienteTelefone && <span>{p.clienteTelefone}</span>}
          {p.enderecoEntrega && <span>{p.enderecoEntrega}</span>}
        </div>
        <div className="dl-pedido-status">
          {expedicao ? (
            <span className="dl-tempo" title="Tempo nesta etapa">
              {tempoNaEtapa(horario, agora) || "—"}
            </span>
          ) : (
            <span className="dl-situacao">{situacao}</span>
          )}
          <strong>{moeda.format(Number(p.total || 0))}</strong>
          {p.despachadoEm && (
            <small>
              {entregador?.nome ||
                (p.entregadorId
                  ? "Entregador #" + p.entregadorId
                  : "Equipe própria")}
            </small>
          )}
        </div>
        <div className="dl-pedido-acoes">
          <button
            type="button"
            className="dl-secundario"
            disabled={indisponivel}
            onClick={() => visualizarImpressao(p, "COZINHA")}
          >
            Conferir itens
          </button>
          {aba === "ABERTOS" && (
            <>
              <button
                type="button"
                disabled={indisponivel}
                onClick={() => aoEditar(p.id)}
              >
                Continuar atendimento
              </button>
              <button
                type="button"
                className="dl-secundario"
                disabled={indisponivel}
                onClick={() => {
                  if (window.confirm(`Cancelar o pedido em aberto #${p.id}?`)) {
                    executar(
                      () => aoCancelar(p.id),
                      `Pedido #${p.id} cancelado.`,
                    );
                  }
                }}
              >
                Cancelar pedido
              </button>
            </>
          )}
          {situacao === "Aguardando despacho" && (
            <>
              <select
                aria-label={`Entregador do pedido ${p.id}`}
                disabled={indisponivel || !!erroEntregadores}
                value={selecao[p.id] || ""}
                onChange={(e) =>
                  setSelecao({ ...selecao, [p.id]: e.target.value })
                }
              >
                <option value="">Equipe própria</option>
                {entregadores
                  .filter((item) => item.ativo)
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.nome}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                disabled={indisponivel}
                onClick={() => {
                  if (
                    window.confirm(
                      `Confirmar a saída do pedido #${p.id} para entrega?`,
                    )
                  ) {
                    executar(
                      () =>
                        api.patch(`/pedidos/${p.id}/despacho`, {
                          entregadorId: selecao[p.id]
                            ? Number(selecao[p.id])
                            : null,
                        }),
                      `Pedido #${p.id} em rota.`,
                    );
                  }
                }}
              >
                Despachar
              </button>
            </>
          )}
          {situacao === "Em rota" && (
            <button
              type="button"
              disabled={indisponivel}
              onClick={() => {
                if (
                  window.confirm(
                    `Confirmar que o pedido #${p.id} chegou ao cliente?`,
                  )
                ) {
                  executar(
                    () => api.patch(`/pedidos/${p.id}/entrega`),
                    `Pedido #${p.id} entregue.`,
                  );
                }
              }}
            >
              Confirmar entrega
            </button>
          )}
          {p.status === "FINALIZADO" && (
            <button
              type="button"
              className="dl-secundario"
              disabled={indisponivel}
              onClick={() => visualizarImpressao(p, "CUPOM")}
            >
              Cupom
            </button>
          )}
        </div>
      </article>
    );
  }

  return (
    <section className="dl-lista" aria-label={titulo}>
      <header className="dl-lista-ferramentas">
        <h3>{titulo}</h3>
        <label className="dl-busca">
          <Search size={16} aria-hidden="true" />
          <input
            aria-label="Pesquisar entregas"
            placeholder="Pedido, cliente, telefone ou endereço"
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value);
              irParaPagina(0);
            }}
          />
        </label>
        {aba === "EXPEDICAO" && gerencia && (
          <button
            type="button"
            disabled={indisponivel}
            aria-expanded={cadastro}
            onClick={() => setCadastro(!cadastro)}
          >
            Cadastrar entregador
          </button>
        )}
        <button type="button" disabled={indisponivel} onClick={consultar}>
          <RefreshCw size={15} aria-hidden="true" /> Atualizar
        </button>
      </header>

      {historico && (
        <div className="dl-filtros">
          <label>
            Data de{" "}
            <input
              type="date"
              value={inicio}
              max={fim || undefined}
              onChange={(e) => {
                setInicio(e.target.value);
                irParaPagina(0);
              }}
            />
          </label>
          <label>
            Até{" "}
            <input
              type="date"
              value={fim}
              min={inicio || undefined}
              onChange={(e) => {
                setFim(e.target.value);
                irParaPagina(0);
              }}
            />
          </label>
          <label>
            Situação{" "}
            <select
              value={situacaoFiltro}
              onChange={(e) => {
                setSituacaoFiltro(e.target.value);
                irParaPagina(0);
              }}
            >
              <option value="">Todas</option>
              {situacoes.map((situacao) => (
                <option key={situacao}>{situacao}</option>
              ))}
            </select>
          </label>
          {(busca || inicio || fim || situacaoFiltro) && (
            <button
              type="button"
              onClick={() => {
                setBusca("");
                setInicio("");
                setFim("");
                setSituacaoFiltro("");
                irParaPagina(0);
              }}
            >
              Limpar filtros
            </button>
          )}
        </div>
      )}

      {erro && (
        <p className="dl-mensagem dl-erro" role="alert">
          {erro}
        </p>
      )}
      {aba === "EXPEDICAO" && erroEntregadores && (
        <p className="dl-mensagem dl-erro" role="alert">
          {erroEntregadores}
        </p>
      )}
      {aviso && (
        <p className="dl-mensagem" role="status">
          {aviso}
        </p>
      )}

      {cadastro && (
        <form
          className="dl-cadastro"
          onSubmit={(e) => {
            e.preventDefault();
            const dados = Object.fromEntries(new FormData(e.currentTarget));
            executar(async () => {
              await api.post("/entregadores", dados);
              setCadastro(false);
            }, "Entregador cadastrado.");
          }}
        >
          <label>
            Nome <input name="nome" maxLength={150} required />
          </label>
          <label>
            Telefone <input name="telefone" type="tel" maxLength={20} />
          </label>
          <label>
            Veículo <input name="veiculo" maxLength={50} />
          </label>
          <button disabled={indisponivel}>Salvar entregador</button>
        </form>
      )}

      <div
        className="dl-lista-rolagem"
        ref={listaRef}
        role="region"
        aria-label="Resultados da consulta"
        tabIndex={0}
        aria-busy={carregando}
      >
        {!expedicao && !exibidos.length && !erro && (
          <p className="dl-vazio">
            {carregando ? "Consultando pedidos…" : "Nenhum pedido encontrado."}
          </p>
        )}
        {expedicao ? (
          <div className="dl-expedicao">
            {etapasDespacho.map((situacao) => {
              const grupo = exibidos.filter(
                (pedido) => etapa(pedido) === situacao,
              );
              return (
                <section
                  className="dl-etapa"
                  key={situacao}
                  aria-label={situacao}
                >
                  <h4>
                    {situacao} <span>{grupo.length}</span>
                  </h4>
                  <div
                    className="dl-etapa-pedidos"
                    tabIndex={0}
                    role="region"
                    aria-label={`Pedidos em ${situacao.toLocaleLowerCase("pt-BR")}`}
                  >
                    {!grupo.length && !erro && (
                      <p className="dl-vazio">
                        {carregando
                          ? "Consultando…"
                          : "Nenhum pedido nesta etapa."}
                      </p>
                    )}
                    {grupo.map(renderizarPedido)}
                  </div>
                </section>
              );
            })}
          </div>
        ) : historico && exibidos.length ? (
          <table className="dl-historico">
            <thead>
              <tr>
                <th scope="col">Pedido</th>
                <th scope="col">Cliente</th>
                <th scope="col">Data do registro</th>
                <th scope="col">Situação</th>
                <th scope="col">Total</th>
                <th scope="col">Ações</th>
              </tr>
            </thead>
            <tbody>
              {exibidos
                .slice(atual * porPagina, (atual + 1) * porPagina)
                .map((p) => (
                  <tr key={p.id}>
                    <th scope="row">#{p.id}</th>
                    <td>
                      {p.clienteNome || "Cliente sem nome"}
                      {p.enderecoEntrega && <small>{p.enderecoEntrega}</small>}
                    </td>
                    <td>{formatarHorario(horarioPedido(p))}</td>
                    <td>
                      <span
                        className="dl-situacao"
                        data-status={
                          p.status === "CANCELADO"
                            ? "cancelado"
                            : p.entregueEm
                              ? "entregue"
                              : undefined
                        }
                      >
                        {etapa(p)}
                      </span>
                    </td>
                    <td>{moeda.format(Number(p.total || 0))}</td>
                    <td>
                      <div className="dl-pedido-acoes">
                        <button
                          type="button"
                          disabled={indisponivel}
                          aria-label={`Itens do pedido ${p.id}`}
                          onClick={() => visualizarImpressao(p, "COZINHA")}
                        >
                          Itens
                        </button>
                        {p.status === "FINALIZADO" && (
                          <button
                            type="button"
                            disabled={indisponivel}
                            onClick={() => visualizarImpressao(p, "CUPOM")}
                          >
                            Cupom
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        ) : (
          exibidos
            .slice(atual * porPagina, (atual + 1) * porPagina)
            .map(renderizarPedido)
        )}
      </div>
      {!expedicao && (
        <footer className="dl-paginacao">
          <span>
            {exibidos.length} pedidos · Página {atual + 1} de {paginas}
          </span>
          <button
            type="button"
            disabled={atual === 0}
            onClick={() => irParaPagina(atual - 1)}
          >
            Anterior
          </button>
          <button
            type="button"
            disabled={atual + 1 >= paginas}
            onClick={() => irParaPagina(atual + 1)}
          >
            Próxima
          </button>
        </footer>
      )}
      {impressao && (
        <DeliveryImpressao {...impressao} aoFechar={() => setImpressao(null)} />
      )}
    </section>
  );
}
