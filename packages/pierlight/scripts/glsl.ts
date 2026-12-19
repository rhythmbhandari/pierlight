import MagicString from "magic-string";
import type { Plugin } from "rolldown";

/** Drops comments and collapses whitespace in GLSL source. */
export function minifyGlsl(source: string): string {
  return source
    .replace(/\/\/[^\n]*/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .replace(/ ?([{}()[\];,=+\-*/<>?:!&|^]) ?/g, "$1")
    .trim();
}

/**
 * Shrinks every `/* glsl *\/` template literal at build time, leaving `${...}` interpolations
 * alone. Most of a shader's size is indentation and comments.
 */
export function glsl(): Plugin {
  return {
    name: "pierlight:glsl",
    transform(code, id) {
      if (!id.endsWith(".ts") || !code.includes("/* glsl */")) return null;
      const s = new MagicString(code);
      for (const m of code.matchAll(/\/\* glsl \*\/ `([^`]*)`/g)) {
        const body = (m[1] as string)
          .split(/(\$\{[^}]*\})/g)
          .map((part) => (part.startsWith("${") ? part : minifyGlsl(part)))
          .join("");
        s.overwrite(m.index, m.index + m[0].length, "`" + body + "`");
      }
      return { code: s.toString(), map: s.generateMap({ hires: true, source: id }) };
    },
  };
}
