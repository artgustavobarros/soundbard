# Publicar na VPS Hostinger

O Soundbard usa uma stack independente em `/docker/soundbard`, com banco, rede e volume de
áudios próprios. O Traefik existente do Docker Manager usa rede do host e descobre a aplicação
pelos labels, como no Vitae. Não altere a stack, o banco ou os volumes do Vitae.

## Preparação

1. Aponte um registro DNS `A` de `soundbard.artbarros.tech` para a VPS.
2. Copie `.env.production.example` para `.env.production`, preserve o arquivo existente e
   configure senhas diferentes para banco administrativo, aplicação e acesso ao site.
3. Configure `SOUNDBARD_PASSWORD` com ao menos 12 caracteres; use uma senha forte e única.
4. Proteja `.env.production` com permissão `600`. Nunca inclua esse arquivo no Git ou imagem.

As senhas do banco devem usar somente letras e números porque a senha da aplicação compõe
a URL de conexão. O exemplo pode ser gerado com `openssl rand -hex 32`.

## Publicar ou atualizar

Transfira o código e os arquivos de deploy para `/docker/soundbard`, sem `.env` local,
`.data`, `.git`, `node_modules`, `.venv` ou artefatos de testes. Preserve `.env.production`
e os volumes de produção. No servidor:

```bash
cd /docker/soundbard
docker compose --env-file .env.production -f compose.prod.yaml config --quiet
docker compose --env-file .env.production -f compose.prod.yaml up -d --build --wait
docker compose --env-file .env.production -f compose.prod.yaml ps
```

O certificado HTTPS é emitido pelo Traefik. Nenhuma porta do app ou PostgreSQL é publicada.
O backend atende a interface e a API na mesma origem HTTPS. A entrada principal redireciona
para `/entrar` sem sessão. O formulário pede só a senha configurada em `SOUNDBARD_PASSWORD`.
O backend protege toda a API, inclusive arquivos de áudio, com cookie HttpOnly, Secure e SameSite.
O Traefik limita tentativas de login por IP. O worker, os shells, o favicon e `/assets/` são
públicos; contêm somente código da interface, nunca dados da biblioteca. Não há contas individuais.
Reiniciar o app invalida sessões existentes; depois é preciso entrar novamente.
Todos os usuários autorizados compartilham a biblioteca. O cache offline permanece
no perfil do navegador após autenticação; não use um perfil compartilhado para conteúdo privado.

Os volumes `soundbard_postgres` e `soundbard_audio` sobrevivem à atualização dos containers.
O papel da aplicação não é superusuário; pode criar sua tabela no schema `public`, conforme
o fluxo de inicialização atual do backend. O script `deploy/init-db.sql` roda apenas no primeiro
uso do volume. Alterar as variáveis de senha depois disso não altera as senhas dentro do banco;
faça uma rotação coordenada, sem apagar o volume.

## Verificar

Sem sessão, `/` deve redirecionar para `/entrar` e `/api/library` responder `401`.
`/sw.js` deve responder `200` sem sessão, para instalar o modo offline.
Após digitar a senha, `/api/health` deve responder `200` com FFmpeg disponível. Verifique também
abertura da mesa, importação e reprodução no navegador. Confira que o Vitae continua acessível.

## Dados e backup

A primeira publicação inicia uma biblioteca vazia; a biblioteca local não é substituída.
Para levar seus áudios e organização, exporte o backup `.soundbard` no endereço antigo e
restaure no novo endereço, conferindo a confirmação de substituição da biblioteca de destino.
Os caches dos dois endereços são independentes.

Use **Exportar backup** para obter uma cópia completa da biblioteca. Um backup direto da VPS
precisa preservar banco e volume de áudios juntos; somente o `pg_dump` não inclui os arquivos.
O provisionamento não configura backups automáticos externos. Nunca execute `down -v` em
produção: ele apaga os volumes persistentes.
