-- Executado somente na criação do volume; a aplicação nunca recebe a senha administrativa.
\getenv app_password SOUNDBARD_DATABASE_PASSWORD
CREATE ROLE soundbard LOGIN PASSWORD :'app_password'
    NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
REVOKE ALL ON DATABASE soundbard FROM PUBLIC;
GRANT CONNECT ON DATABASE soundbard TO soundbard;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
-- O backend cria sua tabela na primeira inicialização.
GRANT USAGE, CREATE ON SCHEMA public TO soundbard;
