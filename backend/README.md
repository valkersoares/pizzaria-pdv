# PIZZARIA PDV PRO — Backend inicial
Java 21 + Spring Boot 3.5.16 + PostgreSQL.

## Configuração
1. Confirme que o banco `pizzaria_pdv` e as tabelas iniciais existem.
2. Abra `src/main/resources/application.properties`.
3. Ajuste usuário e senha do PostgreSQL. Não compartilhe a senha.
4. Importe a pasta como projeto Maven no Eclipse (File > Import > Existing Maven Projects).
5. Aguarde o Maven baixar as dependências.
6. Execute `PizzariaPdvApplication.java` como Java Application.

Também pode executar `mvn spring-boot:run` na pasta do projeto se tiver Maven instalado.

## Endpoints de teste
GET http://localhost:8080/api/health
GET http://localhost:8080/api/empresas

POST http://localhost:8080/api/empresas
Content-Type: application/json
{
  "nome": "Pizzaria Exemplo",
  "cnpj": "00.000.000/0001-00",
  "telefone": "(81) 99999-9999",
  "endereco": "Caruaru - PE"
}

`ddl-auto=validate` apenas valida o mapeamento da entidade com a tabela existente; não cria nem apaga tabelas.
