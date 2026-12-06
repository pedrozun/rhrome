# Rhrome

Navegador para Windows escrito em Rust, sobre o Microsoft Edge WebView2 (Chromium).

Rhrome é um fork do [Mizu](https://github.com/senzukisu/mizu), criado pela Onibi Lab e distribuído sob a
Mozilla Public License 2.0. Este projeto continua sob a MPL-2.0 (veja [LICENSE](LICENSE)). O README original do
Mizu está em [docs/UPSTREAM-MIZU-README.md](docs/UPSTREAM-MIZU-README.md), e o roadmap original em
[docs/UPSTREAM-MIZU-ROADMAP.md](docs/UPSTREAM-MIZU-ROADMAP.md).

**Meta:** ser igual ao Google Chrome (layout, menus, opções e atalhos), mas feito em Rust, com o Rhrome Shield
(bloqueador de anúncios) de diferencial. Veja o [roadmap](ROADMAP.md) e o [changelog](CHANGELOG.md).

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

- **Logo:** `assets/icons/rhrome.png`, `assets/icons/rhrome.ico` e `assets/ui/shared/logo.svg` ainda são os do Mizu.
- **Atualizações automáticas:** as URLs usam o marcador `CHANGE_ME/rhrome`, e a chave pública em
  `crates/rhrome-update/src/lib.rs` é a da Onibi Lab. Para publicar versões, você precisa criar um repositório e
  gerar uma chave própria (`rhrome-sign`). Até lá, a busca por atualizações falha sem afetar o resto.
- **Novidades do Mizu:** o remote `upstream` aponta para o repositório original. Como os nomes mudaram, cada
  merge vai exigir resolver conflitos.
