# ============================================================
# PIZZARIA PDV PRO - INTELIGENCIA ARTIFICIAL
# SCRIPT 01 - INDEXACAO DO FAQ E BUSCA SEMANTICA
# ============================================================

import re
from pathlib import Path

import chromadb
from sentence_transformers import SentenceTransformer


# ============================================================
# CONFIGURACOES
# ============================================================

BASE_DIR = Path(__file__).resolve().parent

ARQUIVO_FAQ = BASE_DIR / "faq_pizzaria.txt"
PASTA_CHROMA = BASE_DIR / "chroma_db"

NOME_COLECAO = "pizzaria_pdv_faq"

MODELO_EMBEDDING = (
    "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
)


# ============================================================
# LEITURA DO FAQ
# ============================================================

def ler_faq():

    if not ARQUIVO_FAQ.exists():
        raise FileNotFoundError(
            f"Arquivo FAQ nao encontrado: {ARQUIVO_FAQ}"
        )

    return ARQUIVO_FAQ.read_text(encoding="utf-8-sig")


# ============================================================
# DIVISAO EM CHUNKS
# Cada pergunta e resposta representa um chunk.
# ============================================================

def dividir_chunks(texto):

    partes = re.split(
        r"(?=^PERGUNTA:)",
        texto,
        flags=re.MULTILINE
    )

    chunks = []

    for parte in partes:

        parte = parte.strip()

        if (
            parte.startswith("PERGUNTA:")
            and "RESPOSTA:" in parte
        ):
            chunks.append(parte)

    if not chunks:
        raise ValueError("Nenhum chunk valido encontrado no FAQ.")

    return chunks


# ============================================================
# EXECUCAO PRINCIPAL
# ============================================================

def main():

    print("=" * 60)
    print("PIZZARIA PDV PRO - INDEXACAO RAG")
    print("=" * 60)

    # 1. Leitura do FAQ

    print("\n[1/5] Lendo a base de conhecimento...")

    texto = ler_faq()

    print("FAQ carregado com sucesso.")

    # 2. Criacao dos chunks

    print("\n[2/5] Dividindo o FAQ em chunks...")

    chunks = dividir_chunks(texto)

    print(f"Total de chunks: {len(chunks)}")

    # 3. Geracao dos embeddings

    print("\n[3/5] Carregando modelo de embeddings...")

    modelo = SentenceTransformer(MODELO_EMBEDDING)

    print("Gerando embeddings dos documentos...")

    embeddings = modelo.encode(
        chunks,
        normalize_embeddings=True,
        show_progress_bar=True
    ).tolist()

    # 4. Armazenamento no ChromaDB

    print("\n[4/5] Salvando documentos no ChromaDB...")

    cliente = chromadb.PersistentClient(
        path=str(PASTA_CHROMA)
    )

    colecao = cliente.get_or_create_collection(
        name=NOME_COLECAO,
        metadata={"hnsw:space": "cosine"},
        embedding_function=None
    )

    ids = [
        f"faq_{indice:03d}"
        for indice in range(1, len(chunks) + 1)
    ]

    metadados = [
        {
            "fonte": ARQUIVO_FAQ.name,
            "chunk": indice
        }
        for indice in range(1, len(chunks) + 1)
    ]

    colecao.upsert(
        ids=ids,
        documents=chunks,
        embeddings=embeddings,
        metadatas=metadados
    )

    # Remove chunks antigos caso o FAQ seja reduzido.

    ids_existentes = colecao.get(include=[])["ids"]

    ids_antigos = list(
        set(ids_existentes) - set(ids)
    )

    if ids_antigos:
        colecao.delete(ids=ids_antigos)

    print("Upsert realizado com sucesso.")
    print(f"Documentos armazenados: {colecao.count()}")

    # 5. Busca semantica de teste

    print("\n[5/5] Executando busca semantica...")

    pergunta = "Quais meios de pagamento posso utilizar?"

    print(f"\nPergunta de teste: {pergunta}")

    embedding_pergunta = modelo.encode(
        [pergunta],
        normalize_embeddings=True
    ).tolist()

    resultado = colecao.query(
        query_embeddings=embedding_pergunta,
        n_results=min(3, colecao.count()),
        include=[
            "documents",
            "distances",
            "metadatas"
        ]
    )

    print("\n" + "=" * 60)
    print("RESULTADOS DA BUSCA SEMANTICA")
    print("=" * 60)

    for indice, documento in enumerate(
        resultado["documents"][0]
    ):

        distancia = resultado["distances"][0][indice]

        similaridade = 1 - distancia

        print(f"\nRESULTADO {indice + 1}")
        print(f"Similaridade cosseno: {similaridade:.4f}")
        print("-" * 60)
        print(documento)

    print("\n" + "=" * 60)
    print("INDEXACAO CONCLUIDA COM SUCESSO")
    print("=" * 60)


if __name__ == "__main__":

    try:
        main()

    except Exception as erro:
        print(f"\nERRO: {erro}")
        raise SystemExit(1)