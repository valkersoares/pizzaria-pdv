import { useCallback, useEffect, useRef, useState } from "react";

import MenuCardapio from "../components/MenuCardapio";
import { Link, useSearchParams } from "react-router-dom";

import Modal from "../components/ui/Modal";
import Button from "../components/ui/Button";
import StatusBadge from "../components/ui/StatusBadge";
import GruposAdicionais from "./GruposAdicionais";

import {
  Package,
  Boxes,
  Plus,
  Search,
  RefreshCw,
  AlertTriangle,
  Pencil,
  Archive,
  ShieldAlert,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";

import api, { mensagemErro, podeGerenciar } from "../services/api";

import "../styles/cadastros.css";
import "../styles/produtos.css";

// =====================================================
// PIZZARIA PDV PRO
// CADASTRO PROFISSIONAL DE PRODUTOS
// =====================================================

function numeroValido(valor) {
  if (valor === null || valor === undefined || valor === "") {
    return null;
  }

  const n = Number(valor);

  return Number.isFinite(n) ? n : null;
}

function dinheiro(valor) {
  const n = numeroValido(valor);

  if (n === null) return "—";

  return n.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function quantidade(valor) {
  const n = numeroValido(valor);

  if (n === null) return "—";

  return n.toLocaleString("pt-BR", {
    maximumFractionDigits: 3,
  });
}

function asLista(dados) {
  if (Array.isArray(dados)) {
    return dados;
  }

  if (Array.isArray(dados?.content)) {
    return dados.content;
  }

  throw new Error("O servidor retornou uma lista inválida.");
}

function validarDecimal(valor, casas, limite, campo) {
  const texto = String(valor ?? "")
    .trim()
    .replace(",", ".");

  const expressao = new RegExp(`^\\d+(\\.\\d{1,${casas}})?$`);

  if (!expressao.test(texto)) {
    throw new Error(`${campo} inválido.`);
  }

  const n = Number(texto);

  if (!Number.isFinite(n) || n < 0 || n > limite) {
    throw new Error(`${campo} fora do limite permitido.`);
  }

  return n;
}

function emAlerta(produto) {
  if (produto.ativo === false || produto.controlaEstoque !== true) {
    return false;
  }

  const saldo = numeroValido(produto.estoque);

  const minimo = numeroValido(produto.estoqueMinimo);

  return saldo !== null && minimo !== null && saldo <= minimo;
}

function estoqueZerado(produto) {
  return (
    produto.ativo !== false &&
    produto.controlaEstoque === true &&
    numeroValido(produto.estoque) === 0
  );
}

// =====================================================
// COMPONENTE PRINCIPAL
// =====================================================

const TIPOS_PRODUTO = {
  NAO_CLASSIFICADO: "Não classificado",
  REVENDA: "Revenda",
  PRODUCAO_PROPRIA: "Produção própria",
  COMBO: "Combo",
  INSUMO: "Insumo",
};
const UNIDADES_PRODUTO = {
  UN: "Unidade",
  KG: "Quilograma",
  G: "Grama",
  L: "Litro",
  ML: "Mililitro",
  CX: "Caixa",
  PCT: "Pacote",
};
const normalizarPesquisa = (v) =>
  String(v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

function CadastroProdutos({categoriaInicial}) {
  const [modal, setModal] = useState(false);
  const [codigoInterno, setCodigoInterno] = useState("");
  const [codigoBarras, setCodigoBarras] = useState("");
  const [tipoProduto, setTipoProduto] = useState("NAO_CLASSIFICADO");
  const [unidadeMedida, setUnidadeMedida] = useState("UN");
  const [categoriaFiltro, setCategoriaFiltro] = useState(categoriaInicial);
  const [tipoFiltro, setTipoFiltro] = useState("");
  const [maisFiltros,mostrarFiltros]=useState(Boolean(categoriaInicial));
  const [situacaoFiltro, setSituacaoFiltro] = useState("");
  const [ordem, setOrdem] = useState("nome");
  const [produtos, setProdutos] = useState([]);

  const [categorias, setCategorias] = useState([]);

  const [nome, setNome] = useState("");

  const [descricao, setDescricao] = useState("");

  const [categoriaId, setCategoriaId] = useState("");

  const [preco, setPreco] = useState("");

  const [custo, setCusto] = useState("");

  const [ativo, setAtivo] = useState(true);

  const [controlaEstoque, setControlaEstoque] = useState(false);

  const [estoque, setEstoque] = useState("0");

  const [estoqueMinimo, setEstoqueMinimo] = useState("0");

  const [editando, setEditando] = useState(null);

  const [busca, setBusca] = useState("");

  const [filtro, setFiltro] = useState("TODOS");

  const [erro, setErro] = useState("");

  const [aviso, setAviso] = useState("");

  const [ocupado, setOcupado] = useState(false);

  const [carregando, setCarregando] = useState(true);

  const [dadosDisponiveis, setDadosDisponiveis] = useState(false);

  const operacao = useRef(false);

  const consulta = useRef(null);

  const montado = useRef(false);

  // ===================================================
  // CARREGAMENTO
  // ===================================================

  const carregar = useCallback(async () => {
    if (!montado.current) return;

    consulta.current?.abort();

    const controller = new AbortController();

    consulta.current = controller;

    setCarregando(true);

    try {
      const [p, c] = await Promise.all([
        api.get("/produtos", {
          signal: controller.signal,
        }),

        api.get("/categorias", {
          signal: controller.signal,
        }),
      ]);

      if (
        controller.signal.aborted ||
        !montado.current ||
        consulta.current !== controller
      ) {
        return;
      }

      const listaProdutos = asLista(p.data);

      const listaCategorias = asLista(c.data);

      setProdutos(listaProdutos);

      setCategorias(listaCategorias);

      setDadosDisponiveis(true);

      setCategoriaId((anterior) => {
        if (anterior) return anterior;

        return String(listaCategorias.find((c) => c.ativo !== false)?.id ?? "");
      });
    } catch (e) {
      if (
        controller.signal.aborted ||
        !montado.current ||
        consulta.current !== controller
      ) {
        return;
      }

      setErro(mensagemErro(e));

      setDadosDisponiveis(false);
    } finally {
      if (montado.current && consulta.current === controller) {
        consulta.current = null;

        setCarregando(false);
      }
    }
  }, []);

  useEffect(() => {
    montado.current = true;

    carregar();

    return () => {
      montado.current = false;

      consulta.current?.abort();

      consulta.current = null;
    };
  }, [carregar]);

  // ===================================================
  // CATEGORIAS
  // ===================================================

  function nomeCategoria(id) {
    const categoria = categorias.find((c) => Number(c.id) === Number(id));

    return categoria?.nome ?? "—";
  }

  function temTamanho(id) {
    const categoria = categorias.find((c) => Number(c.id) === Number(id));

    return categoria?.temTamanho === true;
  }

  // ===================================================
  // FORMULARIO
  // ===================================================

  const [origem,setOrigem] = useState("");
  function limpar() {
    setOrigem("");
    setCodigoInterno("");
    setCodigoBarras("");
    setTipoProduto("NAO_CLASSIFICADO");
    setUnidadeMedida("UN");
    setNome("");

    setDescricao("");

    setPreco("");

    setCusto("");

    setAtivo(true);

    setControlaEstoque(false);

    setEstoque("0");

    setEstoqueMinimo("0");

    setEditando(null);

    setCategoriaId(String(categorias.find(c=>String(c.id)===categoriaFiltro && c.ativo!==false)?.id ?? categorias.find(c=>c.ativo!==false)?.id ?? ""));

    setErro("");
  }

  function duplicar(produto) {
    if (operacao.current || bloqueado) return;
    editar({...produto,nome:"",codigoBarras:"",codigoInterno:"",estoque:0,ativo:false});
    setEditando(null);
    setOrigem(produto.nome);
  }

  function editar(produto) {
    setOrigem("");
    if (operacao.current) return;

    setEditando(produto);
    setCodigoInterno(produto.codigoInterno ?? "");
    setCodigoBarras(produto.codigoBarras ?? "");
    setTipoProduto(produto.tipoProduto ?? "NAO_CLASSIFICADO");
    setUnidadeMedida(produto.unidadeMedida ?? "UN");
    setModal(true);

    setNome(produto.nome ?? "");

    setDescricao(produto.descricao ?? "");

    setCategoriaId(produto.categoriaId ? String(produto.categoriaId) : "");

    setPreco(String(produto.preco ?? ""));

    setCusto(String(produto.custo ?? ""));

    setAtivo(produto.ativo !== false);

    setControlaEstoque(produto.controlaEstoque === true);

    setEstoque(String(produto.estoque ?? ""));

    setEstoqueMinimo(String(produto.estoqueMinimo ?? 0));

    setErro("");

    setAviso("");
  }

  // ===================================================
  // SALVAR PRODUTO
  // ===================================================

  async function salvar(evento) {
    evento.preventDefault();

    if (operacao.current || carregando || !dadosDisponiveis) {
      return;
    }

    setErro("");

    setAviso("");

    if (!podeGerenciar()) {
      setErro("Operação não autorizada.");

      return;
    }

    let corpo;

    try {
      const nomeValidado = nome.trim();

      if (!nomeValidado) {
        throw new Error("Informe o nome do produto.");
      }

      if (nomeValidado.length > 150) {
        throw new Error("O nome deve possuir até 150 caracteres.");
      }

      const idCategoria = Number(categoriaId);

      if (
        !Number.isSafeInteger(idCategoria) ||
        idCategoria <= 0 ||
        !categorias.some((c) => Number(c.id) === idCategoria)
      ) {
        throw new Error("Selecione uma categoria válida.");
      }

      const precoValidado = validarDecimal(
        preco,
        2,
        99999999.99,
        "Preço de venda",
      );

      const custoValidado = validarDecimal(
        custo || "0",
        2,
        99999999.99,
        "Custo",
      );

      const minimoValidado = controlaEstoque
        ? validarDecimal(estoqueMinimo, 3, 9999999.999, "Estoque mínimo")
        : 0;

      // Evita desativar o controle enquanto
      // ainda existe saldo registrado.

      if (
        editando?.controlaEstoque === true &&
        !controlaEstoque &&
        numeroValido(editando.estoque) !== 0
      ) {
        throw new Error(
          "Regularize o saldo no módulo de estoque antes de desativar o controle.",
        );
      }

      if (
        descricao.trim().length > 255 ||
        codigoInterno.trim().length > 50 ||
        codigoBarras.trim().length > 50
      )
        throw new Error("Descrição ou código excede o limite permitido.");
      if (
        categorias.find((c) => Number(c.id) === idCategoria)?.ativo === false &&
        Number(editando?.categoriaId) !== idCategoria
      )
        throw new Error("Selecione uma categoria ativa.");
      corpo = {
        codigoInterno: codigoInterno.trim(),
        codigoBarras: codigoBarras.trim(),
        tipoProduto,
        unidadeMedida,
        nome: nomeValidado,

        descricao: descricao.trim(),

        categoriaId: idCategoria,

        preco: precoValidado,

        custo: custoValidado,

        ativo,

        controlaEstoque,

        estoqueMinimo: minimoValidado,
      };

      // O saldo inicial somente pode ser
      // informado durante um novo cadastro.

      if (!editando) {
        corpo.estoque = controlaEstoque
          ? validarDecimal(estoque, 3, 9999999.999, "Estoque inicial")
          : 0;

        if (!ativo && corpo.estoque > 0) {
          throw new Error(
            "Cadastre o produto como ativo para registrar estoque inicial.",
          );
        }
      }
    } catch (e) {
      setErro(e.message);

      return;
    }

    operacao.current = true;

    setOcupado(true);

    try {
      if (editando) {
        await api.put(`/produtos/${editando.id}`, corpo);
      } else {
        await api.post("/produtos", corpo);
      }

      if (!montado.current) return;

      const mensagem = editando
        ? "Produto atualizado com sucesso."
        : "Produto cadastrado com sucesso.";

      limpar();
      setModal(false);
      setAviso(mensagem);

      await carregar();
    } catch (e) {
      if (!montado.current) return;

      setErro(mensagemErro(e));

      if (!e?.response || e.response.status >= 500) {
        setDadosDisponiveis(false);
        setModal(false);
        setErro(
          "Não foi possível confirmar o resultado da operação. Atualize a lista e verifique o produto antes de tentar novamente.",
        );
      }
    } finally {
      operacao.current = false;

      if (montado.current) {
        setOcupado(false);
      }
    }
  }

  // ===================================================
  // DESATIVACAO
  // ===================================================

  async function desativar(produto) {
    if (
      operacao.current ||
      carregando ||
      !dadosDisponiveis ||
      produto.ativo === false
    ) {
      return;
    }

    if (!podeGerenciar()) {
      setErro("Operação não autorizada.");

      return;
    }

    const confirmado = window.confirm(
      `Desativar o produto "${produto.nome}"?\n\n` +
        "Ele deixará de estar disponível para novas vendas.",
    );

    if (!confirmado) return;

    operacao.current = true;

    setOcupado(true);

    setErro("");

    setAviso("");

    try {
      await api.delete(`/produtos/${produto.id}`);

      if (!montado.current) return;

      if (editando?.id === produto.id) {
        limpar();
      }

      setAviso("Produto desativado com sucesso.");

      await carregar();
    } catch (e) {
      if (!montado.current) return;

      setErro(mensagemErro(e));

      if (!e?.response || e.response.status >= 500) {
        setDadosDisponiveis(false);

        setErro(
          "Resultado da operação não confirmado. Atualize a lista antes de continuar.",
        );
      }
    } finally {
      operacao.current = false;

      if (montado.current) {
        setOcupado(false);
      }
    }
  }

  // ===================================================
  // INDICADORES
  // ===================================================

  const totalProdutos = produtos.length;

  const totalAtivos = produtos.filter((p) => p.ativo !== false).length;

  const totalControlados = produtos.filter(
    (p) => p.ativo !== false && p.controlaEstoque === true,
  ).length;

  const totalAlertas = produtos.filter(emAlerta).length;

  const totalZerados = produtos.filter(estoqueZerado).length;

  const indicadores = [
    {
      titulo: "Produtos cadastrados",
      valor: totalProdutos,
    },
    {
      titulo: "Produtos ativos",
      valor: totalAtivos,
    },
    {
      titulo: "Estoque monitorado",
      valor: totalControlados,
    },
    {
      titulo: "Estoque baixo",
      valor: totalAlertas,
    },
    {
      titulo: "Estoque zerado",
      valor: totalZerados,
    },
  ];

  // ===================================================
  // FILTROS
  // ===================================================

  const filtrosExtras=[categoriaFiltro,tipoFiltro,situacaoFiltro,ordem!=="nome"].filter(Boolean).length;
  function limparBusca(){
    setBusca("");setFiltro("TODOS");setCategoriaFiltro("");setTipoFiltro("");setSituacaoFiltro("");setOrdem("nome");
  }
  const filtrados = produtos.filter((p) => {
    const texto = normalizarPesquisa(
      `${p.nome ?? ""} ${nomeCategoria(p.categoriaId)} ${p.codigoInterno ?? ""} ${p.codigoBarras ?? ""}`,
    );
    if (categoriaFiltro && String(p.categoriaId) !== categoriaFiltro)
      return false;
    if (tipoFiltro && (p.tipoProduto ?? "NAO_CLASSIFICADO") !== tipoFiltro)
      return false;
    if (situacaoFiltro && (p.ativo !== false) !== (situacaoFiltro === "ATIVOS"))
      return false;

    if (!texto.includes(normalizarPesquisa(busca))) {
      return false;
    }

    switch (filtro) {
      case "ATIVOS":
        return p.ativo !== false;

      case "INATIVOS":
        return p.ativo === false;

      case "CONTROLADOS":
        return p.controlaEstoque === true;

      case "BAIXO":
        return emAlerta(p);

      case "ZERADO":
        return estoqueZerado(p);

      default:
        return true;
    }
  });

  filtrados.sort((a, b) =>
    ordem === "preco"
      ? Number(a.preco) - Number(b.preco)
      : ordem === "nome-desc"
        ? String(b.nome).localeCompare(String(a.nome), "pt-BR")
        : String(a.nome).localeCompare(String(b.nome), "pt-BR"),
  );
  useEffect(() => {
    if (!aviso) return;
    const timer = setTimeout(() => setAviso(""), 3500);
    return () => clearTimeout(timer);
  }, [aviso]);
  function fecharModal() {
    if (operacao.current || ocupado) return;
    if (!window.confirm("Fechar o cadastro sem salvar?")) return;
    setModal(false);
    limpar();
  }
  const bloqueado = ocupado || carregando || !dadosDisponiveis;

  // ===================================================
  // INTERFACE
  // ===================================================

  return (
    <div className="produtos-premium">
      <header className="prod-header">
        <div className="prod-identidade">
          <div className="prod-header-icone">
            <Package size={28} />
          </div>

          <div>
            <h2>Cadastro de produtos</h2>

            <p>Gerencie seu cardápio, preços e configurações de estoque.</p>
          </div>
        </div>

        <div className="prod-header-acoes">
          <Button
            icone={Plus}
            disabled={bloqueado}
            onClick={() => {
              limpar();
              setAviso("");
              setModal(true);
            }}
          >
            Novo produto
          </Button>
          <button
            type="button"
            className="botao botao-claro"
            disabled={ocupado || carregando}
            onClick={() => {
              setErro("");
              carregar();
            }}
          >
            <RefreshCw size={17} />
            Atualizar
          </button>
        </div>
      </header>

      {erro && !modal && (
        <div className="aviso aviso-erro" role="alert">
          {erro}
        </div>
      )}

      {aviso && (
        <div
          className="aviso aviso-ok"
          role="status"
          style={{
            position: "fixed",
            top: 76,
            right: 16,
            zIndex: 900,
            maxWidth: "calc(100vw - 32px)",
          }}
        >
          <CheckCircle2 size={18} />

          {aviso}
        </div>
      )}

      <section className="prod-indicadores">
        {indicadores.map((item,i) => {
          const modo=["TODOS","ATIVOS","CONTROLADOS","BAIXO","ZERADO"][i];
          return <button type="button" className="prod-indicador" key={item.titulo} disabled={!dadosDisponiveis}
            aria-pressed={filtro===modo} onClick={()=>{limparBusca();setFiltro(modo);if(modo==="CONTROLADOS")setSituacaoFiltro("ATIVOS")}}>
            <span>{item.titulo}</span>

            <strong>{dadosDisponiveis ? item.valor : "—"}</strong>
          </button>
        })}
      </section>

      {dadosDisponiveis && totalAlertas > 0 && (
        <div className="prod-alerta-estoque">
          <AlertTriangle size={21} />

          <div>
            <strong>Atenção ao estoque</strong>

            <p>{totalAlertas} produto(s) no estoque mínimo ou abaixo.</p>
          </div>

          <button
            type="button"
            className="botao botao-claro"
            onClick={() => setFiltro("BAIXO")}
          >
            Ver produtos
          </button>
        </div>
      )}

      <Modal
        aberto={modal}
        titulo={editando ? "Editar produto" : origem ? "Duplicar produto" : "Novo produto"}
        icone={Package}
        tamanho="grande"
        aoFechar={fecharModal}
        carregando={ocupado}
        rodape={
          <>
            <Button
              variante="secundario"
              disabled={ocupado}
              onClick={fecharModal}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              form="produto-form"
              carregando={ocupado}
              disabled={bloqueado}
            >
              {editando ? "Salvar alterações" : "Cadastrar produto"}
            </Button>
          </>
        }
      >
        <form id="produto-form" onSubmit={salvar}>
          {origem && <p className="cc-info">Cópia de <b>{origem}</b>. Informe o novo nome e confira a situação. A cópia começa inativa, sem códigos e com estoque zero.</p>}
          {erro && (
            <div className="aviso aviso-erro" role="alert">
              {erro}
            </div>
          )}

          <fieldset disabled={bloqueado} className="prod-fieldset">
            <div className="cad-linha">
              <div className="campo grande">
                <label htmlFor="prod-nome">Nome do produto</label>

                <input
                  id="prod-nome"
                  value={nome}
                  maxLength={150}
                  required
                  placeholder="Ex.: Pizza Calabresa"
                  onChange={(e) => setNome(e.target.value)}
                />
              </div>

              <div className="campo">
                <label htmlFor="prod-categoria">Categoria</label>

                <select
                  id="prod-categoria"
                  value={categoriaId}
                  required
                  onChange={(e) => setCategoriaId(e.target.value)}
                >
                  <option value="">Selecione</option>

                  {categorias
                    .filter(
                      (c) =>
                        c.ativo !== false ||
                        Number(c.id) === Number(editando?.categoriaId),
                    )
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {categoriaId && temTamanho(categoriaId) && (
              <p className="cad-dica">
                Esta categoria utiliza tamanhos na seleção de produtos do PDV.
              </p>
            )}

            <div className="cad-linha">
              <div className="campo grande">
                <label htmlFor="prod-descricao">Descrição</label>

                <input
                  id="prod-descricao"
                  value={descricao}
                  maxLength={255}
                  placeholder="Descrição opcional"
                  onChange={(e) => setDescricao(e.target.value)}
                />
              </div>
            </div>

            <div className="cad-linha">
              <div className="campo">
                <label htmlFor="prod-preco">Preço de venda (R$)</label>

                <input
                  id="prod-preco"
                  type="number"
                  step="0.01"
                  min="0"
                  max="99999999.99"
                  required
                  value={preco}
                  onChange={(e) => setPreco(e.target.value)}
                />
              </div>

              <div className="campo">
                <label htmlFor="prod-custo">Custo (R$)</label>

                <input
                  id="prod-custo"
                  type="number"
                  step="0.01"
                  min="0"
                  max="99999999.99"
                  value={custo}
                  onChange={(e) => setCusto(e.target.value)}
                />
              </div>

              <div className="campo">
                <label htmlFor="prod-ativo">Situação</label>

                <select
                  id="prod-ativo"
                  value={String(ativo)}
                  onChange={(e) => setAtivo(e.target.value === "true")}
                >
                  <option value="true">Ativo</option>

                  <option value="false">Inativo</option>
                </select>
              </div>
            </div>

            <div className="cad-linha">
              <div className="campo">
                <label htmlFor="prod-sku">Código interno (SKU)</label>
                <input
                  id="prod-sku"
                  maxLength={50}
                  value={codigoInterno}
                  onChange={(e) => setCodigoInterno(e.target.value)}
                />
              </div>
              <div className="campo">
                <label htmlFor="prod-barras">Código de barras</label>
                <input
                  id="prod-barras"
                  maxLength={50}
                  value={codigoBarras}
                  onChange={(e) => setCodigoBarras(e.target.value)}
                />
              </div>
            </div>
            <div className="cad-linha">
              <div className="campo">
                <label htmlFor="prod-tipo">Tipo de produto</label>
                <select
                  id="prod-tipo"
                  value={tipoProduto}
                  onChange={(e) => setTipoProduto(e.target.value)}
                >
                  {Object.entries(TIPOS_PRODUTO).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div className="campo">
                <label htmlFor="prod-unidade">Unidade de medida</label>
                <select
                  id="prod-unidade"
                  value={unidadeMedida}
                  disabled={!!editando && Number(editando.estoque) !== 0}
                  onChange={(e) => setUnidadeMedida(e.target.value)}
                >
                  {Object.entries(UNIDADES_PRODUTO).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {preco !== "" &&
              Number.isFinite(Number(preco)) &&
              Number.isFinite(Number(custo)) && (
                <p className="cad-dica">
                  Lucro bruto unitário estimado:{" "}
                  {dinheiro(Number(preco) - Number(custo))} · Margem bruta
                  estimada:{" "}
                  {Number(preco) > 0
                    ? (
                        ((Number(preco) - Number(custo)) / Number(preco)) *
                        100
                      ).toFixed(1) + "%"
                    : "—"}{" "}
                  (sem despesas e tributos).
                </p>
              )}
            {/* CONFIGURACOES DE ESTOQUE */}

            <div className="prod-secao-estoque">
              <h3 className="cad-sub">
                <Boxes size={20} />
                Configurações de estoque
              </h3>

              <div className="cad-linha">
                <div className="campo">
                  <label htmlFor="prod-controle">Controla estoque</label>

                  <select
                    id="prod-controle"
                    value={String(controlaEstoque)}
                    onChange={(e) =>
                      setControlaEstoque(e.target.value === "true")
                    }
                  >
                    <option value="false">Não</option>

                    <option value="true">Sim</option>
                  </select>
                </div>

                <div className="campo">
                  <label htmlFor="prod-saldo">
                    {editando ? "Estoque registrado" : "Estoque inicial"}
                  </label>

                  <input
                    id="prod-saldo"
                    type="number"
                    step="0.001"
                    min="0"
                    max="9999999.999"
                    value={estoque}
                    disabled={!controlaEstoque || Boolean(editando)}
                    onChange={(e) => setEstoque(e.target.value)}
                  />
                </div>

                <div className="campo">
                  <label htmlFor="prod-minimo">Estoque mínimo</label>

                  <input
                    id="prod-minimo"
                    type="number"
                    step="0.001"
                    min="0"
                    max="9999999.999"
                    value={estoqueMinimo}
                    disabled={!controlaEstoque}
                    onChange={(e) => setEstoqueMinimo(e.target.value)}
                  />
                </div>
              </div>

              {editando && (
                <p className="cad-dica">
                  O saldo registrado não pode ser alterado diretamente. Utilize
                  movimentações de estoque para registrar entradas, saídas e
                  ajustes.
                </p>
              )}
            </div>
          </fieldset>
        </form>
      </Modal>

      {/* LISTAGEM DE PRODUTOS */}

      <section className="cartao gp-lista">
        <div className="cad-busca">
          <div className="prod-busca">
            <Search size={18} />

            <input
              placeholder="Nome, categoria, SKU ou código de barras..."
              aria-label="Buscar produtos"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </div>

          <select
            aria-label="Filtrar produtos"
            value={filtro}
            onChange={(e) => {setFiltro(e.target.value);if(["ATIVOS","INATIVOS"].includes(e.target.value))setSituacaoFiltro("")}}
          >
            <option value="TODOS">Todos os produtos</option>

            <option value="ATIVOS">Produtos ativos</option>

            <option value="INATIVOS">Produtos inativos</option>

            <option value="CONTROLADOS">Com controle de estoque</option>

            <option value="BAIXO">Estoque baixo</option>

            <option value="ZERADO">Estoque zerado</option>
          </select>
          <button type="button" aria-expanded={maisFiltros} onClick={()=>mostrarFiltros(!maisFiltros)}>Filtros{filtrosExtras ? " ("+filtrosExtras+")" : ""} {maisFiltros?"▴":"▾"}</button>
          <button type="button" disabled={!busca && !filtrosExtras && filtro==="TODOS"} onClick={limparBusca}>Limpar</button>
        </div>
        {maisFiltros && <div className="cad-linha">

          <div className="campo">
            <label>Categoria</label>
            <select
              value={categoriaFiltro}
              onChange={(e) => setCategoriaFiltro(e.target.value)}
            >
              <option value="">Todas</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </div>
          <div className="campo">
            <label>Tipo</label>
            <select
              value={tipoFiltro}
              onChange={(e) => setTipoFiltro(e.target.value)}
            >
              <option value="">Todos</option>
              {Object.entries(TIPOS_PRODUTO).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div className="campo">
            <label>Situação</label>
            <select
              value={situacaoFiltro}
              onChange={(e) => {setSituacaoFiltro(e.target.value);if(["ATIVOS","INATIVOS"].includes(filtro))setFiltro("TODOS")}}
            >
              <option value="">Todas</option>
              <option value="ATIVOS">Ativos</option>
              <option value="INATIVOS">Inativos</option>
            </select>
          </div>
          <div className="campo">
            <label>Ordenar</label>
            <select value={ordem} onChange={(e) => setOrdem(e.target.value)}>
              <option value="nome">Nome A–Z</option>
              <option value="nome-desc">Nome Z–A</option>
              <option value="preco">Menor preço</option>
            </select>
          </div>
        </div>}
        <div className="prod-tabela-scroll">
          <table className="tabela">
            <thead>
              <tr>
                <th>Produto</th>
                <th>Categoria</th>
                <th>Preço</th>
                <th>Custo</th>
                <th>Estoque</th>
                <th>Mínimo</th>
                <th>Situação</th>
                <th>Ações</th>
              </tr>
            </thead>

            <tbody>
              {carregando && !dadosDisponiveis && (
                <tr>
                  <td colSpan={8} className="vazio">
                    Carregando produtos...
                  </td>
                </tr>
              )}

              {!carregando && !dadosDisponiveis && (
                <tr>
                  <td colSpan={8} className="vazio">
                    Dados indisponíveis. Atualize a consulta.
                  </td>
                </tr>
              )}

              {dadosDisponiveis && filtrados.length === 0 && (
                <tr>
                  <td colSpan={8} className="vazio">
                    Nenhum produto encontrado.
                  </td>
                </tr>
              )}

              {dadosDisponiveis &&
                filtrados.map((p) => (
                  <tr key={p.id} className={emAlerta(p) ? "linha-alerta" : ""}>
                    <td>
                      <strong>{p.nome}</strong>
                      <small style={{ display: "block" }}>
                        {[
                          p.codigoInterno,
                          p.codigoBarras,
                          TIPOS_PRODUTO[p.tipoProduto ?? "NAO_CLASSIFICADO"],
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>

                      {temTamanho(p.categoriaId) && (
                        <small className="cad-marca"> · com tamanhos</small>
                      )}
                    </td>

                    <td>{nomeCategoria(p.categoriaId)}</td>

                    <td className="cad-dinheiro">{dinheiro(p.preco)}</td>

                    <td>{dinheiro(p.custo)}</td>

                    <td>
                      {p.controlaEstoque === true ? (
                        <span className={emAlerta(p) ? "cad-falta" : ""}>
                          {quantidade(p.estoque)} {p.unidadeMedida ?? "UN"}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>

                    <td>
                      {p.controlaEstoque === true
                        ? quantidade(p.estoqueMinimo)
                        : "—"}
                    </td>

                    <td>
                      <StatusBadge
                        status={p.ativo !== false}
                        tamanho="compacto"
                      />
                    </td>

                    <td>
                      <div className="cad-acoes">
                        <button
                          type="button"
                          className="botao botao-claro"
                          disabled={bloqueado}
                          onClick={() => editar(p)}
                        >
                          <Pencil size={15} />
                          Editar
                        </button>

                        <button type="button" className="botao botao-claro" disabled={bloqueado} onClick={()=>duplicar(p)}>Duplicar</button>
                        {p.ativo !== false && (
                          <button
                            type="button"
                            className="botao botao-perigo"
                            disabled={bloqueado}
                            onClick={() => desativar(p)}
                          >
                            <Archive size={15} />
                            Desativar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        <div role="status" style={{ padding: "8px 0", fontSize: "0.875rem" }}>
          {dadosDisponiveis
            ? `${filtrados.length} ${filtrados.length === 1 ? "registro" : "registros"}`
            : carregando
              ? "Carregando registros..."
              : "Registros indisponíveis"}
        </div>
      </section>
    </div>
  );
}

// =====================================================
// CONTROLE DE ACESSO
// =====================================================

function CentralCardapio() {
  const [params] = useSearchParams();
  const aba = ["tamanhos","adicionais","grupos-adicionais"].includes(params.get("aba")) ? params.get("aba") : "produtos";
  const categoria = params.get("categoria") || "";
  return <div className="cc-area">
    <MenuCardapio atual={aba}/>
    {aba==="produtos" && <CadastroProdutos key={categoria} categoriaInicial={categoria}/>}
    {aba==="tamanhos" && <CadastroTamanhos/>}
    {aba==="adicionais" && <CadastroAdicionais/>}
    {aba==="grupos-adicionais" && <GruposAdicionais/>}
  </div>;
}

function CadastroTamanhos() {
  const [baseTeste,setBaseTeste] = useState("");
  const [lista, setLista] = useState([]);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState("TODOS");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [disponivel, setDisponivel] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [form, setForm] = useState(null);
  const trava = useRef(false);
  const montado = useRef(false);
  const consulta = useRef(null);
  const carregar = useCallback(async () => {
    consulta.current?.abort();
    const controller = new AbortController();
    consulta.current = controller;
    setCarregando(true);
    setDisponivel(false);
    setErro("");
    try {
      const r = await api.get("/tamanhos", { signal: controller.signal });
      if (!controller.signal.aborted) {
        setLista(asLista(r.data));
        setDisponivel(true);
      }
    } catch (e) {
      if (!controller.signal.aborted) setErro(mensagemErro(e));
    } finally {
      if (!controller.signal.aborted) setCarregando(false);
    }
  }, []);
  useEffect(() => {
    montado.current = true;
    carregar();
    return () => {
      montado.current = false;
      consulta.current?.abort();
    };
  }, [carregar]);
  const bloqueado = ocupado || carregando || !disponivel;
  function abrir(t) {
    if (bloqueado || trava.current) return;
    setErro("");
    setAviso("");
    setForm({
      id: t?.id,
      nome: t?.nome ?? "",
      descricao: t?.descricao ?? "",
      diametroCm: String(t?.diametroCm ?? ""),
      diametroOriginal: t?.diametroCm,
      fatias: String(t?.fatias ?? 1),
      maxSabores: String(t?.maxSabores ?? 1),
      multiplicador: String(t?.multiplicador ?? 1),
      ordemExibicao: String(t?.ordemExibicao ?? 0),
      ativo: t?.ativo !== false,
    });
  }
  function campo(chave, valor) {
    setForm((f) => ({ ...f, [chave]: valor }));
  }
  function inteiro(valor, min, max, nome) {
    const n = Number(valor);
    if (
      !/^\d+$/.test(String(valor)) ||
      !Number.isSafeInteger(n) ||
      n < min ||
      n > max
    )
      throw new Error(`${nome}: informe um inteiro entre ${min} e ${max}.`);
    return n;
  }
  async function executar(acao, mensagem) {
    if (trava.current || bloqueado || !podeGerenciar()) return;
    trava.current = true;
    setOcupado(true);
    setErro("");
    setAviso("");
    try {
      await acao();
      if (!montado.current) return;
      setForm(null);
      setAviso(mensagem);
      await carregar();
    } catch (e) {
      if (!montado.current) return;
      if (!e.response || e.response.status >= 500) {
        setDisponivel(false);
        setForm(null);
        setErro(
          "Resultado não confirmado. Atualize a lista e confira o registro antes de repetir.",
        );
      } else setErro(e.response.data?.erro || mensagemErro(e));
    } finally {
      trava.current = false;
      if (montado.current) setOcupado(false);
    }
  }
  async function salvar(e) {
    e.preventDefault();
    if (!form || bloqueado || trava.current) return;
    let corpo;
    try {
      const nome = form.nome.trim();
      if (!nome || nome.length > 50)
        throw new Error("Informe um nome de até 50 caracteres.");
      if (form.descricao.length > 250)
        throw new Error("Descrição muito longa.");
      const fatias = inteiro(form.fatias, 1, 100, "Fatias");
      const multiplicador = validarDecimal(
        form.multiplicador,
        3,
        999.999,
        "Multiplicador",
      );
      const diametroCm = form.diametroCm.trim()
        ? validarDecimal(form.diametroCm, 2, 999.99, "Diâmetro")
        : null;
      if (multiplicador <= 0 || diametroCm === 0)
        throw new Error(
          "Multiplicador e diâmetro informado devem ser positivos.",
        );
      if (diametroCm === null && form.diametroOriginal != null)
        throw new Error(
          "O servidor ainda não permite apagar um diâmetro registrado.",
        );
      corpo = {
        nome,
        descricao: form.descricao.trim(),
        diametroCm,
        fatias,
        maxSabores: inteiro(form.maxSabores, 1, fatias, "Máximo de sabores"),
        multiplicador,
        ordemExibicao: inteiro(form.ordemExibicao, 0, 9999, "Ordem"),
        ativo: form.ativo,
      };
    } catch (e) {
      setErro(e.message);
      return;
    }
    await executar(
      () =>
        form.id
          ? api.put(`/tamanhos/${form.id}`, corpo)
          : api.post("/tamanhos", corpo),
      "Tamanho salvo com sucesso.",
    );
  }
  function alternar(t) {
    const ativo = t.ativo === false;
    if (
      bloqueado ||
      form ||
      !window.confirm(`${ativo ? "Ativar" : "Desativar"} o tamanho ${t.nome}?`)
    )
      return;
    executar(
      () => api.patch(`/tamanhos/${t.id}/status`, { ativo }),
      "Situação atualizada.",
    );
  }
  const filtrados = lista.filter(
    (t) =>
      normalizarPesquisa([t.nome,t.descricao].join(" ")).includes(normalizarPesquisa(busca)) &&
      (filtro === "TODOS" || (t.ativo !== false) === (filtro === "ATIVOS")),
  );
  return (
    <div className="produtos-premium">
      <header className="prod-header">
        <div className="prod-identidade">
          <div className="prod-header-icone">
            <Package size={28} />
          </div>
          <div>
            <h2>Tamanhos de pizzas</h2>
            <p>Configure dimensões, sabores e multiplicadores.</p>
          </div>
        </div>
        <div className="prod-header-acoes">
          <button
            className="botao botao-claro"
            disabled={ocupado || carregando || !!form}
            onClick={carregar}
          >
            <RefreshCw size={17} /> Atualizar
          </button>
          <button
            className="botao"
            disabled={bloqueado || !!form}
            onClick={() => abrir()}
          >
            <Plus size={17} /> Novo tamanho
          </button>
        </div>
      </header>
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
      <section className="prod-indicadores">
        {[
          ["Cadastrados", lista.length],
          ["Ativos", lista.filter((t) => t.ativo !== false).length],
          ["Inativos", lista.filter((t) => t.ativo === false).length],
        ].map(([titulo, valor],i) => (
          <button type="button" className="prod-indicador" key={titulo} disabled={bloqueado}
            aria-pressed={filtro===["TODOS","ATIVOS","INATIVOS"][i]}
            onClick={()=>{setBusca("");setFiltro(["TODOS","ATIVOS","INATIVOS"][i]);}}>
            <span>{titulo}</span>
            <strong>{disponivel ? valor : "—"}</strong>
          </button>
        ))}
      </section>
      {form && (
        <Modal aberto titulo={form.id ? "Editar tamanho" : "Novo tamanho"} tamanho="grande" carregando={ocupado}
          aoFechar={()=>{if(!ocupado && window.confirm("Descartar as alterações?")){setForm(null);setErro("")}}}>
          <form className="cc-form" onSubmit={salvar}>
          {erro && <div className="aviso aviso-erro" role="alert">{erro}</div>}
          <fieldset className="prod-fieldset" disabled={bloqueado}>
            <div className="cad-linha">
              <div className="campo grande">
                <label htmlFor="tam-nome">Nome</label>
                <input
                  id="tam-nome"
                  autoFocus
                  required
                  maxLength={50}
                  value={form.nome}
                  onChange={(e) => campo("nome", e.target.value)}
                />
              </div>
              <div className="campo grande">
                <label htmlFor="tam-desc">Descrição</label>
                <input
                  id="tam-desc"
                  maxLength={250}
                  value={form.descricao}
                  onChange={(e) => campo("descricao", e.target.value)}
                />
              </div>
            </div>
            <div className="cad-linha">
              {[
                ["diametroCm", "Diâmetro (cm)", "decimal"],
                ["fatias", "Fatias", "numeric"],
                ["maxSabores", "Máximo de sabores", "numeric"],
                ["multiplicador", "Multiplicador", "decimal"],
                ["ordemExibicao", "Ordem de exibição", "numeric"],
              ].map(([chave, titulo, modo]) => (
                <div className="campo" key={chave}>
                  <label htmlFor={`tam-${chave}`}>{titulo}</label>
                  <input
                    id={`tam-${chave}`}
                    inputMode={modo}
                    required={chave !== "diametroCm"}
                    value={form[chave]}
                    onChange={(e) => campo(chave, e.target.value)}
                  />
                </div>
              ))}
            </div>
            <div className="cad-linha">
              <div className="campo">
                <label htmlFor="tam-ativo">Situação</label>
                <select
                  id="tam-ativo"
                  value={String(form.ativo)}
                  onChange={(e) => campo("ativo", e.target.value === "true")}
                >
                  <option value="true">Ativo</option>
                  <option value="false">Inativo</option>
                </select>
              </div>
            </div>
            <p className="cad-dica">
              O multiplicador ajusta o preço base. Por exemplo, R$ 40,00 × 1,3 resulta em R$ 52,00.
            </p>
            <div className="rodape-form">
              <button type="submit" className="botao" disabled={bloqueado}>
                {ocupado ? "Salvando..." : "Salvar tamanho"}
              </button>
              <button
                type="button"
                className="botao botao-claro"
                disabled={ocupado}
                onClick={() => {
                  setForm(null);
                  setErro("");
                }}
              >
                Cancelar
              </button>
            </div>
          </fieldset>
        </form></Modal>
      )}
      <section className="cartao">
        <div className="cc-preview">
          <label>Simular preço base (R$) <input type="number" min="0" step="0.01" placeholder="Ex.: 49,90" value={baseTeste} onChange={e=>setBaseTeste(e.target.value)}/></label>
          <span>A simulação não altera os preços cadastrados.</span>
        </div>
        <div className="cad-busca">
          <div className="prod-busca">
            <Search size={18} />
            <input
              aria-label="Buscar tamanho"
              placeholder="Buscar tamanho..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </div>
          <select
            aria-label="Filtrar tamanhos"
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
          >
            <option value="TODOS">Todos</option>
            <option value="ATIVOS">Ativos</option>
            <option value="INATIVOS">Inativos</option>
          </select>
        </div>
        <div className="prod-tabela-scroll">
          <table className="tabela">
            <thead>
              <tr>
                {[
                  "Nome",
                  "Diâmetro (cm)",
                  "Fatias",
                  "Máx. sabores",
                  "Multiplicador",
                  "Preço simulado",
                  "Ordem",
                  "Situação",
                  "Ações",
                ].map((t) => (
                  <th key={t}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!disponivel || carregando || !filtrados.length ? (
                <tr>
                  <td colSpan={9} className="vazio">
                    {carregando
                      ? "Carregando..."
                      : !disponivel
                        ? "Atualize a consulta."
                        : "Nenhum tamanho encontrado."}
                  </td>
                </tr>
              ) : (
                filtrados.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <strong>{t.nome}</strong>
                      {t.descricao && <small> · {t.descricao}</small>}
                    </td>
                    <td>{quantidade(t.diametroCm)}</td>
                    <td>{t.fatias}</td>
                    <td>{t.maxSabores}</td>
                    <td>{quantidade(t.multiplicador)}×</td>
                    <td><strong>{baseTeste!=="" && Number(baseTeste)>=0 && t.multiplicador!=null ? dinheiro(Math.round((Number(baseTeste)*Number(t.multiplicador)+Number.EPSILON)*100)/100) : "—"}</strong></td>
                    <td>{t.ordemExibicao}</td>
                    <td>
                      <span
                        className={
                          "prod-status " +
                          (t.ativo === false ? "inativo" : "ativo")
                        }
                      >
                        {t.ativo === false ? "INATIVO" : "ATIVO"}
                      </span>
                    </td>
                    <td>
                      <div className="cad-acoes">
                        <button
                          className="botao botao-claro"
                          disabled={bloqueado || !!form}
                          onClick={() => abrir(t)}
                        >
                          <Pencil size={15} /> Editar
                        </button>
                        <button
                          className="botao botao-claro"
                          disabled={bloqueado || !!form}
                          onClick={() => alternar(t)}
                        >
                          {t.ativo === false ? "Ativar" : "Desativar"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function CadastroAdicionais() {
  const [tipoExtra,setTipoExtra] = useState("");
  const [lista, setLista] = useState([]);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState("TODOS");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [disponivel, setDisponivel] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [form, setForm] = useState(null);
  const [precos, setPrecos] = useState(null);
  const trava = useRef(false);
  const montado = useRef(false);
  const consulta = useRef(null);
  const carregar = useCallback(async () => {
    consulta.current?.abort();
    const controller = new AbortController();
    consulta.current = controller;
    setCarregando(true);
    setDisponivel(false);
    setErro("");
    try {
      const r = await api.get("/adicionais", { signal: controller.signal });
      if (!controller.signal.aborted) {
        setLista(asLista(r.data));
        setDisponivel(true);
      }
    } catch (e) {
      if (!controller.signal.aborted) setErro(mensagemErro(e));
    } finally {
      if (!controller.signal.aborted) setCarregando(false);
    }
  }, []);
  useEffect(() => {
    montado.current = true;
    carregar();
    return () => {
      montado.current = false;
      consulta.current?.abort();
    };
  }, [carregar]);
  const bloqueado = ocupado || carregando || !disponivel;
  function abrir(t) {
    if (bloqueado || trava.current) return;
    setErro("");
    setAviso("");
    setForm({
      id: t?.id,
      nome: t?.nome ?? "",
      descricao: t?.descricao ?? "",
      tipo: t?.tipo ?? (tipoExtra || "BORDA"),
      preco: String(t?.preco ?? 0),
      quantidadeMaxima: String(t?.quantidadeMaxima ?? 1),
      ordemExibicao: String(t?.ordemExibicao ?? 0),
      ativo: t?.ativo !== false,
    });
  }
  function campo(chave, valor) {
    setForm((f) => ({ ...f, [chave]: valor }));
  }
  function inteiro(valor, min, max, nome) {
    const n = Number(valor);
    if (
      !/^\d+$/.test(String(valor)) ||
      !Number.isSafeInteger(n) ||
      n < min ||
      n > max
    )
      throw new Error(`${nome}: informe um inteiro entre ${min} e ${max}.`);
    return n;
  }
  async function executar(acao, mensagem) {
    if (trava.current || bloqueado || !podeGerenciar()) return;
    trava.current = true;
    setOcupado(true);
    setErro("");
    setAviso("");
    try {
      await acao();
      if (!montado.current) return;
      setForm(null);
      setAviso(mensagem);
      await carregar();
    } catch (e) {
      if (!montado.current) return;
      if (!e.response || e.response.status >= 500) {
        setDisponivel(false);
        setForm(null);
        setErro(
          "Resultado não confirmado. Atualize a lista e confira o registro antes de repetir.",
        );
      } else setErro(e.response.data?.erro || mensagemErro(e));
    } finally {
      trava.current = false;
      if (montado.current) setOcupado(false);
    }
  }
  async function salvar(e) {
    e.preventDefault();
    if (!form || bloqueado || trava.current) return;
    let corpo;
    try {
      const nome = form.nome.trim();
      if (!nome || nome.length > 100)
        throw new Error("Informe um nome de até 100 caracteres.");
      if (form.descricao.length > 250)
        throw new Error("Descrição muito longa.");
      if (!["BORDA", "COMPLEMENTO"].includes(form.tipo))
        throw new Error("Tipo inválido.");
      corpo = {
        nome,
        descricao: form.descricao.trim(),
        tipo: form.tipo,
        preco: validarDecimal(form.preco, 2, 99999999.99, "Preço base"),
        quantidadeMaxima: inteiro(
          form.quantidadeMaxima,
          1,
          100,
          "Quantidade máxima",
        ),
        ordemExibicao: inteiro(form.ordemExibicao, 0, 9999, "Ordem"),
        ativo: form.ativo,
      };
    } catch (e) {
      setErro(e.message);
      return;
    }
    await executar(
      () =>
        form.id
          ? api.put(`/adicionais/${form.id}`, corpo)
          : api.post("/adicionais", corpo),
      "Adicional salvo com sucesso.",
    );
  }
  function alternar(t) {
    const ativo = t.ativo === false;
    if (
      bloqueado ||
      form ||
      precos ||
      !window.confirm(
        `${ativo ? "Ativar" : "Desativar"} o adicional ${t.nome}?`,
      )
    )
      return;
    executar(
      () => api.patch(`/adicionais/${t.id}/status`, { ativo }),
      "Situação atualizada.",
    );
  }
  const filtrados = lista.filter(
    (t) => (!tipoExtra || t.tipo===tipoExtra) &&
      normalizarPesquisa([t.nome,t.descricao].join(" ")).includes(normalizarPesquisa(busca)) &&
      (filtro === "TODOS" || (t.ativo !== false) === (filtro === "ATIVOS")),
  );
  return (
    <div className="produtos-premium">
      <header className="prod-header">
        <div className="prod-identidade">
          <div className="prod-header-icone">
            <Package size={28} />
          </div>
          <div>
            <h2>Adicionais e bordas</h2>
            <p>Gerencie bordas, complementos e preços base.</p>
          </div>
        </div>
        <div className="prod-header-acoes">
          <button
            className="botao botao-claro"
            disabled={ocupado || carregando || !!form || !!precos}
            onClick={carregar}
          >
            <RefreshCw size={17} /> Atualizar
          </button>
          <button
            className="botao"
            disabled={bloqueado || !!form || !!precos}
            onClick={() => abrir()}
          >
            <Plus size={17} /> Novo adicional
          </button>
        </div>
      </header>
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
      <section className="prod-indicadores">
        {[
          ["Cadastrados", lista.length],
          ["Ativos", lista.filter((t) => t.ativo !== false).length],
          ["Inativos", lista.filter((t) => t.ativo === false).length],
        ].map(([titulo, valor],i) => (
          <button type="button" className="prod-indicador" key={titulo} disabled={bloqueado}
            aria-pressed={filtro===["TODOS","ATIVOS","INATIVOS"][i]}
            onClick={()=>{setTipoExtra("");setBusca("");setFiltro(["TODOS","ATIVOS","INATIVOS"][i]);}}>
            <span>{titulo}</span>
            <strong>{disponivel ? valor : "—"}</strong>
          </button>
        ))}
      </section>
      {precos && (
        <PrecosAdicional adicional={precos} fechar={() => setPrecos(null)} />
      )}
      {form && (
        <Modal aberto titulo={form.id ? "Editar adicional" : "Novo adicional"} tamanho="medio" carregando={ocupado}
          aoFechar={()=>{if(!ocupado && window.confirm("Descartar as alterações?")){setForm(null);setErro("")}}}>
          <form className="cc-form" onSubmit={salvar}>
          {erro && <div className="aviso aviso-erro" role="alert">{erro}</div>}
          <fieldset className="prod-fieldset cc-ad-form" disabled={bloqueado}>
            <div className="cad-linha">
              <div className="campo grande">
                <label htmlFor="ad-nome">Nome</label>
                <input
                  id="ad-nome"
                  autoFocus
                  required
                  maxLength={100}
                  value={form.nome}
                  onChange={(e) => campo("nome", e.target.value)}
                />
              </div>
              <div className="campo grande">
                <label htmlFor="ad-desc">Descrição</label>
                <input
                  id="ad-desc"
                  maxLength={250}
                  value={form.descricao}
                  onChange={(e) => campo("descricao", e.target.value)}
                />
              </div>
            </div>
            <div className="cad-linha">
              {[
                ["preco", "Preço base (R$)", "decimal"],
                ["quantidadeMaxima", "Quantidade máxima", "numeric"],
                ["ordemExibicao", "Ordem de exibição", "numeric"],
              ].map(([chave, titulo, modo]) => (
                <div className="campo" key={chave}>
                  <label htmlFor={`ad-${chave}`}>{titulo}</label>
                  <input
                    id={`ad-${chave}`}
                    inputMode={modo}
                    required
                    value={form[chave]}
                    onChange={(e) => campo(chave, e.target.value)}
                  />
                </div>
              ))}
            </div>
            <div className="cad-linha">
              <div className="campo">
                <label htmlFor="ad-tipo">Tipo</label>
                <select
                  id="ad-tipo"
                  value={form.tipo}
                  onChange={(e) => campo("tipo", e.target.value)}
                >
                  <option value="BORDA">Borda</option>
                  <option value="COMPLEMENTO">Complemento</option>
                </select>
              </div>
              <div className="campo">
                <label htmlFor="ad-ativo">Situação</label>
                <select
                  id="ad-ativo"
                  value={String(form.ativo)}
                  onChange={(e) => campo("ativo", e.target.value === "true")}
                >
                  <option value="true">Ativo</option>
                  <option value="false">Inativo</option>
                </select>
              </div>
            </div>
            <p className="cad-dica">
              O configurador do PDV usa o preço base do adicional para todos os tamanhos.
            </p>
            <div className="rodape-form">
              <button type="submit" className="botao" disabled={bloqueado}>
                {ocupado ? "Salvando..." : "Salvar adicional"}
              </button>
              <button
                type="button"
                className="botao botao-claro"
                disabled={ocupado}
                onClick={() => {
                  setForm(null);
                  setErro("");
                }}
              >
                Cancelar
              </button>
            </div>
          </fieldset>
        </form></Modal>
      )}
      <section className="cartao">
        <div className="cad-busca cc-extras">
          <div className="prod-busca">
            <Search size={18} />
            <input
              aria-label="Buscar adicional"
              placeholder="Buscar adicional..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </div>
          <select aria-label="Tipo de adicional" value={tipoExtra} onChange={e=>setTipoExtra(e.target.value)}>
            <option value="">Todos os tipos</option><option value="BORDA">Bordas</option><option value="COMPLEMENTO">Complementos</option>
          </select>
          <select
            aria-label="Filtrar adicionais"
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
          >
            <option value="TODOS">Todos</option>
            <option value="ATIVOS">Ativos</option>
            <option value="INATIVOS">Inativos</option>
          </select>
        </div>
        <div className="prod-tabela-scroll">
          <table className="tabela">
            <thead>
              <tr>
                {[
                  "Nome",
                  "Tipo",
                  "Preço base",
                  "Quantidade máxima",
                  "Ordem",
                  "Situação",
                  "Ações",
                ].map((t) => (
                  <th key={t}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!disponivel || carregando || !filtrados.length ? (
                <tr>
                  <td colSpan={7} className="vazio">
                    {carregando
                      ? "Carregando..."
                      : !disponivel
                        ? "Atualize a consulta."
                        : "Nenhum adicional encontrado."}
                  </td>
                </tr>
              ) : (
                filtrados.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <strong>{t.nome}</strong>
                      {t.descricao && <small> · {t.descricao}</small>}
                    </td>
                    <td>{t.tipo === "BORDA" ? "Borda" : "Complemento"}</td>
                    <td>{dinheiro(t.preco)}</td>
                    <td>{t.quantidadeMaxima}</td>
                    <td>{t.ordemExibicao}</td>
                    <td>
                      <span
                        className={
                          "prod-status " +
                          (t.ativo === false ? "inativo" : "ativo")
                        }
                      >
                        {t.ativo === false ? "INATIVO" : "ATIVO"}
                      </span>
                    </td>
                    <td>
                      <div className="cad-acoes">
                        <button
                          className="botao botao-claro"
                          disabled={bloqueado || !!form || !!precos}
                          onClick={() => abrir(t)}
                        >
                          <Pencil size={15} /> Editar
                        </button>
                        <button
                          type="button"
                          className="botao botao-claro"
                          disabled={bloqueado || !!form || !!precos}
                          onClick={() => setPrecos(t)}
                        >
                          Preços por tamanho
                        </button>
                        <button
                          className="botao botao-claro"
                          disabled={bloqueado || !!form || !!precos}
                          onClick={() => alternar(t)}
                        >
                          {t.ativo === false ? "Ativar" : "Desativar"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function PrecosAdicional({ adicional, fechar }) {
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const trava = useRef(false);
  const consulta = useRef(null);
  const carregar = useCallback(async () => {
    consulta.current?.abort();
    const c = new AbortController();
    consulta.current = c;
    setDados(null);
    setErro("");
    try {
      const [t, p, a] = await Promise.all([
        api.get("/tamanhos", { signal: c.signal }),
        api.get(`/adicionais-tamanhos/adicional/${adicional.id}`, {
          signal: c.signal,
        }),
        api.get(`/adicionais/${adicional.id}`, { signal: c.signal }),
      ]);
      const regras = asLista(p.data);
      const linhas = asLista(t.data).map((tamanho) => {
        const regra = regras.find(
          (r) => String(r.tamanhoId) === String(tamanho.id),
        );
        return { tamanho, regra, valor: String(regra?.preco ?? a.data.preco) };
      });
      if (!c.signal.aborted) setDados({ adicional: a.data, linhas });
    } catch (e) {
      if (!c.signal.aborted) setErro(mensagemErro(e));
    }
  }, [adicional.id]);
  useEffect(() => {
    carregar();
    return () => consulta.current?.abort();
  }, [carregar]);
  async function salvar(linha, base) {
    if (trava.current || !dados || !podeGerenciar()) return;
    let preco;
    try {
      if (!base)
        preco = validarDecimal(
          linha.valor,
          2,
          99999999.99,
          "Preço personalizado",
        );
    } catch (e) {
      setErro(e.message);
      return;
    }
    if (base && (!linha.regra || linha.regra.ativo === false)) return;
    trava.current = true;
    setOcupado(true);
    setErro("");
    setAviso("");
    try {
      if (base)
        await api.patch(`/adicionais-tamanhos/${linha.regra.id}/status`, {
          ativo: false,
        });
      else
        await api.post("/adicionais-tamanhos", {
          adicionalId: adicional.id,
          tamanhoId: linha.tamanho.id,
          preco,
          ativo: true,
        });
      await carregar();
      setAviso("Operação registrada. Confira os valores atualizados.");
    } catch (e) {
      if (!e.response || e.response.status >= 500) {
        setDados(null);
        setErro(
          "Resultado não confirmado. Atualize a consulta antes de repetir.",
        );
      } else setErro(e.response.data?.erro || mensagemErro(e));
    } finally {
      trava.current = false;
      setOcupado(false);
    }
  }
  return (
    <section className="cartao">
      <h3 className="cad-sub">Preços por tamanho — {adicional.nome}</h3>
      <p className="cad-dica">
        Salve cada tamanho individualmente. Usar preço base desativa a regra
        personalizada. Zero é um preço válido. Ao atualizar, valores ainda não
        salvos serão descartados.
      </p>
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
      <div className="cad-acoes">
        <button
          type="button"
          className="botao botao-claro"
          disabled={ocupado}
          onClick={carregar}
        >
          Atualizar preços
        </button>
        <button
          type="button"
          className="botao botao-claro"
          disabled={ocupado}
          onClick={fechar}
        >
          Fechar
        </button>
      </div>
      {!dados ? (
        <p className="cad-dica">
          {erro ? "Atualize para consultar os preços." : "Carregando preços..."}
        </p>
      ) : (
        <div className="prod-tabela-scroll">
          <table className="tabela">
            <thead>
              <tr>
                {[
                  "Tamanho",
                  "Preço base",
                  "Personalizado",
                  "Preço aplicado",
                  "Ações",
                ].map((t) => (
                  <th key={t}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dados.linhas.map((l) => {
                const ativo = l.regra && l.regra.ativo !== false;
                const disponivel =
                  l.tamanho.ativo !== false && dados.adicional.ativo !== false;
                return (
                  <tr key={l.tamanho.id}>
                    <td>
                      <strong>{l.tamanho.nome}</strong>
                      {l.tamanho.ativo === false && " (inativo)"}
                    </td>
                    <td>{dinheiro(dados.adicional.preco)}</td>
                    <td>
                      <div className="campo">
                        <input
                          aria-label={`Preço de ${l.tamanho.nome}`}
                          inputMode="decimal"
                          disabled={ocupado}
                          value={l.valor}
                          onChange={(e) => {
                            const valor = e.target.value;
                            setDados((d) => ({
                              ...d,
                              linhas: d.linhas.map((x) =>
                                x.tamanho.id === l.tamanho.id
                                  ? { ...x, valor }
                                  : x,
                              ),
                            }));
                          }}
                        />
                      </div>
                      <small>
                        {ativo ? "Personalizado ativo" : "Usando preço base"}
                      </small>
                    </td>
                    <td>
                      {disponivel
                        ? dinheiro(
                            ativo ? l.regra.preco : dados.adicional.preco,
                          )
                        : "Indisponível"}
                    </td>
                    <td>
                      <div className="cad-acoes">
                        <button
                          type="button"
                          className="botao"
                          disabled={ocupado}
                          onClick={() => salvar(l, false)}
                        >
                          Salvar preço
                        </button>
                        <button
                          type="button"
                          className="botao botao-claro"
                          disabled={ocupado || !ativo}
                          onClick={() => salvar(l, true)}
                        >
                          Usar preço base
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!dados.linhas.length && (
                <tr>
                  <td colSpan={5}>Nenhum tamanho cadastrado.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function Produtos() {
  if (!podeGerenciar()) {
    return (
      <div className="cartao">
        <ShieldAlert size={40} />

        <h2>Acesso restrito</h2>

        <p>
          O gerenciamento de produtos é exclusivo para administradores e
          gerentes.
        </p>

        <Link to="/pdv" className="botao">
          Voltar ao PDV
          <ArrowRight size={17} />
        </Link>
      </div>
    );
  }

  return <CentralCardapio />;
}
