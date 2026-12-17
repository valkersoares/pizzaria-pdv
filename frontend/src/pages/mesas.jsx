import { useCallback, useEffect, useRef, useState } from "react";

import api, {
  mensagemErro,
  podeGerenciar,
  podeOperarPDV,
} from "../services/api";

import "../styles/cadastros.css";
import "../styles/mesas.css";

// ==================================================
// CONFIGURACOES
// ==================================================

const STATUS = ["LIVRE", "OCUPADA", "RESERVADA"];

const STATUS_ATIVOS = ["ABERTO", "EM_PREPARO", "PRONTO", "EM_ENTREGA"];

const INTERVALO_ATUALIZACAO = 30000;

// ==================================================
// FUNCOES AUXILIARES
// ==================================================

function dinheiro(valor) {
  const numero = Number(valor || 0);

  return (Number.isFinite(numero) ? numero : 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function asLista(dados) {
  if (Array.isArray(dados)) {
    return dados;
  }

  if (Array.isArray(dados?.content)) {
    return dados.content;
  }

  return [];
}

function normalizarStatus(status) {
  return String(status || "")
    .trim()
    .toUpperCase();
}

function inteiroPositivo(valor) {
  const numero = Number(valor);

  return Number.isSafeInteger(numero) && numero > 0 && numero <= 2147483647;
}

// ==================================================
// COMPONENTE PRINCIPAL
// ==================================================

export default function Mesas() {
  const [mesas, setMesas] = useState([]);
  const [pedidos, setPedidos] = useState([]);

  const [numero, setNumero] = useState("");
  const [capacidade, setCapacidade] = useState("4");
  const [status, setStatus] = useState("LIVRE");
  const janela = useRef(null);
  const [editando, setEditando] = useState(null);

  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  const [ocupado, setOcupado] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);

  const [ordemMesa,setOrdemMesa] = useState("numero");
  const [filtro, setFiltro] = useState("TODAS");
  const [pesquisa, setPesquisa] = useState("");
  const [ultimaAtualizacao, setUltimaAtualizacao] = useState(null);

  const bloqueioOperacao = useRef(false);
  const requisicaoAtual = useRef(null);

  const gerencial = podeGerenciar();
  const operacional = podeOperarPDV();

  // ==================================================
  // CARREGAR MESAS E COMANDAS
  // ==================================================

  const carregar = useCallback(async (manual = false) => {
    if (requisicaoAtual.current) {
      requisicaoAtual.current.abort();
    }

    const controller = new AbortController();

    requisicaoAtual.current = controller;

    setAtualizando(true);

    if (manual) {
      setErro("");
    }

    try {
      const [respostaMesas, ...respostasPedidos] = await Promise.all([
        api.get("/mesas", {
          signal: controller.signal,
        }),

        ...STATUS_ATIVOS.map((statusPedido) =>
          api.get("/pedidos", {
            params: {
              tipo: "MESA",
              status: statusPedido,
            },
            signal: controller.signal,
          }),
        ),
      ]);

      if (controller.signal.aborted || requisicaoAtual.current !== controller) {
        return;
      }

      const mesasRecebidas = asLista(respostaMesas.data).sort(
        (a, b) => Number(a.numero) - Number(b.numero),
      );

      const pedidosUnicos = new Map();

      respostasPedidos.forEach((resposta) => {
        asLista(resposta.data).forEach((pedido) => {
          if (
            pedido?.id != null &&
            pedido?.mesaId != null &&
            normalizarStatus(pedido.tipo) === "MESA" &&
            STATUS_ATIVOS.includes(normalizarStatus(pedido.status))
          ) {
            pedidosUnicos.set(String(pedido.id), pedido);
          }
        });
      });

      setMesas(mesasRecebidas);
      setPedidos([...pedidosUnicos.values()]);
      setUltimaAtualizacao(new Date());
    } catch (e) {
      if (
        !controller.signal.aborted &&
        requisicaoAtual.current === controller
      ) {
        setErro(mensagemErro(e));
      }
    } finally {
      if (requisicaoAtual.current === controller) {
        requisicaoAtual.current = null;
        setCarregando(false);
        setAtualizando(false);
      }
    }
  }, []);

  // ==================================================
  // ATUALIZACAO AUTOMATICA
  // ==================================================

  useEffect(() => {
    if (!operacional) {
      setCarregando(false);
      return;
    }

    carregar();

    const intervalo = setInterval(() => {
      if (
        !bloqueioOperacao.current &&
        !requisicaoAtual.current &&
        document.visibilityState === "visible"
      ) {
        carregar();
      }
    }, INTERVALO_ATUALIZACAO);

    function atualizarAoRetornar() {
      if (
        document.visibilityState === "visible" &&
        !bloqueioOperacao.current &&
        !requisicaoAtual.current
      ) {
        carregar();
      }
    }

    document.addEventListener("visibilitychange", atualizarAoRetornar);

    return () => {
      clearInterval(intervalo);

      requisicaoAtual.current?.abort();
      requisicaoAtual.current = null;

      document.removeEventListener("visibilitychange", atualizarAoRetornar);
    };
  }, [carregar, operacional]);

  // ==================================================
  // PEDIDOS POR MESA
  // ==================================================

  function pedidosDaMesa(mesa) {
    return pedidos.filter(
      (pedido) => String(pedido.mesaId) === String(mesa.id),
    );
  }

  function consumoDaMesa(mesa) {
    return pedidosDaMesa(mesa).reduce((soma, pedido) => {
      const total = Number(pedido.total || 0);

      return soma + (Number.isFinite(total) ? total : 0);
    }, 0);
  }

  function statusDaMesa(mesa) {
    if (pedidosDaMesa(mesa).length > 0) {
      return "OCUPADA";
    }

    return normalizarStatus(mesa.status);
  }

  // ==================================================
  // INDICADORES OPERACIONAIS
  // ==================================================

  const totalMesas = mesas.length;

  const mesasLivres = mesas.filter(
    (mesa) => statusDaMesa(mesa) === "LIVRE",
  ).length;

  const mesasOcupadas = mesas.filter(
    (mesa) => statusDaMesa(mesa) === "OCUPADA",
  ).length;

  const mesasReservadas = mesas.filter(
    (mesa) => statusDaMesa(mesa) === "RESERVADA",
  ).length;

  const consumoTotal = mesas.reduce(
    (soma, mesa) => soma + consumoDaMesa(mesa),
    0,
  );

  const percentualOcupacao =
    totalMesas > 0 ? (100 * mesasOcupadas / totalMesas).toLocaleString("pt-BR",{maximumFractionDigits:1}) : 0;

  // ==================================================
  // FILTROS
  // ==================================================

  const mesasFiltradas = mesas.filter((mesa) => {
    const correspondeStatus =
      filtro === "TODAS" || statusDaMesa(mesa) === filtro;

    const termo = pesquisa.trim();
    const correspondePesquisa = termo.startsWith("#")
      ? pedidosDaMesa(mesa).some(pedido => String(pedido.id).startsWith(termo.slice(1)))
      : String(mesa.numero).includes(termo);

    return correspondeStatus && correspondePesquisa;
  }).sort((a,b)=> (ordemMesa==="consumo" ? consumoDaMesa(b)-consumoDaMesa(a) : ordemMesa==="lugares" ? b.capacidade-a.capacidade : 0) || a.numero-b.numero);

  // ==================================================
  // FORMULARIO
  // ==================================================

  function limparFormulario() {
    setNumero("");
    setCapacidade("4");
    setStatus("LIVRE");
    janela.current?.close();
    setEditando(null);
  }

  function editar(mesa) {
    if (!gerencial || ocupado) {
      return;
    }

    janela.current.showModal();
    setEditando(mesa);
    setNumero(String(mesa.numero || ""));
    setCapacidade(String(mesa.capacidade || "4"));
    setStatus(statusDaMesa(mesa));

    setErro("");
    setAviso("");
  }

  // ==================================================
  // CONTROLE DE OPERACOES
  // ==================================================

  function iniciarOperacao() {
    if (bloqueioOperacao.current) {
      return false;
    }

    bloqueioOperacao.current = true;

    setOcupado(true);
    setErro("");
    setAviso("");

    requisicaoAtual.current?.abort();

    return true;
  }

  function finalizarOperacao() {
    bloqueioOperacao.current = false;
    setOcupado(false);
  }

  // ==================================================
  // CADASTRAR OU ATUALIZAR
  // ==================================================

  async function salvar(evento) {
    evento.preventDefault();

    if (!gerencial) {
      return;
    }

    setErro("");
    setAviso("");

    if (!inteiroPositivo(numero)) {
      setErro("Informe um número de mesa válido.");
      return;
    }

    if (!inteiroPositivo(capacidade)) {
      setErro("Informe uma capacidade válida.");
      return;
    }

    if (!STATUS.includes(status)) {
      setErro("Status de mesa inválido.");
      return;
    }

    const duplicada = mesas.some(
      (mesa) =>
        Number(mesa.numero) === Number(numero) &&
        String(mesa.id) !== String(editando?.id),
    );

    if (duplicada) {
      setErro("Já existe uma mesa com esse número.");
      return;
    }

    if (
      editando &&
      pedidosDaMesa(editando).length > 0 &&
      status !== "OCUPADA"
    ) {
      setErro("A mesa possui comandas ativas e não pode ser liberada.");
      return;
    }

    if (!iniciarOperacao()) {
      return;
    }

    const corpo = {
      numero: Number(numero),
      capacidade: Number(capacidade),
      status,
    };

    try {
      if (editando) {
        await api.put(`/mesas/${editando.id}`, corpo);

        setAviso(`Mesa ${numero} atualizada com sucesso.`);
      } else {
        await api.post("/mesas", corpo);

        setAviso(`Mesa ${numero} cadastrada com sucesso.`);
      }

      limparFormulario();

      await carregar();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      finalizarOperacao();
    }
  }

  // ==================================================
  // ALTERAR STATUS
  // ==================================================

  async function mudarStatus(mesa, novoStatus) {
    if (!operacional || !STATUS.includes(novoStatus)) {
      return;
    }

    if (pedidosDaMesa(mesa).length > 0 && novoStatus !== "OCUPADA") {
      setErro("Finalize ou transfira as comandas antes de liberar a mesa.");

      return;
    }

    if (normalizarStatus(mesa.status) === novoStatus) {
      return;
    }

    if (!iniciarOperacao()) {
      return;
    }

    try {
      await api.patch(`/mesas/${mesa.id}/status`, {
        status: novoStatus,
      });

      setAviso(`Status da mesa ${mesa.numero} atualizado.`);

      await carregar();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      finalizarOperacao();
    }
  }

  // ==================================================
  // EXCLUIR MESA
  // ==================================================

  async function excluir(mesa) {
    if (!gerencial || ocupado) {
      return;
    }

    if (pedidosDaMesa(mesa).length > 0) {
      setErro("Não é possível excluir uma mesa com comandas ativas.");

      return;
    }

    if (statusDaMesa(mesa) !== "LIVRE") {
      setErro("Somente mesas livres podem ser excluídas.");

      return;
    }

    const confirmou = window.confirm(`Deseja excluir a mesa ${mesa.numero}?`);

    if (!confirmou || !iniciarOperacao()) {
      return;
    }

    try {
      await api.delete(`/mesas/${mesa.id}`);

      if (String(editando?.id) === String(mesa.id)) {
        limparFormulario();
      }

      setAviso(`Mesa ${mesa.numero} excluída com sucesso.`);

      await carregar();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      finalizarOperacao();
    }
  }

  // ==================================================
  // CONTROLE DE ACESSO
  // ==================================================

  if (!operacional) {
    return (
      <div className="cartao">
        <h2>Acesso restrito</h2>

        <p>
          Seu perfil não possui permissão para gerenciar o atendimento por
          mesas.
        </p>
      </div>
    );
  }

  // ==================================================
  // INTERFACE
  // ==================================================

  return (
    <div className="mesas-gerenciamento">
      <div className="mesas-gerenciamento-header">
        <div>
          <h2 className="app-titulo">Gerenciamento de mesas</h2>

          <p className="mesas-gerenciamento-subtitulo">
            Controle de ocupação, reservas e comandas.
          </p>
        </div>

        <div className="gm-acoes">
        {gerencial && <button className="botao" type="button" disabled={ocupado} onClick={()=>{limparFormulario();setErro("");setAviso("");janela.current.showModal()}}>+ Nova mesa</button>}
        <button
          type="button"
          className="botao botao-claro"
          disabled={ocupado || atualizando}
          onClick={() => carregar(true)}
        >
          {atualizando ? "Atualizando..." : "Atualizar mesas"}
        </button></div>
      </div>

      {erro && (
        <div className="aviso aviso-erro" role="alert">
          {erro}
        </div>
      )}

      {aviso && (
        <div className="aviso aviso-ok" role="status">
          {aviso}
        </div>
      )}

      {/* INDICADORES */}

      <div className="mesas-indicadores">
        <button type="button" aria-pressed={filtro==="TODAS"} onClick={()=>{setPesquisa("");setFiltro("TODAS")}} className="cartao mesas-indicador">
          <span>Total de mesas</span>
          <strong>{totalMesas}</strong>
        </button>

        <button type="button" aria-pressed={filtro==="LIVRE"} onClick={()=>{setPesquisa("");setFiltro("LIVRE")}} className="cartao mesas-indicador">
          <span>Mesas livres</span>
          <strong className="mesas-valor-verde">{mesasLivres}</strong>
        </button>

        <button type="button" aria-pressed={filtro==="OCUPADA"} onClick={()=>{setPesquisa("");setFiltro("OCUPADA")}} className="cartao mesas-indicador">
          <span>Mesas ocupadas</span>
          <strong className="mesas-valor-vermelho">{mesasOcupadas}</strong>
        </button>

        <button type="button" aria-pressed={filtro==="RESERVADA"} onClick={()=>{setPesquisa("");setFiltro("RESERVADA")}} className="cartao mesas-indicador">
          <span>Mesas reservadas</span>
          <strong className="mesas-valor-amarelo">{mesasReservadas}</strong>
        </button>

        <div className="cartao mesas-indicador">
          <span>Taxa de ocupação</span>
          <strong>{percentualOcupacao}%</strong>
        </div>

        <div className="cartao mesas-indicador">
          <span>Consumo em aberto</span>
          <strong className="mesas-valor-verde">
            {dinheiro(consumoTotal)}
          </strong>
        </div>
      </div>

      {/* CADASTRO ADMINISTRATIVO */}

      {gerencial && (
        <dialog ref={janela} className="gm-dialog" aria-label="Cadastro de mesa" onCancel={e=>{e.preventDefault();if(!ocupado){setErro("");limparFormulario()}}}>
        <form className="cartao" onSubmit={salvar}>
          {erro && <div role="alert" className="aviso aviso-erro">{erro}</div>}
          <h3 className="cad-sub">
            {editando
              ? `Editar mesa ${editando.numero}`
              : "Cadastrar nova mesa"}
          </h3>

          <div className="cad-linha">
            <div className="campo">
              <label htmlFor="mesa-numero">Número</label>

              <input
                autoFocus id="mesa-numero"
                type="number"
                min="1"
                step="1"
                required
                disabled={ocupado}
                value={numero}
                onChange={(e) => setNumero(e.target.value)}
              />
            </div>

            <div className="campo">
              <label htmlFor="mesa-capacidade">Capacidade</label>

              <input
                id="mesa-capacidade"
                type="number"
                min="1"
                step="1"
                required
                disabled={ocupado}
                value={capacidade}
                onChange={(e) => setCapacidade(e.target.value)}
              />
            </div>

            <div className="campo">
              <label htmlFor="mesa-status">Status</label>

              <select
                id="mesa-status"
                value={status}
                disabled={
                  ocupado || (editando && pedidosDaMesa(editando).length > 0)
                }
                onChange={(e) => setStatus(e.target.value)}
              >
                {STATUS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rodape-form">
            <button className="botao" type="submit" disabled={ocupado}>
              {ocupado
                ? "Processando..."
                : editando
                  ? "Salvar alterações"
                  : "Cadastrar mesa"}
            </button>

            {gerencial && (
              <button
                className="botao botao-claro"
                type="button"
                disabled={ocupado}
                onClick={()=>{setErro("");limparFormulario()}}
              >
                Cancelar
              </button>
            )}
          </div>
        </form></dialog>
      )}

      {/* FILTROS E LISTAGEM */}

      <div className="cartao gm-lista">
        <div className="gm-controle">
          <h3>Controle de ocupação</h3>
          <input type="search" aria-label="Buscar mesa ou comanda" placeholder="Mesa ou #comanda" value={pesquisa} onChange={e=>setPesquisa(e.target.value)} />
          <select aria-label="Ordenar mesas" value={ordemMesa} onChange={e=>setOrdemMesa(e.target.value)}>
            <option value="numero">Ordenar por número</option>
            <option value="consumo">Maior consumo</option>
            <option value="lugares">Maior capacidade</option>
          </select>
        </div>
        <div className="mesas-tabela-container">
          <table className="tabela">
            <thead>
              <tr>
                <th>Número</th>
                <th>Capacidade</th>
                <th>Comandas</th>
                <th>Consumo</th>
                <th>Status</th>
                {gerencial && <th>Ações</th>}
              </tr>
            </thead>

            <tbody>
              {carregando && (
                <tr>
                  <td colSpan={gerencial ? 6 : 5} className="vazio">
                    Carregando mesas...
                  </td>
                </tr>
              )}

              {!carregando && mesasFiltradas.length === 0 && (
                <tr>
                  <td colSpan={gerencial ? 6 : 5} className="vazio">
                    Nenhuma mesa encontrada.
                  </td>
                </tr>
              )}

              {!carregando &&
                mesasFiltradas.map((mesa) => {
                  const comandas = pedidosDaMesa(mesa);
                  const consumo = consumoDaMesa(mesa);
                  const statusAtual = statusDaMesa(mesa);

                  const possuiComandas = comandas.length > 0;

                  return (
                    <tr key={mesa.id}>
                      <td>
                        <strong>Mesa {mesa.numero}</strong>
                      </td>

                      <td>{mesa.capacidade} lugares</td>

                      <td>
                        {possuiComandas ? (
                          <div className="mesas-comandas">
                            <strong>
                              {comandas.length} ativa
                              {comandas.length > 1 ? "s" : ""}
                            </strong>

                            <small>
                              {comandas
                                .map((pedido) => `#${pedido.id}`)
                                .join(", ")}
                            </small>
                          </div>
                        ) : (
                          <span className="vazio-celula">—</span>
                        )}
                      </td>

                      <td>
                        {possuiComandas ? (
                          <span className="mesa-consumo">
                            {dinheiro(consumo)}
                          </span>
                        ) : (
                          <span className="vazio-celula">—</span>
                        )}
                      </td>

                      <td>
                        <select
                          aria-label={`Status da mesa ${mesa.numero}`}
                          value={statusAtual}
                          disabled={ocupado || possuiComandas}
                          onChange={(e) => mudarStatus(mesa, e.target.value)}
                          className={"cad-status " + statusAtual.toLowerCase()}
                        >
                          {STATUS.map((item) => (
                            <option key={item} value={item}>
                              {item}
                            </option>
                          ))}
                        </select>

                        {possuiComandas && (
                          <small className="mesas-status-info">
                            Comanda em atendimento
                          </small>
                        )}
                      </td>

                      {gerencial && (
                        <td>
                          <div className="cad-acoes">
                            <button
                              type="button"
                              className="botao botao-claro"
                              disabled={ocupado}
                              onClick={() => editar(mesa)}
                            >
                              Editar
                            </button>

                            <button
                              type="button"
                              className="botao botao-perigo"
                              disabled={
                                ocupado ||
                                possuiComandas ||
                                statusAtual !== "LIVRE"
                              }
                              onClick={() => excluir(mesa)}
                            >
                              Excluir
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>

        <div className="mesas-listagem-rodape">
          <span>
            Exibindo {mesasFiltradas.length} de {totalMesas} mesas
          </span>

          <span>
            Última atualização:{" "}
            {ultimaAtualizacao
              ? ultimaAtualizacao.toLocaleTimeString("pt-BR")
              : "—"}
          </span>

          <span>Atualização automática a cada 30 segundos</span>
        </div>
      </div>
    </div>
  );
}
