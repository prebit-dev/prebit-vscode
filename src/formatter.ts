import { formatTemplateMarkup } from "./templateFormatter";

// A schema is a top-level block; examples inside other blocks are left alone.
export interface FormatOptions {
  insertSpaces: boolean;
  tabSize: number;
  eol: string;
}

function endOfTag(source: string, start: number): number {
  let quote = "";
  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (quote) {
      if (ch === quote) quote = "";
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === ">") return i + 1;
  }
  return -1;
}

/** Skip template content, including nested templates, raw blocks, and comments. */
function endOfTemplate(source: string, start: number): number {
  let depth = 1;
  let i = start;
  while (i < source.length) {
    if (source.startsWith("<!--", i) || source.startsWith("{{!--", i)) {
      const html = source.startsWith("<!--", i);
      const close = html ? "-->" : "--}}";
      const end = source.indexOf(close, i + (html ? 4 : 5));
      if (end < 0) return -1;
      i = end + close.length;
      continue;
    }
    if (source.startsWith("{{", i)) {
      const triple = source.startsWith("{{{", i);
      const close = triple ? "}}}" : "}}";
      const end = source.indexOf(close, i + (triple ? 3 : 2));
      if (end < 0) return -1;
      i = end + close.length;
      continue;
    }
    if (source[i] !== "<") { i++; continue; }
    const tag = /^<(\/)?([a-z][\w:-]*)\b/i.exec(source.slice(i));
    if (!tag) { i++; continue; }
    const end = endOfTag(source, i + tag[0].length);
    if (end < 0) return -1;
    const name = tag[2].toLowerCase();
    if (name === "template") {
      if (tag[1]) { if (--depth === 0) return end; }
      else if (!/\/\s*>$/.test(source.slice(i, end))) depth++;
    } else if (!tag[1] && ["script", "style", "textarea", "pre"].includes(name) && !/\/\s*>$/.test(source.slice(i, end))) {
      const close = new RegExp(`</${name}\\s*>`, "ig");
      close.lastIndex = end;
      if (!close.exec(source)) return -1;
      i = close.lastIndex;
      continue;
    }
    i = end;
  }
  return -1;
}

function schemaBounds(source: string): { start: number; end: number; indent: string } | null {
  let i = 0;
  while (i < source.length) {
    if (source.startsWith("<!--", i) || source.startsWith("{{!--", i)) {
      const html = source.startsWith("<!--", i);
      const close = html ? "-->" : "--}}";
      const end = source.indexOf(close, i + (html ? 4 : 5));
      if (end < 0) return null;
      i = end + close.length;
      continue;
    }
    if (source.startsWith("{{", i)) {
      const triple = source.startsWith("{{{", i);
      const close = triple ? "}}}" : "}}";
      const end = source.indexOf(close, i + (triple ? 3 : 2));
      if (end < 0) return null;
      i = end + close.length;
      continue;
    }
    if (source[i] !== "<") { i++; continue; }
    const tag = /^<([a-z][\w:-]*)\b/i.exec(source.slice(i));
    if (!tag) { i++; continue; }
    const end = endOfTag(source, i + tag[0].length);
    if (end < 0) return null;
    const name = tag[1].toLowerCase();
    if (name === "template") {
      if (/\/\s*>$/.test(source.slice(i, end))) { i = end; continue; }
      const close = endOfTemplate(source, end);
      if (close < 0) return null;
      i = close;
      continue;
    }
    if (["style", "script", "textarea", "pre"].includes(name)) {
      if (/\/\s*>$/.test(source.slice(i, end))) { i = end; continue; }
      const close = new RegExp(`</${name}\\s*>`, "ig");
      close.lastIndex = end;
      const match = close.exec(source);
      if (!match) return null;
      i = close.lastIndex;
      continue;
    }
    if (name !== "schema") { i = end; continue; }

    const lineStart = Math.max(source.lastIndexOf("\n", i - 1) + 1, 0);
    const indent = source.slice(lineStart, i);
    if (!/^[ \t]*$/.test(indent)) { i = end; continue; }
    let inString = false;
    let escaped = false;
    for (let j = end; j < source.length; j++) {
      const ch = source[j];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === "\\") escaped = true;
        else if (ch === '"') inString = false;
      } else if (ch === '"') inString = true;
      else if (ch === "<" && /^<\/schema\s*>/i.test(source.slice(j))) return { start: end, end: j, indent };
    }
    return null;
  }
  return null;
}

function prettyJson(source: string, unit: string, eol: string, base: string): string | null {
  try { JSON.parse(source); } catch { return null; }
  // Preserve original string and number lexemes (including duplicate keys and large integers).
  const token = /"(?:\\.|[^"\\])*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null|[{}\[\],:]/gy;
  const tokens: string[] = [];
  let pos = 0;
  while (pos < source.length) {
    while (pos < source.length && /\s/.test(source[pos])) pos++;
    if (pos === source.length) break;
    token.lastIndex = pos;
    const match = token.exec(source);
    if (!match) return null;
    tokens.push(match[0]);
    pos = token.lastIndex;
  }
  let result = "";
  let depth = 0;
  const newline = () => eol + base + unit.repeat(depth);
  for (let i = 0; i < tokens.length; i++) {
    const current = tokens[i];
    const previous = tokens[i - 1];
    if (current === "{" || current === "[") {
      result += current;
      depth++;
      if (tokens[i + 1] !== "}" && tokens[i + 1] !== "]") result += newline();
    } else if (current === "}" || current === "]") {
      depth--;
      if (previous !== "{" && previous !== "[") result += newline();
      result += current;
    } else if (current === ",") result += "," + newline();
    else if (current === ":") result += ": ";
    else result += current;
  }
  return result;
}

/** Formats markup indentation and schema JSON without rewriting text or raw blocks. */
export function formatBit(source: string, options: FormatOptions): string {
  const unit = options.insertSpaces ? " ".repeat(Math.max(1, Math.min(16, options.tabSize))) : "\t";
  const markup = formatTemplateMarkup(source, unit);
  const bounds = schemaBounds(markup);
  if (!bounds) return markup;
  const body = prettyJson(markup.slice(bounds.start, bounds.end), unit, options.eol, bounds.indent);
  if (body === null) return markup;
  return markup.slice(0, bounds.start) + options.eol + bounds.indent + body + options.eol + bounds.indent + markup.slice(bounds.end);
}
