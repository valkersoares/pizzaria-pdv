<div align="center">

# 🍕 PIZZARIA PDV PRO

### Sistema Integrado de Gestão Comercial e Inteligência Artificial

![Java](https://img.shields.io/badge/Java-21-orange?style=for-the-badge)
![Spring Boot](https://img.shields.io/badge/Spring_Boot-Backend-6DB33F?style=for-the-badge)
![React](https://img.shields.io/badge/React-Frontend-61DAFB?style=for-the-badge)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-4169E1?style=for-the-badge)
![Python](https://img.shields.io/badge/Python-Inteligência_Artificial-3776AB?style=for-the-badge)
![FastAPI](https://img.shields.io/badge/FastAPI-REST_API-009688?style=for-the-badge)
![Gemini](https://img.shields.io/badge/Google-Gemini-4285F4?style=for-the-badge)
![Status](https://img.shields.io/badge/Status-Em_Desenvolvimento-yellow?style=for-the-badge)

**Tecnologia, gestão operacional e inteligência artificial aplicadas ao segmento alimentício.**

</div>

---

## 1. Sobre o projeto

O PIZZARIA PDV PRO é um sistema de gestão comercial desenvolvido para atender às necessidades operacionais e administrativas de pizzarias e estabelecimentos do segmento alimentício.

O projeto reúne funcionalidades de ponto de venda, gerenciamento de pedidos, atendimento por mesas, delivery, retirada, controle financeiro, estoque e inteligência artificial em uma plataforma integrada.

Sua arquitetura foi planejada visando organização, segurança, escalabilidade, facilidade de utilização e evolução contínua, com foco na futura comercialização do software.

---

## 2. Objetivos

- Centralizar as operações comerciais do estabelecimento.
- Agilizar o atendimento e o registro de pedidos.
- Melhorar o controle financeiro e operacional.
- Organizar produtos, categorias e estoque.
- Reduzir erros durante os processos de venda.
- Disponibilizar suporte operacional por inteligência artificial.
- Preparar o sistema para futuras expansões comerciais.
- Desenvolver uma solução alinhada às necessidades do mercado.

---

## 3. Módulos do sistema

| Módulo | Descrição |
|---|---|
| Dashboard | Indicadores e acompanhamento operacional |
| PDV Balcão | Registro e finalização de vendas presenciais |
| Atendimento por mesas | Gerenciamento de mesas, pedidos e comandas |
| Delivery | Controle de pedidos para entrega |
| Retirada | Gerenciamento de pedidos para retirada |
| Caixa | Abertura, fechamento, sangria e suprimento |
| Produtos | Cadastro e gerenciamento de produtos |
| Categorias | Organização do cardápio |
| Estoque | Controle de movimentações e disponibilidade |
| Relatórios | Acompanhamento de informações comerciais |
| Empresa | Configurações do estabelecimento |
| Impressão | Gerenciamento de pedidos e comprovantes |
| Autenticação | Controle de acesso e perfis de usuários |
| Inteligência Artificial | Assistente inteligente de suporte operacional |

---

## 4. Tecnologias utilizadas

### Backend

- Java 21
- Spring Boot
- Spring Data JPA
- Hibernate
- Maven
- API REST

### Frontend

- React
- JavaScript
- HTML5
- CSS3
- Vite
- React Router
- Lucide React

### Banco de dados

- PostgreSQL
- SQL
- Modelagem relacional

### Inteligência artificial

- Python
- Arquitetura RAG
- Google Gemini
- ChromaDB
- Embeddings
- Busca semântica
- FastAPI
- Uvicorn

### Desenvolvimento e versionamento

- Git
- GitHub
- Visual Studio Code

---

## 5. Arquitetura do sistema

O projeto utiliza uma arquitetura organizada em componentes independentes, permitindo a separação das responsabilidades e facilitando a manutenção e evolução do software.

```mermaid
flowchart TD
    A[Usuário] --> B[Frontend React]
    B --> C[Backend Spring Boot]
    C --> D[(PostgreSQL)]
    B --> E[API FastAPI - Ambiente de desenvolvimento]
    E --> F[Assistente RAG]
    F --> G[(ChromaDB)]
    F --> H[Google Gemini]
    G --> F
    H --> F
    F --> E
    E --> B
```

---

## 6. Assistente inteligente RAG

O PIZZARIA PDV PRO possui um assistente inteligente integrado à interface gráfica do sistema.

A solução utiliza a arquitetura RAG — Retrieval-Augmented Generation — para recuperar informações relevantes de uma base de conhecimento especializada antes de gerar respostas.

### Funcionalidades

- Consulta à base de conhecimento do sistema.
- Recuperação semântica de informações.
- Geração de respostas utilizando Google Gemini.
- Orientações sobre operações comerciais.
- Suporte aos usuários do sistema.
- Restrição de respostas ao domínio de conhecimento.
- Interface gráfica integrada ao PDV.
- Histórico visual de mensagens.
- Comunicação por API REST.

### Fluxo de processamento

```mermaid
flowchart LR
    A[Pergunta] --> B[Embeddings]
    B --> C[Busca vetorial]
    C --> D[Contexto recuperado]
    D --> E[Google Gemini]
    E --> F[Resposta]
```

### Documentação especializada

A documentação completa do módulo de inteligência artificial está disponível em:

[Documentação do Assistente Inteligente RAG](./inteligencia-artificial/README.md)

---

## 7. Estrutura do repositório

```text
pizzaria-pdv/
│
├── backend/
│   └── Aplicação Java e Spring Boot
│
├── frontend/
│   └── Interface React
│
├── inteligencia-artificial/
│   ├── 01_indexar_faq.py
│   ├── 02_chat_rag.py
│   ├── 03_api_rag.py
│   ├── faq_pizzaria.txt
│   ├── requirements.txt
│   ├── .env.example
│   └── README.md
│
├── .gitignore
└── README.md
```

---

## 8. Requisitos para execução

- Java 21
- Maven
- PostgreSQL
- Node.js
- NPM
- Python
- Git
- Chave de API do Google Gemini para o módulo de IA

---

## 9. Instalação e execução

### Backend

Configure o banco PostgreSQL e as credenciais locais conforme as propriedades da aplicação.

No diretório do projeto Maven, execute:

```bash
mvn spring-boot:run
```

Porta padrão do backend:

```text
8080
```

### Frontend

```bash
cd frontend
npm ci
npm run dev
```

Porta padrão do frontend:

```text
5173
```

### Inteligência artificial

```bash
cd inteligencia-artificial
python -m venv .venv
```

Ativação do ambiente virtual no Windows:

```cmd
.venv\Scripts\activate
```

Instalação das dependências:

```bash
pip install -r requirements.txt
```

Crie um arquivo `.env` utilizando o `.env.example` como referência e configure sua própria chave de API do Gemini.

Indexação da base de conhecimento:

```bash
python 01_indexar_faq.py
```

Execução do assistente pelo terminal:

```bash
python 02_chat_rag.py
```

Execução da API integrada ao frontend:

```bash
python 03_api_rag.py
```

Porta da API de inteligência artificial:

```text
8001
```

Para informações complementares, consulte a documentação específica do módulo.

---

## 10. Segurança e proteção de dados

O desenvolvimento considera práticas de proteção de informações, incluindo:

- Controle de acesso por autenticação.
- Organização de permissões por perfil.
- Separação de responsabilidades entre módulos.
- Utilização de variáveis de ambiente para credenciais.
- Exclusão de arquivos sensíveis do versionamento.

A autenticação da API de inteligência artificial, o isolamento entre empresas e o endurecimento da segurança para produção fazem parte da evolução do projeto.

Nenhuma chave de API deve ser publicada no repositório.

---

## 11. Diferenciais do projeto

- Integração entre gestão comercial e inteligência artificial.
- Arquitetura modular.
- Interface administrativa e operacional.
- Centralização dos canais de atendimento.
- Utilização de tecnologias modernas.
- Base de conhecimento especializada.
- Possibilidade de expansão para diferentes estabelecimentos.
- Desenvolvimento orientado às necessidades do mercado.

---

## 12. Roadmap

### Funcionalidades em evolução

- [ ] Aprimoramento dos módulos operacionais.
- [ ] Otimização de desempenho.
- [ ] Expansão da base de conhecimento.
- [ ] Memória contextual do assistente integrado.
- [ ] Segurança da API para produção.
- [ ] Aprimoramento da experiência mobile.
- [ ] Consolidação da arquitetura multiempresa.
- [ ] Ampliação dos testes automatizados.
- [ ] Preparação para implantação comercial.

---

## 13. Status do projeto

**Em desenvolvimento ativo.**

O sistema possui módulos implementados e funcionalidades validadas em ambiente de desenvolvimento.

Novas funcionalidades, melhorias de interface, otimizações e recursos de segurança estão sendo incorporados progressivamente.

O projeto ainda não é apresentado como uma versão comercial definitiva.

---

## 14. Autor

**Valker Vieira**

Desenvolvimento de Software e Inteligência Artificial.

Projeto: **PIZZARIA PDV PRO**

Ano: **2026**

---

<div align="center">

### PIZZARIA PDV PRO

**Transformando operações comerciais por meio da tecnologia e da inteligência artificial.**

</div>
