"use client";

import { Group, NumberInput, Stack, Text, Title } from "@mantine/core";
import { type CSSProperties, useState } from "react";
import { participantColor } from "../../../boards/board-paint";
import { HandCards } from "../../../cards/card";
import { cardFace } from "../../../cards/card-face";
import { GAUGE_SCALE } from "../../../matches/[id]/battle-stage";
import {
  type BattleCards,
  BattleStageView,
} from "../../../matches/[id]/battle-stage-view";
import type {
  BattleScene,
  FrameBattle,
  FrameCard,
} from "../../../matches/[id]/match-frame";
import { frameCardInput } from "../../../matches/[id]/match-screen";
import styles from "../motions.module.css";

export type BattleScenePart = {
  title: string;
  revision: number;
  battle: FrameBattle;
  scene: BattleScene;
  cards: BattleCards;
  prelude: "merge" | "close" | null;
  striker: "ATTACKER" | "DEFENDER" | null;
  revealingDefender: boolean;
  // 見せる場面（戦闘の画面の data-mode と同じ）
  mode: SceneMode;
  // 戦う 2 人の名札の写し（席・名前・総魔力）と、アイテムを選ぶ人の手札（選ぶ場面だけ）
  plates: { seat: number; name: string; totalMagic: number }[];
  hand: FrameCard[];
};

type SceneMode = "choose" | "items" | "merge" | "strike";
const MODES: { key: SceneMode; label: string }[] = [
  { key: "choose", label: "選ぶ" },
  { key: "items", label: "アイテム" },
  { key: "merge", label: "片付け" },
  { key: "strike", label: "攻撃" },
];
// 奥行き（px。正は手前・負は奥）を場面ごとに決めるもの。名札と手札は戦闘の画面の外にあるので、見本の中の写しに当てる
const DEPTH_OBJECTS = [
  { key: "plate", label: "プレイヤーの名札" },
  { key: "panel", label: "クリーチャーの値の欄" },
  { key: "hand", label: "手札" },
  { key: "card", label: "クリーチャーのカード" },
  { key: "item", label: "アイテムのカード" },
] as const;
type DepthObject = (typeof DEPTH_OBJECTS)[number]["key"];

// 調整できる値（battle-stage.module.css の CSS の変数。既定は戦闘の画面と同じ）
const KNOBS = [
  { key: "--tilt", label: "カードの傾き", unit: "deg", value: 32 },
  { key: "--strike-tilt", label: "攻撃の場面の傾き", unit: "deg", value: 18 },
  { key: "--depth-front", label: "手前の深さ", unit: "px", value: 70 },
  { key: "--depth-back", label: "奥の深さ", unit: "px", value: -90 },
  {
    key: "--card-choose",
    label: "選ぶ場面のカードの幅",
    unit: "px",
    value: 184,
  },
  {
    key: "--card-items",
    label: "アイテムの場面のカードの幅",
    unit: "px",
    value: 224,
  },
  {
    key: "--card-strike",
    label: "攻撃の場面のカードの幅",
    unit: "px",
    value: 256,
  },
  {
    key: "--item-ratio",
    label: "アイテムのカードの大きさ（倍）",
    unit: "",
    value: 0.8,
  },
  { key: "--panel-width", label: "値の欄の幅", unit: "px", value: 380 },
  { key: "--camera-shift", label: "カメラの寄り", unit: "%", value: 5 },
  {
    key: "--gap-center",
    label: "左右と真ん中（VS）の間",
    unit: "px",
    value: 12,
  },
  { key: "--gap-scene", label: "場面の札とカードの間", unit: "px", value: 12 },
  {
    key: "--gap-item",
    label: "アイテムとクリーチャーの間",
    unit: "px",
    value: 12,
  },
  { key: "--gap-panel", label: "カードと値の欄の間", unit: "px", value: 22 },
  { key: "--number-width", label: "数の列の幅", unit: "px", value: 64 },
  { key: "--gap-number", label: "数と棒の間", unit: "px", value: 8 },
  { key: "--panel-padding", label: "値の欄の左右の余白", unit: "px", value: 8 },
] as const;

export function BattleScenesView({
  scenario,
  scenes,
}: {
  scenario: string;
  scenes: BattleScenePart[];
}) {
  const [values, setValues] = useState<Record<string, number>>(
    Object.fromEntries(KNOBS.map((knob) => [knob.key, knob.value])),
  );
  const [gaugeMax, setGaugeMax] = useState(GAUGE_SCALE);
  const [depths, setDepths] = useState<Record<string, number>>({});
  // 既定は戦闘の画面の CSS の既定と同じ（アイテムのカードだけ少し奥）
  const depthOf = (object: DepthObject, mode: SceneMode) =>
    depths[`${object}-${mode}`] ?? (object === "item" ? -40 : 0);
  const depthVars = Object.fromEntries(
    (["card", "item", "panel"] as const).flatMap((object) =>
      MODES.map(({ key }) => [
        `--z-${object}-${key}`,
        `${depthOf(object, key)}px`,
      ]),
    ),
  );
  const vars = Object.fromEntries(
    KNOBS.map((knob) => [knob.key, `${values[knob.key]}${knob.unit}`]),
  ) as CSSProperties;
  return (
    <Stack>
      <Text size="sm">
        {scenario}
        を場面ごとに止めて並べる。数を変えると全部の場面にその場で効く（決まった値は戦闘の画面の定義に写す）。動きは戦闘の流れの見本で見る。
      </Text>
      <Group gap="md">
        {KNOBS.map((knob) => (
          <NumberInput
            key={knob.key}
            size="xs"
            w={150}
            label={`${knob.label}${knob.unit && `（${knob.unit}）`}`}
            step={knob.unit === "" ? 0.05 : 1}
            decimalScale={knob.unit === "" ? 2 : 0}
            value={values[knob.key]}
            onChange={(value) =>
              setValues((current) => ({
                ...current,
                [knob.key]: Number(value) || 0,
              }))
            }
          />
        ))}
        <NumberInput
          size="xs"
          w={150}
          label="棒の尺度の上限"
          step={10}
          value={gaugeMax}
          onChange={(value) => setGaugeMax(Number(value) || GAUGE_SCALE)}
        />
      </Group>
      <Text size="sm" fw={700}>
        奥行き（px。正は手前・負は奥。場面ごと）
      </Text>
      <table className={styles.depthTable}>
        <thead>
          <tr>
            <th />
            {MODES.map((mode) => (
              <th key={mode.key}>{mode.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {DEPTH_OBJECTS.map((object) => (
            <tr key={object.key}>
              <th>{object.label}</th>
              {MODES.map((mode) => (
                <td key={mode.key}>
                  <NumberInput
                    size="xs"
                    w={90}
                    step={10}
                    aria-label={`${object.label}・${mode.label}の奥行き`}
                    value={depthOf(object.key, mode.key)}
                    onChange={(value) =>
                      setDepths((current) => ({
                        ...current,
                        [`${object.key}-${mode.key}`]: Number(value) || 0,
                      }))
                    }
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {scenes.map((part) => (
        <Stack key={`${part.title}-${part.revision}`} gap={4}>
          <Title order={3} size="h5">
            {part.title}（版 {part.revision}）
          </Title>
          <div
            className={styles.battleScene}
            style={{ ...vars, ...depthVars } as CSSProperties}
          >
            {part.plates.map((plate, index) => (
              // 名札の写し（対戦の画面では上の左右に出る）
              <div
                key={plate.seat}
                className={styles.scenePlate}
                data-side={index === 0 ? "attacker" : "defender"}
                style={{
                  translate: `0 0 ${depthOf("plate", part.mode)}px`,
                  borderColor: participantColor(plate.seat),
                }}
              >
                <strong>{plate.name}</strong> 総 {plate.totalMagic}
              </div>
            ))}
            {part.hand.length > 0 && (
              // アイテムを選ぶ人の手札の写し（対戦の画面では下の中央に出る）
              <div
                className={styles.sceneHand}
                style={{ translate: `-50% 0 ${depthOf("hand", part.mode)}px` }}
              >
                <HandCards
                  label="手札"
                  cards={part.hand.map((card, index) => ({
                    key: `${index}`,
                    face: cardFace(frameCardInput(card)),
                  }))}
                />
              </div>
            )}
            <BattleStageView
              battle={part.battle}
              scene={part.scene}
              cards={part.cards}
              revealMs={0}
              mergeMs={600}
              animate={false}
              revealingDefender={part.revealingDefender}
              prelude={part.prelude}
              striker={part.striker}
              gaugeMax={gaugeMax}
            />
          </div>
        </Stack>
      ))}
    </Stack>
  );
}
