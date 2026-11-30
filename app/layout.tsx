import "./design/layers.css";
import "@mantine/core/styles.layer.css";
import "./design/tokens.css";
import "./design/ds.css";
import "./design/motion.css";
import "./globals.css";
import { mantineHtmlProps } from "@mantine/core";
import type { Metadata } from "next";
import { M_PLUS_Rounded_1c, Yusei_Magic } from "next/font/google";
import { DesignProvider } from "./design/provider";

// 日本語の書体は文字の範囲ごとに分かれたファイルを必要な分だけ読む（unicode-range）ため、先読み（preload）しない。
// 先読みには subsets の指定が要るが、japanese の分け方は next/font の先読みが扱えない
const display = Yusei_Magic({
  weight: "400",
  variable: "--font-yusei-magic",
  preload: false,
  display: "swap",
});

const sans = M_PLUS_Rounded_1c({
  weight: ["400", "700", "800", "900"],
  variable: "--font-m-plus-rounded",
  preload: false,
  display: "swap",
});

export const metadata: Metadata = {
  title: "game",
  description: "カルドセプト風ブラウザゲーム",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ja"
      {...mantineHtmlProps}
      className={`${display.variable} ${sans.variable}`}
    >
      <body className="ds-on">
        <DesignProvider>{children}</DesignProvider>
      </body>
    </html>
  );
}
