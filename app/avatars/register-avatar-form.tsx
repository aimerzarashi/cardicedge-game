"use client";

import { Button, Group, Stack, TextInput } from "@mantine/core";
import { useActionState } from "react";
import { ErrorText, StatusText } from "../ui";
import { type RegisterAvatarState, registerAvatar } from "./actions";

const initialState: RegisterAvatarState = { value: "" };

export function RegisterAvatarForm() {
  const [state, formAction, isPending] = useActionState(
    registerAvatar,
    initialState,
  );

  return (
    <Stack>
      {state.registered && (
        <StatusText>
          作りました。一覧に反映されるまで時間がかかっています。しばらくしてから再読み込みしてください。
        </StatusText>
      )}
      {state.error && <ErrorText>{state.error}</ErrorText>}
      {/* 送信の後、React は入力欄を defaultValue に戻すため、誤りのときに入力した値が残るよう state の値を渡す */}
      <form action={formAction}>
        <Group align="flex-start">
          <TextInput
            label="名前"
            name="name"
            required
            defaultValue={state.value}
            // Mantine は渡した aria-invalid・aria-describedby を自分の値で上書きするので、誤りは error で欄の下に出して結ぶ（studio#102）
            error={state.nameError}
            errorProps={{ id: "name-error", role: "alert" }}
          />
          <Button type="submit" loading={isPending} mt={28}>
            アバターを作る
          </Button>
        </Group>
      </form>
    </Stack>
  );
}
