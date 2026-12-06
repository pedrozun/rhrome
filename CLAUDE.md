# Rhrome — instruções para o Claude

Rhrome é um navegador para Windows escrito em Rust, sobre o Microsoft Edge WebView2 (Chromium). É um fork do
[Mizu](https://github.com/senzukisu/mizu) (Onibi Lab, MPL-2.0), mantido pelo dono deste repositório.

## A meta do projeto

**Ser igual ao Google Chrome, mas feito em Rust.** A ideia é a mesma dos apps da ArtCraft (getartcraft.com):
"familiar por design". Quem usa o Chrome abre o Rhrome e encontra o mesmo layout, os mesmos menus, as mesmas opções
e os mesmos atalhos.

Ao decidir qualquer coisa de interface ou comportamento, pergunte: **"como o Chrome faz isso?"** e faça igual.

- **Referência:** o Chrome estável atual no Windows (Material 3, o visual "Chrome Refresh 2023"). Para medidas,
  cores, textos e a ordem dos menus, consulte o código do Chromium (BSD), por exemplo
  `chrome/browser/ui/views/` e `chrome/app/generated_resources.grd`.
- **Diferencial que fica:** o Rhrome Shield (bloqueador de anúncios), visível ao lado da barra de endereço, onde o
  Chrome mostra as extensões fixadas.
- **Extras do Mizu que o Chrome não tem** (abas verticais, spaces, painel de mídia, split view, temas japoneses):
  ficam, mas desligados ou escondidos por padrão, ativáveis nas configurações.
- **Marca:** nunca use o nome "Chrome", "Google" ou os logos deles na interface. Copie o layout e o comportamento,
  não a marca.

## Fale com o usuário em português

O dono do projeto é brasileiro. Converse, escreva o resumo das tarefas e o README em **português do Brasil**. Código,
comentários, mensagens de commit, CHANGELOG e os textos-fonte da interface ficam em **inglês**, como no projeto
original. As traduções vão no dicionário (veja "Texto da interface").

## Documentação que manda

Os documentos de `docs/` vieram do Mizu e já usam o nome Rhrome. Leia o que tiver relação com a tarefa:

| Documento | Para quê |
|---|---|
| [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) | compilar, onde fica cada coisa, receitas (comando, página, configuração, texto), padrões de código, release |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | crates, processos, fluxo de eventos, protocolo da UI |
| [docs/TESTING.md](docs/TESTING.md) | testes automáticos, como olhar a interface sem clicar, checklist de release |
| [docs/SECURITY.md](docs/SECURITY.md) | modelo de segurança: leia antes de mexer em páginas internas, mensagens, rede, senhas, updates |

Os documentos em `docs/ru/` são a tradução russa herdada e não são mais mantidos.

## Protocolo de desenvolvimento

### Antes de cada commit (obrigatório)

Rode as três checagens e só faça commit se todas passarem. O CI (`.github/workflows/ci.yml`) roda as mesmas:

```powershell
node scripts/check-ui.mjs
```

```powershell
cargo clippy --workspace --all-targets -- -D warnings
```

```powershell
cargo test --workspace
```

### Padrões de código (do projeto original)

- `cargo fmt`; clippy sem nenhum aviso.
- `Result` e `?`. `unwrap()`/`expect()` só em testes ou em invariantes reais, com comentário.
- Todo bloco `unsafe` tem um comentário `// SAFETY:`.
- Dependência nova precisa de justificativa: o que substitui, a licença e quem mantém.
- Arquivos focados; divida módulos acima de ~600–700 linhas.
- Só o crate `rhrome-engine` fala com o WebView2/COM.
- Interface: use as variáveis de `assets/ui/shared/tokens.css`, nunca cores fixas, para que todos os temas
  funcionem. Nunca use `innerHTML` com dados; monte elementos com `h()` de `bridge.js`.
- Mudança de comportamento ganha teste no crate de lógica pura correspondente (`rhrome-tabs`, `rhrome-storage`,
  `rhrome-core`, `rhrome-privacy`…).

### Texto da interface

- Escreva o texto em inglês no código.
- Adicione a tradução nos dicionários de `assets/ui/shared/i18n.js`: português (`pt`) sempre, e russo (`ru`) quando
  for fácil. Textos com números ou nomes vão em `PATTERNS`, como expressões regulares.
- Marque dados de sites (títulos, endereços) com `translate="no"`.

### Desenvolvendo sem estragar o perfil do usuário

- **Nunca use o perfil real do usuário** (`%LOCALAPPDATA%\Rhrome\Rhrome\User Data`). Defina `RHROME_USER_DATA` para
  uma pasta de teste.
- **Para ver a interface sem abrir janelas** (o usuário pode estar usando o PC ou jogando em tela cheia), sirva
  `assets/ui/chrome/` com um bridge falso e abra no navegador embutido do Claude. Não tire print da tela inteira.
- O Cargo não substitui um `rhrome.exe` aberto: use `CARGO_TARGET_DIR=target/alt` ou encerre só o processo que você
  abriu.
- **Nunca encerre todos os processos `rhrome`** (`Stop-Process -Name rhrome`, `taskkill /IM rhrome.exe`). O dono usa o
  Rhrome instalado (`%LOCALAPPDATA%\Programs\Rhrome`) no dia a dia. Encerre só o PID que você iniciou.
- **Não rode o teste de instalar/desinstalar** se o Rhrome estiver instalado ou aberto na máquina: ele sobrescreveria e
  depois removeria a cópia do dono. Antes, confira `HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\Rhrome` e
  a pasta `%LOCALAPPDATA%\Programs\Rhrome`.

### Commits

- Faça commit na branch que estiver em uso (o usuário não quer branches de feature) e só quando ele pedir, ou quando
  ele tiver deixado você trabalhando sozinho.
- Mensagem em inglês: um título curto no imperativo e um corpo explicando o quê e o porquê, como nos commits do
  Mizu.
- **Nunca faça push nem publique release sem o usuário pedir.**

### CHANGELOG e roadmap

- Toda mudança visível ganha uma linha em `CHANGELOG.md`, na seção da próxima versão (Keep a Changelog, com
  **Added / Changed / Fixed**). Escreva para o usuário final: o que mudou e como se usa.
- Quando uma etapa do [ROADMAP.md](ROADMAP.md) avançar, atualize a tabela de status.
- Versões seguem SemVer. As versões até 0.4.2 são o histórico do Mizu; o Rhrome começa em 0.5.0.

### Release

**Só faça release quando o dono do projeto pedir naquele momento.** Um "faz tudo" não vale como pedido de
release. Termine o trabalho com commits (e push), registre as mudanças numa seção "Unreleased" do CHANGELOG e avise
que está pronto para lançar.

Siga [docs/DEVELOPMENT.md → Releasing](docs/DEVELOPMENT.md#releasing). Resumo:

1. Versão `X.Y.Z` em `Cargo.toml`, `crates/rhrome-browser/resources/rhrome.rc` e `rhrome.manifest`,
   `crates/rhrome-setup/resources/setup.rc` e `setup.manifest`, e no nome do instalador no `README.md`.
2. Seção no `CHANGELOG.md`; roadmap e guia, se mudaram recursos.
3. As três checagens e o checklist manual de `docs/TESTING.md`.
4. `powershell -ExecutionPolicy Bypass -File scripts/release.ps1 -Notes "…"` gera em `dist/` o instalador, o zip
   portátil, `rhrome-update.json` e a assinatura.
5. Release `vX.Y.Z` no GitHub com os quatro arquivos (só com autorização do usuário).

## Pendências conhecidas

- **Repositório:** público em https://github.com/pedrozun/rhrome (remote `origin`). O original do Mizu é o remote
  `upstream`. As URLs de update, release e "código-fonte" apontam para `pedrozun/rhrome`.
- **Chave de assinatura:** a chave privada do Rhrome fica em `%USERPROFILE%\.rhrome\rhrome-release.key` (a pública
  também em `rhrome-release.pub` e em `RELEASE_PUBLIC_KEY`). Nunca faça commit dela. Se ela se perder, as cópias
  instaladas não aceitam mais atualizações: o dono precisa guardar um backup.
- **Logo:** um R sobre uma engrenagem, em degradê azul e roxo, seguindo a referência do dono do projeto.
  `assets/ui/shared/logo.svg` é o original. Depois de mudá-lo, rode `scripts/make-icons.ps1`, que usa o Edge headless
  para gerar `assets/icons/rhrome.png` e `rhrome.ico`.
- **Prévia da interface:** a pasta de rascunho de uma sessão anterior tinha um servidor (`serve.mjs` + `fake.js`) que
  servia `assets/ui` com um bridge falso. Se precisar de novo, recrie: Node servindo `chrome/`, `flyout/` e `pages/`,
  com `window.chrome.webview` falso respondendo `ready`, `get_settings` e `newtab_data`.
- **Licença:** mantenha os créditos à Onibi Lab (tela Sobre, `Cargo.toml`, README) e a licença MPL-2.0.
