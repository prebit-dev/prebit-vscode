import { describe, expect, test } from "bun:test";
import { formatBit } from "../src/formatter";

const spaces = { insertSpaces: true, tabSize: 2, eol: "\n" };

describe(".bit schema formatter", () => {
  test("formats nested schema JSON and preserves surrounding template, CSS and JS", () => {
    const before = '<template>\n<div class="{{#if x}}a{{/if}}">  Hi  </div>\n</template>\n<style>\na { white-space: pre; }  \n</style>\n<script>\nconst text = `hello  \n\n\nworld`;\n</script>\n<schema>{"name":"Hero","schema":[{"id":"title","type":"text"}]}</schema>\n';
    const after = formatBit(before, spaces);
    expect(after).toBe('<template>\n<div class="{{#if x}}a{{/if}}">  Hi  </div>\n</template>\n<style>\na { white-space: pre; }  \n</style>\n<script>\nconst text = `hello  \n\n\nworld`;\n</script>\n<schema>\n{\n  "name": "Hero",\n  "schema": [\n    {\n      "id": "title",\n      "type": "text"\n    }\n  ]\n}\n</schema>\n');
    expect(formatBit(after, spaces)).toBe(after);
  });

  test("honors tabs, CRLF and existing indentation", () => {
    const source = '  <schema>{"a":[1,2],"b":{}}</schema>\r\n';
    expect(formatBit(source, { insertSpaces: false, tabSize: 4, eol: "\r\n" })).toBe('  <schema>\r\n  {\r\n  \t"a": [\r\n  \t\t1,\r\n  \t\t2\r\n  \t],\r\n  \t"b": {}\r\n  }\r\n  </schema>\r\n');
  });

  test("preserves duplicate keys, large number lexemes and literal closing tags", () => {
    const source = '<schema>{"id":900719925474099312345,"id":-0,"text":"</schema>"}</schema>';
    const formatted = formatBit(source, spaces);
    expect(formatted).toContain('"id": 900719925474099312345,\n  "id": -0');
    expect(formatted).toContain('"text": "</schema>"');
    expect(formatBit(formatted, spaces)).toBe(formatted);
  });

  test("leaves malformed schema and files without a schema untouched", () => {
    for (const source of ['<schema>{ broken </schema>', '<schema>{"a":1,}</schema>', '<template>\nhello  \n</template>']) {
      expect(formatBit(source, spaces)).toBe(source);
    }
  });

  test("ignores schema-like examples inside template, scripts and comments", () => {
    const source = '<!-- <schema>{"x":1}</schema> -->\n<template><schema>{"y":2}</schema></template>\n<script>const demo = `<schema>{"z":3}</schema>`;</script>\n<schema>{"actual":true}</schema>';
    const formatted = formatBit(source, spaces);
    expect(formatted).toBe(source.replace('<schema>{"actual":true}</schema>', '<schema>\n{\n  "actual": true\n}\n</schema>'));
  });

  test("ignores schema examples in nested templates and scripts inside templates", () => {
    const source = '<template>\n<template>inner</template>\n<schema>{"inside":true}</schema>\n<script>const t = "</template>";</script>\n</template>\n<schema>{"real":true}</schema>';
    const formatted = formatBit(source, spaces);
    expect(formatted).toContain('<schema>{"inside":true}</schema>');
    expect(formatted).toContain('<script>const t = "</template>";</script>');
    expect(formatted).toContain('<schema>\n{\n  "real": true\n}\n</schema>');
    expect(formatBit(formatted, spaces)).toBe(formatted);
  });
});

describe(".bit template indentation", () => {
  test("indents nested tags, sections, inverted blocks, else and void tags", () => {
    const source = '<template>\n<section class="{{#if on}}yes{{else}}no{{/if}}">\n{{#if product}}\n<div>\n<img src="{{ product.image }}">\n<p>  Keep   text  </p>\n</div>\n{{else}}\n{{^empty}}\n<br>\n{{/empty}}\n{{/if}}\n</section>\n</template>\n';
    const formatted = formatBit(source, spaces);
    expect(formatted).toBe('<template>\n  <section class="{{#if on}}yes{{else}}no{{/if}}">\n    {{#if product}}\n      <div>\n        <img src="{{ product.image }}">\n        <p>  Keep   text  </p>\n      </div>\n    {{else}}\n      {{^empty}}\n        <br>\n      {{/empty}}\n    {{/if}}\n  </section>\n</template>\n');
    expect(formatBit(formatted, spaces)).toBe(formatted);
  });

  test("leaves preformatted content, scripts, styles, comments and attribute continuations intact", () => {
    const source = '<template>\n<div\n class="multi"\n data-value="x > y">\n<!-- a\n comment -->\n<pre>\n  keep\n     spacing\n</pre>\n<script>\n  const value = `  unchanged`;\n</script>\n<style>\n.a { color: red; }\n</style>\n<p>Text</p>\n</div>\n</template>';
    const formatted = formatBit(source, spaces);
    expect(formatted).toContain('  <div\n class="multi"\n data-value="x > y">');
    expect(formatted).toContain('<!-- a\n comment -->\n<pre>\n  keep\n     spacing\n</pre>');
    expect(formatted).toContain('<script>\n  const value = `  unchanged`;\n</script>\n<style>\n.a { color: red; }\n</style>');
    expect(formatted).toContain('    <p>Text</p>');
    expect(formatBit(formatted, spaces)).toBe(formatted);
  });

  test("uses tabs and preserves CRLF and text-only lines", () => {
    const source = '<template>\r\n<div>\r\n  Meaningful   text\r\n<span>x</span>\r\n</div>\r\n</template>\r\n';
    expect(formatBit(source, { insertSpaces: false, tabSize: 4, eol: "\r\n" })).toBe('<template>\r\n\t<div>\r\n  Meaningful   text\r\n\t\t<span>x</span>\r\n\t</div>\r\n</template>\r\n');
  });

  test("leaves unsafe or malformed markup unchanged", () => {
    for (const source of ['<template>\n<div>\n</span>\n</template>', '<template>\n<div>\n</template>', '<template>\n<div>\n</div>\n</template>\n<style>div { white-space: pre-wrap; }</style>']) {
      expect(formatBit(source, spaces)).toBe(source);
    }
  });
});
