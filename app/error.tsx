"use client";

import { Button, Text } from "@mantine/core";
import { PageShell } from "./ui";

// 想定外の誤り（バグ等）だけがここに来る。想定内の誤り（入力の誤り・権限なし・core に届かない）は、各画面が結果として表示する。
// 本番では Server Component の誤りの message は一般的な文言に置き換わるため、ログと突き合わせる識別子（digest）を出す
export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <PageShell title="問題が発生しました" size="sm">
      {error.digest && <Text>識別子: {error.digest}</Text>}
      <div>
        <Button type="button" variant="default" onClick={() => retry()}>
          もう一度試す
        </Button>
      </div>
    </PageShell>
  );
}
