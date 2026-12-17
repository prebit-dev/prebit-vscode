# Prebit .bit

Language support for Prebit theme `.bit` files in Visual Studio Code.

- Syntax highlighting and bracket matching work immediately.
- Format Document formats valid `<schema>` JSON using your editor's indentation settings. It leaves template markup, styles, and scripts unchanged.
- Diagnostics, completion, hover, go-to-definition and snippet references use the Prebit language server.

<!-- Owner: add a screenshot of a .bit theme in the editor before publishing. -->

## Requirements

VS Code 1.91 or later. For language server features, install the CLI and make `prebit` available on your PATH:

```sh
npm install -g @prebit/cli
```

Open a pulled theme folder in VS Code, then open a `.bit` file. Without the CLI, highlighting and schema formatting still work and the extension explains how to enable diagnostics. Restart VS Code after installing the CLI so it picks up your PATH.

## Settings

There are no extension-specific settings. The language server runs `prebit theme lsp --stdio` in the first open workspace folder. In a multi-root workspace, open the theme as the first folder.

[Theme CLI documentation](https://docs.prebit.in/docs/theme-cli)
