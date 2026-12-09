\# PIZZARIA PDV PRO — Assistente Inteligente RAG



\## 1. Apresentação



O projeto consiste no desenvolvimento de um assistente inteligente

especializado no sistema PIZZARIA PDV PRO, utilizando a arquitetura

RAG (Retrieval-Augmented Generation).



O assistente foi desenvolvido para auxiliar operadores e usuários

do sistema, respondendo perguntas com base em uma base de

conhecimento especializada.



\## 2. Objetivos



\- Aplicar técnicas de inteligência artificial generativa.

\- Implementar busca semântica utilizando embeddings.

\- Utilizar um banco de dados vetorial.

\- Recuperar informações relevantes da base de conhecimento.

\- Gerar respostas contextualizadas.

\- Manter o histórico das conversas.

\- Reduzir alucinações e respostas fora do contexto.



\## 3. Tecnologias utilizadas



\- Python 3.12

\- Google Gemini API

\- Gemini 3.5 Flash-Lite

\- Sentence Transformers

\- ChromaDB

\- PyTorch

\- Python Dotenv

\- Google GenAI SDK

\- Git e GitHub



\## 4. Arquitetura RAG



O funcionamento do assistente segue as seguintes etapas:



1\. Carregamento da base de conhecimento.

2\. Divisão do conteúdo em chunks.

3\. Geração de embeddings.

4\. Armazenamento no banco vetorial ChromaDB.

5\. Recebimento da pergunta do usuário.

6\. Busca semântica por similaridade.

7\. Recuperação dos trechos relevantes.

8\. Envio do contexto ao modelo generativo.

9\. Geração da resposta contextualizada.

10\. Gerenciamento do histórico da conversa.



\## 5. Estrutura do projeto



```text

inteligencia-artificial/

├── 01\_indexar\_faq.py

├── 02\_chat\_rag.py

├── faq\_pizzaria.txt

├── requirements.txt

├── .env.example

├── .gitignore

├── README.md

├── chroma\_db/

├── .env

└── .venv/

```



As pastas .venv e chroma\_db e o arquivo .env são locais

e não devem ser publicados no repositório.



\## 6. Instalação



É necessário possuir o Python 3.12 instalado.



Acesse a pasta inteligencia-artificial pelo terminal.



Crie o ambiente virtual:



```cmd

python -m venv .venv

```



Ative o ambiente virtual no Windows:



```cmd

.venv\\Scripts\\activate

```



Instale as dependências:



```cmd

python -m pip install -r requirements.txt

```



\## 7. Configuração da API



Crie uma chave de API no Google AI Studio:



https://aistudio.google.com/



Copie o arquivo de configuração:



```cmd

copy .env.example .env

```



Abra o arquivo .env e configure:



```env

GEMINI\_API\_KEY=SUA\_CHAVE

GEMINI\_MODEL=gemini-3.5-flash-lite

```



Substitua SUA\_CHAVE pela chave gerada.



Nunca compartilhe ou publique sua chave de API.



A execução depende da disponibilidade do modelo e da

cota de utilização da API.



\## 8. Indexação da base de conhecimento



Execute:



```cmd

python 01\_indexar\_faq.py

```



O programa processa a base de conhecimento, gera os

embeddings e armazena os documentos no ChromaDB.



A base inicial possui 31 documentos indexados.



\## 9. Executando o assistente



Execute:



```cmd

python 02\_chat\_rag.py

```



Após a inicialização, digite uma pergunta no terminal.



\### Comandos disponíveis



\- sair: encerra o atendimento.

\- limpar: limpa o histórico da conversa.

\- ajuda: apresenta orientações de utilização.



\## 10. Exemplos de perguntas



\- Quais formas de pagamento o sistema aceita?

\- O que é sangria de caixa?

\- O que é suprimento de caixa?

\- Como funciona o atendimento por mesas?

\- Como funciona o delivery?



\## 11. Testes realizados



\### Busca semântica



A recuperação de documentos relevantes foi validada

utilizando similaridade de cosseno.



\### Resposta contextualizada



Pergunta:



Quais formas de pagamento o sistema aceita?



Resposta:



O sistema aceita dinheiro, PIX, cartão de débito,

cartão de crédito e voucher.



Resultado: aprovado.



\### Histórico de conversa



Pergunta complementar:



E quais desses pagamentos utilizam cartão?



Resposta:



Cartão de débito e cartão de crédito.



Resultado: aprovado.



\### Prevenção de alucinações



Pergunta fora do contexto:



Qual é a capital da França?



Resposta:



Não encontrei informações suficientes na base de

conhecimento do PIZZARIA PDV PRO para responder

a essa pergunta.



Resultado: aprovado no cenário testado.



\## 12. Segurança e confiabilidade



O assistente utiliza mecanismos para reduzir respostas

incorretas e informações inventadas:



\- Recuperação de contexto relevante.

\- Busca por similaridade semântica.

\- Restrição ao domínio do sistema.

\- Tratamento de perguntas fora do contexto.

\- Proteção das credenciais por variáveis de ambiente.

\- Exclusão de arquivos sensíveis pelo Gitignore.



Esses mecanismos reduzem, mas não eliminam completamente,

a possibilidade de respostas incorretas.



\## 13. Limitações atuais



\- Dependência de conexão com a internet para geração de respostas.

\- Dependência da disponibilidade e dos limites da API Gemini.

\- Conhecimento limitado ao conteúdo da base indexada.

\- Interface de atendimento executada pelo terminal.

\- Integração com a interface principal do PDV ainda não realizada.



\## 14. Melhorias futuras



\- Integração com o frontend React.

\- Integração com o backend Spring Boot.

\- Ampliação da base de conhecimento.

\- Interface gráfica de atendimento.

\- Controle de acesso por perfil.

\- Monitoramento de desempenho.

\- Atualização automatizada da base de conhecimento.



\## 15. Conclusão



O projeto demonstra a aplicação prática da arquitetura RAG,

combinando inteligência artificial generativa, embeddings,

banco de dados vetorial e recuperação semântica de informações.



A solução representa uma evolução tecnológica do PIZZARIA

PDV PRO, oferecendo uma base para a implementação de um

assistente inteligente especializado em operações comerciais.



\## 16. Autor



Valker Vieira



Projeto: PIZZARIA PDV PRO



Ano: 2026

