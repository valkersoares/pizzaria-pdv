import { useState } from "react";

import {
  CalendarDays,
  CalendarRange,
  Filter,
  CircleAlert,
  Check,
  RotateCcw,
} from "lucide-react";

import {
  PERIODOS_DASHBOARD,
  calcularPeriodo,
  validarPeriodo,
  hojeISO,
  descreverPeriodo,
  quantidadeDiasPeriodo,
} from "../../utils/periodosDashboard";

// =====================================================
// PIZZARIA PDV PRO - FILTRO GERENCIAL
// =====================================================

export default function FiltroPeriodo({
  periodo = "HOJE",
  dataInicial = "",
  dataFinal = "",
  aoAlterar,
  carregando = false,
}) {
  // ===================================================
  // ESTADOS DO FILTRO PERSONALIZADO
  // ===================================================

  const [personalizando, setPersonalizando] = useState(false);

  const [inicioPersonalizado, setInicioPersonalizado] = useState("");

  const [fimPersonalizado, setFimPersonalizado] = useState("");

  const [erro, setErro] = useState("");

  const hoje = hojeISO();

  const quantidadeDias = quantidadeDiasPeriodo(dataInicial, dataFinal);

  // ===================================================
  // SELECAO DE PERIODO
  // ===================================================

  function selecionarPeriodo(novoPeriodo) {
    setErro("");

    if (novoPeriodo === "PERSONALIZADO") {
      setInicioPersonalizado(dataInicial || hoje);

      setFimPersonalizado(dataFinal || hoje);

      setPersonalizando(true);

      return;
    }

    setPersonalizando(false);

    const intervalo = calcularPeriodo(novoPeriodo);

    aoAlterar?.({
      periodo: novoPeriodo,
      ...intervalo,
    });
  }

  // ===================================================
  // APLICACAO DO FILTRO PERSONALIZADO
  // ===================================================

  function aplicarPersonalizado(evento) {
    evento.preventDefault();

    const validacao = validarPeriodo(inicioPersonalizado, fimPersonalizado);

    if (!validacao.valido) {
      setErro(validacao.mensagem);

      return;
    }

    setErro("");

    aoAlterar?.({
      periodo: "PERSONALIZADO",
      dataInicial: inicioPersonalizado,
      dataFinal: fimPersonalizado,
    });

    setPersonalizando(false);
  }

  // ===================================================
  // RESTAURACAO DO FILTRO
  // ===================================================

  function restaurarFiltro() {
    setPersonalizando(false);

    setErro("");

    aoAlterar?.({
      periodo: "HOJE",
      ...calcularPeriodo("HOJE"),
    });
  }

  // ===================================================
  // CANCELAMENTO
  // ===================================================

  function cancelarPersonalizado() {
    setPersonalizando(false);

    setErro("");
  }

  // ===================================================
  // INTERFACE
  // ===================================================

  return (
    <section
      className="dashboard-filtro-periodo"
      aria-label="Filtros gerenciais"
    >
      {/* CABECALHO */}

      <div className="dashboard-filtro-topo">
        <div className="dashboard-filtro-identificacao">
          <div className="dashboard-filtro-icone">
            <Filter size={22} strokeWidth={1.8} />
          </div>

          <div>
            <h2>Período de análise</h2>

            <p>Personalize o intervalo dos indicadores financeiros</p>
          </div>
        </div>

        <button
          type="button"
          className="dashboard-filtro-restaurar"
          onClick={restaurarFiltro}
          disabled={carregando}
          title="Restaurar período de hoje"
        >
          <RotateCcw size={16} />

          <span>Restaurar</span>
        </button>
      </div>

      {/* SELECAO RAPIDA */}

      <div
        className="dashboard-filtro-opcoes"
        role="group"
        aria-label="Selecionar período"
      >
        {PERIODOS_DASHBOARD.map((item) => {
          const ativo = periodo === item.id;

          const selecionando = item.id === "PERSONALIZADO" && personalizando;

          return (
            <button
              type="button"
              key={item.id}
              className={
                "dashboard-filtro-opcao" +
                (ativo || selecionando ? " ativo" : "")
              }
              onClick={() => selecionarPeriodo(item.id)}
              aria-pressed={ativo}
              disabled={carregando}
            >
              {item.id === "PERSONALIZADO" ? (
                <CalendarRange size={17} />
              ) : ativo ? (
                <Check size={16} />
              ) : null}

              <span>{item.rotulo}</span>
            </button>
          );
        })}
      </div>

      {/* INTERVALO PERSONALIZADO */}

      {personalizando && (
        <form
          className="dashboard-filtro-personalizado"
          onSubmit={aplicarPersonalizado}
        >
          <div className="dashboard-filtro-campos">
            <div className="dashboard-filtro-campo">
              <label htmlFor="dashboard-data-inicial">Data inicial</label>

              <input
                id="dashboard-data-inicial"
                type="date"
                value={inicioPersonalizado}
                max={hoje}
                required
                onChange={(evento) => {
                  setInicioPersonalizado(evento.target.value);

                  setErro("");
                }}
              />
            </div>

            <div className="dashboard-filtro-campo">
              <label htmlFor="dashboard-data-final">Data final</label>

              <input
                id="dashboard-data-final"
                type="date"
                value={fimPersonalizado}
                min={inicioPersonalizado || undefined}
                max={hoje}
                required
                onChange={(evento) => {
                  setFimPersonalizado(evento.target.value);

                  setErro("");
                }}
              />
            </div>
          </div>

          <div className="dashboard-filtro-acoes">
            <button
              type="submit"
              className="dashboard-filtro-aplicar"
              disabled={carregando}
            >
              <Check size={18} />
              Aplicar filtro
            </button>

            <button
              type="button"
              className="dashboard-filtro-cancelar"
              onClick={cancelarPersonalizado}
            >
              Cancelar
            </button>
          </div>

          {erro && (
            <div className="dashboard-filtro-erro" role="alert">
              <CircleAlert size={18} />

              <span>{erro}</span>
            </div>
          )}
        </form>
      )}

      {/* INFORMACOES DO PERIODO ATIVO */}

      <div className="dashboard-filtro-resumo" aria-live="polite">
        <div className="dashboard-filtro-intervalo">
          <CalendarDays size={18} />

          <div>
            <span>Período selecionado</span>

            <strong>{descreverPeriodo(dataInicial, dataFinal)}</strong>
          </div>
        </div>

        {quantidadeDias > 0 && (
          <div className="dashboard-filtro-dias">
            <strong>{quantidadeDias}</strong>

            <span>
              {quantidadeDias === 1 ? "dia de análise" : "dias de análise"}
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
