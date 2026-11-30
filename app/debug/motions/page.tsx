import {
  Anchor,
  Button,
  Stack,
  Table,
  TableScrollContainer,
  TableTbody,
  TableTd,
  TableTh,
  TableThead,
  TableTr,
  Text,
} from "@mantine/core";
import type { EffectKind } from "@/graphql/graphql";
import { matchDebugScreenEnabled } from "@/lib/match-debug";
import tableStyles from "../../matches/[id]/debug/debug-table.module.css";
import {
  CARD_KIND_LABELS,
  type CardKind,
  type EffectEntry,
  type EventMotion,
  effectChildren,
  effectsWithoutEvents,
  type MotionPart,
  motionCatalog,
  SCENE_LABELS,
  type Scene,
} from "../../matches/[id]/motion-catalog";
import { EFFECT_LABELS } from "../../messages";
import { ErrorText, PageShell, SectionTitle, TextLink } from "../../ui";
import styles from "./motions.module.css";
import { effectScenarioFor, scenarioFor } from "./scenarios";

// イベント・動き・当てる前・場面によって・当てた後・ほかの動き・値の変化で動くもの・見本
const COLUMN_WIDTHS = ["20%", "7%", "9%", "10%", "10%", "13%", "15%", "16%"];

const CARD_KINDS: CardKind[] = ["creature", "item", "spell", "none"];
const SCENES: Scene[] = ["battle", "board"];

const KIND_LABELS: Record<EventMotion["kind"], string> = {
  moving: "動く",
  still: "待つだけ",
  none: "描かない",
};
const KIND_COLORS: Record<EventMotion["kind"], string> = {
  moving: "green.8",
  still: "red.8",
  none: "dimmed",
};

function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(ms % 100 === 0 ? 1 : 2)} 秒`;
}

// 段を 1 つずつ改行して並べる（「→」で 1 行につなぐと、長い段の並びで列が広がり、表の右端が枠からはみ出した）
function Parts({ parts }: { parts: MotionPart[] }) {
  if (parts.length === 0) return <>—</>;
  return (
    <>
      {parts.map((part, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: 同じ名前の段が並ぶことがあるため、並びの順で区別する
        <div key={index} style={{ whiteSpace: "nowrap" }}>
          {part.name} {seconds(part.ms)}
        </div>
      ))}
    </>
  );
}

// 見本を別のタブで再生するリンク。押せることが分かるよう、小さなボタンの見た目にする（2026-11-28 オーナー）
function PlayLink({
  href,
  label = "再生する",
}: {
  href: string;
  label?: string;
}) {
  return (
    <Button
      component="a"
      href={href}
      target="_blank"
      rel="noreferrer"
      size="compact-xs"
      variant="default"
      leftSection="▶"
      style={{ marginBlock: 2 }}
    >
      {label}
    </Button>
  );
}

function rowId(event: string): string {
  return `motion-${event}`;
}

function effectName(effect: string): string {
  const label = EFFECT_LABELS[effect as EffectKind];
  return label ? `${label}（${effect}）` : effect;
}

// イベントの行の見本（別のタブで、対戦の画面の部品のまま再生する。game#152）。効果の子の行があるイベントは、見本を子の行にだけ
// 置く（同じイベントの見本を 2 か所に持たない。2026-11-28 オーナー）
function Sample({ motion }: { motion: EventMotion }) {
  if (!motion.skip && effectChildren(motion.event).length > 0) return null;
  return scenarioFor(motion.event) ? (
    <PlayLink
      href={`/debug/motions/${motion.event}${motion.skip ? `?skip=${motion.skip}` : motion.until ? `?until=${motion.until}` : ""}`}
    />
  ) : (
    <>—</>
  );
}

// イベントの名前を、そのイベントの行へのリンクで「→」でつなぐ
function EventLinks({ events }: { events: string[] }) {
  return (
    <>
      {events.map((link, index) => (
        <span key={link}>
          {index > 0 && " → "}
          <Anchor href={`#${rowId(link)}`} inherit>
            {link}
          </Anchor>
        </span>
      ))}
    </>
  );
}

// 効果の子の行。効果の名前と、並びのほかのイベント（行へのリンク）を左の 7 列にまとめ、見本の列に再生を置く
function EffectChildRow({
  event,
  entry,
}: {
  event: string;
  entry: EffectEntry;
}) {
  // 親の行のイベントは書かず、前と後に続くイベントだけを、その行へのリンクで書く（2026-11-28 オーナー）
  const at = entry.chain.indexOf(event);
  const before = entry.chain.slice(0, at);
  const after = entry.chain.slice(at + 1);
  const scenario = effectScenarioFor(event, entry.effect, entry.card);
  return (
    <TableTr data-effect={entry.effect} className={styles.child}>
      <TableTd colSpan={COLUMN_WIDTHS.length - 1} py={2} pl="xl">
        <Text size="xs">
          └ {effectName(entry.effect)}
          {before.length > 0 && (
            <>
              {"　"}
              <EventLinks events={before} />
              {" の後"}
            </>
          )}
          {after.length > 0 && (
            <>
              {"　→ "}
              <EventLinks events={after} />
            </>
          )}
        </Text>
      </TableTd>
      <TableTd py={2}>
        {scenario ? (
          <PlayLink
            href={`/debug/motions/${event}?effect=${entry.effect}&card=${entry.card}`}
          />
        ) : (
          <Text size="xs" c="dimmed">
            記録なし
          </Text>
        )}
      </TableTd>
    </TableTr>
  );
}

// 値のあるものだけを 1 行ずつ並べる（カメラ・寄ったマス・戦闘の欄。値の無い所が多いので 1 列にまとめた）
function Values({ values }: { values: (string | false | null)[] }) {
  const shown = values.filter((value): value is string => Boolean(value));
  if (shown.length === 0) return <>—</>;
  return (
    <>
      {shown.map((value) => (
        <div key={value}>{value}</div>
      ))}
    </>
  );
}

// 札（Badge）は高さが決まっていて中を切るので、日本語の書体の上下が切れた。色を付けた太字の文字にする
function MotionCell({ motion }: { motion: EventMotion }) {
  return (
    <Text
      size="sm"
      fw={700}
      c={KIND_COLORS[motion.kind]}
      style={{ whiteSpace: "nowrap" }}
    >
      {KIND_LABELS[motion.kind]}
    </Text>
  );
}

function EventsTable({ motions }: { motions: EventMotion[] }) {
  return (
    <TableScrollContainer minWidth={960}>
      <Table
        className={`${tableStyles.table} ${styles.table}`}
        withTableBorder
        withColumnBorders
        data-testid="motion-events"
        // 列の幅を決めて、短い値（段の 1 行・再生する）が途中で折れて縦に伸びないようにする（2026-11-28 オーナー）
        style={{ tableLayout: "fixed" }}
      >
        <colgroup>
          {COLUMN_WIDTHS.map((width, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: 列の並びは決まっている
            <col key={index} style={{ width }} />
          ))}
        </colgroup>
        <TableThead>
          <TableTr>
            <TableTh>イベント</TableTh>
            <TableTh>動き</TableTh>
            <TableTh>当てる前</TableTh>
            <TableTh>場面で足す段</TableTh>
            <TableTh>当てた後</TableTh>
            <TableTh>ほかの動き</TableTh>
            <TableTh>値の変化（手書き）</TableTh>
            <TableTh>見本</TableTh>
          </TableTr>
        </TableThead>
        <TableTbody>
          {motions.flatMap((motion) => [
            <TableTr
              key={`${motion.event}-${motion.skip}`}
              id={motion.skip ? undefined : rowId(motion.event)}
              data-event={motion.event}
            >
              <TableTd style={{ wordBreak: "break-all", minWidth: 160 }}>
                {motion.event}
              </TableTd>
              <TableTd>
                <MotionCell motion={motion} />
              </TableTd>
              <TableTd>
                <Parts parts={motion.before} />
              </TableTd>
              <TableTd>
                {motion.beforeInScene ? (
                  <Parts parts={motion.beforeInScene} />
                ) : (
                  "—"
                )}
              </TableTd>
              <TableTd>
                <Parts parts={motion.after} />
              </TableTd>
              <TableTd>
                <Values
                  values={[
                    motion.camera,
                    motion.tile && `tileEffectKind ${motion.tile}`,
                    motion.battle && "BATTLE_EVENTS",
                  ]}
                />
              </TableTd>
              <TableTd>{motion.frame ?? "—"}</TableTd>
              <TableTd>
                <Sample motion={motion} />
              </TableTd>
            </TableTr>,
            ...(motion.skip ? [] : effectChildren(motion.event)).map(
              (entry) => (
                <EffectChildRow
                  key={`${motion.event}-${entry.effect}-${entry.card}`}
                  event={motion.event}
                  entry={entry}
                />
              ),
            ),
          ])}
        </TableTbody>
      </Table>
    </TableScrollContainer>
  );
}

// 発動のイベントが無い効果（演出も無い）。表に置く行が無いので、カードの種類の最後に 1 行で出す
function EffectsWithoutEvents({ card }: { card: CardKind }) {
  const entries = effectsWithoutEvents(card);
  if (entries.length === 0) return null;
  return (
    <Text size="sm">
      演出の無い効果（発動のイベントが無い）:{" "}
      {entries.map((entry) => effectName(entry.effect)).join("・")}
    </Text>
  );
}

// 演出の一覧（デバッグ。game#152）。対戦のイベントごとに、対戦の画面の段の表（match-screen.ts）から、当てる前・当てた後の動きと
// カメラ・寄ったマスの動きを並べ、演出の無いイベント（待つだけ）を見つける。カードの種類 × 戦闘・ボードで分ける（2026-11-28 オーナー）。
// 開けるのはデバッグを有効にした環境だけ（lib/match-debug.ts）
export default function MotionsPage() {
  if (!matchDebugScreenEnabled()) {
    return (
      <PageShell
        title="演出の一覧（デバッグ）"
        links={<TextLink href="/">トップへ</TextLink>}
      >
        <ErrorText>このページは見つかりません</ErrorText>
      </PageShell>
    );
  }
  const catalog = motionCatalog();
  return (
    <PageShell
      title="演出の一覧（デバッグ）"
      links={<TextLink href="/rooms">部屋の一覧へ</TextLink>}
      size="xl"
    >
      <Text size="sm">
        対戦の画面の段の表から作り、値はコードの名前のまま出す（段の意味は
        match-screen.ts
        の段の表のコメント）。「動く」は当てる前・当てた後の動き・カメラ・寄ったマスの動き・戦闘の欄・値の変化で動くもののどれかがあるイベント、「待つだけ」は待ちはあるが
        画面に動くものが無いイベント、「描かない」は待ちも動きも無いイベント。長さはふつうの速さ（ほかの人の番の見え方。自分が振るサイコロは
        押した瞬間から回す）。「場面で足す段」は、ほかの人の番で振った直後・手札から選んだ場面で足される段。「値の変化（手書き）」は、画面の部品が値の変化を見て動かすもので、段の表に無いので手で書いている
      </Text>
      {CARD_KINDS.map((card) => (
        <Stack key={card} gap="sm" data-testid={`motion-card-${card}`}>
          <SectionTitle>{CARD_KIND_LABELS[card]}</SectionTitle>
          {SCENES.map((scene) => {
            const motions = catalog.filter(
              (motion) => motion.card === card && motion.scene === scene,
            );
            if (motions.length === 0) return null;
            // 話題（カードによらないボード）があれば、話題ごとの表に分ける
            const topics = [...new Set(motions.map((motion) => motion.topic))];
            return (
              <Stack key={scene} gap={4}>
                <Text fw={700}>{SCENE_LABELS[scene]}</Text>
                {topics.map((topic) => (
                  <Stack key={topic ?? "all"} gap={2}>
                    {topic && <Text size="sm">{topic}</Text>}
                    <EventsTable
                      motions={motions.filter(
                        (motion) => motion.topic === topic,
                      )}
                    />
                  </Stack>
                ))}
              </Stack>
            );
          })}
          <EffectsWithoutEvents card={card} />
        </Stack>
      ))}
    </PageShell>
  );
}
