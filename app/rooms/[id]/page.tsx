import {
  Badge,
  Group,
  List,
  ListItem,
  Paper,
  Stack,
  Text,
} from "@mantine/core";
import { graphql } from "@/graphql";
import { callCore } from "@/lib/core";
import { currentPlayer } from "@/lib/player";
import {
  continuesLabel,
  matchNumberLabel,
  ROOM_STATUS_LABELS,
  RULE_LABELS,
  type RuleField,
  SEAT_KIND_LABELS,
} from "../../messages";
import { ErrorText, PageShell, SectionTitle, TextLink } from "../../ui";
import {
  closeRoom,
  declareRoomNext,
  declareRoomReady,
  publishRoom,
  resumeRoom,
} from "./actions";
import { EditDialog } from "./edit-dialog";
import { MatchRulesForm } from "./match-rules-form";
import { RenameForm } from "./rename-form";
import { RoomActionButton } from "./room-action-button";
import dialogStyles from "./room-dialog.module.css";
import { SeatChoiceForm } from "./seat-choice-form";
import { SeatsForm } from "./seats-form";

// 選べるもの（ボード・アバター・デッキ・NPC）と人数の範囲は、部屋と一緒に 1 回で読む。ボードの既定のルールは Player.boards に含まれる
const roomQuery = graphql(`
  query RoomDetail($id: UUID!) {
    room(id: $id) {
      __typename
      ... on Room {
        id
        revision
        name
        status
        match {
          id
        }
        matches {
          id
          number
        }
        capabilities {
          changeSeats
          changeMatchRules
          publish
          declareReady
          declareNext
          resume
          close
          rename
        }
        participants {
          playerId
          owner
          ready
          continues
        }
        seats {
          kind
          playerId
          choiceChangeable
          avatar {
            id
            name
          }
          deck {
            id
            name
          }
          mindset {
            id
            name
          }
        }
        matchRules {
          board {
            id
            name
          }
          targetMagic
          startingMagic
          lapBonus
          checkpointBonus
          roundLimit
          diceMin
          diceMax
          baseLandValue
          lapBonusPerTerritory
        }
      }
    }
    me {
      __typename
      ... on Player {
        id
        avatars {
          id
          name
        }
        decks {
          id
          name
        }
        boards {
          id
          name
          defaultRules {
            targetMagic
            startingMagic
            lapBonus
            checkpointBonus
            roundLimit
            diceMin
            diceMax
            baseLandValue
            lapBonusPerTerritory
          }
        }
        npcAvatars {
          id
          name
          decks {
            id
            name
          }
          mindsets {
            id
            name
          }
        }
      }
    }
    gameRules {
      __typename
      ... on GameRules {
        match {
          minPlayers
          maxPlayers
        }
      }
    }
  }
`);

// 形の違う ID を core に渡すと GraphQL の誤りになり、想定外として扱われるため、形だけを確かめる
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const RULE_FIELDS = Object.keys(RULE_LABELS) as RuleField[];

function Message({ children }: { children: string }) {
  return (
    <PageShell
      title="部屋"
      links={<TextLink href="/rooms">部屋の一覧へ</TextLink>}
    >
      <ErrorText>{children}</ErrorText>
    </PageShell>
  );
}

export default async function RoomPage({ params }: PageProps<"/rooms/[id]">) {
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) {
    return <Message>この部屋は見つかりません</Message>;
  }

  // 未登録のプレイヤーは core の room が PlayerNotRegisteredError を返すため、先に登録を済ませる
  const player = await currentPlayer();
  const result = player.ok ? await callCore(roomQuery, { id }) : player;
  if (!result.ok) {
    return (
      <Message>
        core に接続できません。時間をおいて再読み込みしてください。
      </Message>
    );
  }

  const { room, me, gameRules } = result.data;
  if (room.__typename === "RoomNotFoundError") {
    return <Message>この部屋は見つかりません</Message>;
  }
  if (
    room.__typename !== "Room" ||
    me.__typename !== "Player" ||
    gameRules.__typename !== "GameRules"
  ) {
    // 登録の直後に未登録のままなのは、core の不具合（想定外）
    throw new Error("player is not registered after registerPlayer");
  }

  // 出し分けは、見ている人にできる操作（core が返す capabilities・choiceChangeable）だけで決める。
  // 担当・公開前に決めたものの固定・準備完了の条件を画面で判断すると、決まりが core との 2 か所になる
  const capabilities = room.capabilities;

  const boardOptions = me.boards;
  const playerAvatars = me.avatars.map((avatar) => ({
    ...avatar,
    decks: me.decks,
  }));

  return (
    <PageShell
      size="xl"
      title={room.name}
      titleTestId="room-name"
      titleAside={
        capabilities?.rename && (
          <EditDialog label="名前を編集する" title="部屋の名前">
            <RenameForm
              id={room.id}
              revision={room.revision}
              name={room.name}
            />
          </EditDialog>
        )
      }
      // ほかの画面へのリンクは、中身の長さで位置が変わらないよう見出しの下に置く
      links={
        <>
          <TextLink href="/rooms">部屋の一覧へ</TextLink>
          {room.match && (
            // 準備完了のあと対戦の画面へ移るが、対戦の投影が追いついていなかったときの行き先
            <TextLink href={`/matches/${room.match.id}`}>対戦の画面へ</TextLink>
          )}
        </>
      }
    >
      {/* 縦のスクロールなしに収まるよう、状態・名前の編集・部屋の操作を 1 行に、席と（参加者・対戦ルール）を左右 2 列に並べる
          （2026-11-30 オーナー。game#130） */}
      <Group justify="space-between" align="center">
        <Group gap="md">
          <Text>
            状態:{" "}
            <Badge component="span" data-testid="room-status" size="lg">
              {ROOM_STATUS_LABELS[room.status]}
            </Badge>
          </Text>
        </Group>
        <Group gap="md" align="flex-start">
          {capabilities?.publish && (
            <RoomActionButton
              action={publishRoom}
              id={room.id}
              revision={room.revision}
              tone="primary"
            >
              公開する
            </RoomActionButton>
          )}
          {capabilities?.declareReady && (
            <RoomActionButton
              action={declareRoomReady}
              id={room.id}
              revision={room.revision}
              tone="primary"
            >
              準備完了にする
            </RoomActionButton>
          )}
          {capabilities?.declareNext && (
            <>
              <RoomActionButton
                action={declareRoomNext}
                id={room.id}
                revision={room.revision}
                values={{ continue: "true" }}
                tone="primary"
              >
                続ける
              </RoomActionButton>
              <RoomActionButton
                action={declareRoomNext}
                id={room.id}
                revision={room.revision}
                values={{ continue: "false" }}
              >
                終える
              </RoomActionButton>
            </>
          )}
          {capabilities?.resume && (
            <RoomActionButton
              action={resumeRoom}
              id={room.id}
              revision={room.revision}
              tone="primary"
            >
              再開する
            </RoomActionButton>
          )}
          {capabilities?.close && (
            <RoomActionButton
              action={closeRoom}
              id={room.id}
              revision={room.revision}
              tone="danger"
            >
              部屋を閉じる
            </RoomActionButton>
          )}
        </Group>
      </Group>
      <div className={dialogStyles.detailColumns}>
        <Stack gap="lg">
          <Stack gap="sm">
            <SectionTitle>参加者</SectionTitle>
            <Paper p="md">
              <List data-testid="participants" spacing="xs">
                {room.participants.map((participant) => (
                  <ListItem key={participant.playerId}>
                    {participant.playerId === me.id ? "あなた" : "参加者"}
                    {participant.owner && "（作った人）"}・
                    {participant.ready ? "準備完了" : "未完了"}
                    {room.status === "DECIDING_NEXT" && (
                      <>
                        ・
                        <span data-testid="participant-continues">
                          {continuesLabel(participant.continues)}
                        </span>
                      </>
                    )}
                  </ListItem>
                ))}
              </List>
            </Paper>
          </Stack>
          <Stack gap="sm">
            <Group gap="md">
              <SectionTitle>席</SectionTitle>
              {/* 席の並びと席ごとの選びは 1 つのダイアログにまとめる（2026-11-30 オーナー）。保存は今までどおり別々で、続けて決められるよう
            保存しても閉じない */}
              {(capabilities?.changeSeats ||
                room.seats.some((seat) => seat.choiceChangeable)) && (
                <EditDialog
                  label="席を編集する"
                  title="席"
                  closesOnSave={false}
                  size={1100}
                >
                  {capabilities?.changeSeats && (
                    <SeatsForm
                      // 保存の後、欄は初めの値に戻るので、席の数が変わったら作り直して今の数から始める
                      key={room.seats.length}
                      id={room.id}
                      revision={room.revision}
                      min={gameRules.match.minPlayers}
                      max={gameRules.match.maxPlayers}
                      current={room.seats.length}
                      withPlayer={
                        room.seats.length === 0 ||
                        room.seats.some((seat) => seat.kind === "PLAYER")
                      }
                    />
                  )}
                  {room.seats.some((seat) => seat.choiceChangeable) && (
                    <ol
                      data-testid="seat-editors"
                      className={dialogStyles.seatRows}
                    >
                      {room.seats.map((seat, index) => {
                        const label = `席 ${index + 1}・${SEAT_KIND_LABELS[seat.kind]}`;
                        return (
                          <li
                            // 席の種類が変わったら（自分も参加するを切り替えた等）フォームを作り直す。同じ番号で使い回すと、前の種類の
                            // アバターを覚えたままで、選べる一覧に無く「ありません」になった（2026-11-30 オーナー）
                            // biome-ignore lint/suspicious/noArrayIndexKey: 席は番号で区別する（席の並びの何番目か）
                            key={`${index}-${seat.kind}`}
                          >
                            {seat.choiceChangeable ? (
                              <SeatChoiceForm
                                id={room.id}
                                revision={room.revision}
                                seat={index}
                                label={label}
                                avatars={
                                  seat.kind === "PLAYER"
                                    ? playerAvatars
                                    : me.npcAvatars
                                }
                                currentAvatarId={seat.avatar?.id}
                                currentDeckId={seat.deck?.id}
                                currentMindsetId={seat.mindset?.id}
                              />
                            ) : (
                              <div className={dialogStyles.seatRow}>
                                <span className={dialogStyles.seatLabel}>
                                  {label}
                                </span>
                                <Text c="dimmed" fz="sm">
                                  この席は選び直せません
                                </Text>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </EditDialog>
              )}
            </Group>
            {room.seats.length === 0 ? (
              <Text>席の並びがまだ決まっていません</Text>
            ) : (
              <Paper p="md">
                <List type="ordered" data-testid="seats" spacing="xs">
                  {room.seats.map((seat, index) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: 席は番号で区別する（席の並びの何番目か）
                    <ListItem key={index}>
                      <Text>
                        {SEAT_KIND_LABELS[seat.kind]}・アバター:{" "}
                        {seat.avatar?.name ?? "未定"}・デッキ:{" "}
                        {seat.deck?.name ?? "未定"}
                        {seat.kind === "NPC" &&
                          `・思考パターン: ${seat.mindset?.name ?? "未定"}`}
                      </Text>
                    </ListItem>
                  ))}
                </List>
              </Paper>
            )}
          </Stack>
        </Stack>
        <Stack gap="lg">
          <Stack gap="sm">
            <Group gap="md">
              <SectionTitle>対戦ルール</SectionTitle>
              {capabilities?.changeMatchRules && (
                <EditDialog
                  label="対戦ルールを編集する"
                  title="対戦ルール"
                  size={1100}
                >
                  <MatchRulesForm
                    id={room.id}
                    revision={room.revision}
                    boards={boardOptions}
                    current={
                      room.matchRules
                        ? {
                            boardId: room.matchRules.board.id,
                            ...room.matchRules,
                          }
                        : null
                    }
                  />
                </EditDialog>
              )}
            </Group>
            {room.matchRules ? (
              // 編集のダイアログと同じ 4 列・同じ順に、ラベルの下に値を並べる（2026-11-30 オーナー「詳細とダイアログをそろえる」）。
              // ラベルと値の間に空白を置き、文としても「目標の魔力 9000」と読めるようにする
              <Paper p="md">
                <div
                  className={dialogStyles.rulesView}
                  data-testid="match-rules"
                >
                  {[
                    {
                      key: "board",
                      label: "ボード",
                      value: room.matchRules.board.name,
                    },
                    ...RULE_FIELDS.map((field) => ({
                      key: field,
                      label: RULE_LABELS[field],
                      value: String(room.matchRules?.[field] ?? ""),
                    })),
                  ].map(({ key, label, value }) => (
                    <div key={key}>
                      <Text fz="xs" fw={700} c="dimmed">
                        {label}
                      </Text>{" "}
                      <Text fz="sm" fw={700}>
                        {value}
                      </Text>
                    </div>
                  ))}
                </div>
              </Paper>
            ) : (
              <Text>対戦ルールがまだ決まっていません</Text>
            )}
          </Stack>
          {room.matches.length > 0 && (
            <>
              <SectionTitle>この部屋の対戦</SectionTitle>
              <List type="ordered" data-testid="room-matches">
                {room.matches.map((match) => (
                  <ListItem key={match.id}>
                    <TextLink href={`/matches/${match.id}`}>
                      {matchNumberLabel(match.number)}
                    </TextLink>
                  </ListItem>
                ))}
              </List>
            </>
          )}
        </Stack>
      </div>
    </PageShell>
  );
}
