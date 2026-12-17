// Reindent only line-leading markup/control tags. Text, attributes, raw blocks,
// and line endings are preserved; ambiguous nesting leaves markup untouched.
const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
const RAW_TAGS = new Set(["script", "style", "schema", "pre", "textarea"]);

type StackEntry = { kind: "html" | "block"; name: string };
type IndentEdit = { start: number; end: number; text: string };

function tagEnd(source: string, start: number): number {
  let quote = "";
  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (quote) { if (ch === quote) quote = ""; }
    else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === ">") return i + 1;
  }
  return -1;
}

function mustacheEnd(source: string, start: number): number {
  const close = source.startsWith("{{{", start) ? "}}}" : "}}";
  let quote = "";
  let escaped = false;
  for (let i = start + (close.length === 3 ? 3 : 2); i < source.length; i++) {
    const ch = source[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === quote) quote = "";
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (source.startsWith(close, i)) return i + close.length;
  }
  return -1;
}

export function formatTemplateMarkup(source: string, unit: string): string {
  // A stylesheet can make whitespace between any descendants significant.
  if (/white-space\s*:\s*(?:pre-wrap|pre(?!-line\b)|break-spaces)\b/i.test(source)) return source;
  const stack: StackEntry[] = [];
  const edits: IndentEdit[] = [];
  const indentAt = (position: number, depth: number) => {
    const start = source.lastIndexOf("\n", position - 1) + 1;
    const prefix = source.slice(start, position);
    if (/^[ \t]*$/.test(prefix)) {
      const text = unit.repeat(depth);
      if (prefix !== text) edits.push({ start, end: position, text });
    }
  };
  const pop = (kind: StackEntry["kind"], name: string): boolean => {
    const last = stack[stack.length - 1];
    if (!last || last.kind !== kind || last.name !== name) return false;
    stack.pop();
    return true;
  };

  let i = 0;
  while (i < source.length) {
    if (source.startsWith("<!--", i) || source.startsWith("{{!--", i)) {
      const html = source.startsWith("<!--", i);
      const endToken = html ? "-->" : "--}}";
      const end = source.indexOf(endToken, i + (html ? 4 : 5));
      if (end < 0) return source;
      i = end + endToken.length;
      continue;
    }
    if (source.startsWith("{{", i)) {
      const end = mustacheEnd(source, i);
      if (end < 0) return source;
      const triple = source.startsWith("{{{", i);
      const inner = source.slice(i + (triple ? 3 : 2), end - (triple ? 3 : 2)).trim();
      if (!triple && /^[#^]/.test(inner)) {
        const name = inner.slice(1).trim().split(/\s/)[0];
        if (!name) return source;
        indentAt(i, stack.length);
        stack.push({ kind: "block", name });
      } else if (!triple && inner.startsWith("/")) {
        const name = inner.slice(1).trim();
        if (!pop("block", name)) return source;
        indentAt(i, stack.length);
      } else if (!triple && /^else(?:\s|$)/.test(inner)) {
        if (stack.at(-1)?.kind !== "block") return source;
        indentAt(i, stack.length - 1);
      }
      i = end;
      continue;
    }
    if (source[i] !== "<") { i++; continue; }
    const tag = /^<(\/)?([a-z][\w:-]*)\b/i.exec(source.slice(i));
    if (!tag) { i++; continue; }
    const end = tagEnd(source, i + tag[0].length);
    if (end < 0) return source;
    const name = tag[2].toLowerCase();
    const closing = Boolean(tag[1]);
    const selfClosing = /\/\s*>$/.test(source.slice(i, end)) || VOID_TAGS.has(name);
    if (RAW_TAGS.has(name)) {
      if (closing) return source;
      if (selfClosing) { i = end; continue; }
      const close = new RegExp(`</${name}\\s*>`, "ig");
      close.lastIndex = end;
      if (!close.exec(source)) return source;
      i = close.lastIndex;
      continue;
    }
    if (closing) {
      if (!pop("html", name)) return source;
      indentAt(i, stack.length);
    } else {
      indentAt(i, stack.length);
      if (!selfClosing) stack.push({ kind: "html", name });
    }
    i = end;
  }
  if (stack.length) return source;
  let result = source;
  for (const edit of edits.reverse()) result = result.slice(0, edit.start) + edit.text + result.slice(edit.end);
  return result;
}
