"use client";

import {
  Button,
  Group,
  NumberInput,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  Title,
} from "@mantine/core";
import { type ComponentProps, type CSSProperties, useState } from "react";
import { BoardGrid } from "../../../boards/board-grid";
import type { TerritoryMark, Tile } from "../../../boards/board-layout";
import { STANDEES, TILE_SPOTS } from "../../../boards/board-layout";
import { participantColor } from "../../../boards/board-paint";
import { LINK } from "../../../boards/board-view";
import styles from "../motions.module.css";

// 拠点・火の土地・水の土地が横に並ぶ盤面（どの場面もこの 3 マスに置く）
const TILES: Tile[] = [
  { x: 0, y: 0, __typename: "BaseTile" },
  { x: 1, y: 0, __typename: "LandTile", element: "FIRE" },
  { x: 2, y: 0, __typename: "LandTile", element: "WATER" },
];

const territory = (x: number, owner: number): TerritoryMark => ({
  x,
  y: 0,
  number: x,
  toll: 60,
  creature: "見本",
  attack: 30,
  hitPoints: 40,
  color: participantColor(owner),
});

const pieces = (x: number, seats: number[]) =>
  seats.map((seat) => ({
    x,
    y: 0,
    label: String(seat + 1),
    color: participantColor(seat),
  }));

type Situation = {
  title: string;
  note: string;
  board: Pick<
    ComponentProps<typeof BoardGrid>,
    "pieces" | "territories" | "tileEffect"
  >;
};

const SITUATIONS: Situation[] = [
  {
    title: "空き地",
    note: "何も立っていない。印だけがある",
    board: {},
  },
  {
    title: "空き地にコマ",
    note: "火の土地に 1 体、水の土地に 2 体。同じマスのコマは、コマの線に横に詰めて並ぶ",
    board: { pieces: [...pieces(1, [0]), ...pieces(2, [0 + 1, 2])] },
  },
  {
    title: "拠点にコマ 4 体",
    note: "始まり・枯渇で戻るとき",
    board: { pieces: pieces(0, [0, 1, 2, 3]) },
  },
  {
    title: "領地",
    note: "クリーチャーが 1 体のときはマスの中央、通行料の札は手前の角",
    board: { territories: [territory(1, 1), territory(2, 2)] },
  },
  {
    title: "領地にコマ",
    note: "火の領地に 1 体、水の領地に 4 体（クリーチャーとコマが同じマスに立つ）",
    board: {
      territories: [territory(1, 1), territory(2, 2)],
      pieces: [...pieces(1, [0]), ...pieces(2, [0, 1, 2, 3])],
    },
  },
  {
    title: "戦闘（手札から侵略）",
    note: "席 1 が火の領地（席 2）に止まって侵略した。侵略の間は、守るクリーチャーと攻めるクリーチャーがマスの上で左右に対峙する",
    board: {
      territories: [territory(1, 1)],
      pieces: pieces(1, [0]),
      tileEffect: {
        x: 1,
        y: 0,
        key: "approach",
        kind: "approach",
        stage: "perch",
        color: participantColor(0),
      },
    },
  },
  {
    title: "戦闘（手札から侵略・ほかのコマもいる）",
    note: "同じマスにほかの人のコマがいるとき",
    board: {
      territories: [territory(1, 1)],
      pieces: pieces(1, [0, 2, 3]),
      tileEffect: {
        x: 1,
        y: 0,
        key: "approach",
        kind: "approach",
        stage: "perch",
        color: participantColor(0),
      },
    },
  },
];

// 見比べる案。決まった値は TILE_SPOTS に写し、ここには今の定義だけを残す（2026-11-29 に、1 体は中央・戦闘は対峙に決めた）
const PLANS: Record<
  string,
  Partial<Record<keyof typeof TILE_SPOTS, { top: number; left: number }>>
> = {
  今の定義: {},
};

type Spots = Record<keyof typeof TILE_SPOTS, { top: number; left: number }>;
const SPOT_NAMES = Object.keys(TILE_SPOTS) as (keyof typeof TILE_SPOTS)[];

const planValues = (plan: string): Spots =>
  Object.fromEntries(
    SPOT_NAMES.map((spot) => [spot, PLANS[plan]?.[spot] ?? TILE_SPOTS[spot]]),
  ) as Spots;

const spotsStyle = (values: Spots) =>
  Object.fromEntries(
    SPOT_NAMES.flatMap((spot) => [
      [`--spot-${spot}-top`, `${values[spot].top}%`],
      [`--spot-${spot}-left`, `${values[spot].left}%`],
    ]),
  ) as CSSProperties;

const SPOT_LABELS: Record<keyof typeof TILE_SPOTS, string> = {
  creature: "クリーチャー",
  defender: "守るクリーチャー（戦闘）",
  approach: "攻めるクリーチャー（戦闘）",
  piece: "今の番の人のコマ",
  others: "ほかの人のコマ",
  toll: "通行料の札",
};

export function SpotsView() {
  // 今の番の人（席の番号）。ボタンで次の人へ回し、コマが立ち位置の間を動くのを見る
  const [turn, setTurn] = useState(0);
  const [showsMarks, setShowsMarks] = useState(true);
  const [plan, setPlan] = useState("今の定義");
  // 案を選ぶとその値が入り、数を変えるとその場で盤面に効く（決まった値を TILE_SPOTS に写す）
  const [values, setValues] = useState(planValues("今の定義"));
  // 大きさ（倍率）。クリーチャーとコマは別に決める。盤面は枠に合わせて収めるので、マスを大きくするのは、立ち絵をその分だけ
  // 縮めるのと同じ見え方になる（マスと立ち絵の比だけが効く）
  const [sizes, setSizes] = useState({
    tile: 1,
    creature: STANDEES.creature.scale,
    piece: STANDEES.piece.scale,
  });
  const [gap, setGap] = useState(LINK);
  const sizeStyle = {
    "--tile-gap": `${gap}px`,
    "--creature-scale": sizes.creature / sizes.tile,
    "--piece-scale": sizes.piece / sizes.tile,
  } as CSSProperties;
  return (
    <Stack>
      <Text size="sm">
        立ち位置は app/boards/board-layout.ts の
        TILE_SPOTS（マスを回す前の正方形の上での割合。上から・左から。回した後の見た目では、上
        + 左 が大きいほど手前、左 − 上
        が大きいほど右）。演出はマスの中心ではなく、立ち位置に立っている要素か印の位置を的にする。
        案を選ぶか数を変えると、その場で下の盤面に効く。欄は奥行（0
        が奥の角・200 が手前の角）と左右（−100 が左の角・100
        が右の角）で、上・左に直して効かせる。
      </Text>
      {Object.keys(PLANS).length > 1 && (
        <SegmentedControl
          data={Object.keys(PLANS)}
          value={plan}
          onChange={(next) => {
            setPlan(next);
            setValues(planValues(next));
          }}
        />
      )}
      <Group>
        <Button
          size="xs"
          onClick={() => setTurn((current) => (current + 1) % 4)}
        >
          番を次の人へ（今は席 {turn + 1}）
        </Button>
      </Group>
      <Switch
        label="立ち位置の印を点で出す"
        checked={showsMarks}
        onChange={(event) => setShowsMarks(event.currentTarget.checked)}
      />
      <Group gap="lg">
        {(
          [
            ["tile", "マスの大きさ"],
            ["creature", "クリーチャーの大きさ"],
            ["piece", "コマの大きさ"],
          ] as const
        ).map(([key, label]) => (
          <Group key={key} gap={4}>
            <Text size="sm">{label}</Text>
            <NumberInput
              size="xs"
              w={96}
              aria-label={label}
              suffix=" 倍"
              step={0.1}
              min={0.3}
              max={3}
              decimalScale={2}
              value={sizes[key]}
              onChange={(value) =>
                setSizes((current) => ({
                  ...current,
                  [key]: Number(value) || 1,
                }))
              }
            />
          </Group>
        ))}
        <Group gap={4}>
          <Text size="sm">マスの間隔</Text>
          <NumberInput
            size="xs"
            w={96}
            aria-label="マスの間隔"
            suffix=" px"
            min={0}
            max={120}
            value={gap}
            onChange={(value) => setGap(Number(value) || 0)}
          />
        </Group>
        <Text size="xs" c="dimmed">
          今の大きさは、マス 72px 角（回した後のひし形は幅 約 102px・高さ 約
          51px）、マスの間隔 40px、クリーチャー 24×34px の 1.5 倍、コマ 22×34px
          の 1.2 倍
        </Text>
      </Group>
      <div className={styles.spotLegend}>
        {SPOT_NAMES.map((spot) => (
          <Group key={spot} gap={4} data-spot-legend={spot}>
            <Text size="sm">{SPOT_LABELS[spot]}</Text>
            {(["depth", "side"] as const).map((axis) => {
              // 奥行は 0（奥の角）〜 200（手前の角）、左右は −100（左の角）〜 100（右の角）。値は上・左で持つ
              const { top, left } = values[spot];
              const value = axis === "depth" ? top + left : left - top;
              return (
                <Group key={axis} gap={2}>
                  <Text size="xs">{axis === "depth" ? "奥行" : "左右"}</Text>
                  <NumberInput
                    size="xs"
                    w={72}
                    aria-label={`${SPOT_LABELS[spot]}の${axis === "depth" ? "奥行" : "左右"}`}
                    value={value}
                    onChange={(input) => {
                      const next = Number(input) || 0;
                      const depth = axis === "depth" ? next : top + left;
                      const side = axis === "side" ? next : left - top;
                      setValues((current) => ({
                        ...current,
                        [spot]: {
                          top: (depth - side) / 2,
                          left: (depth + side) / 2,
                        },
                      }));
                    }}
                  />
                </Group>
              );
            })}
          </Group>
        ))}
      </div>
      <SimpleGrid
        cols={{ base: 1, md: 2 }}
        className={showsMarks ? styles.showSpots : undefined}
        style={spotsStyle(values)}
      >
        {SITUATIONS.map(({ board, ...situation }) => ({
          ...situation,
          board: {
            ...board,
            pieces: board.pieces?.map((piece) => ({
              ...piece,
              current: Number(piece.label) - 1 === turn,
            })),
          },
        })).map((situation) => (
          <Stack key={situation.title} gap="xs">
            <Title order={3} size="h5">
              {situation.title}
            </Title>
            <Text size="sm">{situation.note}</Text>
            <div className={styles.spotBoard} style={sizeStyle}>
              <BoardGrid
                width={3}
                height={1}
                tiles={TILES}
                pairs={[]}
                legend="toggle"
                fill
                {...situation.board}
              />
            </div>
          </Stack>
        ))}
      </SimpleGrid>
    </Stack>
  );
}
