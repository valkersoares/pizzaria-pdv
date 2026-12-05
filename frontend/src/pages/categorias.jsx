import { useEffect, useRef, useState } from "react";

import { Tags, RefreshCw, ListPlus, Plus } from "lucide-react";

import api, { mensagemErro } from "../services/api";

import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import StatusBadge from "../components/ui/StatusBadge";
import DataTable from "../components/ui/DataTable";
import Pagination from "../components/ui/Pagination";
import FilterBar from "../components/ui/FilterBar";
import Modal from "../components/ui/Modal";

import "../styles/cadastros.css";

// ==================================================
// PIZZARIA PDV PRO
// GERENCIAMENTO DE CATEGORIAS
// ETAPA 14.05.7.3
// ==================================================

const SUGESTOES = [
  { nome: "Pizzas Salgadas", temTamanho: true },
  { nome: "Pizzas Doces", temTamanho: true },
  { nome: "Porções", temTamanho: false },
  { nome: "Bebidas", temTamanho: false },
  { nome: "Sobremesas", temTamanho: false },
  { nome: "Combos", temTamanho: false },
];

// ==================================================
// NORMALIZACAO DA LISTAGEM
// ==================================================

const FILTROS_CATEGORIAS = [
  {
    chave: "situacao",
    rotulo: "Situação",
    placeholder: "Todas",
    opcoes: [
      { valor: "ativas", rotulo: "Ativas" },
      { valor: "inativas", rotulo: "Inativas" },
    ],
  },
  {
    chave: "tamanho",
    rotulo: "Tem tamanho?",
    placeholder: "Todos",
    opcoes: [
      { valor: "sim", rotulo: "Sim" },
      { valor: "nao", rotulo: "Não" },
    ],
  },
];

const FILTROS_PADRAO = { situacao: "", tamanho: "" };

function normalizarBusca(valor) {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .trim();
}

function asLista(dados) {
  if (Array.isArray(dados)) {
    return dados;
  }

  if (dados && Array.isArray(dados.content)) {
    return dados.content;
  }

  return [];
}

// ==================================================
// COMPONENTE PRINCIPAL
// ==================================================

export default function Categorias() {
  const [categorias, setCategorias] = useState([]);
  const [ordenacao, setOrdenacao] = useState(null);
  const [busca, setBusca] = useState("");
  const [filtros, setFiltros] = useState(FILTROS_PADRAO);
  const [pagina, setPagina] = useState(1);
  const [tamanhoPagina, setTamanhoPagina] = useState(10);
  const [erroConsulta, setErroConsulta] = useState("");

  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [temTamanho, setTemTamanho] = useState(false);
  const [ativo, setAtivo] = useState(true);
  const [editando, setEditando] = useState(null);
  const [modalAberto, setModalAberto] = useState(false);

  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  const [ocupado, setOcupado] = useState(false);
  const [operacao, setOperacao] = useState(null);
  const [carregando, setCarregando] = useState(true);

  const bloqueioOperacao = useRef(false);

  const campoNomeRef = useRef(null);

  const bloqueado = ocupado || carregando;

  // ==================================================
  // CARREGAMENTO INICIAL
  // ==================================================

  useEffect(() => {
    carregar();
  }, []);

  // ==================================================
  // CONSULTA DE CATEGORIAS
  // ==================================================

  async function carregar() {
    setCarregando(true);
    setErroConsulta("");

    try {
      const resposta = await api.get("/categorias");

      const lista = asLista(resposta.data);
      setCategorias(lista);
      setPagina((atual) =>
        Math.min(atual, Math.max(1, Math.ceil(lista.length / tamanhoPagina))),
      );

      return true;
    } catch (e) {
      setErro(mensagemErro(e));
      setErroConsulta(mensagemErro(e));

      return false;
    } finally {
      setCarregando(false);
    }
  }

  // ==================================================
  // CONTROLE DE OPERACOES
  // ==================================================

  function iniciarOperacao(tipo, id = null) {
    if (bloqueioOperacao.current || carregando) {
      return false;
    }

    bloqueioOperacao.current = true;

    setOcupado(true);
    setOperacao({ tipo, id });
    setErro("");
    setAviso("");

    return true;
  }

  function finalizarOperacao() {
    bloqueioOperacao.current = false;

    setOcupado(false);
    setOperacao(null);
  }

  // ==================================================
  // ATUALIZACAO MANUAL
  // ==================================================

  async function atualizarListagem() {
    if (!iniciarOperacao("atualizar")) {
      return;
    }

    try {
      const sucesso = await carregar();

      if (sucesso) {
        setAviso("Listagem de categorias atualizada.");
      }
    } finally {
      finalizarOperacao();
    }
  }

  // ==================================================
  // LIMPEZA DO FORMULARIO
  // ==================================================

  function limpar() {
    setNome("");
    setDescricao("");
    setTemTamanho(false);
    setAtivo(true);
    setEditando(null);
    setErro("");
  }

  // ==================================================
  // EDICAO
  // ==================================================

  function novaCategoria() {
    if (bloqueado || bloqueioOperacao.current) return;
    limpar();
    setAviso("");
    setModalAberto(true);
  }

  function fecharModal() {
    if (bloqueado || bloqueioOperacao.current) return;
    const alterado =
      nome !== (editando?.nome || "") ||
      descricao !== (editando?.descricao || "") ||
      temTamanho !== (editando?.temTamanho === true) ||
      ativo !== (editando?.ativo !== false);

    if (alterado && !window.confirm("Descartar as alterações não salvas?"))
      return;
    setModalAberto(false);
    limpar();
  }

  function editar(categoria) {
    if (bloqueado || bloqueioOperacao.current) {
      return;
    }

    setEditando(categoria);
    setNome(categoria.nome || "");
    setDescricao(categoria.descricao || "");
    setTemTamanho(categoria.temTamanho === true);
    setAtivo(categoria.ativo !== false);

    setErro("");
    setAviso("");

    setModalAberto(true);
  }

  // ==================================================
  // CADASTRO E ATUALIZACAO
  // ==================================================

  async function salvar(evento) {
    evento.preventDefault();

    if (bloqueado || bloqueioOperacao.current) {
      return;
    }

    setErro("");
    setAviso("");

    const nomeNormalizado = nome.trim();

    if (!nomeNormalizado) {
      setErro("Informe o nome da categoria.");

      campoNomeRef.current?.focus();

      return;
    }

    if (!iniciarOperacao("salvar")) {
      return;
    }

    const corpo = {
      nome: nomeNormalizado,
      descricao: descricao.trim(),
      temTamanho,
      ativo,
    };

    try {
      if (editando) {
        await api.put("/categorias/" + editando.id, corpo);

        setAviso("Categoria atualizada.");
      } else {
        await api.post("/categorias", corpo);

        setAviso("Categoria cadastrada.");
      }

      await carregar();
      setModalAberto(false);
      setNome("");
      setDescricao("");
      setTemTamanho(false);
      setAtivo(true);
      setEditando(null);
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      finalizarOperacao();
    }
  }

  // ==================================================
  // DESATIVACAO
  // ==================================================

  async function excluir(categoria) {
    if (bloqueado || bloqueioOperacao.current || categoria.ativo === false) {
      return;
    }

    const confirmou = window.confirm(
      "Desativar a categoria " + categoria.nome + "?",
    );

    if (!confirmou) {
      return;
    }

    if (!iniciarOperacao("desativar", categoria.id)) {
      return;
    }

    try {
      await api.delete("/categorias/" + categoria.id);

      if (editando?.id === categoria.id) {
        limpar();
      }

      setAviso("Categoria desativada.");

      await carregar();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      finalizarOperacao();
    }
  }

  // ==================================================
  // CATEGORIAS SUGERIDAS
  // ==================================================

  async function criarSugeridas() {
    if (!iniciarOperacao("sugeridas")) {
      return;
    }

    let criadas = 0;

    try {
      for (const sugestao of SUGESTOES) {
        const existe = categorias.some(
          (categoria) =>
            (categoria.nome || "").trim().toLowerCase() ===
            sugestao.nome.toLowerCase(),
        );

        if (existe) {
          continue;
        }

        await api.post("/categorias", {
          nome: sugestao.nome,
          descricao: "",
          temTamanho: sugestao.temTamanho,
          ativo: true,
        });

        criadas++;
      }

      setAviso(
        criadas > 0
          ? criadas + " categoria(s) criada(s)."
          : "Todas as categorias sugeridas já existem.",
      );

      await carregar();
    } catch (e) {
      const mensagem = mensagemErro(e);

      if (criadas > 0) {
        setAviso(criadas + " categoria(s) criada(s) antes da interrupção.");
      }

      await carregar();

      setErro(mensagem);
    } finally {
      finalizarOperacao();
    }
  }

  // ==================================================
  // CONFIGURACAO E ORDENACAO DA TABELA
  // ==================================================

  const colunas = [
    {
      chave: "nome",
      titulo: "Categoria",
      ordenavel: true,
      renderizar: (valor) => <strong>{valor}</strong>,
    },
    {
      chave: "descricao",
      titulo: "Descrição",
      ordenavel: true,
    },
    {
      chave: "temTamanho",
      titulo: "Tem tamanho",
      alinhamento: "centro",
      ordenavel: true,
      renderizar: (valor) => (valor === true ? "Sim" : "—"),
    },
    {
      chave: "ativo",
      titulo: "Ativa",
      alinhamento: "centro",
      ordenavel: true,
      renderizar: (valor) => (
        <StatusBadge status={valor !== false} tamanho="compacto" />
      ),
    },
    {
      chave: "acoes",
      titulo: "Ações",
      largura: "210px",
      alinhamento: "direita",
      renderizar: (_, categoria) => (
        <div className="cad-acoes">
          <Button
            variante="secundario"
            tamanho="compacto"
            type="button"
            onClick={() => editar(categoria)}
            disabled={bloqueado}
          >
            Editar
          </Button>
          <Button
            variante="perigo"
            tamanho="compacto"
            type="button"
            onClick={() => excluir(categoria)}
            disabled={bloqueado || categoria.ativo === false}
            carregando={
              operacao?.tipo === "desativar" && operacao.id === categoria.id
            }
            textoCarregando="Desativando..."
          >
            Desativar
          </Button>
        </div>
      ),
    },
  ];

  function ordenarCategorias(novaOrdenacao) {
    if (!bloqueado && !bloqueioOperacao.current) {
      setOrdenacao(novaOrdenacao);
      setPagina(1);
    }
  }

  // FILTRAGEM LOCAL (ANTES DA ORDENACAO)
  function mudarBusca(valor) {
    if (bloqueado || bloqueioOperacao.current) return;
    setBusca(valor);
    setPagina(1);
  }

  function mudarFiltro(chave, valor) {
    if (bloqueado || bloqueioOperacao.current) return;
    if (!Object.hasOwn(FILTROS_PADRAO, chave)) return;
    setFiltros((atuais) => ({ ...atuais, [chave]: valor }));
    setPagina(1);
  }

  function limparFiltros() {
    if (bloqueado || bloqueioOperacao.current) return;
    setBusca("");
    setFiltros(FILTROS_PADRAO);
    setPagina(1);
  }

  const termo = normalizarBusca(busca);
  const possuiFiltros = Boolean(termo || filtros.situacao || filtros.tamanho);
  const categoriasFiltradas = categorias.filter((categoria) => {
    const correspondeBusca =
      !termo ||
      normalizarBusca(categoria.nome).includes(termo) ||
      normalizarBusca(categoria.descricao).includes(termo);
    const correspondeSituacao =
      !filtros.situacao ||
      (filtros.situacao === "ativas"
        ? categoria.ativo !== false
        : categoria.ativo === false);
    const correspondeTamanho =
      !filtros.tamanho ||
      (filtros.tamanho === "sim"
        ? categoria.temTamanho === true
        : categoria.temTamanho !== true);
    return correspondeBusca && correspondeSituacao && correspondeTamanho;
  });

  const categoriasOrdenadas = ordenacao
    ? [...categoriasFiltradas].sort((a, b) => {
        const campo = ordenacao.campo;
        let resultado;

        if (campo === "ativo") {
          resultado = Number(a.ativo !== false) - Number(b.ativo !== false);
        } else if (campo === "temTamanho") {
          resultado =
            Number(a.temTamanho === true) - Number(b.temTamanho === true);
        } else {
          resultado = String(a[campo] ?? "").localeCompare(
            String(b[campo] ?? ""),
            "pt-BR",
            { sensitivity: "base", numeric: true },
          );
        }

        return ordenacao.direcao === "desc" ? -resultado : resultado;
      })
    : categoriasFiltradas;

  // ==================================================
  // PAGINACAO LOCAL (APOS A ORDENACAO)
  // ==================================================

  const totalRegistros = categoriasOrdenadas.length;
  const totalPaginas = Math.max(1, Math.ceil(totalRegistros / tamanhoPagina));
  const paginaAtual = Math.min(pagina, totalPaginas);
  useEffect(() => {
    if (pagina !== paginaAtual) setPagina(paginaAtual);
  }, [pagina, paginaAtual]);

  const inicioPagina = (paginaAtual - 1) * tamanhoPagina;
  const categoriasPaginadas = categoriasOrdenadas.slice(
    inicioPagina,
    inicioPagina + tamanhoPagina,
  );

  function mudarPagina(novaPagina) {
    if (bloqueado || bloqueioOperacao.current) return;
    setPagina(Math.max(1, Math.min(novaPagina, totalPaginas)));
  }

  function mudarTamanhoPagina(novoTamanho) {
    if (bloqueado || bloqueioOperacao.current) return;
    if (![10, 25, 50, 100].includes(novoTamanho)) return;
    setTamanhoPagina(novoTamanho);
    setPagina(1);
  }

  // ==================================================
  // INTERFACE
  // ==================================================

  return (
    <div aria-busy={bloqueado}>
      {/* CABECALHO PADRONIZADO */}

      <PageHeader
        id="categorias-titulo"
        titulo="Gerenciamento de categorias"
        descricao="Organize os grupos de produtos e suas regras de tamanho."
        icone={Tags}
        acoes={
          <>
            <Button
              variante="primario"
              icone={Plus}
              onClick={novaCategoria}
              disabled={bloqueado}
            >
              Nova categoria
            </Button>
            <Button
              variante="secundario"
              tamanho="normal"
              type="button"
              icone={RefreshCw}
              onClick={atualizarListagem}
              disabled={bloqueado}
              carregando={
                operacao?.tipo === "atualizar" || (carregando && !ocupado)
              }
              textoCarregando="Atualizando..."
            >
              Atualizar
            </Button>

            <Button
              variante="secundario"
              tamanho="normal"
              type="button"
              icone={ListPlus}
              onClick={criarSugeridas}
              disabled={bloqueado}
              carregando={operacao?.tipo === "sugeridas"}
              textoCarregando="Criando..."
            >
              Criar categorias sugeridas
            </Button>
          </>
        }
      />

      {/* MENSAGENS OPERACIONAIS */}

      {erro && !modalAberto && (
        <div className="aviso aviso-erro" role="alert">
          {erro}
        </div>
      )}

      {aviso && (
        <div className="aviso aviso-ok" role="status">
          {aviso}
        </div>
      )}

      {/* MODAL DE CADASTRO E EDICAO */}
      <Modal
        aberto={modalAberto}
        titulo={editando ? "Editar categoria" : "Nova categoria"}
        descricao="Informe os dados e as regras da categoria."
        icone={Tags}
        tamanho="medio"
        aoFechar={fecharModal}
        focoInicialRef={campoNomeRef}
        carregando={operacao?.tipo === "salvar"}
        bloquearFechamento={bloqueado}
        rodape={
          <>
            <Button
              variante="secundario"
              onClick={fecharModal}
              disabled={bloqueado}
            >
              Cancelar
            </Button>
            <Button
              variante="primario"
              type="submit"
              form="categoria-form"
              disabled={bloqueado}
              carregando={operacao?.tipo === "salvar"}
              textoCarregando="Salvando..."
            >
              {editando ? "Salvar alterações" : "Cadastrar categoria"}
            </Button>
          </>
        }
      >
        {erro && modalAberto && (
          <div className="aviso aviso-erro" role="alert">
            {erro}
          </div>
        )}
        <form id="categoria-form" onSubmit={salvar}>
          <div className="cad-linha">
            <div className="campo grande">
              <label htmlFor="categoria-nome">Nome</label>

              <input
                id="categoria-nome"
                ref={campoNomeRef}
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                disabled={bloqueado}
                required
              />
            </div>

            <div className="campo">
              <label htmlFor="categoria-tamanho">Tem tamanho?</label>

              <select
                id="categoria-tamanho"
                value={String(temTamanho)}
                onChange={(e) => setTemTamanho(e.target.value === "true")}
                disabled={bloqueado}
              >
                <option value="false">Não</option>

                <option value="true">Sim (pizza)</option>
              </select>
            </div>

            <div className="campo">
              <label htmlFor="categoria-ativo">Ativa</label>

              <select
                id="categoria-ativo"
                value={String(ativo)}
                onChange={(e) => setAtivo(e.target.value === "true")}
                disabled={bloqueado}
              >
                <option value="true">Sim</option>

                <option value="false">Não</option>
              </select>
            </div>
          </div>

          <div className="campo">
            <label htmlFor="categoria-descricao">Descrição (opcional)</label>

            <input
              id="categoria-descricao"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              disabled={bloqueado}
            />
          </div>

          <p className="cad-dica">
            Marque <strong>Tem tamanho</strong> nas categorias de pizza: só
            nelas o PDV vai pedir Broto, Média ou Grande.
          </p>
        </form>
      </Modal>

      {/* PESQUISA E FILTROS */}
      <FilterBar
        busca={busca}
        aoMudarBusca={mudarBusca}
        placeholderBusca="Nome ou descrição da categoria"
        rotuloBusca="Pesquisar categorias"
        filtros={FILTROS_CATEGORIAS}
        valores={filtros}
        aoMudarFiltro={mudarFiltro}
        aoLimpar={limparFiltros}
        totalRegistros={categorias.length}
        totalFiltrados={categoriasFiltradas.length}
        carregando={carregando}
        disabled={bloqueado}
      />

      {/* LISTAGEM DE CATEGORIAS */}

      <DataTable
        titulo="Categorias cadastradas"
        colunas={colunas}
        dados={categoriasPaginadas}
        chaveRegistro="id"
        densidade="compacta"
        cabecalhoFixo
        carregando={carregando}
        erro={erroConsulta}
        textoCarregando="Carregando categorias..."
        textoVazio={
          possuiFiltros
            ? "Nenhuma categoria corresponde aos filtros aplicados."
            : "Nenhuma categoria cadastrada."
        }
        larguraMinima={680}
        ordenacao={ordenacao}
        aoOrdenar={ordenarCategorias}
        rodape={
          <Pagination
            pagina={paginaAtual}
            tamanhoPagina={tamanhoPagina}
            totalRegistros={totalRegistros}
            aoMudarPagina={mudarPagina}
            aoMudarTamanho={mudarTamanhoPagina}
            carregando={carregando}
            disabled={bloqueado}
            rotulo="Paginação de categorias"
          />
        }
      />
    </div>
  );
}

// ==================================================
// FIM - GERENCIAMENTO DE CATEGORIAS
// ==================================================
