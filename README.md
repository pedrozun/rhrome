# Rhrome

Navegador para Windows escrito em Rust, sobre o Microsoft Edge WebView2 (Chromium).

Rhrome é um fork do [Mizu](https://github.com/senzukisu/mizu), criado pela Onibi Lab e distribuído sob a
Mozilla Public License 2.0. Este projeto continua sob a MPL-2.0 (veja [LICENSE](LICENSE)). O README original do
Mizu está em [docs/UPSTREAM-MIZU-README.md](docs/UPSTREAM-MIZU-README.md), e o roadmap original em
[docs/UPSTREAM-MIZU-ROADMAP.md](docs/UPSTREAM-MIZU-ROADMAP.md).

**Meta:** ser igual ao Google Chrome (layout, menus, opções e atalhos), mas feito em Rust, com o Rhrome Shield
(bloqueador de anúncios) de diferencial. Veja o [roadmap](ROADMAP.md) e o [changelog](CHANGELOG.md).

## Instalar

1. Baixe o **`RhromeSetup-0.5.1.exe`** do [último release](https://github.com/pedrozun/rhrome/releases/latest).
2. Abra e clique em **Instalar**. Não precisa de permissão de administrador.
3. O tour de boas-vindas importa favoritos, histórico e ícones do Chrome (ou de outro navegador).

Precisa do Windows 10 1809+ ou Windows 11 (x64) e do
[Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/), que já vem no Windows 11.
Há também uma versão **portátil** (zip) no mesmo release, sem atualização automática.

## Compilar

Você precisa do Rust (stable, MSVC), das Visual Studio Build Tools com C++ e do WebView2 Runtime.

```powershell
cargo build --release
.\target\release\rhrome.exe
```

Os dados do usuário ficam em `%LOCALAPPDATA%\Rhrome\Rhrome\User Data`.

## Desenvolvimento

Os protocolos do projeto (checagens antes de commit, padrões de código, changelog, release) estão em
[CLAUDE.md](CLAUDE.md) e em [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md). Antes de cada commit:

```powershell
node scripts/check-ui.mjs
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
```

## Pendências

- **Novidades do Mizu:** o remote `upstream` aponta para o repositório original. Como os nomes mudaram, cada
  merge vai exigir resolver conflitos.
