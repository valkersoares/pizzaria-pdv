// ==================================================
// PIZZARIA PDV PRO
// COMPONENTE COMPARTILHADO - PAGE HEADER
// ==================================================

export default function PageHeader({
  titulo,
  descricao,
  icone: Icone,
  acoes,
  informacoes,
  children,
  className = "",
  id,
}) {
  const classes = ["ui-page-header", className].filter(Boolean).join(" ");

  return (
    <header className={classes} aria-labelledby={id}>
      {/* ESTRUTURA PRINCIPAL */}

      <div className="ui-page-header-principal">
        {/* IDENTIFICACAO DO SETOR */}

        <div className="ui-page-header-identidade">
          {Icone && (
            <div className="ui-page-header-icone" aria-hidden="true">
              <Icone size={22} strokeWidth={1.8} />
            </div>
          )}

          <div className="ui-page-header-textos">
            <h2 id={id} className="ui-page-header-titulo">
              {titulo}
            </h2>

            {descricao && (
              <p className="ui-page-header-descricao">{descricao}</p>
            )}
          </div>
        </div>

        {/* ACOES PRINCIPAIS */}

        {acoes && <div className="ui-page-header-acoes">{acoes}</div>}
      </div>

      {/* INFORMACOES COMPLEMENTARES */}

      {informacoes && (
        <div className="ui-page-header-informacoes">{informacoes}</div>
      )}

      {/* CONTEUDO COMPLEMENTAR */}

      {children && <div className="ui-page-header-complemento">{children}</div>}
    </header>
  );
}

// ==================================================
// FIM - PAGE HEADER
// ==================================================
