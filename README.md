# Soundbard

Mesa de som local para campanhas de RPG. Importe seus áudios, prepare playlists e cenas, combine ambientes e dispare efeitos durante a sessão.

Interface em português, feita com TanStack Start, TypeScript e shadcn/ui. Uma biblioteca central guarda a organização no PostgreSQL e os arquivos de áudio no servidor. O navegador mantém um cache e reproduz com Web Audio API. A execução padrão é local, sem contas na aplicação; a [publicação opcional na VPS](docs/deploy.md) usa HTTPS e uma senha compartilhada no backend.

## Executar localmente

Requisitos: Node.js 24.15 ou superior, pnpm, Python 3.12 ou superior, [uv](https://docs.astral.sh/uv/getting-started/installation/) e PostgreSQL. O Compose fornecido usa Docker para iniciar PostgreSQL 18; também é possível configurar uma instância existente. O projeto registra a versão do pnpm em `packageManager`.

```bash
pnpm install
uv sync --extra dev
cp .env.example .env # Somente na primeira configuração; preserve um .env existente.
pnpm db:up
pnpm dev
```

O `.env` define `DATABASE_URL` e `SOUNDBARD_DATA_DIR` (padrão `.data`). O PostgreSQL do Compose usa `127.0.0.1:55439` e um volume persistente. `pnpm dev` e `pnpm start` carregam esse arquivo; mantenha credenciais e `.data` fora do Git.

Abra **http://localhost:3000**. No desenvolvimento, o Vite entrega a interface nesse endereço e encaminha `/api` para o FastAPI interno em `127.0.0.1:8000`. Há uma única API de aplicação, em Python. Os processos são iniciados e encerrados juntos; não é necessário abrir a porta interna no navegador.

Para usar a versão compilada, incluindo preparação do modo offline:

```bash
pnpm build
pnpm start
```

A versão compilada é servida pelo próprio FastAPI em uma única porta, `localhost:3000`. Os scripts Node em `scripts/python.ts` apenas iniciam o Python do ambiente `.venv`; não implementam um segundo backend.

### Instalar como aplicativo (PWA)

Use a versão compilada (`pnpm build` e `pnpm start`). No Chrome ou Edge, abra
`http://localhost:3000` e escolha **Instalar Soundbard** no menu do navegador ou no
ícone de instalação da barra de endereço. No Android, use **Instalar aplicativo**;
no iPhone/iPad, abra no Safari e escolha **Compartilhar → Adicionar à Tela de Início**.
A instalação abre a mesa em uma janela própria, sem a barra de navegação.

O PWA exige HTTPS ou `localhost`; um IP da rede local com HTTP não oferece a mesma
instalação nem service worker. Na versão publicada, use o endereço HTTPS. Instalar
não transfere a biblioteca entre endereços e não substitui o servidor: importações
e gravações continuam exigindo conexão com a API. O login mantém a proteção por senha.
Os ícones derivam do favicon existente; `pnpm pwa:icons` os regenera com o Chromium
do Playwright, sem acrescentar uma dependência de navegador ao build de produção.

Na versão compilada, aguarde **“Pronto para offline”** para preparar a interface. Áudios importados ou carregados neste aparelho ficam no cache, conforme o espaço disponível. Sem servidor, é possível ler a biblioteca em cache e tocar esses arquivos; gravações persistentes exigem conexão. O cache pertence ao navegador, perfil e endereço, incluindo a porta.

Dois navegadores conectados à mesma API usam a mesma biblioteca central. Recarregue para receber alterações feitas no outro aparelho; não há atualização em tempo real nem sincronização da reprodução. O servidor atual escuta em `127.0.0.1`: acesso físico por tablet exige configurar a rede e a origem permitida. Isso ainda não foi validado em aparelhos reais; não exponha essa execução sem autenticação à internet.

A página principal usa a direção **Cerâmica**, escolhida na variante A de hardware: fundo `#f8f8f8`, pads quadrados em relevo, título e subtítulo dentro do pad no topo esquerdo, fader vertical e loop junto de cada som. Os controles do pad selecionado e o volume geral permanecem acessíveis. Abra **Importar áudios** pelo menu no canto esquerdo e acione os pads para reproduzir áudio real. Música e ambiente permitem pausar e retomar individualmente; efeitos aceitam disparos sobrepostos.

O cabeçalho contém um hamburger à esquerda que abre um Sheet shadcn/ui com as ações e um botão “+” à direita para importar novos áudios. **Cenas** abre os conjuntos de cenas, **Efeitos** inclui Ambiente e **Personalizado** reúne grupos de pads salvos na biblioteca central. **Biblioteca** abre a organização dos arquivos, playlists, cenas e backup. **Voltar à mesa** fecha essa área sem interromper a reprodução.

Em **Todos os pads**, selecionar Música, Ambiente ou Efeitos revela as tags usadas pelos pads daquele tipo, quando existirem. Uma tag refina o filtro; **Todas** limpa esse refinamento. Trocar de tipo limpa a tag selecionada. Pads de playlists participam de Música e usam as tags de suas faixas.

A rota `/previa` mantém a demonstração histórica, com dados fictícios e sem áudio. A mesa funcional fica em **http://localhost:3000/**.

Três estudos de layout dos pads podem ser comparados sem alterar a mesa: [A — Nome central](http://localhost:3000/previa?estudo=pads&variant=A), [B — Ícone e acionamento](http://localhost:3000/previa?estudo=pads&variant=B) e [C — Canal e transporte](http://localhost:3000/previa?estudo=pads&variant=C). São demonstrações sem áudio, com estados em memória; as setas do seletor alternam as opções.

A rodada de referências de hardware claro está em [A — Cerâmica](http://localhost:3000/previa?estudo=hardware&variant=A), [B — Rack OSC](http://localhost:3000/previa?estudo=hardware&variant=B) e [C — Estúdio](http://localhost:3000/previa?estudo=hardware&variant=C). As opções usam pads quadrados em relevo, volume vertical e toggle de loop; Cerâmica acompanha os ajustes atuais de borda, cantos e texto interno. Acionamento, volume e loop podem ser comparados entre versões, com estado somente em memória e sem áudio real.

## Preparar uma sessão

1. Use **Importar áudios** e escolha **Importar do YouTube** ou **Arquivo de áudio**. Após carregar a prévia, ouça e ajuste o corte, o nome, o tipo e as tags antes de adicionar à biblioteca.
2. Em **Biblioteca → Playlists**, selecione músicas, organize a ordem e configure embaralhamento e repetição. Uma música pode participar de várias listas.
3. Em **Biblioteca → Gerenciar cenas**, combine uma playlist, ambientes com volumes e loops próprios, e efeitos disponíveis para disparar.
4. Toque os pads da mesa para combinar sons. Para ativar uma cena inteira e ajustar sua configuração, use **Biblioteca → Mixagem**.
5. Use **Salvar cena** para guardar alterações de volume e loop feitas durante a sessão. Sem salvar, a configuração preparada permanece intacta.

A transição entre cenas leva dois segundos. Ambientes compartilhados e a mesma playlist continuam do ponto atual. Efeitos avulsos podem se sobrepor e terminam normalmente ao trocar a cena.

## Importação, tags e corte

**Arquivo de áudio** aceita MP3, WAV e OGG, individualmente ou em lote. O seletor mostra o nome do arquivo ou a quantidade selecionada, com os nomes listados abaixo. A prévia e a forma de onda do arquivo selecionado carregam automaticamente. No lote, **Arquivo para cortar** escolhe qual áudio editar; os demais entram inteiros, com o mesmo tipo e as mesmas tags. Somente o arquivo selecionado recebe o corte e a alteração de nome. Sem corte, o arquivo local conserva seus bytes e formato originais.

As tags são salvas no catálogo da biblioteca central. Digite para encontrar uma tag semelhante, selecione uma sugestão ou crie uma nova. A busca ignora diferenças de maiúsculas e acentos e evita duplicatas. As sugestões também estão disponíveis ao editar os áudios existentes. Tags salvas continuam no catálogo mesmo após remover o último áudio que as utiliza; cancelar uma edição não grava as tags em rascunho.

Em **Importar áudios → Importar do YouTube**, cole o link de um vídeo. Após 600 ms sem alterações, o Soundbard consulta o vídeo e carrega automaticamente o áudio completo e a forma de onda. O progresso mostra o download e a análise; a onda aparece quando essas etapas terminam. O download precisa de internet; o arquivo já importado toca localmente como os outros pads. Alterar o link descarta a preparação anterior; fechar cancela o início pendente.

Enquanto prepara a prévia, o botão principal mostra **Carregando áudio…**, fica desabilitado e exibe um indicador de carregamento. Os campos de edição só aparecem depois que a forma de onda está pronta; a tela se posiciona diretamente na seleção do trecho. A barra mostra o progresso disponível e permanece indeterminada durante a consulta inicial e o carregamento da onda.

A forma de onda é calculada do arquivo original pelo FFmpeg, com picos reais de amplitude por janela; silêncio permanece sem amplitude. Não é uma animação ilustrativa. Arraste os marcadores de início/fim ou edite os segundos. A barra de posição permite avançar; **Marcar início** e **Marcar fim** usam o instante atual. **Ouvir seleção** reproduz somente o intervalo escolhido.

Para um áudio já importado, use o botão **Editar** abaixo do pad e escolha **Cortar áudio**. A prévia carrega automaticamente. A leitura e o corte são locais, preservando o original.

Após ouvir e conferir a seleção, use **Adicionar à biblioteca**: o Soundbard prepara o trecho escolhido e salva o arquivo em uma única ação. Alterar a seleção conserva a fonte carregada, portanto mudar o corte não exige baixar o vídeo novamente. O corte final usa o original retido, evitando usar o MP3 de prévia como uma etapa adicional de recodificação. Falhas exibem uma mensagem e permitem tentar novamente; não repetem downloads automaticamente.

O FastAPI usa a biblioteca Python yt-dlp para consultar e baixar vídeos individuais; o FFmpeg corta e converte o resultado. O áudio é baixado antes do corte, portanto um intervalo curto ainda pode exigir o download do áudio completo. O yt-dlp usa o Node instalado como runtime JavaScript auxiliar quando necessário para o YouTube, sem criar outra API. O binário FFmpeg instalado no sistema tem preferência; na ausência dele, a dependência `imageio-ffmpeg` fornece um binário local. O processamento de áudio não exige outro backend Node nem arquivos do cache do Premium. O Compose de desenvolvimento fornece PostgreSQL; o de produção inclui também a aplicação e o processamento de áudio.

A preparação mostra progresso e pode ser cancelada. O resultado pronto permanece disponível até a importação confirmada, o cancelamento ou o fechamento do diálogo. Tarefas com erro têm seus arquivos temporários limpos; tarefas concluídas sem acesso expiram após uma hora. A biblioteca permanente fica separada dessas tarefas: metadados no PostgreSQL e áudios em `SOUNDBARD_DATA_DIR/audio`. Intervalos precisam respeitar a duração; arquivos enviados têm limite de 256 MB e vídeos precisam ser gravados, com até oito horas. Downloads têm limite de 512 MB. Playlists completas, vídeos privados e uso de contas/cookies não estão incluídos.

Os downloads oficiais do Premium são cifrados e não podem ser importados diretamente. Utilize conteúdo e fontes cujo download e uso sejam permitidos. [Pesquisa e referências](docs/research/youtube-downloads.md).

## Backup e recuperação

O botão **Exportar backup** no cabeçalho da Biblioteca baixa um arquivo `.soundbard` com os áudios, cenas, playlists, grupos de pads, catálogo de tags e configurações. Backups antigos continuam aceitos: as tags dos áudios formam o catálogo inicial. O botão **Restaurar backup** lê e verifica o arquivo antes de pedir confirmação.

Restaurar **substitui** a biblioteca central após confirmação, afetando todos os clientes quando recarregarem. Cancelar ou fornecer um backup inválido mantém os dados existentes. Alterações concorrentes são rejeitadas com pedido para recarregar, em vez de sobrescrever a revisão mais recente.

Na primeira abertura, uma biblioteca antiga deste navegador é copiada automaticamente apenas se o servidor ainda estiver vazio e sem uso. O IndexedDB antigo (`soundbard`) e os grupos locais são preservados. Se o servidor já tiver outra biblioteca, a ação de exportar o legado permite recuperar os dados antigos sem mesclagem automática. O cache central usa um banco separado, `soundbard-server-cache`.

Limpar os dados do site apaga cache e eventual legado desse navegador; a biblioteca central permanece. Exporte backups completos. Para cópia direta do servidor, preserve o PostgreSQL e `SOUNDBARD_DATA_DIR` juntos: o banco sozinho não contém os arquivos de áudio.

## Verificações

```bash
pnpm typecheck
pnpm lint
pnpm lint:backend
pnpm test
pnpm test:backend
pnpm exec playwright install chromium
pnpm test:browser
```

Para verificar também a versão compilada sem conexão:

```bash
pnpm build
pnpm exec playwright test --config playwright.production.config.ts
pnpm exec playwright test --config playwright.auth.config.ts
```

Os E2E reutilizam o PostgreSQL configurado em `DATABASE_URL` no ambiente ou no `.env`; inicie-o com `pnpm db:up`. Cada execução cria um schema `soundbard_e2e_<UUID>` e uma pasta de áudio temporária, removidos ao encerrar. O `search_path` usa somente esse schema. A aplicação de teste usa `127.0.0.1:3312` e a API interna `8312`; não é preciso parar o desenvolvimento em 3000. As portas podem ser alteradas com `SOUNDBARD_E2E_PORT` e `SOUNDBARD_E2E_API_PORT`.

Os testes Python de persistência usam um PostgreSQL de teste descartável em Docker, com schemas próprios, ou `SOUNDBARD_TEST_DATABASE_URL` explicitamente configurada para uma instância de teste.

As regras de qualidade usam Ultracite com Biome. `pnpm lint` verifica o projeto; `pnpm lint:fix` aplica as correções automáticas. Os comandos ficam em `package.json`.

## Documentação

- [Deploy na VPS Hostinger](docs/deploy.md)
- [Escopo e critérios de aceitação](docs/design.md)
- [Vocabulário do produto](GLOSSARY.md)
- [Stack e execução local](docs/adr/0002-stack-tanstack-e-execucao-local.md)
- [Backend FastAPI e processamento local](docs/adr/0003-fastapi-e-processamento-local.md)
- [Biblioteca central em PostgreSQL e cache por aparelho](docs/adr/0004-biblioteca-central-postgresql.md)
- [Pesquisa de projetos semelhantes](docs/research/github-audio-projects.md)
- [Limites do armazenamento no navegador](docs/research/browser-audio-storage.md)
- [Resultados e alcance da validação](docs/validation.md)
