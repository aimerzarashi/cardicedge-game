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
              // Mantine は渡した aria-invalid・aria-describedby を自分の値で上書きするので、誤りは error で欄の下に出して結ぶ（studio#102）
              error={state.nameError}
              errorProps={{ id: "name-error", role: "alert" }}
            />
            <Button type="submit" loading={isPending} mt={28}>
              部屋を作る
            </Button>
          </Group>
        </Stack>
      </form>
    </Paper>
  );
}
