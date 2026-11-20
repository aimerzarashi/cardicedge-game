"use client";

import { Button, Paper, Stack, Text, TextInput } from "@mantine/core";
import { type FormEvent, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { useHydrated } from "@/lib/use-hydrated";
import { PageShell, StatusText, TextLink } from "../ui";

export default function ForgotPasswordPage() {
  const hydrated = useHydrated();
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setMessage(null);
    const { error } = await authClient.requestPasswordReset({
      email: String(form.get("email")),
      redirectTo: "/reset-password",
    });
    setPending(false);
    // 登録されていないアドレスでも同じ表示にする（better-auth も同じ応答を返す。登録の有無を探られないため）
    setMessage(
      error?.status === 429
        ? "受付の回数が多すぎます。しばらく待ってからもう一度お試しください"
        : "登録されているアドレスであれば、パスワードを設定するメールを送りました",
    );
  }

  return (
    <PageShell title="パスワードの設定" size="xs">
      <Text>
        登録されているメールアドレスに、パスワードを設定するリンクを送ります。
      </Text>
      <Paper p="lg">
        {/* ハイドレーション前の送信でブラウザ標準の GET になり、入力値が URL に載るのを防ぐ */}
        <form method="post" onSubmit={handleSubmit}>
          <Stack>
            <TextInput
              label="メールアドレス"
              name="email"
              type="email"
              autoComplete="username"
              required
            />
            <Button
              type="submit"
              disabled={!hydrated}
              loading={pending}
              variant="filled"
            >
              メールを送る
            </Button>
          </Stack>
        </form>
      </Paper>
      {message && <StatusText>{message}</StatusText>}
      <TextLink href="/login">ログイン画面に戻る</TextLink>
    </PageShell>
  );
}
