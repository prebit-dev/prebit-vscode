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
    expect(formatBit(source, spaces)).toBe(source.replace('<schema>{"real":true}</schema>', '<schema>\n{\n  "real": true\n}\n</schema>'));
  });
});
