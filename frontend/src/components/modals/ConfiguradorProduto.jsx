import { useEffect, useRef } from "react";
import { X, Check, Plus, Pizza, ClipboardList } from "lucide-react";
import { createPortal } from "react-dom";
import "../../styles/configurador-produto.css";

const moeda = (v) =>
  Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const borda = (a) => String(a.tipo || "").toUpperCase() === "BORDA";

export default function ConfiguradorProduto({
  dados,
  tamanhos,
  adicionais,
  aoAlterar,
  aoFechar,
  aoConfirmar,
  modo,
  ocupado,
}) {
  const painel = useRef(null);
  useEffect(() => {
    const anterior = document.activeElement;
    painel.current?.focus();
    return () => anterior?.focus?.();
  }, []);
  const tamanho = tamanhos.find(
    (t) => Number(t.id) === Number(dados.tamanhoId),
  );
  const base =
    Number(dados.produto.preco || 0) * Number(tamanho?.multiplicador ?? 1);
  const extras = dados.escolhidos.reduce((s, a) => s + Number(a.preco || 0), 0);
  const total = Math.round((base + extras + Number.EPSILON) * 100) / 100;
  const grupos = [
    { nome: "Bordas", itens: adicionais.filter(borda) },
    { nome: "Complementos", itens: adicionais.filter((a) => !borda(a)) },
  ];
  function alternar(a) {
    aoAlterar((v) => ({
      ...v,
      escolhidos: v.escolhidos.some((e) => Number(e.id) === Number(a.id))
        ? v.escolhidos.filter((e) => Number(e.id) !== Number(a.id))
        : [...v.escolhidos, a],
    }));
  }
  function teclado(e) {
    if (e.key !== "Tab") return;
    const controles = [
      ...painel.current.querySelectorAll(
        "button:not(:disabled), textarea:not(:disabled)",
      ),
    ];
    if (!controles.length) return;
    if (
      e.shiftKey &&
      (document.activeElement === controles[0] ||
        document.activeElement === painel.current)
    ) {
      e.preventDefault();
      controles.at(-1).focus();
    } else if (!e.shiftKey && document.activeElement === controles.at(-1)) {
      e.preventDefault();
      controles[0].focus();
    }
  }
  return createPortal(
    <div className="cp-overlay">
      <section
        className="cp-dialog"
        ref={painel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Configurar produto"
        onKeyDown={teclado}
      >
        <header className="cp-header">
          <div className="cp-icon">
            <Pizza size={24} />
          </div>
          <div>
            <small>PERSONALIZAÇÃO DO PEDIDO</small>
            <h2>{dados.produto.nome}</h2>
          </div>
          <button
            className="cp-close"
            type="button"
            onClick={aoFechar}
            aria-label="Fechar"
          >
            <X size={22} />
          </button>
        </header>
        <div className="cp-workspace">
          <main className="cp-options">
            {!!dados.tamanhoId && (
              <section className="cp-section">
                <h3>
                  <span>01</span> Tamanho <small>Selecione uma opção</small>
                </h3>
                <div className="cp-sizes">
                  {tamanhos.map((t) => (
                    <button
                      type="button"
                      key={t.id}
                      aria-pressed={Number(t.id) === Number(dados.tamanhoId)}
                      onClick={() =>
                        aoAlterar((v) => ({ ...v, tamanhoId: t.id }))
                      }
                    >
                      <strong>{t.nome}</strong>
                      <span>
                        {moeda(
                          Number(dados.produto.preco || 0) *
                            Number(t.multiplicador),
                        )}
                      </span>
                      {Number(t.id) === Number(dados.tamanhoId) && (
                        <Check size={15} />
                      )}
                    </button>
                  ))}
                </div>
              </section>
            )}
            {grupos.map(
              (g, i) =>
                g.itens.length > 0 && (
                  <section className="cp-section" key={g.nome}>
                    <h3>
                      <span>0{i + 2}</span> {g.nome}
                      <small>Opcional</small>
                    </h3>
                    <div className="cp-addons">
                      {g.itens.map((a) => {
                        const ativo = dados.escolhidos.some(
                          (e) => Number(e.id) === Number(a.id),
                        );
                        return (
                          <button
                            type="button"
                            key={a.id}
                            aria-pressed={ativo}
                            onClick={() => alternar(a)}
                          >
                            <i>
                              {ativo ? <Check size={16} /> : <Plus size={16} />}
                            </i>
                            <strong>{a.nome}</strong>
                            <span>+ {moeda(a.preco || 0)}</span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                ),
            )}
            <section className="cp-section">
              <h3>
                <span>04</span> Observações{" "}
                <small>{dados.observacao.length}/250</small>
              </h3>
              <textarea
                aria-label="Observações do produto"
                maxLength={250}
                value={dados.observacao}
                onChange={(e) =>
                  aoAlterar((v) => ({ ...v, observacao: e.target.value }))
                }
                placeholder="Ex.: sem cebola"
                rows={2}
              />
            </section>
          </main>
          <aside className="cp-summary">
            <h3>
              <ClipboardList size={19} /> Resumo da configuração
            </h3>
            <div className="cp-product">
              <strong>{dados.produto.nome}</strong>
              <span>{tamanho?.nome || "Tamanho padrão"} · 1 unidade</span>
            </div>
            <div className="cp-lines">
              <div>
                <span>Preço base</span>
                <b>{moeda(base)}</b>
              </div>
              {grupos.map((g) => (
                <div className="cp-group" key={g.nome}>
                  <small>{g.nome}</small>
                  {dados.escolhidos.filter((a) =>
                    g.itens.some((x) => Number(x.id) === Number(a.id)),
                  ).length === 0 ? (
                    <em>Nenhum selecionado</em>
                  ) : (
                    dados.escolhidos
                      .filter((a) =>
                        g.itens.some((x) => Number(x.id) === Number(a.id)),
                      )
                      .map((a) => (
                        <div key={a.id}>
                          <span>{a.nome}</span>
                          <b>{moeda(a.preco || 0)}</b>
                        </div>
                      ))
                  )}
                </div>
              ))}
              <div>
                <span>Total dos adicionais</span>
                <b>{moeda(extras)}</b>
              </div>
              {dados.observacao.trim() && (
                <p className="cp-note">{dados.observacao}</p>
              )}
            </div>
            <div className="cp-total" aria-live="polite">
              <span>Total do produto</span>
              <strong>{moeda(total)}</strong>
            </div>
          </aside>
        </div>
        <footer className="cp-footer">
          <span>Confira a configuração antes de adicionar.</span>
          <button type="button" onClick={aoFechar}>
            Cancelar
          </button>
          <button
            type="button"
            className="cp-confirm"
            disabled={
              ocupado ||
              !Number.isFinite(total) ||
              total < 0 ||
              (!!dados.tamanhoId && !tamanho)
            }
            onClick={() => aoConfirmar(tamanho || null)}
          >
            <Check size={19} />
            {modo === "MESA" ? "Adicionar à comanda" : "Adicionar ao pedido"}
          </button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
