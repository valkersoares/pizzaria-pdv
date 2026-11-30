import { TrendingUp, TrendingDown, Minus } from "lucide-react";

export default function IndicadorCard({
  titulo,
  valor,
  descricao,
  icone: Icone,
  cor = "verde",
  variacao = null,
  carregando = false,
}) {
  const possuiVariacao =
    variacao !== null &&
    variacao !== undefined &&
    Number.isFinite(Number(variacao));

  const percentual = possuiVariacao ? Number(variacao) : 0;

  const tendencia =
    percentual > 0 ? "positiva" : percentual < 0 ? "negativa" : "neutra";

  const IconeTendencia =
    percentual > 0 ? TrendingUp : percentual < 0 ? TrendingDown : Minus;

  return (
    <article
      className={`dashboard-indicador dashboard-indicador-${cor}`}
      aria-busy={carregando}
    >
      <div className="dashboard-indicador-topo">
        <span className="dashboard-indicador-titulo">{titulo}</span>

        {Icone && (
          <div className="dashboard-indicador-icone">
            <Icone size={22} strokeWidth={1.8} />
          </div>
        )}
      </div>

      <div className="dashboard-indicador-corpo">
        {carregando ? (
          <div className="dashboard-skeleton dashboard-skeleton-valor" />
        ) : (
          <strong className="dashboard-indicador-valor">{valor ?? "—"}</strong>
        )}
      </div>

      <div className="dashboard-indicador-rodape">
        {possuiVariacao && !carregando && (
          <span className={`dashboard-indicador-variacao ${tendencia}`}>
            <IconeTendencia size={15} />
            {percentual > 0 ? "+" : ""}
            {percentual.toLocaleString("pt-BR", {
              maximumFractionDigits: 1,
            })}
            %
          </span>
        )}

        {descricao && (
          <span className="dashboard-indicador-descricao">{descricao}</span>
        )}
      </div>
    </article>
  );
}
