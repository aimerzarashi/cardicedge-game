import { Paper, SimpleGrid, Text } from "@mantine/core";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { currentPlayer } from "@/lib/player";
import { LogoutButton } from "./logout-button";
import { ErrorText, LinkButton, PageShell } from "./ui";

const MENU = [
  { href: "/avatars", label: "アバター" },
  { href: "/boards", label: "ボード" },
  { href: "/npc-avatars", label: "NPC" },
  { href: "/decks", label: "デッキ" },
  { href: "/collection", label: "所持カード" },
  { href: "/rooms", label: "部屋" },
] as const;

export default async function Home() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }
  const player = await currentPlayer();

  return (
    <PageShell title="game" size="md">
      <Text>
        ログイン中: <span data-testid="player-email">{session.user.email}</span>
      </Text>
      {player.ok ? (
        <Text data-testid="starter-grant">
          {player.data.starterGrant === "COMPLETED"
            ? "スターターを受け取りました"
            : "スターターを受け取っています。しばらくしてから再読み込みしてください"}
        </Text>
      ) : (
        <ErrorText>
          core に接続できません。時間をおいて再読み込みしてください。
        </ErrorText>
      )}
      {player.ok && (
        <Paper p="lg">
          <SimpleGrid cols={{ base: 2, sm: 3 }}>
            {MENU.map((item) => (
              <LinkButton key={item.href} href={item.href} size="md">
                {item.label}
              </LinkButton>
            ))}
          </SimpleGrid>
        </Paper>
      )}
      <div>
        <LogoutButton />
      </div>
    </PageShell>
  );
}
