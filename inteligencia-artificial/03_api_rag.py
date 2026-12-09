# ============================================================
# PIZZARIA PDV PRO
# API DO ASSISTENTE INTELIGENTE RAG
# ============================================================

import importlib
import logging

from contextlib import asynccontextmanager
from threading import Lock

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field


# ============================================================
# CONFIGURACOES
# ============================================================

rag = importlib.import_module("02_chat_rag")

logger = logging.getLogger("pizzaria.api.rag")

bloqueio = Lock()


# ============================================================
# INICIALIZACAO
# ============================================================

@asynccontextmanager
async def lifespan(app: FastAPI):

    app.state.assistente = rag.AssistenteRAG()

    print("API RAG inicializada com sucesso.")

    yield

    print("API RAG encerrada.")


app = FastAPI(
    title="PIZZARIA PDV PRO - Inteligencia Artificial",
    description="API interna do assistente inteligente RAG",
    version="1.0.0",
    lifespan=lifespan
)


# ============================================================
# MODELOS DE DADOS
# ============================================================

class PerguntaRequest(BaseModel):

    pergunta: str = Field(
        min_length=1,
        max_length=2000
    )


class RespostaResponse(BaseModel):

    resposta: str
    modelo: str


# ============================================================
# STATUS DO SERVICO
# ============================================================

@app.get("/")
def inicio():

    return {
        "sistema": "PIZZARIA PDV PRO",
        "servico": "Assistente Inteligente RAG",
        "status": "online",
        "versao": "1.0.0"
    }


@app.get("/api/ia/status")
def status():

    return {
        "online": True,
        "modelo": rag.MODELO_IA,
        "documentos": app.state.assistente.colecao.count()
    }


# ============================================================
# ASSISTENTE INTELIGENTE
# ============================================================

@app.post(
    "/api/ia/perguntar",
    response_model=RespostaResponse
)
def perguntar(dados: PerguntaRequest):

    pergunta = dados.pergunta.strip()

    if not pergunta:

        raise HTTPException(
            status_code=400,
            detail="Informe uma pergunta valida."
        )

    assistente = app.state.assistente

    try:

        with bloqueio:

            assistente.limpar_historico()

            try:

                resposta = assistente.responder(pergunta)

            finally:

                assistente.limpar_historico()

        return RespostaResponse(
            resposta=resposta,
            modelo=rag.MODELO_IA
        )

    except Exception as erro:

        codigo = getattr(
            erro,
            "code",
            getattr(erro, "status_code", None)
        )

        logger.error(
            "Falha no assistente: %s",
            type(erro).__name__
        )

        if codigo == 429:

            raise HTTPException(
                status_code=429,
                detail="Limite de requisicoes atingido."
            )

        if codigo in (401, 403, 404):

            raise HTTPException(
                status_code=503,
                detail="Servico de inteligencia artificial indisponivel."
            )

        raise HTTPException(
            status_code=502,
            detail="Nao foi possivel gerar a resposta."
        )


# ============================================================
# EXECUCAO DO SERVIDOR
# ============================================================

if __name__ == "__main__":

    import uvicorn

    uvicorn.run(
        app,
        host="127.0.0.1",
        port=8001
    )