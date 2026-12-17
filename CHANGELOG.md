# Changelog

## [0.1.1] — 2026-12-17

### Added

- Format Document reindents template markup and `.bit` blocks, and pretty-prints valid section schema JSON using the editor's indentation settings, without needing the CLI. Text and embedded styles and scripts remain intact.

## [0.1.0] — 2026-12-17

### Added

- `.bit` syntax highlighting, brackets and auto-closing pairs.
- Diagnostics, completion, hover, definitions and snippet references through `prebit theme lsp` when the CLI is installed.
- A clear installation message when the CLI is missing; highlighting remains available.

### Fixed

- Start the language server in the open theme folder so it reads the intended workspace.
- Pass `--stdio` so the language server can establish its connection.
