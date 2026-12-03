"use client";

import { Button, NativeSelect, Text } from "@mantine/core";
import { useActionState, useEffect, useRef, useState } from "react";
import { ErrorText } from "../../ui";
import { changeSeatChoice, type RoomActionState } from "./actions";
import { useCloseOnSaved } from "./edit-dialog";
import styles from "./room-dialog.module.css";

export type AvatarOption = {
  id: string;
  name: string;
  // このアバターで選べるデッキ（プレイヤーの席は自分のデッキ、NPC の席は割り当てたデッキ）
  decks: { id: string; name: string }[];
  // NPC の席だけで選ぶ（プレイヤーの席に付けると core が誤りにするため、プレイヤーのアバターには持たせない）
  mindsets?: { id: string; name: string }[];
};

export function SeatChoiceForm({
  id,
  revision,
  seat,
  label,
  avatars,
  currentAvatarId,
  currentDeckId,
  currentMindsetId,
}: {
  id: string;
  revision: number;
  seat: number;
  // 行の頭に出す席の名前（「席 1・プレイヤー」）
  label: string;
  avatars: AvatarOption[];
  currentAvatarId?: string;
  currentDeckId?: string;
  currentMindsetId?: string;
}) {
  const [state, formAction, isPending] = useActionState<
    RoomActionState,
    FormData
  >(changeSeatChoice, {});
  useCloseOnSaved(state);
  // 決めてあるアバターが選べる一覧に無ければ（席の種類が変わって前の選びが残った等）、一覧の先頭から始める
  const initialAvatarId = avatars.some(
    (avatar) => avatar.id === currentAvatarId,
  )
    ? currentAvatarId
    : avatars[0]?.id;
  const [avatarId, setAvatarId] = useState(initialAvatarId);
  // 欄は制御しない（defaultValue）。制御すると、ハイドレーションの前に選んだ値を、ハイドレーションで初めの値に戻してしまう
  // （開いた直後に選ぶ E2E で、選んだボードが送られずに落ちた。game#114 で Mantine を入れて読み込みが重くなり起きやすくなった）。
  // ハイドレーションの前にアバターを選び直していたら、デッキ・思考パターンの選択肢をそのアバターのものにそろえる
  const avatarSelect = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    const chosen = avatarSelect.current?.value;
    if (chosen && chosen !== initialAvatarId) {
      setAvatarId(chosen);
    }
  }, [initialAvatarId]);
  const selectedAvatar = avatars.find((avatar) => avatar.id === avatarId);
  const decks = selectedAvatar?.decks ?? [];
  const mindsets = selectedAvatar?.mindsets;
  // 送った後、React は制御しない欄を初めの値に戻すため、誤りのときに選んだ値が残るよう、送った値を初めの値にする
  const [submitted, setSubmitted] = useState<{
    avatarId: string;
    deckId: string;
    mindsetId?: string;
  }>();
  // 今のアバターのままなら、決めてあるデッキ・思考パターンから始める（選び直したら先頭）
  const unchanged = avatarId === currentAvatarId;
  const sent = submitted?.avatarId === avatarId ? submitted : undefined;

  if (!avatarId || decks.length === 0 || (mindsets && mindsets.length === 0)) {
    return (
      <div className={styles.seatRow}>
        <span className={styles.seatLabel}>{label}</span>
        <Text className={styles.spanTwo}>
          選べるアバター・デッキ・思考パターンがありません
        </Text>
      </div>
    );
  }

  return (
    <form
      className={styles.seatRow}
      action={formAction}
      onSubmit={(event) => {
        const form = new FormData(event.currentTarget);
        setSubmitted({
          avatarId: String(form.get("avatarId")),
          deckId: String(form.get("deckId")),
          mindsetId: form.has("mindsetId")
            ? String(form.get("mindsetId"))
            : undefined,
        });
      }}
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="revision" value={revision} />
      <input type="hidden" name="seat" value={seat} />
      {state.error && (
        <div className={styles.fullRow}>
          <ErrorText>{state.error}</ErrorText>
        </div>
      )}
      <span className={styles.seatLabel}>{label}</span>
      <NativeSelect
        label="アバター"
        name="avatarId"
        ref={avatarSelect}
        defaultValue={submitted?.avatarId ?? initialAvatarId}
        // デッキはアバターごとに選べるものが違うため、選び直したら先頭に戻す（下の欄の key で作り直す）
        onChange={(event) => setAvatarId(event.target.value)}
      >
        {avatars.map((avatar) => (
          <option key={avatar.id} value={avatar.id}>
            {avatar.name}
          </option>
        ))}
      </NativeSelect>
      <NativeSelect
        label="デッキ"
        key={`deck-${avatarId}`}
        name="deckId"
        defaultValue={
          sent?.deckId ?? (unchanged ? currentDeckId : decks[0]?.id)
        }
      >
        {decks.map((deck) => (
          <option key={deck.id} value={deck.id}>
            {deck.name}
          </option>
        ))}
      </NativeSelect>
      {mindsets ? (
        <NativeSelect
          label="思考パターン"
          key={`mindset-${avatarId}`}
          name="mindsetId"
          defaultValue={
            sent?.mindsetId ?? (unchanged ? currentMindsetId : mindsets[0]?.id)
          }
        >
          {mindsets.map((mindset) => (
            <option key={mindset.id} value={mindset.id}>
              {mindset.name}
            </option>
          ))}
        </NativeSelect>
      ) : (
        // プレイヤーの席は思考パターンを選ばないので、列を空けてほかの行とそろえる
        <span />
      )}
      <Button type="submit" variant="default" loading={isPending}>
        席 {seat + 1} を決める
      </Button>
    </form>
  );
}
