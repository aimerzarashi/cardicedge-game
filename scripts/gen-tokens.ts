// デザインシステムの tokens.json（app/design/tokens.json）から、CSS 変数の tokens.css を作る。
// 独自の部品（CSS Modules）と Mantine のテーマ（app/design/theme.ts）は、どちらもこの CSS 変数だけを読む。
// `--check` を付けると書き出さずに比べ、tokens.css が tokens.json とずれていれば 1 で終わる（make lint）。
import { readFileSync, writeFileSync } from "node:fs";

type Token = { name: string; value: string };
type TypeStyle = {
  name: string;
  fontSize: string;
  lineHeight: number;
  fontWeight: number;
};
type Tokens = {
  color: { tokens: Token[] };
  spacing: { tokens: Token[] };
  radius: { tokens: Token[] };
  shadow: { tokens: Token[] };
  blur: { tokens: Token[] };
  stroke: { tokens: Token[] };
  type: {
    families: Record<string, string>;
    groups: { styles: TypeStyle[] }[];
  };
};

// next/font は書体の名前を書き換えた @font-face を作るため、tokens.json の名前（"M PLUS Rounded 1c" 等）だけでは
// その書体に届かない。layout.tsx が html に付ける next/font の変数を先頭に置き、tokens.json の並びを後ろに続ける。
const fontVariables: Record<string, string> = {
  display: "--font-m-plus-rounded",
  sans: "--font-m-plus-rounded",
};

const dir = new URL("../app/design/", import.meta.url);
const tokens: Tokens = JSON.parse(
  readFileSync(new URL("tokens.json", dir), "utf8"),
);

const lines: string[] = [];
const section = (title: string, list: Token[]) => {
  lines.push(`  /* ${title} */`);
  for (const t of list) lines.push(`  --${t.name}: ${t.value};`);
};
section("color", tokens.color.tokens);
section("spacing", tokens.spacing.tokens);
section("radius", tokens.radius.tokens);
section("shadow", tokens.shadow.tokens);
section("blur", tokens.blur.tokens);
section("stroke", tokens.stroke.tokens);
lines.push("  /* type */");
for (const [name, family] of Object.entries(tokens.type.families)) {
  const v = fontVariables[name];
  lines.push(`  --font-${name}: ${v ? `var(${v}), ` : ""}${family};`);
}
for (const group of tokens.type.groups) {
  for (const s of group.styles) {
    lines.push(`  --text-${s.name}-size: ${s.fontSize};`);
    lines.push(`  --text-${s.name}-line-height: ${s.lineHeight};`);
    lines.push(`  --text-${s.name}-weight: ${s.fontWeight};`);
  }
}

const css = `/* scripts/gen-tokens.ts が app/design/tokens.json から作る。手で書き換えない（make gen-tokens） */
:root {
${lines.join("\n")}
}
`;

const out = new URL("tokens.css", dir);
if (process.argv.includes("--check")) {
  let current = "";
  try {
    current = readFileSync(out, "utf8");
  } catch {}
  if (current !== css) {
    console.error(
      "app/design/tokens.css が tokens.json とずれています。make gen-tokens で作り直してください",
    );
    process.exit(1);
  }
} else {
  writeFileSync(out, css);
}
