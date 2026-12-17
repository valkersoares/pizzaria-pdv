import Modal from "../components/ui/Modal";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  Boxes,
  Plus,
  Search,
  RefreshCw,
  Pencil,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  X,
  Link2,
  Settings,
  Info,
} from "lucide-react";

import api, { mensagemErro, podeGerenciar } from "../services/api";

import "../styles/cadastros.css";
import "../styles/produtos.css";
import "../styles/grupos-adicionais.css";

// =====================================================
// PIZZARIA PDV PRO
// GERENCIAMENTO DE GRUPOS DE ADICIONAIS
// =====================================================

const ROTA_GRUPOS = "/grupos-adicionais";
const ROTA_ITENS = "/grupos-adicionais-itens";

const RESUMO_INICIAL = {
  total: 0,
  ativos: 0,
  inativos: 0,
  obrigatorios: 0,
  opcionais: 0,
  obrigatoriosAtivos: 0,
};

function listaValida(dados) {
  if (Array.isArray(dados)) return dados;

  if (Array.isArray(dados?.content)) {
    return dados.content;
  }

  throw new Error("O servidor retornou uma lista inválida.");
}

function inteiro(valor, minimo, campo) {
  const n = Number(valor);

  if (
    !/^\d+$/.test(String(valor)) ||
    !Number.isSafeInteger(n) ||
    n < minimo ||
    n > 2147483647
  ) {
    throw new Error(`${campo}: informe um número inteiro válido.`);
  }

  return n;
}

function dinheiro(valor) {
  const n = Number(valor);

  if (valor == null || !Number.isFinite(n)) return "—";

  return n.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

// =====================================================
// COMPONENTE PRINCIPAL
// =====================================================

export default function GruposAdicionais() {
  const [grupos, setGrupos] = useState([]);
  const [adicionais, setAdicionais] = useState([]);
  const [itens, setItens] = useState([]);

  const [resumo, setResumo] = useState(RESUMO_INICIAL);

  const [buscaExtra, buscarExtra] = useState("");
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState("TODOS");

  const [form, setForm] = useState(null);
  const [grupoSelecionado, setGrupoSelecionado] = useState(null);

  const [adicionalId, setAdicionalId] = useState("");
  const [ordemVinculo, setOrdemVinculo] = useState("0");

  const [ordens, setOrdens] = useState({});

  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  const [carregando, setCarregando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [disponivel, setDisponivel] = useState(false);

  const [carregandoItens, setCarregandoItens] = useState(false);
  const [itensDisponiveis, setItensDisponiveis] = useState(false);

  const montado = useRef(false);
  const trava = useRef(false);
  const consulta = useRef(null);
  const consultaItens = useRef(null);

  const gerenciar = podeGerenciar();

  const bloqueado = ocupado || carregando || !disponivel;

  const vinculosBloqueados = bloqueado || carregandoItens || !itensDisponiveis;

  // ===================================================
  // CARREGAMENTO DOS DADOS
  // ===================================================

  const carregar = useCallback(async () => {
    consulta.current?.abort();

    const controller = new AbortController();

    consulta.current = controller;

    setCarregando(true);
    setDisponivel(false);
    setErro("");

    try {
      const [rGrupos, rResumo, rAdicionais] = await Promise.all([
        api.get(ROTA_GRUPOS, {
          signal: controller.signal,
        }),

        api.get(`${ROTA_GRUPOS}/resumo`, {
          signal: controller.signal,
        }),

        api.get("/adicionais", {
          signal: controller.signal,
        }),
      ]);

      if (controller.signal.aborted) return;

      const listaGrupos = listaValida(rGrupos.data);
      const listaAdicionais = listaValida(rAdicionais.data);

      setGrupos(listaGrupos);
      setAdicionais(listaAdicionais);

      setResumo({
        ...RESUMO_INICIAL,
        ...rResumo.data,
      });

      setGrupoSelecionado((anterior) => {
        if (!anterior) return null;

        return listaGrupos.find((g) => g.id === anterior.id) ?? null;
      });

      setDisponivel(true);
    } catch (e) {
      if (!controller.signal.aborted) {
        setErro(e.response?.data?.erro || mensagemErro(e));
      }
    } finally {
      if (!controller.signal.aborted) {
        setCarregando(false);
      }
    }
  }, []);

  // ===================================================
  // CARREGAR VÍNCULOS
  // ===================================================

  const carregarItens = useCallback(async (grupoId) => {
    consultaItens.current?.abort();

    const controller = new AbortController();

    consultaItens.current = controller;

    setCarregandoItens(true);
    setItensDisponiveis(false);

    try {
      const resposta = await api.get(`${ROTA_ITENS}/grupo/${grupoId}`, {
        signal: controller.signal,
      });

      if (controller.signal.aborted) return;

      const lista = listaValida(resposta.data);

      setItens(lista);

      setOrdens(
        Object.fromEntries(
          lista.map((item) => [item.id, String(item.ordemExibicao ?? 0)]),
        ),
      );

      setItensDisponiveis(true);
    } catch (e) {
      if (!controller.signal.aborted) {
        setErro(e.response?.data?.erro || mensagemErro(e));
      }
    } finally {
      if (!controller.signal.aborted) {
        setCarregandoItens(false);
      }
    }
  }, []);

  useEffect(() => {
    montado.current = true;

    carregar();

    return () => {
      montado.current = false;

      consulta.current?.abort();
      consultaItens.current?.abort();
    };
  }, [carregar]);

  // ===================================================
  // EXECUÇÃO SEGURA DAS OPERAÇÕES
  // ===================================================

  async function executar(acao, mensagem, depois) {
    if (trava.current || bloqueado || !podeGerenciar()) {
      return;
    }

    trava.current = true;

    setOcupado(true);
    setErro("");
    setAviso("");

    try {
      await acao();

      if (!montado.current) return;

      setAviso(mensagem);

      if (depois) {
        await depois();
      }
    } catch (e) {
      if (!montado.current) return;

      if (!e.response || e.response.status >= 500) {
        setDisponivel(false);
        setItensDisponiveis(false);

        setErro(
          "Resultado da operação não confirmado. Atualize os dados antes de repetir.",
        );
      } else {
        setErro(e.response.data?.erro || mensagemErro(e));
      }
    } finally {
      trava.current = false;

      if (montado.current) {
        setOcupado(false);
      }
    }
  }

  async function atualizarDados() {
    if (ocupado || carregando || carregandoItens) return;

    await carregar();

    if (montado.current && grupoSelecionado) {
      await carregarItens(grupoSelecionado.id);
    }
  }

  // ===================================================
  // FORMULÁRIO DE GRUPOS
  // ===================================================

  function abrirFormulario(grupo = null) {
    if (bloqueado || !podeGerenciar()) return;

    fecharVinculos();

    setErro("");
    setAviso("");

    setForm({
      id: grupo?.id ?? null,
      nome: grupo?.nome ?? "",
      descricao: grupo?.descricao ?? "",
      obrigatorio: grupo?.obrigatorio === true,
      quantidadeMinima: String(grupo?.quantidadeMinima ?? 0),
      quantidadeMaxima: String(grupo?.quantidadeMaxima ?? 1),
      ordemExibicao: String(grupo?.ordemExibicao ?? 0),
      ativo: grupo?.ativo !== false,
    });
  }

  function campo(chave, valor) {
    setForm((anterior) => ({
      ...anterior,
      [chave]: valor,
    }));
  }

  function alterarObrigatoriedade(obrigatorio) {
    setForm((anterior) => ({
      ...anterior,
      obrigatorio,
      quantidadeMinima: obrigatorio
        ? String(Math.max(1, Number(anterior.quantidadeMinima) || 0))
        : "0",
    }));
  }

  async function salvarGrupo(evento) {
    evento.preventDefault();

    if (!form || bloqueado || !podeGerenciar()) return;

    let corpo;

    try {
      const nome = form.nome.trim();
      const descricao = form.descricao.trim();

      if (!nome || nome.length > 100) {
        throw new Error("Informe um nome de até 100 caracteres.");
      }

      if (descricao.length > 250) {
        throw new Error("A descrição deve possuir até 250 caracteres.");
      }

      const minima = inteiro(form.quantidadeMinima, 0, "Quantidade mínima");

      const maxima = inteiro(form.quantidadeMaxima, 1, "Quantidade máxima");

      if (maxima < minima) {
        throw new Error("A quantidade máxima não pode ser menor que a mínima.");
      }

      if (form.obrigatorio && minima < 1) {
        throw new Error(
          "Grupos obrigatórios devem exigir pelo menos uma seleção.",
        );
      }

      if (!form.obrigatorio && minima !== 0) {
        throw new Error(
          "Grupos opcionais devem possuir quantidade mínima igual a zero.",
        );
      }

      corpo = {
        nome,
        descricao,
        obrigatorio: form.obrigatorio,
        quantidadeMinima: minima,
        quantidadeMaxima: maxima,
        ordemExibicao: inteiro(form.ordemExibicao, 0, "Ordem de exibição"),
        ativo: form.ativo,
      };
    } catch (e) {
      setErro(e.message);
      return;
    }

    await executar(
      () =>
        form.id
          ? api.put(`${ROTA_GRUPOS}/${form.id}`, corpo)
          : api.post(ROTA_GRUPOS, corpo),

      "Grupo salvo com sucesso.",

      async () => {
        setForm(null);
        await carregar();
      },
    );
  }

  // ===================================================
  // ALTERAR STATUS DO GRUPO
  // ===================================================

  async function alternarGrupo(grupo) {
    if (bloqueado || form || !podeGerenciar()) return;

    const ativo = grupo.ativo === false;

    if (
      !window.confirm(
        `${ativo ? "Ativar" : "Desativar"} o grupo "${grupo.nome}"?`,
      )
    ) {
      return;
    }

    await executar(
      () =>
        api.patch(`${ROTA_GRUPOS}/${grupo.id}/status`, {
          ativo,
        }),

      "Situação do grupo atualizada.",

      carregar,
    );
  }

  // ===================================================
  // GERENCIAMENTO DOS VÍNCULOS
  // ===================================================

  async function abrirVinculos(grupo) {
    if (bloqueado || carregandoItens || form) return;

    setErro("");
    setAviso("");

    buscarExtra("");
    setGrupoSelecionado(grupo);
    setItens([]);
    setOrdens({});

    setAdicionalId("");
    setOrdemVinculo("0");

    await carregarItens(grupo.id);
  }

  function fecharVinculos() {
    consultaItens.current?.abort();

    setGrupoSelecionado(null);
    setItens([]);
    setOrdens({});

    setItensDisponiveis(false);
    setCarregandoItens(false);

    setAdicionalId("");
    setOrdemVinculo("0");
  }

  async function vincular(evento) {
    evento.preventDefault();

    if (
      vinculosBloqueados ||
      !grupoSelecionado ||
      grupoSelecionado.ativo === false ||
      !podeGerenciar()
    ) {
      return;
    }

    let ordem;

    try {
      if (!adicionalId) {
        throw new Error("Selecione um adicional.");
      }

      ordem = inteiro(ordemVinculo, 0, "Ordem de exibição");
    } catch (e) {
      setErro(e.message);
      return;
    }

    const grupoId = grupoSelecionado.id;

    await executar(
      () =>
        api.post(ROTA_ITENS, {
          grupoId,
          adicionalId: Number(adicionalId),
          ordemExibicao: ordem,
        }),

      "Adicional vinculado com sucesso.",

      async () => {
        setAdicionalId("");
        setOrdemVinculo("0");

        await carregarItens(grupoId);
      },
    );
  }

  async function alternarItem(item) {
    if (vinculosBloqueados || !grupoSelecionado || !podeGerenciar()) {
      return;
    }

    const ativo = item.ativo === false;

    if (
      !window.confirm(`${ativo ? "Reativar" : "Desvincular"} este adicional?`)
    ) {
      return;
    }

    await executar(
      () =>
        ativo
          ? api.patch(`${ROTA_ITENS}/${item.id}/status`, {
              ativo: true,
            })
          : api.delete(`${ROTA_ITENS}/${item.id}`),

      ativo ? "Vínculo reativado." : "Adicional desvinculado.",

      () => carregarItens(grupoSelecionado.id),
    );
  }

  async function salvarOrdem(item) {
    if (vinculosBloqueados || !grupoSelecionado || !podeGerenciar()) {
      return;
    }

    let ordem;

    try {
      ordem = inteiro(ordens[item.id], 0, "Ordem de exibição");
    } catch (e) {
      setErro(e.message);
      return;
    }

    await executar(
      () =>
        api.put(`${ROTA_ITENS}/${item.id}`, {
          ordemExibicao: ordem,
        }),

      "Ordem atualizada.",

      () => carregarItens(grupoSelecionado.id),
    );
  }

  // ===================================================
  // INDICADORES
  // ===================================================

  const indicadores = [
    {
      titulo: "Total de grupos",
      valor: resumo.total,
    },
    {
      titulo: "Grupos ativos",
      valor: resumo.ativos,
    },
    {
      titulo: "Grupos inativos",
      valor: resumo.inativos,
    },
    {
      titulo: "Obrigatórios",
      valor: resumo.obrigatorios,
    },
    {
      titulo: "Opcionais",
      valor: resumo.opcionais,
    },
    {
      titulo: "Obrigatórios ativos",
      valor: resumo.obrigatoriosAtivos,
    },
  ];

  // ===================================================
  // FILTROS
  // ===================================================

  const normalizar = v=>v.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
  const filtrados = grupos.filter((grupo) => {
    const texto = `${grupo.nome ?? ""} ${grupo.descricao ?? ""}`.toLowerCase();

    if (!normalizar(texto).includes(normalizar(busca))) {
      return false;
    }

    switch (filtro) {
      case "ATIVOS_OBRIGATORIOS": return grupo.ativo!==false && grupo.obrigatorio===true;
      case "ATIVOS":
        return grupo.ativo !== false;

      case "INATIVOS":
        return grupo.ativo === false;

      case "OBRIGATORIOS":
        return grupo.obrigatorio === true;

      case "OPCIONAIS":
        return grupo.obrigatorio !== true;

      default:
        return true;
    }
  });

  function obterAdicional(id) {
    return adicionais.find((a) => String(a.id) === String(id));
  }

  const adicionaisDisponiveis = adicionais.filter(
    (adicional) =>
      adicional.ativo !== false &&
      !itens.some(
        (item) =>
          String(item.adicionalId) === String(adicional.id) &&
          item.ativo !== false,
      ),
  );

  const opcoesExtra = adicionaisDisponiveis.filter(a=>normalizar([a.nome,a.tipo].join(" ")).includes(normalizar(buscaExtra)));
  const totalDisponiveis = itens.filter(
    (item) =>
      item.ativo !== false && obterAdicional(item.adicionalId)?.ativo === true,
  ).length;

  // ===================================================
  // INTERFACE
  // ===================================================

  return (
    <div className="produtos-premium grupos-adicionais-premium">
      {/* CABEÇALHO */}

      <header className="prod-header">
        <div className="prod-identidade">
          <div className="prod-header-icone">
            <Boxes size={28} />
          </div>

          <div>
            <h2>Grupos de adicionais</h2>

            <p>Organize complementos, bordas e opções de seleção.</p>
          </div>
        </div>

        <div className="prod-header-acoes">
          <button
            type="button"
            className="botao botao-claro"
            disabled={ocupado || carregando || carregandoItens}
            onClick={atualizarDados}
          >
            <RefreshCw size={16} />
            Atualizar
          </button>

          {gerenciar && (
            <button
              type="button"
              className="botao"
              disabled={bloqueado || !!form}
              onClick={() => abrirFormulario()}
            >
              <Plus size={18} />
              Novo grupo
            </button>
          )}
        </div>
      </header>

      {/* INDICADORES */}

      <div className="prod-indicadores">
        {indicadores.map((indicador,i) => (
          <button type="button" className="prod-indicador" key={indicador.titulo} disabled={bloqueado}
            aria-pressed={filtro===["TODOS","ATIVOS","INATIVOS","OBRIGATORIOS","OPCIONAIS","ATIVOS_OBRIGATORIOS"][i]}
            onClick={()=>{setBusca("");setFiltro(["TODOS","ATIVOS","INATIVOS","OBRIGATORIOS","OPCIONAIS","ATIVOS_OBRIGATORIOS"][i])}}>
            <span>{indicador.titulo}</span>

            <strong>{disponivel ? indicador.valor : "—"}</strong>
          </button>
        ))}
      </div>

      {/* MENSAGENS */}

      {erro && (
        <div className="grupo-alerta" role="alert">
          <AlertTriangle size={18} />
          <span>{erro}</span>
        </div>
      )}

      {aviso && (
        <div className="grupo-informacao" role="status">
          <CheckCircle2 size={18} />
          <span>{aviso}</span>
        </div>
      )}

      {!gerenciar && (
        <div className="grupo-informacao">
          <ShieldAlert size={18} />

          <span>Seu perfil possui permissão somente para consulta.</span>
        </div>
      )}

      {/* FORMULÁRIO */}

      {form && gerenciar && (
        <Modal aberto titulo={form.id ? "Editar grupo" : "Cadastrar grupo"} icone={Settings}
          tamanho="grande" carregando={ocupado}
          aoFechar={()=>{if(!ocupado && window.confirm("Descartar as alterações?")){setForm(null);setErro("")}}}>
          <form className="cc-form" onSubmit={salvarGrupo}>
            {erro && <p className="aviso aviso-erro" role="alert">{erro}</p>}
            <fieldset disabled={bloqueado} className="prod-fieldset">
              <div className="cad-linha">
                <div className="campo grande">
                  <label>Nome do grupo</label>

                  <input
                    value={form.nome}
                    maxLength={100}
                    required
                    placeholder="Ex.: Bordas recheadas"
                    onChange={(e) => campo("nome", e.target.value)}
                  />
                </div>

                <div className="campo">
                  <label>Ordem de exibição</label>

                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={form.ordemExibicao}
                    onChange={(e) => campo("ordemExibicao", e.target.value)}
                  />
                </div>
              </div>

              <div className="campo grande" style={{ flex: "0 0 auto" }}>
                <label htmlFor="grupo-descricao">Descrição</label>

                <textarea
                  id="grupo-descricao"
                  className="grupo-textarea"
                  value={form.descricao}
                  maxLength={250}
                  rows={3}
                  placeholder="Descreva as opções deste grupo."
                  onChange={(e) => campo("descricao", e.target.value)}
                />
              </div>

              <div className="grupo-configuracoes">
                <h3 className="cad-sub">
                  <Settings size={18} />
                  Regras de seleção
                </h3>

                <div className="cad-linha">
                  <div className="campo">
                    <label>Tipo de grupo</label>

                    <select
                      value={form.obrigatorio ? "OBRIGATORIO" : "OPCIONAL"}
                      onChange={(e) =>
                        alterarObrigatoriedade(e.target.value === "OBRIGATORIO")
                      }
                    >
                      <option value="OPCIONAL">Opcional</option>

                      <option value="OBRIGATORIO">Obrigatório</option>
                    </select>
                  </div>

                  <div className="campo">
                    <label>Quantidade mínima</label>

                    <input
                      type="number"
                      step="1"
                      min={form.obrigatorio ? 1 : 0}
                      disabled={!form.obrigatorio}
                      required
                      value={form.quantidadeMinima}
                      onChange={(e) =>
                        campo("quantidadeMinima", e.target.value)
                      }
                    />
                  </div>

                  <div className="campo">
                    <label>Quantidade máxima</label>

                    <input
                      type="number"
                      min="1"
                      step="1"
                      required
                      value={form.quantidadeMaxima}
                      onChange={(e) =>
                        campo("quantidadeMaxima", e.target.value)
                      }
                    />
                  </div>

                  <div className="campo">
                    <label>Situação</label>

                    <select
                      value={form.ativo ? "ATIVO" : "INATIVO"}
                      onChange={(e) =>
                        campo("ativo", e.target.value === "ATIVO")
                      }
                    >
                      <option value="ATIVO">Ativo</option>
                      <option value="INATIVO">Inativo</option>
                    </select>
                  </div>
                </div>

                <div className="grupo-informacao">
                  <Info size={18} />

                  <span>
                    {form.obrigatorio
                      ? "O cliente deverá selecionar a quantidade mínima configurada."
                      : "O cliente poderá continuar sem selecionar adicionais deste grupo."}
                  </span>
                </div>
              </div>

              <div className="rodape-form">
                <button type="submit" className="botao" disabled={bloqueado}>
                  <CheckCircle2 size={16} />

                  {ocupado ? "Salvando..." : "Salvar grupo"}
                </button>

                <button
                  type="button"
                  className="botao botao-claro"
                  disabled={ocupado}
                  onClick={() => setForm(null)}
                >
                  <X size={16} />
                  Cancelar
                </button>
              </div>
            </fieldset>
          </form>
        </Modal>
      )}

      {/* LISTAGEM DE GRUPOS */}

      <section className="cartao">
        <h3 className="cad-sub">
          <Boxes size={18} />
          Grupos cadastrados
        </h3>

        <div className="cad-linha">
          <div className="campo">
            <label>
              <Search size={14} /> Pesquisar
            </label>

            <input
              placeholder="Pesquisar grupos..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </div>

          <div className="campo">
            <label>Filtrar grupos</label>

            <select value={filtro} onChange={(e) => setFiltro(e.target.value)}>
              <option value="TODOS">Todos os grupos</option>
              <option value="ATIVOS">Ativos</option>
              <option value="INATIVOS">Inativos</option>
              <option value="OBRIGATORIOS">Obrigatórios</option>
              <option value="OPCIONAIS">Opcionais</option><option value="ATIVOS_OBRIGATORIOS">Obrigatórios ativos</option>
            </select>
          </div>
        </div>

        <div className="prod-tabela-scroll">
          <table className="tabela">
            <thead>
              <tr>
                <th>Grupo</th>
                <th>Tipo</th>
                <th>Limites</th>
                <th>Ordem</th>
                <th>Situação</th>
                <th>Ações</th>
              </tr>
            </thead>

            <tbody>
              {carregando ? (
                <tr>
                  <td colSpan={6} className="vazio">
                    Carregando grupos...
                  </td>
                </tr>
              ) : !disponivel ? (
                <tr>
                  <td colSpan={6} className="vazio">
                    Atualize os dados para continuar.
                  </td>
                </tr>
              ) : filtrados.length === 0 ? (
                <tr>
                  <td colSpan={6} className="vazio">
                    Nenhum grupo encontrado.
                  </td>
                </tr>
              ) : (
                filtrados.map((grupo) => (
                  <tr key={grupo.id}>
                    <td>
                      <div className="grupo-nome">
                        <strong>{grupo.nome}</strong>

                        {grupo.descricao && (
                          <span className="grupo-descricao">
                            {grupo.descricao}
                          </span>
                        )}
                      </div>
                    </td>

                    <td>
                      <span
                        className={`grupo-tipo ${
                          grupo.obrigatorio ? "obrigatorio" : "opcional"
                        }`}
                      >
                        {grupo.obrigatorio ? "Obrigatório" : "Opcional"}
                      </span>
                    </td>

                    <td>
                      <div className="grupo-limites">
                        <span className="grupo-limite">
                          {grupo.quantidadeMinima}
                        </span>

                        <span className="grupo-limite-separador">até</span>

                        <span className="grupo-limite">
                          {grupo.quantidadeMaxima}
                        </span>
                      </div>
                    </td>

                    <td>{grupo.ordemExibicao}</td>

                    <td>
                      <span
                        className={`grupo-status ${grupo.ativo === false ? "inativo" : "ativo"}`}
                      >
                        {grupo.ativo === false ? "Inativo" : "Ativo"}
                      </span>
                    </td>

                    <td>
                      <div className="cad-acoes">
                        <button
                          type="button"
                          className="botao botao-claro"
                          disabled={bloqueado || !!form || carregandoItens}
                          onClick={() => abrirVinculos(grupo)}
                        >
                          <Link2 size={15} />
                          Adicionais
                        </button>

                        {gerenciar && (
                          <>
                            <button
                              type="button"
                              className="botao botao-claro"
                              disabled={bloqueado || !!form}
                              onClick={() => abrirFormulario(grupo)}
                            >
                              <Pencil size={15} />
                              Editar
                            </button>

                            <button
                              type="button"
                              className="botao botao-claro"
                              disabled={bloqueado || !!form}
                              onClick={() => alternarGrupo(grupo)}
                            >
                              {grupo.ativo === false ? "Ativar" : "Desativar"}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* PAINEL DE VÍNCULOS */}

      {grupoSelecionado && (
        <Modal aberto titulo={grupoSelecionado.nome} icone={Link2} tamanho="grande"
          carregando={ocupado} aoFechar={fecharVinculos}
          descricao={itensDisponiveis ? totalDisponiveis+" ativos no grupo · Limites de seleção de "+grupoSelecionado.quantidadeMinima+" a "+grupoSelecionado.quantidadeMaxima : "Adicionais do grupo"}>
          <section className="grupo-vinculos cc-vinculos">
          {erro && <div className="aviso aviso-erro" role="alert">{erro}</div>}
          {aviso && <div className="grupo-informacao" role="status">{aviso}</div>}
          {grupoSelecionado.ativo === false && (
            <div className="grupo-alerta">
              <AlertTriangle size={18} />

              <span>
                Este grupo está inativo. Ative-o para incluir novos adicionais.
              </span>
            </div>
          )}

          {itensDisponiveis && totalDisponiveis === 0 && (
            <div className="grupo-alerta">
              <AlertTriangle size={18} />

              <span>
                Este grupo ainda não possui adicionais ativos disponíveis.
              </span>
            </div>
          )}

          {/* FORMULÁRIO DE VINCULAÇÃO */}

          {gerenciar && (
            <form className="grupo-vincular-form" onSubmit={vincular}>
              <label className="cc-pesquisa">Buscar entre os adicionais disponíveis
                <input type="search" value={buscaExtra} disabled={vinculosBloqueados}
                  onChange={e=>{buscarExtra(e.target.value);setAdicionalId("")}} placeholder="Nome ou tipo do adicional"/>
              </label>
              <div className="cad-linha" style={{ alignItems: "end" }}>
                <div className="campo grande">
                  <label htmlFor="cc-vinculo">Selecionar adicional</label>

                  <select
                    required
                    id="cc-vinculo" value={adicionalId}
                    disabled={
                      vinculosBloqueados || grupoSelecionado.ativo === false
                    }
                    onChange={(e) => setAdicionalId(e.target.value)}
                  >
                    <option value="">{opcoesExtra.length ? "Selecione um adicional" : "Nenhum adicional disponível"}</option>

                    {opcoesExtra.map((adicional) => (
                      <option key={adicional.id} value={adicional.id}>
                        {adicional.nome} — {dinheiro(adicional.preco)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="campo">
                  <label>Ordem</label>

                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    disabled={vinculosBloqueados}
                    value={ordemVinculo}
                    onChange={(e) => setOrdemVinculo(e.target.value)}
                  />
                </div>

                <button
                  type="submit"
                  className="botao"
                  disabled={
                    vinculosBloqueados ||
                    !adicionalId ||
                    grupoSelecionado.ativo === false
                  }
                >
                  <Plus size={16} />
                  Vincular adicional
                </button>
              </div>
            </form>
          )}

          {/* TABELA DE VÍNCULOS */}

          <div className="prod-tabela-scroll">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Adicional</th>
                  <th>Tipo</th>
                  <th>Preço base</th>
                  <th>Ordem</th>
                  <th>Situação</th>
                  <th>Ações</th>
                </tr>
              </thead>

              <tbody>
                {carregandoItens ? (
                  <tr>
                    <td colSpan={6} className="vazio">
                      Carregando adicionais...
                    </td>
                  </tr>
                ) : !itensDisponiveis ? (
                  <tr>
                    <td colSpan={6} className="vazio">
                      Não foi possível consultar os vínculos. Atualize os dados.
                    </td>
                  </tr>
                ) : itens.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="vazio">
                      Nenhum adicional vinculado.
                    </td>
                  </tr>
                ) : (
                  itens.map((item) => {
                    const adicional = obterAdicional(item.adicionalId);

                    const disponivelItem =
                      item.ativo !== false &&
                      adicional?.ativo === true &&
                      grupoSelecionado.ativo !== false;

                    return (
                      <tr key={item.id}>
                        <td>
                          {adicional?.nome ?? `Adicional #${item.adicionalId}`}
                        </td>

                        <td>{adicional?.tipo ?? "—"}</td>

                        <td>{dinheiro(adicional?.preco)}</td>

                        <td>
                          {gerenciar ? (
                            <input
                              className="grupo-ordem-input"
                              aria-label="Ordem de exibição"
                              type="number"
                              min="0"
                              step="1"
                              disabled={vinculosBloqueados}
                              value={ordens[item.id] ?? "0"}
                              onChange={(e) =>
                                setOrdens((anterior) => ({
                                  ...anterior,
                                  [item.id]: e.target.value,
                                }))
                              }
                            />
                          ) : (
                            item.ordemExibicao
                          )}
                        </td>

                        <td>
                          <span
                            className={`grupo-status ${disponivelItem ? "ativo" : "inativo"}`}
                          >
                            {item.ativo === false
                              ? "Desvinculado"
                              : disponivelItem
                                ? "Disponível"
                                : "Indisponível"}
                          </span>
                        </td>

                        <td>
                          {gerenciar && (
                            <div className="cad-acoes">
                              <button
                                type="button"
                                className="botao botao-claro"
                                disabled={
                                  vinculosBloqueados ||
                                  String(ordens[item.id]) ===
                                    String(item.ordemExibicao)
                                }
                                onClick={() => salvarOrdem(item)}
                              >
                                Salvar ordem
                              </button>

                              <button
                                type="button"
                                className="botao botao-claro"
                                disabled={
                                  vinculosBloqueados ||
                                  (item.ativo === false &&
                                    (grupoSelecionado.ativo === false ||
                                      adicional?.ativo !== true))
                                }
                                onClick={() => alternarItem(item)}
                              >
                                {item.ativo === false
                                  ? "Reativar"
                                  : "Desvincular"}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="grupo-informacao">
            <Info size={18} />

            <span>
              Os grupos não possuem preços próprios. Os valores são definidos no
              cadastro de adicionais e nas configurações por tamanho.
            </span>
          </div>
        </section></Modal>
      )}
    </div>
  );
}

// =====================================================
// FIM - GRUPOS DE ADICIONAIS
// =====================================================
