import { useId } from "react";

import {
  ChevronFirst,
  ChevronLeft,
  ChevronRight,
  ChevronLast,
} from "lucide-react";

import Button from "./Button";

// ==================================================
// PIZZARIA PDV PRO
// COMPONENTE COMPARTILHADO - PAGINATION
// ETAPA 14.05.5.1
// ==================================================

const OPCOES_PADRAO = [10, 25, 50, 100];

const formatador = new Intl.NumberFormat("pt-BR");

// ==================================================
// NORMALIZACAO DE VALORES
// ==================================================

function normalizarInteiro(valor, padrao, minimo = 0) {
  const numero = Number(valor);

  if (!Number.isFinite(numero)) {
    return padrao;
  }

  return Math.max(minimo, Math.trunc(numero));
}

function normalizarOpcoes(opcoes, tamanhoAtual) {
  const lista = Array.isArray(opcoes) ? opcoes : OPCOES_PADRAO;

  return [
    ...new Set([
      ...lista
        .map(Number)
        .filter((valor) => Number.isInteger(valor) && valor > 0),
      tamanhoAtual,
    ]),
  ].sort((a, b) => a - b);
}

// ==================================================
// GERACAO DOS NUMEROS DAS PAGINAS
// ==================================================

function gerarPaginas(paginaAtual, totalPaginas) {
  if (totalPaginas <= 7) {
    return Array.from({ length: totalPaginas }, (_, indice) => indice + 1);
  }

  if (paginaAtual <= 4) {
    return [1, 2, 3, 4, 5, "reticencias-final", totalPaginas];
  }

  if (paginaAtual >= totalPaginas - 3) {
    return [
      1,
      "reticencias-inicio",
      totalPaginas - 4,
      totalPaginas - 3,
      totalPaginas - 2,
      totalPaginas - 1,
      totalPaginas,
    ];
  }

  return [
    1,
    "reticencias-inicio",
    paginaAtual - 1,
    paginaAtual,
    paginaAtual + 1,
    "reticencias-final",
    totalPaginas,
  ];
}

// ==================================================
// COMPONENTE PRINCIPAL
// ==================================================

export default function Pagination({
  pagina = 1,
  tamanhoPagina = 10,
  totalRegistros = 0,

  opcoesTamanho = OPCOES_PADRAO,

  aoMudarPagina,
  aoMudarTamanho,

  carregando = false,
  disabled = false,

  mostrarSeletor = true,
  mostrarResumo = true,
  mostrarNumeros = true,
  mostrarExtremos = true,

  rotulo = "Paginação dos registros",

  className = "",
}) {
  const idSeletor = useId();

  // ==================================================
  // CALCULOS DA PAGINACAO
  // ==================================================

  const total = normalizarInteiro(totalRegistros, 0);

  const tamanho = normalizarInteiro(tamanhoPagina, 10, 1);

  const totalPaginas = Math.max(1, Math.ceil(total / tamanho));

  const paginaAtual = Math.min(normalizarInteiro(pagina, 1, 1), totalPaginas);

  const primeiroRegistro = total === 0 ? 0 : (paginaAtual - 1) * tamanho + 1;

  const ultimoRegistro = Math.min(paginaAtual * tamanho, total);

  const primeiraPagina = paginaAtual === 1;

  const ultimaPagina = paginaAtual === totalPaginas;

  const bloqueado = disabled || carregando;

  const navegacaoBloqueada =
    bloqueado || total === 0 || typeof aoMudarPagina !== "function";

  const opcoes = normalizarOpcoes(opcoesTamanho, tamanho);

  const paginas = gerarPaginas(paginaAtual, totalPaginas);

  // ==================================================
  // CLASSES DO COMPONENTE
  // ==================================================

  const classes = [
    "ui-pagination",

    carregando ? "ui-pagination-carregando" : "",

    disabled ? "ui-pagination-desabilitada" : "",

    className,
  ]
    .filter(Boolean)
    .join(" ");

  // ==================================================
  // ALTERACAO DE PAGINA
  // ==================================================

  function mudarPagina(novaPagina) {
    if (navegacaoBloqueada) {
      return;
    }

    const destino = Math.min(Math.max(1, novaPagina), totalPaginas);

    if (destino === paginaAtual) {
      return;
    }

    aoMudarPagina(destino);
  }

  // ==================================================
  // ALTERACAO DA QUANTIDADE DE REGISTROS
  // ==================================================

  function mudarTamanho(evento) {
    if (bloqueado || typeof aoMudarTamanho !== "function") {
      return;
    }

    const novoTamanho = Number(evento.target.value);

    if (!opcoes.includes(novoTamanho) || novoTamanho === tamanho) {
      return;
    }

    aoMudarTamanho(novoTamanho);
  }

  // ==================================================
  // INTERFACE
  // ==================================================

  return (
    <nav className={classes} aria-label={rotulo} aria-busy={carregando}>
      {/* RESUMO DOS REGISTROS */}

      {mostrarResumo && (
        <div className="ui-pagination-resumo" role="status" aria-live="polite">
          {total === 0 ? (
            <span>Nenhum registro</span>
          ) : (
            <span>
              Exibindo <strong>{formatador.format(primeiroRegistro)}</strong>
              {" a "}
              <strong>{formatador.format(ultimoRegistro)}</strong>
              {" de "}
              <strong>{formatador.format(total)}</strong>
              {" registros"}
            </span>
          )}
        </div>
      )}

      {/* CONTROLES DA PAGINACAO */}

      <div className="ui-pagination-controles">
        {/* REGISTROS POR PAGINA */}

        {mostrarSeletor && (
          <div className="ui-pagination-tamanho">
            <label htmlFor={idSeletor}>Por página</label>

            <select
              id={idSeletor}
              className="ui-pagination-select"
              value={tamanho}
              onChange={mudarTamanho}
              disabled={bloqueado || typeof aoMudarTamanho !== "function"}
            >
              {opcoes.map((opcao) => (
                <option key={opcao} value={opcao}>
                  {opcao}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* NAVEGACAO ENTRE PAGINAS */}

        <div className="ui-pagination-navegacao">
          {/* PRIMEIRA PAGINA */}

          {mostrarExtremos && (
            <Button
              variante="secundario"
              tamanho="compacto"
              somenteIcone
              icone={ChevronFirst}
              title="Primeira página"
              aria-label="Primeira página"
              disabled={navegacaoBloqueada || primeiraPagina}
              onClick={() => mudarPagina(1)}
            />
          )}

          {/* PAGINA ANTERIOR */}

          <Button
            variante="secundario"
            tamanho="compacto"
            somenteIcone
            icone={ChevronLeft}
            title="Página anterior"
            aria-label="Página anterior"
            disabled={navegacaoBloqueada || primeiraPagina}
            onClick={() => mudarPagina(paginaAtual - 1)}
          />

          {/* NUMEROS DAS PAGINAS */}

          {mostrarNumeros && (
            <div className="ui-pagination-numeros">
              {paginas.map((item) => {
                if (typeof item !== "number") {
                  return (
                    <span
                      key={item}
                      className="ui-pagination-reticencias"
                      aria-hidden="true"
                    >
                      …
                    </span>
                  );
                }

                const selecionada = item === paginaAtual;

                return (
                  <Button
                    key={item}
                    variante={selecionada ? "primario" : "secundario"}
                    tamanho="compacto"
                    className={[
                      "ui-pagination-numero",

                      selecionada ? "ui-pagination-numero-ativo" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    aria-label={`Página ${item}`}
                    aria-current={selecionada ? "page" : undefined}
                    disabled={navegacaoBloqueada}
                    onClick={() => mudarPagina(item)}
                  >
                    {item}
                  </Button>
                );
              })}
            </div>
          )}

          {/* INDICADOR DA PAGINA ATUAL */}

          <span
            className={[
              "ui-pagination-indicador",

              mostrarNumeros ? "ui-pagination-indicador-responsivo" : "",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            {total === 0 ? 0 : paginaAtual}
            {" / "}
            {total === 0 ? 0 : totalPaginas}
          </span>

          {/* PROXIMA PAGINA */}

          <Button
            variante="secundario"
            tamanho="compacto"
            somenteIcone
            icone={ChevronRight}
            title="Próxima página"
            aria-label="Próxima página"
            disabled={navegacaoBloqueada || ultimaPagina}
            onClick={() => mudarPagina(paginaAtual + 1)}
          />

          {/* ULTIMA PAGINA */}

          {mostrarExtremos && (
            <Button
              variante="secundario"
              tamanho="compacto"
              somenteIcone
              icone={ChevronLast}
              title="Última página"
              aria-label="Última página"
              disabled={navegacaoBloqueada || ultimaPagina}
              onClick={() => mudarPagina(totalPaginas)}
            />
          )}
        </div>
      </div>
    </nav>
  );
}

// ==================================================
// FIM - COMPONENTE PAGINATION
// ==================================================
