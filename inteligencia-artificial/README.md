# PIZZARIA PDV PRO — Assistente Inteligente RAG

## 1. Apresentação

O projeto consiste no desenvolvimento de um assistente inteligente
especializado no sistema PIZZARIA PDV PRO, utilizando a arquitetura
RAG (Retrieval-Augmented Generation).

A solução foi desenvolvida para auxiliar operadores, administradores
e demais usuários do sistema, oferecendo suporte operacional por
meio de inteligência artificial generativa.

O assistente utiliza uma base de conhecimento especializada,
recuperando informações relevantes antes de gerar suas respostas.

Além da execução pelo terminal, o projeto possui uma API REST
desenvolvida com FastAPI e uma interface gráfica integrada ao
frontend React do PIZZARIA PDV PRO.

## 2. Objetivos

- Aplicar técnicas de inteligência artificial generativa.
- Implementar a arquitetura RAG.
- Utilizar embeddings para representação semântica.
- Implementar um banco de dados vetorial.
- Recuperar informações relevantes da base de conhecimento.
- Gerar respostas contextualizadas.
- Gerenciar o histórico de conversação no terminal.
- Reduzir alucinações e respostas fora do contexto.
- Disponibilizar uma API REST para integração.
- Integrar a inteligência artificial a um sistema comercial.

## 3. Tecnologias utilizadas

### Inteligência artificial

- Python 3.12
- Google Gemini API
- Gemini 3.5 Flash-Lite
- Google GenAI SDK
- Sentence Transformers
- PyTorch
- ChromaDB
- Python Dotenv

### API REST

- FastAPI
- Uvicorn
- Pydantic

### Interface gráfica

- React
- JavaScript
- CSS
- Vite
- Lucide React
- React Markdown
- Remark GFM

### Sistema principal

- Java 21
- Spring Boot
- PostgreSQL

### Versionamento

- Git
- GitHub

## 4. Arquitetura da solução

A arquitetura RAG combina recuperação de informações
com geração de respostas por inteligência artificial.

### Fluxo de indexação

```text
Base de conhecimento FAQ
          |
          v
Divisão do conteúdo em chunks
          |
          v
Sentence Transformers
          |
          v
Geração de embeddings
          |
          v
Banco vetorial ChromaDB
```

### Fluxo de atendimento

```text
Usuário
   |
   v
Terminal ou interface React
   |
   v
API FastAPI (quando utilizado o frontend)
   |
   v
Assistente RAG
   |
   v
Busca semântica no ChromaDB
   |
   v
Recuperação do contexto relevante
   |
   v
Google Gemini
   |
   v
Resposta contextualizada
   |
   v
Usuário
```

O assistente recupera informações da base de conhecimento antes
de encaminhar a pergunta e o contexto ao modelo generativo.

Essa abordagem busca reduzir respostas incorretas e limitar
o atendimento ao domínio do sistema.

## 5. Estrutura do módulo de inteligência artificial

```text
inteligencia-artificial/
├── 01_indexar_faq.py
├── 02_chat_rag.py
├── 03_api_rag.py
├── faq_pizzaria.txt
├── requirements.txt
├── .env.example
├── .gitignore
├── README.md
├── chroma_db/
├── .env
└── .venv/
```

### Descrição dos arquivos

| Arquivo           | Finalidade                              |
| ----------------- | --------------------------------------- |
| 01_indexar_faq.py | Indexação da base de conhecimento       |
| 02_chat_rag.py    | Implementação do assistente RAG         |
| 03_api_rag.py     | API REST de integração                  |
| faq_pizzaria.txt  | Base de conhecimento especializada      |
| requirements.txt  | Dependências Python                     |
| .env.example      | Modelo de configuração                  |
| .gitignore        | Exclusão de arquivos locais e sensíveis |
| README.md         | Documentação do projeto                 |

Os diretórios `.venv` e `chroma_db`, assim como o arquivo `.env`,
são locais e não devem ser publicados no repositório.

## 6. Modelo de embeddings

O projeto utiliza o modelo:

```text
sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2
```

Esse modelo transforma textos em representações vetoriais,
permitindo a recuperação de informações por similaridade semântica.

Os embeddings são armazenados no ChromaDB.

## 7. Base de conhecimento

A base de conhecimento foi desenvolvida especificamente para
o PIZZARIA PDV PRO.

A base inicial possui 31 documentos indexados e contempla
informações relacionadas às funcionalidades do sistema.

Entre os assuntos abordados estão:

- Atendimento de balcão.
- Atendimento por mesas.
- Delivery.
- Formas de pagamento.
- Operações de caixa.
- Controle de estoque.
- Produtos e funcionalidades operacionais.

A abrangência das respostas depende das informações presentes
na base e dos trechos recuperados em cada consulta.

## 8. Instalação

### Pré-requisitos

- Python 3.12.
- Conexão com a internet.
- Chave de API do Google Gemini.

Acesse a pasta do módulo:

```cmd
cd inteligencia-artificial
```

Crie o ambiente virtual:

```cmd
python -m venv .venv
```

Ative o ambiente virtual no Windows:

```cmd
.venv\Scripts\activate
```

Instale as dependências:

```cmd
python -m pip install -r requirements.txt
```

Verifique as dependências:

```cmd
pip check
```

## 9. Configuração da API Gemini

Obtenha uma chave de API no Google AI Studio:

https://aistudio.google.com/

Copie o arquivo de configuração:

```cmd
copy .env.example .env
```

Configure o arquivo `.env`:

```env
GEMINI_API_KEY=SUA_CHAVE
GEMINI_MODEL=gemini-3.5-flash-lite
```

Substitua `SUA_CHAVE` pela chave obtida.

Nunca publique credenciais ou chaves de API no GitHub.

A execução depende da disponibilidade do modelo e dos limites
de utilização da API Gemini.

## 10. Indexação da base de conhecimento

Execute:

```cmd
python 01_indexar_faq.py
```

O programa realiza:

1. Leitura da base de conhecimento.
2. Divisão do conteúdo em trechos.
3. Geração de embeddings.
4. Armazenamento dos documentos no ChromaDB.

A indexação deve ser executada antes da inicialização
do assistente em uma nova instalação.

## 11. Execução pelo terminal

Execute:

```cmd
python 02_chat_rag.py
```

Após a inicialização, digite uma pergunta.

### Comandos disponíveis

| Comando | Função                 |
| ------- | ---------------------- |
| sair    | Encerrar o atendimento |
| limpar  | Limpar o histórico     |
| ajuda   | Apresentar orientações |

A versão executada pelo terminal possui gerenciamento
de histórico de conversação.

## 12. Execução da API REST

Execute:

```cmd
python 03_api_rag.py
```

A API será disponibilizada localmente em:

```text
http://127.0.0.1:8001
```

### Documentação interativa Swagger

```text
http://127.0.0.1:8001/docs
```

### Endpoints disponíveis

| Método | Endpoint          | Finalidade                |
| ------ | ----------------- | ------------------------- |
| GET    | /                 | Informações do serviço    |
| GET    | /api/ia/status    | Verificar disponibilidade |
| POST   | /api/ia/perguntar | Enviar uma pergunta       |

### Exemplo de requisição

```json
{
  "pergunta": "Quais formas de pagamento o sistema aceita?"
}
```

### Exemplo de resposta

```json
{
  "resposta": "O sistema aceita dinheiro, PIX, cartão de débito, cartão de crédito e voucher.",
  "modelo": "gemini-3.5-flash-lite"
}
```

O conteúdo textual das respostas pode variar conforme
o contexto recuperado e a geração do modelo.

## 13. Integração com o frontend

O assistente possui uma interface gráfica integrada ao layout
administrativo do PIZZARIA PDV PRO.

A comunicação em ambiente de desenvolvimento ocorre por meio
do proxy do Vite, direcionando as requisições `/api/ia`
para a API Python.

### Funcionalidades implementadas

- Botão flutuante de atendimento.
- Janela de conversação.
- Identidade visual do PIZZARIA PDV PRO.
- Indicador de disponibilidade do serviço.
- Envio de perguntas.
- Recebimento de respostas.
- Histórico visual de mensagens.
- Perguntas sugeridas.
- Indicador de processamento.
- Limpeza da conversa.
- Tratamento de falhas de comunicação.
- Formatação de respostas utilizando Markdown.
- Interface responsiva.
- Exibição nas páginas do layout autenticado.

### Execução da interface

Com o backend principal do PDV e a API Python em execução,
acesse a pasta do frontend React.

Instale as dependências:

```cmd
npm install
```

Execute:

```cmd
npm run dev
```

Acesse o endereço informado pelo Vite, normalmente:

```text
http://localhost:5173
```

Realize o login no sistema e clique no ícone do assistente
inteligente, localizado no canto inferior direito.

## 14. Exemplos de perguntas

- Quais formas de pagamento o sistema aceita?
- O que é sangria de caixa?
- O que é suprimento de caixa?
- Como funciona o atendimento por mesas?
- Como funciona o delivery?
- Como abrir o caixa?

## 15. Testes realizados

### Teste 01 — Indexação

Resultado: 31 documentos disponíveis no banco vetorial.

Status: aprovado.

### Teste 02 — Busca semântica

A recuperação de documentos relevantes foi validada
por meio dos registros de similaridade.

Status: aprovado nos cenários testados.

### Teste 03 — Resposta contextualizada

Pergunta:

Quais formas de pagamento o sistema aceita?

Resposta obtida:

Dinheiro, PIX, cartão de débito, cartão de crédito e voucher.

Status: aprovado.

### Teste 04 — Histórico no terminal

Pergunta complementar:

E quais desses pagamentos utilizam cartão?

Resposta obtida:

Cartão de débito e cartão de crédito.

Status: aprovado no cenário testado.

### Teste 05 — Restrição de domínio

Pergunta fora do contexto:

Qual é a capital da França?

Resposta obtida:

Não encontrei informações suficientes na base de conhecimento
do PIZZARIA PDV PRO para responder a essa pergunta.

Status: aprovado no cenário testado.

### Teste 06 — API REST

Foram realizadas requisições aos endpoints de status
e envio de perguntas.

Resultado: respostas HTTP 200 OK.

Status: aprovado.

### Teste 07 — Integração visual

O assistente foi acessado pelo frontend do sistema,
com envio de perguntas e recebimento de respostas.

Status: aprovado nos cenários testados.

### Teste 08 — Compilação do frontend

A integração inicial do componente React foi compilada
com sucesso utilizando:

```cmd
npm run build
```

### Teste 09 — Dependências Python

A verificação foi realizada utilizando:

```cmd
pip check
```

Resultado:

```text
No broken requirements found.
```

Status: aprovado.

### Teste 10 — Abrangência das respostas

Foi identificada uma limitação na recuperação de informações
em uma pergunta abrangente sobre operações de caixa.

Resultado: necessidade de aprimorar a recuperação de contexto
e ampliar a base de conhecimento.

## 16. Segurança e confiabilidade

O assistente utiliza mecanismos para reduzir respostas
incorretas e proteger as credenciais da aplicação.

- Recuperação de contexto relevante.
- Restrição ao domínio do sistema.
- Tratamento de perguntas fora do contexto.
- Instruções para reduzir alucinações.
- Proteção de credenciais por variáveis de ambiente.
- Exclusão de arquivos sensíveis pelo Gitignore.
- Validação das requisições da API.
- Tratamento de erros.
- Bloqueio de HTML bruto e links externos nas respostas.
- Limpeza do histórico compartilhado entre requisições da API.

Esses mecanismos reduzem riscos, mas não eliminam
completamente a possibilidade de respostas incorretas.

A API Python foi implementada para utilização local
em ambiente de desenvolvimento.

A autenticação integrada ao backend Spring Boot deverá
ser implementada antes de uma disponibilização em produção.

Não devem ser enviados dados pessoais, credenciais ou
informações confidenciais ao assistente.

## 17. Limitações atuais

- Dependência de conexão com a internet.
- Dependência da disponibilidade da API Gemini.
- Limites de utilização do serviço de inteligência artificial.
- Conhecimento restrito à base indexada.
- Possibilidade de recuperação incompleta de informações.
- Histórico contextual disponível na versão de terminal.
- Histórico visual na interface React.
- Requisições da API tratadas individualmente.
- Ausência de autenticação própria na API Python.
- Ausência de execução de operações comerciais pela IA.

O assistente possui finalidade informativa e de suporte.

Ele não realiza pagamentos, altera pedidos ou executa
operações financeiras.

## 18. Melhorias futuras

- Memória contextual individual por usuário.
- Integração autenticada com Spring Boot.
- Controle de acesso por perfil.
- Isolamento de informações por empresa.
- Ampliação da base de conhecimento.
- Recuperação semântica e lexical combinada.
- Aprimoramento da precisão das respostas.
- Reconhecimento de saudações e agradecimentos.
- Monitoramento de desempenho.
- Controle de requisições.
- Atualização automatizada da base de conhecimento.
- Preparação para implantação em produção.

## 19. Conclusão

O projeto demonstra a aplicação prática da arquitetura
Retrieval-Augmented Generation em um sistema comercial.

A solução combina inteligência artificial generativa,
embeddings, armazenamento vetorial, recuperação semântica,
API REST e interface gráfica.

A integração com o PIZZARIA PDV PRO demonstra a possibilidade
de utilizar inteligência artificial como ferramenta de suporte
operacional em aplicações reais.

O projeto estabelece uma base funcional para a evolução
de assistentes inteligentes especializados em sistemas
de gestão comercial.

## 20. Autor

**Valker Vieira**

Projeto: PIZZARIA PDV PRO

Área: Desenvolvimento de Software e Inteligência Artificial

Ano: 2026
