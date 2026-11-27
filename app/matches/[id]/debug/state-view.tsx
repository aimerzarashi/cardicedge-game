// 今のデバッグの画面の、参加者の詳しい値・領地の欄。廃止する（game#153）までここに置く。デバッグのページ「状態」は、情報ごとに
// 折り畳む別の欄（state/state-sections.tsx）を使う
import Link from "next/link";
import { participantColor } from "../../../boards/board-paint";
import {
  effectsLabel,
  effectView,
  elementsLabel,
  ITEM_CATEGORY_LABELS,
  itemRestrictionsLabel,
  lastingSpellEffectLabel,
  MATCH_END_REASON_LABELS,
  MATCH_PHASE_LABELS,
  MATCH_PHASE_NOT_WAITING,
  MATCH_REVIEW_MESSAGES,
  placementRestrictionsLabel,
  RARITY_LABELS,
  SEAT_KIND_LABELS,
  spellEffectLabel,
} from "../../../messages";
import {
  currentTurnText,
  participantRows,
  reviewRows,
  roundText,
  winnerNames,
} from "../../match-view";
import { landLevelAt, type MatchFrame } from "./match-frame";

export const ROW_STYLE = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "0.25rem 1rem",
  margin: "0 0 0.5rem",
} as const;

export const LIST_STYLE = { margin: 0, padding: 0, listStyle: "none" } as const;

export const STATS_STYLE = {
  display: "flex",
  flexWrap: "wrap",
  gap: "0.25rem 1rem",
  margin: 0,
} as const;

export const PAIR_STYLE = { display: "flex", gap: "0.25rem" } as const;

export const HAND_STYLE = {
  display: "flex",
  flexWrap: "wrap",
  gap: "0.25rem 0.75rem",
  listStyle: "none",
  margin: 0,
  padding: 0,
} as const;

// 盤面の枠・コマの番号と同じ色の印（色の意味は隣の文字でもわかるので、読み上げない）
export function ParticipantColorMark({ seat }: { seat: number }) {
  return (
    <span
      aria-hidden
      style={{
        display: "inline-block",
        width: "0.8em",
        height: "0.8em",
        marginRight: "0.3em",
        border: "1px solid #10182b",
        background: participantColor(seat),
      }}
    />
  );
}

export function FrameView({
  frame,
  roundLimit,
}: {
  frame: MatchFrame;
  roundLimit: number;
}) {
  return (
    <div data-testid="match-frame" data-revision={frame.revision}>
      <div style={ROW_STYLE}>
        <span data-testid="match-round">
          {roundText(frame.round, roundLimit)}
        </span>
        <span>
          今の番:{" "}
          <span data-testid="match-current">
            {currentTurnText(frame.participants, frame.currentParticipant)}
          </span>
        </span>
        <span>
          段階:{" "}
          <span data-testid="match-phase">
            {frame.phase
              ? MATCH_PHASE_LABELS[frame.phase]
              : MATCH_PHASE_NOT_WAITING}
          </span>
        </span>
        <span>
          サイコロの目:{" "}
          <span data-testid="match-dice">
            {frame.dice === null
              ? "まだ振っていません"
              : frame.diceFaces.length > 1
                ? `${frame.diceFaces.join(" + ")} = ${frame.dice}`
                : frame.dice}
          </span>
        </span>
        <span>
          残りの歩数:{" "}
          <span data-testid="match-remaining-steps">
            {frame.remainingSteps}
          </span>
        </span>
      </div>

      {frame.outcome && (
        <div data-testid="match-outcome">
          <div style={ROW_STYLE}>
            <strong>対戦の結果</strong>
            <span>
              勝った人:{" "}
              <span data-testid="match-winners">
                {winnerNames(frame.participants, frame.outcome.winners)}
              </span>
            </span>
            <span>理由: {MATCH_END_REASON_LABELS[frame.outcome.reason]}</span>
            <span data-testid="match-rounds">
              {MATCH_REVIEW_MESSAGES.rounds(frame.round)}
            </span>
          </div>
          <ol data-testid="match-review" style={LIST_STYLE}>
            {reviewRows(frame.participants, frame.outcome.ranks).map((row) => (
              <li
                key={row.seat}
                data-testid="match-review-row"
                style={{ marginBottom: "0.5rem" }}
              >
                <span data-testid="review-rank">
                  {MATCH_REVIEW_MESSAGES.rank(row.rank)}
                </span>{" "}
                コマ {row.seat + 1}・{row.name}・総魔力 {row.totalMagic}
                {" ・ "}
                {!row.isPlayer ? (
                  MATCH_REVIEW_MESSAGES.rewardNone
                ) : row.rewardReceived ? (
                  <span data-testid="review-reward-cards">
                    {MATCH_REVIEW_MESSAGES.rewardCards(
                      row.rewardCards.join("、"),
                    )}
                  </span>
                ) : (
                  MATCH_REVIEW_MESSAGES.rewardPending
                )}
              </li>
            ))}
          </ol>
        </div>
      )}

      <h2>参加者</h2>
      <ul data-testid="match-participants" style={LIST_STYLE}>
        {participantRows(frame.participants, frame.currentParticipant).map(
          (row) => {
            const participant = frame.participants[row.seat];
            return (
              <li
                key={row.seat}
                data-testid="match-participant"
                style={{ marginBottom: "0.5rem" }}
              >
                <p style={{ margin: 0 }}>
                  <ParticipantColorMark seat={row.seat} />
                  コマ {row.piece}・{SEAT_KIND_LABELS[participant.kind]}・
                  {participant.avatar.name}
                  {row.isCurrent && (
                    <strong data-testid="match-current-mark">（今の番）</strong>
                  )}
                </p>
                <dl style={STATS_STYLE}>
                  <div style={PAIR_STYLE}>
                    <dt>魔力</dt>
                    <dd style={{ margin: 0 }} data-testid="participant-magic">
                      {participant.magic}
                    </dd>
                  </div>
                  <div style={PAIR_STYLE}>
                    <dt>総魔力</dt>
                    <dd
                      style={{ margin: 0 }}
                      data-testid="participant-total-magic"
                    >
                      {participant.totalMagic}
                    </dd>
                  </div>
                  <div style={PAIR_STYLE}>
                    <dt>位置</dt>
                    <dd
                      style={{ margin: 0 }}
                      data-testid="participant-position"
                    >
                      ({participant.position.x}, {participant.position.y})
                    </dd>
                  </div>
                  <div style={PAIR_STYLE}>
                    <dt>周回</dt>
                    <dd style={{ margin: 0 }} data-testid="participant-laps">
                      {participant.laps}
                    </dd>
                  </div>
                  <div style={PAIR_STYLE}>
                    <dt>通ったチェックポイント</dt>
                    <dd
                      style={{ margin: 0 }}
                      data-testid="participant-checkpoints"
                    >
                      {participant.passedCheckpoints.length}
                    </dd>
                  </div>
                  <div style={PAIR_STYLE}>
                    <dt>山札の残り</dt>
                    <dd
                      style={{ margin: 0 }}
                      data-testid="participant-draw-pile"
                    >
                      {participant.drawPileCount}
                    </dd>
                  </div>
                  <div style={PAIR_STYLE}>
                    <dt>続いているスペルの効果</dt>
                    <dd
                      style={{ margin: 0 }}
                      data-testid="participant-lasting-spell-effect"
                    >
                      {lastingSpellEffectLabel(participant.lastingSpellEffect)}
                    </dd>
                  </div>
                  <div style={PAIR_STYLE}>
                    <dt style={{ flexShrink: 0 }}>捨て札</dt>
                    <dd style={{ margin: 0 }}>
                      {/* 対戦が進むと長くなり、ほかの欄を押し下げるため、枚数だけを見せて折り畳む（2026-11-14 オーナー。game#98） */}
                      <details>
                        <summary>
                          <span data-testid="participant-discard-pile-count">
                            {participant.discardPile.length}
                          </span>{" "}
                          枚
                        </summary>
                        <ul
                          data-testid="participant-discard-pile"
                          style={HAND_STYLE}
                        >
                          {participant.discardPile.map((card, cardIndex) => (
                            // biome-ignore lint/suspicious/noArrayIndexKey: 同じカードが複数並ぶため、入った順で区別する
                            <li key={cardIndex}>
                              <Link href={`/cards/${card.id}`}>
                                {card.name}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </details>
                    </dd>
                  </div>
                  <div style={PAIR_STYLE}>
                    <dt style={{ flexShrink: 0 }}>手札</dt>
                    <dd style={{ margin: 0 }}>
                      <ul data-testid="participant-hand" style={HAND_STYLE}>
                        {participant.hand.map((card, cardIndex) => (
                          // biome-ignore lint/suspicious/noArrayIndexKey: 同じカードが複数並ぶため、引いた順で区別する
                          <li key={cardIndex}>
                            <Link href={`/cards/${card.id}`}>{card.name}</Link>
                            （コスト {card.cost}・{RARITY_LABELS[card.rarity]}
                            {card.elements &&
                              `・${elementsLabel(card.elements)}・AT ${card.attack}・HP ${card.hitPoints}`}
                            {card.itemRestrictions &&
                              card.itemRestrictions.length > 0 &&
                              `・アイテム制限 ${itemRestrictionsLabel(card.itemRestrictions)}`}
                            {card.placementRestrictions &&
                              card.placementRestrictions.length > 0 &&
                              `・配置制限 ${placementRestrictionsLabel(card.placementRestrictions)}`}
                            {card.__typename === "CreatureCardInfo" &&
                              card.effects &&
                              card.effects.length > 0 &&
                              `・${effectsLabel(card.effects.map(effectView))}`}
                            {card.category &&
                              `・${ITEM_CATEGORY_LABELS[card.category]}・${effectsLabel((card.effects ?? []).map(effectView))}`}
                            {card.__typename === "SpellCardInfo" &&
                              `・${spellEffectLabel(card.effect)}`}
                            ）
                          </li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                </dl>
              </li>
            );
          },
        )}
      </ul>

      {frame.invasion && (
        <p data-testid="match-invasion">
          侵略: ({frame.invasion.position.x}, {frame.invasion.position.y}) に
          {frame.invasion.card.name}（AT {frame.invasion.card.attack}・HP{" "}
          {frame.invasion.hitPoints}）
        </p>
      )}

      <h2>領地</h2>
      {frame.territories.length === 0 ? (
        <p>まだ領地はありません</p>
      ) : (
        <ul data-testid="match-territories">
          {frame.territories.map((territory) => (
            <li key={territory.creature.id}>
              <ParticipantColorMark seat={territory.owner} />
              {territory.creature.id} ({territory.position.x},{" "}
              {territory.position.y}) コマ {territory.owner + 1}（
              {frame.participants[territory.owner]?.avatar.name}）:{" "}
              <Link href={`/cards/${territory.creature.card.id}`}>
                {territory.creature.card.name}
              </Link>
              （AT {territory.creature.card.attack}・HP{" "}
              {territory.creature.hitPoints}）レベル{" "}
              {landLevelAt(frame, territory.position)}
              ・価値 {territory.value}・通行料 {territory.toll}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
