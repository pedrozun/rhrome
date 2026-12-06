# Rhrome

Navegador para Windows escrito em Rust, sobre o Microsoft Edge WebView2 (Chromium).

Rhrome é um fork do [Mizu](https://github.com/senzukisu/mizu), criado pela Onibi Lab e distribuído sob a
Mozilla Public License 2.0. Este projeto continua sob a MPL-2.0 (veja [LICENSE](LICENSE)). O README original do
Mizu está em [docs/UPSTREAM-MIZU-README.md](docs/UPSTREAM-MIZU-README.md), e os documentos em `docs/` ainda
usam o nome antigo.

## Compilar

Você precisa do Rust (stable, MSVC), das Visual Studio Build Tools com C++ e do WebView2 Runtime.

```powershell
cargo build --release
.\target\release\rhrome.exe
```

Os dados do usuário ficam em `%LOCALAPPDATA%\Rhrome\Rhrome\User Data`.

## Diferenças em relação ao Mizu

- Nome, executável, instalador, pasta de dados, chaves de registro e esquema interno (`rhrome://`) foram renomeados.
- Na importação, a barra de favoritos do outro navegador vai direto para a barra do Rhrome, como no Chrome.

## Pendências

- **Logo:** `assets/icons/rhrome.png`, `assets/icons/rhrome.ico` e `assets/ui/shared/logo.svg` ainda são os do Mizu.
- **Atualizações automáticas:** as URLs usam o marcador `CHANGE_ME/rhrome`, e a chave pública em
  `crates/rhrome-update/src/lib.rs` é a da Onibi Lab. Para publicar versões, você precisa criar um repositório e
  gerar uma chave própria (`rhrome-sign`). Até lá, a busca por atualizações falha sem afetar o resto.
- **Novidades do Mizu:** o remote `upstream` aponta para o repositório original. Como os nomes mudaram, cada
  merge vai exigir resolver conflitos.
