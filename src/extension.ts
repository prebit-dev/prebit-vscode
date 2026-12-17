// The grammar is contributed independently of the optional CLI language server.
import * as vscode from "vscode";
import { spawn } from "child_process";
import { accessSync, constants } from "fs";
import { delimiter, join } from "path";
import { LanguageClient, LanguageClientOptions, ServerOptions, TransportKind } from "vscode-languageclient/node";

let client: LanguageClient | undefined;

function findCli(): string | undefined {
  const name = process.platform === "win32" ? "prebit.cmd" : "prebit";
  for (const dir of (process.env.PATH ?? "").split(delimiter).filter(Boolean)) {
    const candidate = join(dir.replace(/^"|"$/g, ""), name);
    try {
      accessSync(candidate, process.platform === "win32" ? constants.F_OK : constants.X_OK);
      return candidate;
    } catch { /* Try the next PATH entry. */ }
  }
  return undefined;
}

export function activate(_context: vscode.ExtensionContext): void {
  const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!workspaceRoot) return;
  const cli = findCli();
  if (!cli) {
    void vscode.window.showInformationMessage("Prebit .bit: install @prebit/cli and add prebit to PATH for diagnostics and language features. Syntax highlighting remains available.");
    return;
  }

  // Windows npm installs a .cmd shim, so invoke it through cmd.exe.
  const serverOptions: ServerOptions = process.platform === "win32"
    ? () => new Promise((resolve, reject) => {
      const child = spawn(process.env.ComSpec || "cmd.exe", ["/d", "/s", "/c", `""${cli}" theme lsp --stdio"`], { cwd: workspaceRoot, windowsVerbatimArguments: true });
      child.once("error", reject);
      child.once("spawn", () => resolve(child));
    })
    : { command: cli, args: ["theme", "lsp", "--stdio"], transport: TransportKind.stdio, options: { cwd: workspaceRoot } };
  const clientOptions: LanguageClientOptions = { documentSelector: [{ scheme: "file", language: "bit" }] };
  client = new LanguageClient("prebitBitLanguageServer", "Prebit .bit Language Server", serverOptions, clientOptions);
  void client.start().catch((err: unknown) => {
    void vscode.window.showErrorMessage(`Prebit .bit: language server failed to start. Check that @prebit/cli works on PATH. ${err instanceof Error ? err.message : String(err)}`);
  });
}

export function deactivate(): Thenable<void> | undefined {
  return client?.stop();
}
