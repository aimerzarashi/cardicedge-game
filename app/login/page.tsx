"use client";

import { Button, Paper, Stack, TextInput } from "@mantine/core";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { useHydrated } from "@/lib/use-hydrated";
import { ErrorText, PageShell, TextLink } from "../ui";

export default function LoginPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    const { error } = await authClient.signIn.email({
      email: String(form.get("email")),
      password: String(form.get("password")),
    });
    setPending(false);
    if (error) {
      // 429（レート制限）までパスワードの誤りと表示すると、正しいパスワードを打ち直してさらに制限にかかる
      setError(
        error.status === 429
          ? "ログインの試行回数が多すぎます。しばらく待ってからもう一度お試しください"
          : // パスワードが正しいときだけ返る（better-auth は確認メールを送り直す。sendOnSignIn）
            error.code === "EMAIL_NOT_VERIFIED"
            ? "メールアドレスの確認が済んでいません。確認のメールを送ったので、リンクを開いてからログインしてください"
            : "メールアドレスまたはパスワードが正しくありません",
      );
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <PageShell title="game ログイン" size="xs">
      <Paper p="lg">
        {/* ハイドレーション前に送信されると、ブラウザ標準の GET で資格情報が URL に載るため、
            POST にしたうえでハイドレーションまでボタンを押せないようにする */}
        <form method="post" onSubmit={handleSubmit}>
          <Stack>
            <TextInput
              label="メールアドレス"
              name="email"
              type="email"
              autoComplete="username"
              required
            />
            {/* PasswordInput は表示の切り替えのボタンを足し、ラベルで探す E2E と支援技術に余計な要素が増えるため使わない */}
            <TextInput
              label="パスワード"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
            <Button
              type="submit"
              disabled={!hydrated}
              loading={pending}
              variant="filled"
            >
              ログインする
            </Button>
          </Stack>
        </form>
      </Paper>
      {error && <ErrorText>{error}</ErrorText>}
      <Stack gap="xs">
        <TextLink href="/forgot-password">パスワードを忘れた</TextLink>
        <TextLink href="/signup">アカウントを作る</TextLink>
      </Stack>
    </PageShell>
  );
}
