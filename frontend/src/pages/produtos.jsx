import { useCallback, useEffect, useRef, useState } from "react";

import { Link } from "react-router-dom";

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

function CadastroProdutos() {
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

        return listaCategorias.length ? String(listaCategorias[0].id) : "";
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

  function limpar() {
    setNome("");

    setDescricao("");

    setPreco("");

    setCusto("");

    setAtivo(true);

    setControlaEstoque(false);

    setEstoque("0");

    setEstoqueMinimo("0");

    setEditando(null);

    setCategoriaId(categorias.length ? String(categorias[0].id) : "");

    setErro("");
  }

  function editar(produto) {
    if (operacao.current) return;

    setEditando(produto);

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

      corpo = {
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

      setAviso(mensagem);

      await carregar();
    } catch (e) {
      if (!montado.current) return;

      setErro(mensagemErro(e));

      if (!e?.response || e.response.status >= 500) {
        setDadosDisponiveis(false);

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

  const filtrados = produtos.filter((p) => {
    const texto =
      `${p.nome ?? ""} ${nomeCategoria(p.categoriaId)}`.toLowerCase();

    if (!texto.includes(busca.trim().toLowerCase())) {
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

      {erro && (
        <div className="aviso aviso-erro" role="alert">
          {erro}
        </div>
      )}

      {aviso && (
        <div className="aviso aviso-ok" role="status">
          <CheckCircle2 size={18} />

          {aviso}
        </div>
      )}

      <section className="prod-indicadores">
        {indicadores.map((item) => (
          <div className="prod-indicador" key={item.titulo}>
            <span>{item.titulo}</span>

            <strong>{dadosDisponiveis ? item.valor : "—"}</strong>
          </div>
        ))}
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

      <form className="cartao" onSubmit={salvar}>
        <h3 className="cad-sub">
          {editando ? <Pencil size={20} /> : <Plus size={20} />}

          {editando ? "Editar produto" : "Novo produto"}
        </h3>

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

                {categorias.map((c) => (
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

          <div className="rodape-form">
            <button type="submit" className="botao" disabled={bloqueado}>
              {ocupado
                ? "Salvando..."
                : editando
                  ? "Salvar alterações"
                  : "Cadastrar produto"}
            </button>

            {editando && (
              <button
                type="button"
                className="botao botao-claro"
                onClick={limpar}
                disabled={ocupado}
              >
                Cancelar
              </button>
            )}
          </div>
        </fieldset>
      </form>

      {/* LISTAGEM DE PRODUTOS */}

      <section className="cartao">
        <h3 className="cad-sub">Produtos cadastrados</h3>

        <div className="cad-busca">
          <div className="prod-busca">
            <Search size={18} />

            <input
              placeholder="Buscar produto ou categoria..."
              aria-label="Buscar produtos"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </div>

          <select
            aria-label="Filtrar produtos"
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
          >
            <option value="TODOS">Todos os produtos</option>

            <option value="ATIVOS">Produtos ativos</option>

            <option value="INATIVOS">Produtos inativos</option>

            <option value="CONTROLADOS">Com controle de estoque</option>

            <option value="BAIXO">Estoque baixo</option>

            <option value="ZERADO">Estoque zerado</option>
          </select>
        </div>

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
                          {quantidade(p.estoque)}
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
                      <span
                        className={
                          p.ativo === false
                            ? "prod-status inativo"
                            : "prod-status ativo"
                        }
                      >
                        {p.ativo === false ? "INATIVO" : "ATIVO"}
                      </span>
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
      </section>
    </div>
  );
}

// =====================================================
// CONTROLE DE ACESSO
// =====================================================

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

  return <CadastroProdutos />;
}
