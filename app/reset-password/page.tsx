"use client";

import { Button, Paper, Stack, TextInput } from "@mantine/core";
import { type FormEvent, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { useHydrated } from "@/lib/use-hydrated";
import { ErrorText, PageShell, StatusText, TextLink } from "../ui";

// メールのリンク（better-auth の /api/auth/reset-password/:token）から、?token=... を付けて移ってくる。
// トークンが期限切れ・使用済みのときは ?error=INVALID_TOKEN で移ってくる。
// useSearchParams は Suspense の境界が要るため、送信時に location から読む
function tokenFromLocation() {
  return new URLSearchParams(window.location.search).get("token");
}

export default function ResetPasswordPage() {
  const hydrated = useHydrated();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const newPassword = String(form.get("password"));
    if (newPassword !== String(form.get("confirm"))) {
      setError("確認用のパスワードが一致しません");
      return;
    }
    const token = tokenFromLocation();
    if (!token) {
      setError("リンクが無効です。もう一度メールを送ってください");
      return;
    }
    setPending(true);
    setError(null);
    const { error } = await authClient.resetPassword({ newPassword, token });
    setPending(false);
    if (error) {
      setError(
        error.code === "PASSWORD_TOO_SHORT"
          ? "パスワードは 8 文字以上にしてください"
          : "リンクが無効か期限切れです。もう一度メールを送ってください",
      );
      return;
    }
    setDone(true);
  }

  if (done) {
    return (
      <PageShell title="パスワードの設定" size="xs">
        <StatusText>パスワードを設定しました。</StatusText>
        <TextLink href="/login">ログインする</TextLink>
      </PageShell>
    );
  }

  return (
    <PageShell title="パスワードの設定" size="xs">
      <Paper p="lg">
        <form method="post" onSubmit={handleSubmit}>
          <Stack>
            <TextInput
              label="新しいパスワード"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
            />
            <TextInput
              label="新しいパスワード（確認）"
              name="confirm"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
            />
            <Button
              type="submit"
              disabled={!hydrated}
              loading={pending}
              variant="filled"
            >
              設定する
            </Button>
          </Stack>
        </form>
      </Paper>
      {error && <ErrorText>{error}</ErrorText>}
      <TextLink href="/forgot-password">メールを送り直す</TextLink>
    </PageShell>
  );
}
