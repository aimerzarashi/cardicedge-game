"use client";

import { Button, Group, Stack, TextInput } from "@mantine/core";
import { useActionState } from "react";
import { ErrorText } from "../../ui";
import { type RoomActionState, renameRoom } from "./actions";
import { useCloseOnSaved } from "./edit-dialog";

export function RenameForm({
  id,
  revision,
  name,
}: {
  id: string;
  revision: number;
  name: string;
}) {
  const [state, formAction, isPending] = useActionState<
    RoomActionState,
    FormData
  >(renameRoom, {});
  useCloseOnSaved(state);

  return (
    <form action={formAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="revision" value={revision} />
      <Stack gap="xs">
        {state.error && <ErrorText>{state.error}</ErrorText>}
        <Group align="flex-start">
          <TextInput
            label="部屋の名前"
            name="name"
            required
            defaultValue={name}
          />
          <Button type="submit" variant="default" loading={isPending} mt={28}>
            名前を変える
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
