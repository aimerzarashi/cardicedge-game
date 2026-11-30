"use client";

import {
  Button,
  Group,
  NativeSelect,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { useActionState, useState } from "react";
import { RULE_LABELS, type RuleField, ruleStep } from "../../messages";
import { ErrorText } from "../../ui";
import { changeMatchRules, type RoomActionState } from "./actions";
import { useCloseOnSaved } from "./edit-dialog";

type Rules = Record<RuleField, number>;
export type BoardOption = { id: string; name: string; defaultRules: Rules };

const FIELDS = Object.keys(RULE_LABELS) as RuleField[];

// 送るのはフォームの値なので、数にするのも正誤も送った先に任せる
type RuleInputs = Record<RuleField, string>;

function toInputs(rules: Rules): RuleInputs {
  return Object.fromEntries(
    FIELDS.map((field) => [field, String(rules[field])]),
  ) as RuleInputs;
}

export function MatchRulesForm({
  id,
  revision,
  boards,
  current,
}: {
  id: string;
  revision: number;
  boards: BoardOption[];
  // 決めてあるボードと値（まだ決めていなければ null）
  current: ({ boardId: string } & Rules) | null;
}) {
  const [state, formAction, isPending] = useActionState<
    RoomActionState,
    FormData
  >(changeMatchRules, {});
  useCloseOnSaved(state);
  const initialBoardId = current?.boardId ?? boards[0]?.id;
  const initial = current ?? boards[0]?.defaultRules;
  // 欄の初めの値。count はボードを選び直した回数で、値の欄を作り直して、選んだボードの既定のルールから始める
  const [draft, setDraft] = useState<{
    count: number;
    boardId?: string;
    values?: RuleInputs;
  }>({ count: 0 });

  if (!initialBoardId || !initial) {
    return <Text>解放したボードがありません</Text>;
  }
  // 欄は制御しない（defaultValue）。制御すると、ハイドレーションの前に選んだ・打った値を、ハイドレーションで初めの値に戻してしまう
  // （開いた直後に選ぶ E2E で、選んだボードが送られずに落ちた。game#114 で Mantine を入れて読み込みが重くなり起きやすくなった）
  const values = draft.values ?? toInputs(initial);

  return (
    <form
      action={formAction}
      // 送った後、React は制御しない欄を初めの値に戻すため、誤りのときに打った値が残るよう、送る値を初めの値にしておく
      onSubmit={(event) => {
        const form = new FormData(event.currentTarget);
        setDraft({
          count: draft.count,
          boardId: String(form.get("boardId")),
          values: Object.fromEntries(
            FIELDS.map((field) => [field, String(form.get(field) ?? "")]),
          ) as RuleInputs,
        });
      }}
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="revision" value={revision} />
      <Stack gap="sm">
        {state.error && <ErrorText>{state.error}</ErrorText>}
        {/* ボードと 9 つの値を同じ格子に並べ、縦と横の線をそろえる（2026-11-30 オーナー）。ラベルが 1 行に収まる幅のダイアログにし、
            狭い画面で折り返しても欄は下の線でそろえる */}
        <SimpleGrid cols={{ base: 2, sm: 4 }} style={{ alignItems: "end" }}>
          <NativeSelect
            label="ボード"
            name="boardId"
            defaultValue={draft.boardId ?? initialBoardId}
            onChange={(event) => {
              // 値は、選んだボードの既定のルールから始める（選び直したら既定に戻す）
              const board = boards.find((b) => b.id === event.target.value);
              if (board) {
                setDraft({
                  count: draft.count + 1,
                  boardId: board.id,
                  values: toInputs(board.defaultRules),
                });
              }
            }}
          >
            {boards.map((board) => (
              <option key={board.id} value={board.id}>
                {board.name}
              </option>
            ))}
          </NativeSelect>
          {FIELDS.map((field) => (
            <TextInput
              key={`${field}-${draft.count}`}
              label={RULE_LABELS[field]}
              name={field}
              type="number"
              step={ruleStep(field)}
              required
              defaultValue={values[field]}
            />
          ))}
        </SimpleGrid>
        <Group justify="flex-end">
          <Button type="submit" variant="default" loading={isPending}>
            対戦ルールを決める
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
