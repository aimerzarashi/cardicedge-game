"use client";

import { Button, Group, Paper, Stack, TextInput } from "@mantine/core";
import { useActionState } from "react";
import { ErrorText } from "../ui";
import { type CreateRoomState, createRoom } from "./actions";

const initialState: CreateRoomState = { value: "" };

export function CreateRoomForm() {
  const [state, formAction, isPending] = useActionState(
    createRoom,
    initialState,
  );

  return (
    <Paper p="md">
      <form action={formAction}>
        <Stack gap="xs">
          {state.error && <ErrorText>{state.error}</ErrorText>}
          {/* 送信の後、React は入力欄を defaultValue に戻すため、誤りのときに入力した値が残るよう state の値を渡す */}
          <Group align="flex-start">
            <TextInput
              label="部屋の名前"
              name="name"
              required
              defaultValue={state.value}
              aria-invalid={state.nameError ? true : undefined}
              aria-describedby={state.nameError ? "name-error" : undefined}
            />
            <Button type="submit" loading={isPending} mt={28}>
              部屋を作る
            </Button>
          </Group>
          {state.nameError && (
            <ErrorText id="name-error">{state.nameError}</ErrorText>
          )}
        </Stack>
      </form>
    </Paper>
  );
}
