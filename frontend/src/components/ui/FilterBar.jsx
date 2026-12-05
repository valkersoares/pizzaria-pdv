import { useId } from "react";

import { Search, SlidersHorizontal, X, RotateCcw } from "lucide-react";

import Button from "./Button";

// ==================================================
// PIZZARIA PDV PRO
// COMPONENTE COMPARTILHADO - FILTER BAR
// ETAPA 14.05.6.1
// ==================================================

const formatador = new Intl.NumberFormat("pt-BR");

const TIPOS_VALIDOS = ["select", "text", "date", "number"];

// ==================================================
// NORMALIZACAO DOS FILTROS
// ==================================================

function filtroAtivo(valor, valorPadrao = "") {
  return String(valor ?? "") !== String(valorPadrao ?? "");
}

function normalizarFiltros(filtros) {
  if (!Array.isArray(filtros)) {
    return [];
  }

  return filtros.filter(
    (filtro) =>
      filtro &&
      typeof filtro.chave === "string" &&
      filtro.chave.trim() !== "" &&
      TIPOS_VALIDOS.includes(filtro.tipo || "select"),
  );
}

// ==================================================
// COMPONENTE PRINCIPAL
// ==================================================

export default function FilterBar({
  busca = "",
  aoMudarBusca,

  placeholderBusca = "Pesquisar registros...",
  rotuloBusca = "Pesquisar registros",

  filtros = [],
  valores = {},

  aoMudarFiltro,
  aoLimpar,

  totalRegistros,
  totalFiltrados,

  carregando = false,
  disabled = false,

  mostrarBusca = true,
  mostrarLimpar = true,
  mostrarContador = true,
  mostrarIndicador = true,

  acoes,
  children,

  rotulo = "Pesquisa e filtros",

  className = "",
}) {
  const idBase = useId();

  const idBusca = `${idBase}-busca`;

  const bloqueado = disabled || carregando;

  const filtrosValidos = normalizarFiltros(filtros);

  const valoresAtuais = valores || {};

  const buscaAtiva = mostrarBusca && String(busca ?? "").trim() !== "";

  // ==================================================
  // CONTAGEM DOS FILTROS ATIVOS
  // ==================================================

  const quantidadeFiltrosAtivos = filtrosValidos.filter((filtro) =>
    filtroAtivo(
      valoresAtuais[filtro.chave] ?? filtro.valorPadrao ?? "",
      filtro.valorPadrao ?? "",
    ),
  ).length;

  const quantidadeAtivos = quantidadeFiltrosAtivos + (buscaAtiva ? 1 : 0);

  const possuiFiltros = quantidadeAtivos > 0;

  const totalValido =
    typeof totalRegistros === "number" &&
    Number.isFinite(totalRegistros) &&
    totalRegistros >= 0;

  const filtradosValidos =
    typeof totalFiltrados === "number" &&
    Number.isFinite(totalFiltrados) &&
    totalFiltrados >= 0;

  // ==================================================
  // CLASSES
  // ==================================================

  const classes = [
    "ui-filter-bar",

    possuiFiltros ? "ui-filter-bar-ativa" : "",

    carregando ? "ui-filter-bar-carregando" : "",

    disabled ? "ui-filter-bar-desabilitada" : "",

    className,
  ]
    .filter(Boolean)
    .join(" ");

  // ==================================================
  // ALTERACAO DA BUSCA
  // ==================================================

  function mudarBusca(valor) {
    if (bloqueado || typeof aoMudarBusca !== "function") {
      return;
    }

    aoMudarBusca(valor);
  }

  // ==================================================
  // ALTERACAO DOS FILTROS
  // ==================================================

  function mudarFiltro(chave, valor) {
    if (bloqueado || typeof aoMudarFiltro !== "function") {
      return;
    }

    aoMudarFiltro(chave, valor);
  }

  // ==================================================
  // LIMPEZA DOS FILTROS
  // ==================================================

  function limparFiltros() {
    if (bloqueado || !possuiFiltros) {
      return;
    }

    if (typeof aoLimpar === "function") {
      aoLimpar();
      return;
    }

    if (mostrarBusca) {
      mudarBusca("");
    }

    filtrosValidos.forEach((filtro) => {
      const valorPadrao = filtro.valorPadrao ?? "";

      if (
        filtroAtivo(valoresAtuais[filtro.chave] ?? valorPadrao, valorPadrao)
      ) {
        mudarFiltro(filtro.chave, String(valorPadrao));
      }
    });
  }

  // ==================================================
  // RENDERIZACAO DOS CAMPOS
  // ==================================================

  function renderizarFiltro(filtro) {
    const idCampo = `${idBase}-${filtro.chave}`;

    const tipo = filtro.tipo || "select";

    const valor = valoresAtuais[filtro.chave] ?? filtro.valorPadrao ?? "";

    const campoBloqueado =
      bloqueado ||
      filtro.disabled === true ||
      typeof aoMudarFiltro !== "function";

    const classeCampo = [
      "ui-filter-bar-campo",

      filtro.largo ? "ui-filter-bar-campo-largo" : "",

      filtroAtivo(valor, filtro.valorPadrao ?? "")
        ? "ui-filter-bar-campo-ativo"
        : "",
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <div key={filtro.chave} className={classeCampo}>
        <label htmlFor={idCampo}>{filtro.rotulo || filtro.chave}</label>

        {tipo === "select" ? (
          <select
            id={idCampo}
            className="ui-filter-bar-select"
            value={String(valor)}
            disabled={campoBloqueado}
            onChange={(evento) =>
              mudarFiltro(filtro.chave, evento.target.value)
            }
          >
            {filtro.mostrarOpcaoPadrao !== false && (
              <option value={String(filtro.valorPadrao ?? "")}>
                {filtro.placeholder || "Todos"}
              </option>
            )}

            {(Array.isArray(filtro.opcoes) ? filtro.opcoes : [])
              .filter(
                (opcao) =>
                  opcao &&
                  opcao.valor !== undefined &&
                  opcao.valor !== null &&
                  (filtro.mostrarOpcaoPadrao === false ||
                    String(opcao.valor) !== String(filtro.valorPadrao ?? "")),
              )
              .map((opcao) => (
                <option
                  key={String(opcao.valor)}
                  value={String(opcao.valor)}
                  disabled={opcao.disabled === true}
                >
                  {opcao.rotulo ?? String(opcao.valor)}
                </option>
              ))}
          </select>
        ) : (
          <input
            id={idCampo}
            className="ui-filter-bar-input"
            type={tipo}
            value={String(valor)}
            placeholder={filtro.placeholder}
            min={filtro.min}
            max={filtro.max}
            step={filtro.step}
            disabled={campoBloqueado}
            onChange={(evento) =>
              mudarFiltro(filtro.chave, evento.target.value)
            }
          />
        )}
      </div>
    );
  }

  // ==================================================
  // INTERFACE
  // ==================================================

  return (
    <section className={classes} aria-label={rotulo} aria-busy={carregando}>
      <div className="ui-filter-bar-principal">
        {/* PESQUISA POR TEXTO */}

        {mostrarBusca && (
          <div className="ui-filter-bar-busca">
            <label htmlFor={idBusca}>{rotuloBusca}</label>

            <div className="ui-filter-bar-busca-controle">
              <Search
                size={18}
                className="ui-filter-bar-busca-icone"
                aria-hidden="true"
              />

              <input
                id={idBusca}
                type="search"
                className="ui-filter-bar-busca-input"
                value={String(busca ?? "")}
                placeholder={placeholderBusca}
                autoComplete="off"
                disabled={bloqueado || typeof aoMudarBusca !== "function"}
                onChange={(evento) => mudarBusca(evento.target.value)}
              />

              {String(busca ?? "") !== "" && (
                <Button
                  variante="discreto"
                  tamanho="compacto"
                  somenteIcone
                  icone={X}
                  title="Limpar pesquisa"
                  aria-label="Limpar pesquisa"
                  disabled={bloqueado || typeof aoMudarBusca !== "function"}
                  onClick={() => mudarBusca("")}
                />
              )}
            </div>
          </div>
        )}

        {/* FILTROS ESPECIFICOS DO MODULO */}

        {filtrosValidos.length > 0 && (
          <div className="ui-filter-bar-filtros">
            {filtrosValidos.map(renderizarFiltro)}
          </div>
        )}

        {/* ACOES */}

        {(mostrarLimpar || acoes) && (
          <div className="ui-filter-bar-acoes">
            {mostrarLimpar && (
              <Button
                variante="secundario"
                tamanho="normal"
                icone={RotateCcw}
                disabled={bloqueado || !possuiFiltros}
                onClick={limparFiltros}
              >
                Limpar filtros
              </Button>
            )}

            {acoes}
          </div>
        )}
      </div>

      {/* INFORMACOES COMPLEMENTARES */}

      {((mostrarIndicador && possuiFiltros) ||
        (mostrarContador && totalValido) ||
        children) && (
        <div className="ui-filter-bar-informacoes">
          {mostrarIndicador && possuiFiltros && (
            <span className="ui-filter-bar-indicador">
              <SlidersHorizontal size={14} aria-hidden="true" />

              {quantidadeAtivos}

              {quantidadeAtivos === 1
                ? " filtro aplicado"
                : " filtros aplicados"}
            </span>
          )}

          {mostrarContador && totalValido && (
            <span
              className="ui-filter-bar-contador"
              role="status"
              aria-live="polite"
            >
              {filtradosValidos ? (
                <>
                  <strong>{formatador.format(totalFiltrados)}</strong>

                  {" de "}

                  <strong>{formatador.format(totalRegistros)}</strong>

                  {" registros encontrados"}
                </>
              ) : (
                <>
                  <strong>{formatador.format(totalRegistros)}</strong>

                  {totalRegistros === 1 ? " registro" : " registros"}
                </>
              )}
            </span>
          )}

          {children}
        </div>
      )}
    </section>
  );
}

// ==================================================
// FIM - COMPONENTE FILTER BAR
// ==================================================
