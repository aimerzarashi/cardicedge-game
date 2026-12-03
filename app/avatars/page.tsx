import { List, ListItem, Paper, Text } from "@mantine/core";
import { currentPlayer } from "@/lib/player";
import { ErrorText, PageShell, SectionTitle, TextLink } from "../ui";
import { RegisterAvatarForm } from "./register-avatar-form";

export default async function AvatarsPage() {
  const player = await currentPlayer();

  return (
    <PageShell title="アバター" links={<TextLink href="/">トップへ</TextLink>}>
      {player.ok ? (
        player.data.avatars.length === 0 ? (
          <Text>まだアバターがありません</Text>
        ) : (
          <Paper p="md">
            <List data-testid="avatars" spacing="xs">
              {player.data.avatars.map((avatar) => (
                <ListItem key={avatar.id}>{avatar.name}</ListItem>
              ))}
            </List>
          </Paper>
        )
      ) : (
        <ErrorText>
          core に接続できません。時間をおいて再読み込みしてください。
        </ErrorText>
      )}
      <SectionTitle>アバターを作る</SectionTitle>
      <RegisterAvatarForm />
    </PageShell>
  );
}
