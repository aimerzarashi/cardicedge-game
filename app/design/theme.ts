import {
  type CSSVariablesResolver,
  createTheme,
  type MantineColorsTuple,
} from "@mantine/core";

// Mantine は 1 色に 10 段の濃さの値そのものを求め、CSS 変数では渡せないため、
// honey・ink・danger の段だけはここに書く（段 5 が tokens.json の値。主役のボタンの塗りに使う）。
// ほかの色・大きさは書き写さず、tokens.css の CSS 変数を参照する。
const honey: MantineColorsTuple = [
  "#fff8e6",
  "#fdedc4",
  "#fbe09a",
  "#f8d16e",
  "#f5c250",
  "#f2b33d",
  "#d99a2b",
  "#b57d20",
  "#8f6118",
  "#6b4810",
];
const ink: MantineColorsTuple = [
  "#f7f0e1",
  "#ece2cc",
  "#d8cab0",
  "#b8a68a",
  "#8f7a66",
  "#6e5a4a",
  "#55433a",
  "#3b2a20",
  "#2c1f18",
  "#1d1410",
];
const danger: MantineColorsTuple = [
  "#fcebea",
  "#f6cfcc",
  "#eda6a1",
  "#e37b74",
  "#d4534b",
  "#c23a31",
  "#b3261e",
  "#951f19",
  "#771914",
  "#5a130f",
];

export const theme = createTheme({
  colors: { honey, ink, danger },
  primaryColor: "honey",
  primaryShade: 5,
  autoContrast: true,
  luminanceThreshold: 0.45,
  fontFamily: "var(--font-sans)",
  fontFamilyMonospace: "ui-monospace, monospace",
  // 見出しは本文と同じ書体の太字（トークンの display。2026-11-30 オーナー。それまでの手書きの Yusei Magic をやめた）
  headings: {
    fontFamily: "var(--font-display)",
    fontWeight: "var(--text-title-weight)",
    sizes: {
      h1: {
        fontSize: "var(--text-heading-1-size)",
        lineHeight: "var(--text-heading-1-line-height)",
      },
      h2: {
        fontSize: "var(--text-heading-2-size)",
        lineHeight: "var(--text-heading-2-line-height)",
      },
    },
  },
  defaultRadius: "md",
  radius: {
    xs: "4px",
    sm: "var(--radius-sm)",
    md: "var(--radius-md)",
    lg: "var(--radius-lg)",
    xl: "28px",
  },
  shadows: {
    xs: "var(--shadow-card)",
    sm: "var(--shadow-card)",
    md: "var(--shadow-card)",
    lg: "var(--shadow-lift)",
    xl: "var(--shadow-lift)",
  },
  // 見た目は ds.css のクラスに書く（Modal・Select の一覧は body の直下に出るため、body の印 ds-on で効かせる）
  components: {
    Button: { defaultProps: { radius: "md" }, classNames: { root: "ds-btn" } },
    // required の印（*）は付けない。ラベルの文字に入り、ラベルの名前で探すとき（E2E の getByLabel の exact 等）に名前が変わるため
    TextInput: {
      defaultProps: { withAsterisk: false },
      classNames: { input: "ds-input", label: "ds-label", error: "ds-error" },
    },
    PasswordInput: {
      defaultProps: { withAsterisk: false },
      classNames: {
        input: "ds-input",
        innerInput: "ds-inner",
        label: "ds-label",
        error: "ds-error",
      },
    },
    NumberInput: {
      defaultProps: { withAsterisk: false },
      classNames: { input: "ds-input", label: "ds-label", error: "ds-error" },
    },
    Select: {
      defaultProps: { withAsterisk: false },
      classNames: {
        input: "ds-input",
        label: "ds-label",
        error: "ds-error",
        dropdown: "ds-dropdown",
        option: "ds-option",
      },
    },
    NativeSelect: {
      defaultProps: { withAsterisk: false },
      classNames: { input: "ds-input", label: "ds-label", error: "ds-error" },
    },
    Paper: {
      defaultProps: { withBorder: true },
      classNames: { root: "ds-paper" },
    },
    Card: {
      defaultProps: { withBorder: true },
      classNames: { root: "ds-paper" },
    },
    Table: {
      classNames: { table: "ds-table", th: "ds-th", td: "ds-td", tr: "ds-tr" },
    },
    Badge: {
      defaultProps: { radius: "sm", variant: "default" },
      classNames: { root: "ds-badge" },
    },
    Modal: {
      classNames: {
        content: "ds-modal",
        title: "ds-modal-title",
        header: "ds-modal-header",
      },
    },
    Switch: {
      classNames: {
        track: "ds-switch-track",
        thumb: "ds-switch-thumb",
        label: "ds-label",
      },
    },
    Checkbox: { classNames: { input: "ds-check", label: "ds-label" } },
    Tabs: { classNames: { list: "ds-tabs-list", tab: "ds-tab" } },
    SegmentedControl: {
      classNames: {
        root: "ds-seg",
        indicator: "ds-seg-ind",
        label: "ds-seg-label",
      },
    },
    Notification: { classNames: { root: "ds-paper ds-note" } },
    Anchor: { classNames: { root: "ds-anchor" } },
    Title: { classNames: { root: "ds-title" } },
  },
});

// 地・文字・線の色を Mantine の CSS 変数に流し込む。ダークは作らないので light だけ
export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {},
  light: {
    "--mantine-color-body": "var(--paper)",
    "--mantine-color-text": "var(--ink)",
    "--mantine-color-dimmed": "var(--ink-muted)",
    "--mantine-color-default": "var(--paper-raised)",
    "--mantine-color-default-hover": "var(--paper-sunken)",
    "--mantine-color-default-color": "var(--ink)",
    "--mantine-color-default-border": "var(--ink)",
    "--mantine-color-error": "var(--danger)",
    "--mantine-color-placeholder": "var(--ink-muted)",
    "--mantine-color-anchor": "var(--ink)",
  },
  dark: {},
});
