import type { EffectKind } from "@/graphql/graphql";
import type { PlayEvent } from "../../matches/[id]/match-frame";
import type { LoadedMatch } from "../../matches/[id]/match-screen-data";
import {
  EFFECT_ROWS,
  SPELL_EFFECT_ROWS,
} from "../../matches/[id]/motion-catalog";
import grid from "./recordings/grid.json";
import long from "./recordings/long.json";
import player from "./recordings/player.json";
import player2 from "./recordings/player2.json";
import scroll from "./recordings/scroll.json";
import scroll2 from "./recordings/scroll2.json";
import tutorial from "./recordings/tutorial.json";

// 演出の見本（プロトタイプ。game#152）。開発の環境の全員 NPC の対戦を丸ごと写した記録（対戦の match と、版 1 からのすべての
// イベント。scripts で写した。手で書いていない）から、イベントの種類ごとに、最初に出た所を自動で切り出す。core に見本の対戦を
// 作る API（操作の並びを渡すとイベントを返す）ができたら、それに置き換える
export type Recording = {
  name: string;
  match: LoadedMatch;
  events: PlayEvent[];
  // スペルのカードの ID → 効果の型（SpellEffect の __typename）。スペルを使ったイベントのカードは効果を持たないので、同じ記録の
  // 手札・引いたカードに載ったスペルのカードから引く（効果で確かめないと、別のスペルの後に続いたイベントを見本に取り違える）
  spellEffects: Map<string, string>;
};

function recording(
  name: string,
  data: { match: unknown; events: unknown[] },
): Recording {
  const spellEffects = new Map<string, string>();
  const walk = (value: unknown) => {
    if (Array.isArray(value)) {
      for (const item of value) walk(item);
      return;
    }
    if (!value || typeof value !== "object") return;
    const card = value as {
      __typename?: string;
      id?: string;
      effect?: { __typename?: string } | null;
    };
    if (
      card.__typename === "SpellCardInfo" &&
      card.id &&
      card.effect?.__typename
    ) {
      spellEffects.set(card.id, card.effect.__typename);
    }
    for (const item of Object.values(value)) walk(item);
  };
  walk(data);
  return {
    name,
    match: data.match as LoadedMatch,
    events: data.events as PlayEvent[],
    spellEffects,
  };
}

// 記録ごとの盤面・ルール（写した道具の値）。前の記録に無い種類を拾うために足す
// - tutorial: チュートリアル・全員 NPC の 4 席・開始時の魔力 300・目標の魔力 2000・ラウンドの上限 12
// - grid: 格子の盤・全員 NPC の 4 席・開始時の魔力 200・目標の魔力 3000・ラウンドの上限 16
// - player: チュートリアル・見本のプレイヤー（水・風属性デッキ。自動で遊ぶ）と NPC 2 席・開始時の魔力 600・ラウンドの上限 14。
//   自分のアイテムの選び・戦利品・枯渇・属性変更・ボードでの破壊を拾う（自分の選びは本人にしか中身が届かないので、プレイヤーの席から見る）
// - long: チュートリアル・全員 NPC の 2 席・ラウンドの上限 40。山札を引き切って捨て札を混ぜるのを拾う
// - player2: チュートリアル・見本のプレイヤー（火・地属性デッキ。援護に出すクリーチャーを先に選ぶ）と NPC。援護に出す選び
//   （MatchCreatureAsItemChosenEvent）を拾う
// - scroll: チュートリアル・見本のプレイヤー（火・地属性デッキ）と NPC 2 席・開始時の魔力 600・ラウンドの上限 20。巻物が配られる
//   まで部屋を作り直し、侵略を優先して巻物を出した。アイテムの AT の上書き（ATTACK_OVERRIDE）を拾う
// - scroll2: 格子の盤・見本のプレイヤー（火・地属性デッキ）と NPC 2 席。分かれ道で、守るクリーチャーの属性が土地と合う相手の
//   領地に止まり、巻物を出して攻めた。相手の地形効果を無効にする（NULLIFY_OPPONENT_TERRAIN_EFFECT）を拾う（守る側が地形効果を受けるときだけ発動する）
export const RECORDINGS: Recording[] = [
  recording("tutorial", tutorial),
  recording("grid", grid),
  recording("player", player),
  recording("player2", player2),
  recording("scroll", scroll),
  recording("scroll2", scroll2),
  recording("long", long),
];

export type Scenario = {
  event: string;
  recording: Recording;
  // 画面を開く版（見たいイベントの 1 つ前。この版の状態で開き、落ち着かせてから見たいイベントだけを当てる。前置きのイベントを
  // 演出を省いて当てる形は、省いたイベントの演出が後から動いて見たいイベントと重なったのでやめた。game#152）
  from: number;
  // 見たいイベントの版（ここからふだんの速さで見せる）
  target: number;
};

// そのイベントの種類が最初に出た所を見本にする（どの記録にも無ければ null）。見せるのはそのイベント 1 つだけ（演出はイベント
// ごとに付くので、続きはそのイベントの見本で見る。2026-11-28 オーナー）
export function scenarioFor(event: string): Scenario | null {
  for (const item of RECORDINGS) {
    const index = item.events.findIndex(
      (candidate) => candidate.__typename === event,
    );
    if (index < 0) continue;
    const target = item.events[index]?.revision ?? 0;
    return {
      event,
      recording: item,
      from: Math.max(0, target - 1),
      target,
    };
  }
  return null;
}

// イベントが持つ効果の種類（戦闘・破壊の効果の発動は activatedEffect.kind、続くスペルの効果は effect.effect.__typename、
// スペルを使ったイベントはカードの効果の型）。
// 持たないイベントは null
function effectOf(event: PlayEvent, item: Recording): string | null {
  const shape = event as unknown as {
    activatedEffect?: { kind?: string } | null;
    effect?: { effect?: { __typename?: string } | null } | null;
    card?: { __typename?: string; id?: string } | null;
  };
  const spell =
    event.__typename === "MatchSpellUsedEvent" && shape.card?.id
      ? (item.spellEffects.get(shape.card.id) ?? null)
      : null;
  return (
    shape.activatedEffect?.kind ?? shape.effect?.effect?.__typename ?? spell
  );
}

// 発動のイベントの並びが続けて出るとみなす間（並びの次のイベントまで、この数より離れていない）
const CHAIN_GAP = 3;

// 効果の行の、発動のイベントの並びごとの見本。記録の中で、並びが続けて（CHAIN_GAP 以内に）出ていて、効果の種類が分かる
// イベントはその効果のものになっている、最初の所を探す（見つからない所は null）
export function effectScenarios(
  chain: string[],
  effect: string,
): (Scenario | null)[] {
  // 並びがそろわなくても、先頭から一番長く続いた所までは見本にする（記録で、並びの後ろのイベントだけ起きていないことがあるため）
  let best: { item: Recording; found: number[] } | null = null;
  for (const item of RECORDINGS) {
    const { events } = item;
    for (let start = 0; start < events.length; start++) {
      const found: number[] = [];
      let at = start;
      for (const [index, type] of chain.entries()) {
        const from = index === 0 ? at : at + 1;
        const limit = index === 0 ? at + 1 : at + 1 + CHAIN_GAP;
        let next = -1;
        for (let i = from; i < Math.min(limit, events.length); i++) {
          const candidate = events[i];
          if (candidate?.__typename !== type) continue;
          const kind = effectOf(candidate, item);
          if (kind !== null && kind !== effect) continue;
          next = i;
          break;
        }
        if (next < 0) break;
        found.push(next);
        at = next;
      }
      if (found.length > (best?.found.length ?? 0)) {
        best = { item, found };
      }
      if (found.length === chain.length) break;
    }
    if (best && best.found.length === chain.length) break;
  }
  return chain.map((_, index) => {
    const position = best?.found[index];
    if (!best || position === undefined) return null;
    const target = best.item.events[position]?.revision ?? 0;
    return {
      event: best.item.events[position]?.__typename ?? "",
      recording: best.item,
      from: Math.max(0, target - 1),
      target,
    };
  });
}

// 効果の行の、発動のイベントの並び（効果の種類は EffectKind かスペルの効果の型。EffectKind はカードの種類で行が分かれる）
export function effectChain(effect: string, card: string): string[] {
  if (effect in EFFECT_ROWS) {
    return (
      EFFECT_ROWS[effect as EffectKind].find((row) => row.card === card)
        ?.events ?? []
    );
  }
  return SPELL_EFFECT_ROWS[effect] ?? [];
}

// 効果の種類ごとの見本の、そのイベントの所（効果の発動のイベントの並びの中で、そのイベントの位置）
export function effectScenarioFor(
  event: string,
  effect: string,
  card: string,
): Scenario | null {
  const chain = effectChain(effect, card);
  const index = chain.indexOf(event);
  return index < 0 ? null : (effectScenarios(chain, effect)[index] ?? null);
}

// 戦闘の流れの見本（侵略した出来事から侵略の結果まで。2026-11-29 オーナー「一連の流れを motions に実装して認識合わせを」）。
// 記録の中の侵略ごとに 1 つ。演出が多くそろった戦闘（お互いの攻撃・両側の効果の発動・効果の種類・アイテム）を先に並べる
// （2026-11-30 オーナー「攻める側・守る側のすべての演出を含めて」）
export type BattleScenario = Scenario & { label: string; score: number };

export function battleScenarios(): BattleScenario[] {
  const found: BattleScenario[] = [];
  for (const item of RECORDINGS) {
    const { events } = item;
    for (const [index, event] of events.entries()) {
      if (
        event.__typename !== "MatchTerritoryInvadedEvent" &&
        event.__typename !== "MatchTerritoryInvadedByMoveEvent"
      ) {
        continue;
      }
      const result = events
        .slice(index + 1)
        .find(
          (candidate) =>
            candidate.__typename === "MatchInvasionSucceededEvent" ||
            candidate.__typename === "MatchInvasionFailedEvent",
        );
      const started = events
        .slice(index + 1)
        .find(
          (candidate) => candidate.__typename === "MatchBattleStartedEvent",
        );
      if (!result || !started) continue;
      const attackerItem = started.attackerItem?.name ?? "なし";
      const defenderItem = started.defenderItem?.name ?? "なし";
      const battle = events.slice(
        events.indexOf(started),
        events.indexOf(result) + 1,
      );
      const strikes = battle.filter(
        (candidate) => candidate.__typename === "MatchCreatureStruckEvent",
      ).length;
      const activated = battle.filter((candidate) =>
        candidate.__typename.endsWith("EffectActivatedEvent"),
      );
      const sides = new Set(activated.map((candidate) => candidate.side));
      const kinds = new Set(activated.map((candidate) => candidate.__typename));
      found.push({
        event: "戦闘の流れ",
        recording: item,
        from: event.revision - 1,
        target: result.revision,
        label: `${item.name} 版 ${event.revision}〜${result.revision}（攻める側 ${attackerItem}・守る側 ${defenderItem}・攻撃 ${strikes} 回・効果 ${activated.length}・${result.__typename === "MatchInvasionSucceededEvent" ? "成功" : "失敗"}）`,
        score:
          (strikes >= 2 ? 100 : 0) +
          (sides.has("ATTACKER") && sides.has("DEFENDER") ? 50 : 0) +
          kinds.size * 10 +
          (started.attackerItem ? 5 : 0) +
          (started.defenderItem ? 5 : 0),
      });
    }
  }
  return found.sort((a, b) => b.score - a.score);
}
