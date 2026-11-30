/* eslint-disable */
/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
import type { DocumentTypeDecoration } from '@graphql-typed-document-node/core';
/** 侵略を確定した人がアイテムを選ぶ入力 */
export type AttackMatchTerritoryInput = {
  /** 対戦の公開用の ID */
  id: string;
  /** 出すアイテムの手札の番号（0 始まり。Match.itemChoices の中から選ぶ。出さなければ null。選べないものは ValidationErrors の FieldNotFound） */
  itemHandIndex?: number | null | undefined;
  /** 画面が見ていた対戦の revision */
  revision: number;
};

/** 格子の座標の入力。BoardPosition と同じ */
export type BoardPositionInput = {
  /** 列（0 始まり） */
  x: number;
  /** 行（0 始まり） */
  y: number;
};

/**
 * 土地の属性。土地は必ずどれか 1 つを持つ（火属性の土地・地属性の土地 等）。拠点・チェックポイントは持たない。
 * 効き方（地形効果・連鎖・属性の変更のコスト等）は対戦の決まりで、ここでは決めない
 */
export type BoardTileElement =
  /** 地（地属性） */
  | 'EARTH'
  /** 火（火属性） */
  | 'FIRE'
  /** 複（複属性）。火・地・水・風の 4 色のマークが描かれた特殊な土地。組み合わせは持たない（属性の値の 1 つ） */
  | 'MULTI'
  /** 無（無属性） */
  | 'NEUTRAL'
  /** 水（水属性） */
  | 'WATER'
  /** 風（風属性） */
  | 'WIND';

/** カードの希少度 */
export type CardRarity =
  /** 画面では E */
  | 'EXTRA'
  /** 画面では N */
  | 'NORMAL'
  /** 画面では R */
  | 'RARE'
  /** 画面では S */
  | 'STRANGE';

/** カードの種類。所持カードの絞り込みに使う（結果のカードの種類は __typename で見分ける） */
export type CardType =
  /** クリーチャー */
  | 'CREATURE'
  /** アイテム */
  | 'ITEM'
  /** スペル */
  | 'SPELL';

/** 領地コマンドを使える自分の領地の土地の属性を変える入力 */
export type ChangeMatchLandElementInput = {
  /** 変えた後の属性 */
  element: BoardTileElement;
  /** 対戦の公開用の ID */
  id: string;
  /** 領地の位置（Match.elementChangeChoices の中から選ぶ。選べない組は ValidationErrors の FieldNotFound） */
  position: BoardPositionInput;
  /** 画面が見ていた対戦の revision */
  revision: number;
};

/** 対戦ルールを決める入力。8 つの値の名前と決まりは、ボードの既定のルールと同じ */
export type ChangeRoomMatchRulesInput = {
  /** 土地の基本の値（1 以上。レベルと連鎖の倍率を掛ける元） */
  baseLandValue: number;
  /** ボードの公開用の ID（作った人が解放した公開中のもの。Player.boards に出るもの） */
  boardId: string;
  /** チェックポイントのボーナス（0 以上） */
  checkpointBonus: number;
  /** サイコロの目の最大（最小以上） */
  diceMax: number;
  /** サイコロの目の最小（1 以上） */
  diceMin: number;
  /** 部屋の公開用の ID */
  id: string;
  /** 周回のボーナス（0 以上） */
  lapBonus: number;
  /** 周回のボーナスに足す、自分の領地 1 つあたりの魔力（0 以上。拠点に戻ったときの自分の領地の数だけ足す） */
  lapBonusPerTerritory: number;
  /** 画面が見ていた部屋の revision */
  revision: number;
  /** ラウンドの上限（1 以上） */
  roundLimit: number;
  /** 開始時の魔力（0 以上） */
  startingMagic: number;
  /** 目標の魔力（1 以上、開始時の魔力より大きい） */
  targetMagic: number;
};

/** 席のアバターとデッキを選ぶ入力。席の種類で、選ぶものが変わる */
export type ChangeRoomSeatChoiceInput = {
  /** アバターの公開用の ID（プレイヤーの席は座っている人のアバター（Player.avatars に出るもの）、NPC の席は作った人が解放した公開中の NPC のアバター（Player.npcAvatars に出るもの）） */
  avatarId: string;
  /** デッキの公開用の ID（プレイヤーの席は座っている人のデッキ（Player.decks に出るもの）、NPC の席は選んだ NPC のアバターに割り当てた公開中のデッキ（Player.npcAvatars の decks に出るもの）） */
  deckId: string;
  /** 部屋の公開用の ID */
  id: string;
  /** 思考パターンの公開用の ID（NPC の席だけ必須で、選んだ NPC のアバターに割り当てた公開中の思考パターン（Player.npcAvatars の mindsets に出るもの）。プレイヤーの席に付けると入力の誤り） */
  mindsetId?: string | null | undefined;
  /** 画面が見ていた部屋の revision */
  revision: number;
  /** 席の番号（席の並びの何番目か。0 始まり） */
  seat: number;
};

/** 席の並びを決める入力 */
export type ChangeRoomSeatsInput = {
  /** 部屋の公開用の ID */
  id: string;
  /** 画面が見ていた部屋の revision */
  revision: number;
  /** 席の並び（席の数は全体のルールの人数の範囲 FieldOutOfRange の min・max、プレイヤーの席は 0〜1 つで、多ければ FieldTooMany の max。0 は全員 NPC の部屋で、作った人は参加せずに対戦を見る）。並びを変えたら、席の選択はすべて外れる */
  seats: Array<RoomSeatKind>;
};

/** 分かれ道で行き先を選ぶ入力 */
export type ChooseMatchPathInput = {
  /** 対戦の公開用の ID */
  id: string;
  /** 選ぶ行き先の並び（最初は Match.pathChoices の中から、2 つ目からは前の行き先で着いた次の分かれ道で選ぶもの。matchPathCourse の routes の path をそのまま渡せば止まるマスまで進む。空は ValidationErrors の FieldRequired、選べないものがあれば FieldNotFound（項目名 path）。途中で止まれば残りは選べず、尽きてもまだ分かれ道なら選ぶ段階のまま） */
  path: Array<BoardPositionInput>;
  /** 画面が見ていた対戦の revision */
  revision: number;
};

/** 戦利品のパックを選ぶ入力 */
export type ChooseMatchRewardPackInput = {
  /** 対戦の公開用の ID */
  id: string;
  /** 選ぶパックのキー（Match.rewardPacks の中から選ぶ。選べないものは ValidationErrors の FieldNotFound） */
  pack: string;
  /** 画面が見ていた対戦の revision */
  revision: number;
};

/** 部屋を閉じる入力 */
export type CloseRoomInput = {
  /** 部屋の公開用の ID */
  id: string;
  /** 画面が見ていた部屋の revision */
  revision: number;
};

/** 所持カードの絞り込み */
export type CollectionFilter = {
  /** カードの種類（指定が無ければすべて。空のリストは入力の誤り） */
  types?: Array<CardType> | null | undefined;
};

/** 部屋を作る入力 */
export type CreateRoomInput = {
  /** 部屋の名前（前後の空白を除いて 1〜20 文字。FieldRequired・FieldTooLong の max。ほかの部屋と同じでもよい） */
  name: string;
};

/** クリーチャーの属性。火・地・水・風のうち 1〜4 つか、無の単独 */
export type CreatureElement =
  /** 地 */
  | 'EARTH'
  /** 火 */
  | 'FIRE'
  /** 無 */
  | 'NEUTRAL'
  /** 水 */
  | 'WATER'
  /** 風 */
  | 'WIND';

/** 対戦の後の意思表示の入力 */
export type DeclareRoomNextInput = {
  /** 続けるなら true、終えるなら false */
  continue: boolean;
  /** 部屋の公開用の ID */
  id: string;
  /** 画面が見ていた部屋の revision */
  revision: number;
};

/** 準備完了を申告する入力 */
export type DeclareRoomReadyInput = {
  /** 部屋の公開用の ID */
  id: string;
  /** 画面が見ていた部屋の revision */
  revision: number;
};

/** 侵略された領地を守る入力 */
export type DefendMatchTerritoryInput = {
  /** 対戦の公開用の ID */
  id: string;
  /** 出すアイテムの手札の番号（0 始まり。Match.itemChoices の中から選ぶ。出さなければ null。選べないものは ValidationErrors の FieldNotFound） */
  itemHandIndex?: number | null | undefined;
  /** 画面が見ていた対戦の revision */
  revision: number;
};

/** 手札を 1 枚捨てる入力 */
export type DiscardMatchCardInput = {
  /** 捨てる手札の番号（0 始まり。自分の手札の枚数の範囲。範囲の外は ValidationErrors の FieldOutOfRange） */
  handIndex: number;
  /** 対戦の公開用の ID */
  id: string;
  /** 画面が見ていた対戦の revision */
  revision: number;
};

/** カードを引く入力 */
export type DrawMatchCardInput = {
  /** 対戦の公開用の ID */
  id: string;
  /** 画面が見ていた対戦の revision */
  revision: number;
};

/** 効果の制約の種類 */
export type EffectConstraintKind =
  /** 相手のクリーチャーの属性（戦う相手のクリーチャーの属性のどれかが合うとき） */
  | 'OPPONENT_CREATURE_ELEMENT';

/** 破壊されたときの効果が発動する破壊（対戦の 3 つの破壊のイベントと対応する） */
export type EffectDestruction =
  /** 戦闘の外（スペルのダメージ等）で破壊された */
  | 'BOARD'
  /** 戦闘で、領地を守るクリーチャーとして破壊された */
  | 'DEFENDING'
  /** 戦闘で、侵略したクリーチャーとして破壊された */
  | 'INVADING';

/** 効果の種類 */
export type EffectKind =
  /** AT の増減（戦闘中、AT が決まった値だけ増減する） */
  | 'ATTACK_MODIFIER'
  /** AT の倍率（制約を満たすとき、増減・上書きの後に AT に倍率を掛ける。発動したうち一番高い倍率を 1 回だけ） */
  | 'ATTACK_MULTIPLIER'
  /** AT の上書き（戦闘中、AT が最小〜最大のランダムな値になる。固定は最小と最大が同じ） */
  | 'ATTACK_OVERRIDE'
  /** 侵略できない（手札から侵略できず、移動で他人の領地にも入れない。守ることはできる） */
  | 'FORBID_INVASION'
  /** 移動できない（領地コマンドで動けない） */
  | 'FORBID_MOVEMENT'
  /** 破壊されたら魔力を得る（選んだ破壊のとき、持ち主が額の魔力を受け取る） */
  | 'GAIN_MAGIC_ON_DESTRUCTION'
  /** HP の増減（戦闘中、HP が決まった値だけ増減する） */
  | 'HIT_POINTS_MODIFIER'
  /** HP の上書き（戦闘中、HP が最小〜最大のランダムな値になる。固定は最小と最大が同じ） */
  | 'HIT_POINTS_OVERRIDE'
  /** 相手の地形効果を無効にする（持ち主が攻撃する直前に、相手の地形効果の分を戦闘の値から除く） */
  | 'NULLIFY_OPPONENT_TERRAIN_EFFECT'
  /** 受けるダメージを 0 にする（制約を満たす相手から攻撃を受けたとき、ダメージが 0 になる） */
  | 'NULLIFY_RECEIVED_DAMAGE'
  /** 破壊されたら手札に戻る（選んだ破壊のとき、捨て札に入ったカードが持ち主の手札に戻る。手札が上限なら戻れない） */
  | 'RETURN_TO_HAND_ON_DESTRUCTION'
  /** 先に攻撃する（戦闘で、先に攻撃する効果の無い相手より先に攻撃する。後に攻撃すると一緒には持てない） */
  | 'STRIKE_FIRST'
  /** 後に攻撃する（戦闘で、後に攻撃する効果の無い相手より後に攻撃する。先に攻撃すると一緒には持てない） */
  | 'STRIKE_LAST'
  /** 通行料の倍率（いる領地の通行料を払うときに倍率を掛ける） */
  | 'TOLL_MULTIPLIER'
  /** 手札のクリーチャーをアイテムとして使える（戦闘でアイテムの代わりに、属性が合う手札のクリーチャーを 1 枚出し、そのカードの AT・HP を足す。画面のラベルは援護） */
  | 'USE_CREATURE_AS_ITEM';

/** ターンを終える入力 */
export type EndMatchTurnInput = {
  /** 対戦の公開用の ID */
  id: string;
  /** 画面が見ていた対戦の revision */
  revision: number;
};

/** 領地コマンドを使える自分の領地のクリーチャーを手札のクリーチャーと交換する入力 */
export type ExchangeMatchCreatureInput = {
  /** 出す手札の番号（0 始まり） */
  handIndex: number;
  /** 対戦の公開用の ID */
  id: string;
  /** 領地の位置（Match.exchangeChoices の中から選ぶ。選べない組は ValidationErrors の FieldNotFound） */
  position: BoardPositionInput;
  /** 画面が見ていた対戦の revision */
  revision: number;
};

/** 止まった他人の領地を侵略する入力 */
export type InvadeMatchTerritoryInput = {
  /** 侵略に出す手札の番号（0 始まり。Match.invadeChoices の中から選ぶ。手札の範囲の外は ValidationErrors の FieldOutOfRange、範囲の中で出せないものは FieldNotFound） */
  handIndex: number;
  /** 対戦の公開用の ID */
  id: string;
  /** 画面が見ていた対戦の revision */
  revision: number;
};

/** アイテムの分類 */
export type ItemCategory =
  /** 防具 */
  | 'ARMOR'
  /** 巻物 */
  | 'SCROLL'
  /** 武器 */
  | 'WEAPON';

/** 領地コマンドを使える自分の領地のレベルを上げる入力 */
export type LevelUpMatchLandInput = {
  /** 対戦の公開用の ID */
  id: string;
  /** 上げた後のレベル */
  level: number;
  /** 領地の位置（Match.levelUpChoices の中から選ぶ。選べない組は ValidationErrors の FieldNotFound） */
  position: BoardPositionInput;
  /** 画面が見ていた対戦の revision */
  revision: number;
};

/** 操作を待っている人が今選べる行動の種類。対象（手札・領地・行き先）は種類ごとの選択肢（placeChoices 等）から選ぶ。種類と mutation は 1 対 1 */
export type MatchAction =
  /** アイテムを出さずに攻める（attackMatchTerritory の itemHandIndex を null） */
  | 'ATTACK_WITHOUT_ITEM'
  /** アイテムを出して攻める（attackMatchTerritory の itemHandIndex を itemChoices から選ぶ） */
  | 'ATTACK_WITH_ITEM'
  /** 土地の属性を変える（changeMatchLandElement。elementChangeChoices から選ぶ） */
  | 'CHANGE_LAND_ELEMENT'
  /** 行き先を選ぶ（chooseMatchPath。pathChoices から選ぶ） */
  | 'CHOOSE_PATH'
  /** アイテムを出さずに守る（defendMatchTerritory の itemHandIndex を null） */
  | 'DEFEND_WITHOUT_ITEM'
  /** アイテムを出して守る（defendMatchTerritory の itemHandIndex を itemChoices から選ぶ） */
  | 'DEFEND_WITH_ITEM'
  /** 手札を捨てる（discardMatchCard。手札のどれでも） */
  | 'DISCARD_CARD'
  /** カードを引く（drawMatchCard） */
  | 'DRAW_CARD'
  /** ターンを終える（endMatchTurn。配置の段階では配置しない、領地コマンドの段階では何もしない） */
  | 'END_TURN'
  /** クリーチャーを交換する（exchangeMatchCreature。exchangeChoices から選ぶ） */
  | 'EXCHANGE_CREATURE'
  /** 侵略する（invadeMatchTerritory。invadeChoices から選ぶ） */
  | 'INVADE_TERRITORY'
  /** 土地のレベルを上げる（levelUpMatchLand。levelUpChoices から選ぶ） */
  | 'LEVEL_UP_LAND'
  /** クリーチャーを移動する（moveMatchCreature。moveChoices から選ぶ） */
  | 'MOVE_CREATURE'
  /** 通行料を払う（payMatchToll。払うとターンを終える） */
  | 'PAY_TOLL'
  /** クリーチャーを配置する（placeMatchCreature。placeChoices から選ぶ） */
  | 'PLACE_CREATURE'
  /** 領地を手放す（relinquishMatchTerritory。relinquishChoices から選ぶ） */
  | 'RELINQUISH_TERRITORY'
  /** サイコロを振る（rollMatchDice） */
  | 'ROLL_DICE'
  /** アイテムの代わりに手札のクリーチャーを出す（援護。useMatchCreatureAsItem。creatureAsItemChoices から選ぶ。攻める段階と守る段階） */
  | 'USE_CREATURE_AS_ITEM'
  /** スペルを使う（useMatchSpell。spellChoices から選ぶ） */
  | 'USE_SPELL';

/** 戦闘のどちら側か */
export type MatchBattleSide =
  /** 攻める側（侵略した側） */
  | 'ATTACKER'
  /** 守る側（領地の持ち主） */
  | 'DEFENDER';

/** 対戦が終わった理由 */
export type MatchEndReason =
  /** ラウンドの上限に達した */
  | 'ROUND_LIMIT'
  /** 目標の魔力に届いて拠点に戻った */
  | 'TARGET_MAGIC';

/** 参加者がプレイヤーか NPC か */
export type MatchParticipantKind =
  /** NPC */
  | 'NPC'
  /** プレイヤー */
  | 'PLAYER';

/** 対戦の段階。今の番の人が次にする操作を表す */
export type MatchPhase =
  /** 侵略を確定した後の段階。攻める側がアイテムを選ぶ（attackMatchTerritory。出さないことも選ぶ）。出せるアイテムが無くても入る */
  | 'ATTACKING'
  /** 分かれ道で行き先を選ぶ段階（chooseMatchPath） */
  | 'CHOOSING_PATH'
  /** 侵略された領地の持ち主がアイテムを選ぶ段階（defendMatchTerritory。出さないことも選ぶ）。操作するのは番の人ではなく awaitingParticipant */
  | 'DEFENDING'
  /** ターンを終えるときに手札が上限を超えているので、上限まで捨てる段階（discardMatchCard）。捨て終えるとターンを終える */
  | 'DISCARDING'
  /** カードを引く段階（drawMatchCard） */
  | 'DRAWING'
  /** 対戦が終わった（戦利品のパックを選ぶ段階も、全員が受け取るまでこのまま。chooseMatchRewardPack） */
  | 'ENDED'
  /** ターンを終える段階（endMatchTurn） */
  | 'ENDING'
  /** 他人の領地に止まった後の段階。通行料を払う（payMatchToll）か、手札のクリーチャーで侵略する（invadeMatchTerritory）。侵略できる手札が無くても入る */
  | 'INVADING'
  /** 空いている土地に止まった後の段階。クリーチャーを配置する（placeMatchCreature。配置したらターンを終える）か、配置せずにターンを終える（endMatchTurn） */
  | 'PLACING'
  /** 通行料を払って魔力が負になったので、自分の領地を手放す段階（relinquishMatchTerritory。0 以上になるまで続く） */
  | 'RELINQUISHING'
  /** サイコロを振る段階（rollMatchDice） */
  | 'ROLLING'
  /** 止まったマスに行動が無く、領地コマンドを使える自分の領地（通った領地。拠点・チェックポイントにちょうど止まったらすべて）があるときの段階。領地コマンドを実行する（levelUpMatchLand・exchangeMatchCreature）か、何もしない（endMatchTurn）。行動があるマスでは PLACING・INVADING の中で領地コマンドを選ぶ */
  | 'TERRITORY_COMMANDING';

/** 手札を選べない理由 */
export type MatchUnselectableReason =
  /** 戦うクリーチャーの援護が、そのクリーチャーを受け付けない（援護を持たないときも） */
  | 'CREATURE_NOT_USABLE_AS_ITEM'
  /** コストが今の魔力より大きい */
  | 'INSUFFICIENT_MAGIC'
  /** 侵略できない効果を持つ */
  | 'INVASION_FORBIDDEN'
  /** 戦うクリーチャーのアイテム制限に当たる */
  | 'ITEM_RESTRICTED'
  /** クリーチャーでない */
  | 'NOT_CREATURE'
  /** アイテムでもクリーチャーでもない（戦闘に出せない種類） */
  | 'NOT_ITEM'
  /** スペルでない */
  | 'NOT_SPELL'
  /** 配置制限（その土地で活動できない） */
  | 'PLACEMENT_RESTRICTED'
  /** このターンにもうスペルを使った（1 ターンに 1 枚まで） */
  | 'SPELL_ALREADY_USED'
  /** 効果の無いスペル */
  | 'SPELL_WITHOUT_EFFECT'
  /** クリーチャーを選ぶスペルで、選べる領地のクリーチャーがいない */
  | 'SPELL_WITHOUT_TARGET';

/** 領地コマンドを使える自分の領地のクリーチャーを動かす入力 */
export type MoveMatchCreatureInput = {
  /** 動かすクリーチャーのいる領地の位置 */
  from: BoardPositionInput;
  /** 対戦の公開用の ID */
  id: string;
  /** 画面が見ていた対戦の revision */
  revision: number;
  /** 行き先（Match.moveChoices の中から選ぶ。選べない組は ValidationErrors の FieldNotFound・項目名 to） */
  to: BoardPositionInput;
};

/** 止まった他人の領地の通行料を払う入力 */
export type PayMatchTollInput = {
  /** 対戦の公開用の ID */
  id: string;
  /** 画面が見ていた対戦の revision */
  revision: number;
};

/** 止まった空き地にクリーチャーを配置する入力 */
export type PlaceMatchCreatureInput = {
  /** 配置する手札の番号（0 始まり。Match.placeChoices の中から選ぶ。手札の範囲の外は ValidationErrors の FieldOutOfRange、範囲の中で配置できないものは FieldNotFound） */
  handIndex: number;
  /** 対戦の公開用の ID */
  id: string;
  /** 画面が見ていた対戦の revision */
  revision: number;
};

/** 部屋を公開する入力 */
export type PublishRoomInput = {
  /** 部屋の公開用の ID */
  id: string;
  /** 画面が見ていた部屋の revision */
  revision: number;
};

/** アバターを作る入力 */
export type RegisterAvatarInput = {
  /** 名前（前後の空白を除いて 1 文字以上。長さの上限は ValidationErrors の FieldTooLong の max で返す） */
  name: string;
};

/** 魔力が負の間に、自分の領地を手放す入力 */
export type RelinquishMatchTerritoryInput = {
  /** 対戦の公開用の ID */
  id: string;
  /** 手放す領地の位置（Match.relinquishChoices の中から選ぶ。手放せないものは ValidationErrors の FieldNotFound） */
  position: BoardPositionInput;
  /** 画面が見ていた対戦の revision */
  revision: number;
};

/** 部屋の名前を変える入力 */
export type RenameRoomInput = {
  /** 部屋の公開用の ID */
  id: string;
  /** 新しい名前（前後の空白を除いて 1〜20 文字。FieldRequired・FieldTooLong の max） */
  name: string;
  /** 画面が見ていた部屋の revision */
  revision: number;
};

/** 休止中の部屋を再開する入力 */
export type ResumeRoomInput = {
  /** 部屋の公開用の ID */
  id: string;
  /** 画面が見ていた部屋の revision */
  revision: number;
};

/** サイコロを振る入力 */
export type RollMatchDiceInput = {
  /** 対戦の公開用の ID */
  id: string;
  /** 画面が見ていた対戦の revision */
  revision: number;
};

/** 部屋を作るのに、作る人が先に持っていなければならないもの */
export type RoomRequirement =
  /** アバター（自分の席に座るアバター） */
  | 'AVATAR'
  /** デッキ（自分の席で使うデッキ。スターターの配布が終わると持つ） */
  | 'DECK';

/** 席に座るのがプレイヤーか NPC か。形式（個人戦／チーム戦）とチームは持たない */
export type RoomSeatKind =
  /** NPC の席 */
  | 'NPC'
  /** プレイヤーの席。今は 1 つで、作った人が座る */
  | 'PLAYER';

/** 部屋の状態。公開は同時に準備中に進む（今は公開しただけの状態を持たない）。全員が準備完了を申告すると対戦中に進み、対戦が終わると次を決める状態に進む */
export type RoomStatus =
  /** 閉じた（作った人が閉じた）。一覧には出ない */
  | 'CLOSED'
  /** 次を決める（対戦が終わり、全員が戦利品を受け取り終えた後）。参加している人が declareRoomNext で続けるか終えるかを選ぶ。誰かが終えるなら休止中、全員が続けるなら準備中に戻る */
  | 'DECIDING_NEXT'
  /** 公開前（マスタの「準備中」と分けて、公開前と呼ぶ）。席・対戦ルール・席の選択を何でも決められる */
  | 'DRAFT'
  /** 休止中（対戦の後に誰かが終えた。今日はここまで）。一覧に残り、作った人が resumeRoom で再開すると準備中に戻る */
  | 'PAUSED'
  /** 対戦中（全員が準備完了を申告して、対戦が始まった）。対戦は Room.match */
  | 'PLAYING'
  /** 準備中（公開した後、全員の準備完了まで）。公開前に決めなかったものを、担当の人が決める */
  | 'PREPARING';

/** スターターの配布の状態 */
export type StarterGrantStatus =
  /** 所持カード・デッキ・解放がそろった */
  | 'COMPLETED'
  /** まだ届いていない（登録の直後で配布が始まっていない・配っている途中を含む） */
  | 'IN_PROGRESS';

/** アイテムの代わりに手札のクリーチャーを出す入力（援護） */
export type UseMatchCreatureAsItemInput = {
  /** 出すクリーチャーの手札の番号（0 始まり。Match.creatureAsItemChoices の中から選ぶ。選べないものは ValidationErrors の FieldNotFound） */
  handIndex: number;
  /** 対戦の公開用の ID */
  id: string;
  /** 画面が見ていた対戦の revision */
  revision: number;
};

/** サイコロを振る前にスペルを使う入力 */
export type UseMatchSpellInput = {
  /** 使うスペルの手札の番号（0 始まり。Match.spellChoices の中から選ぶ。手札の範囲の外は ValidationErrors の FieldOutOfRange、範囲の中で使えないものは FieldNotFound） */
  handIndex: number;
  /** 対戦の公開用の ID */
  id: string;
  /** 画面が見ていた対戦の revision */
  revision: number;
  /** 対象のプレイヤー（Match.participants の何番目か。spellChoices の targets の中から選ぶ。対象のプレイヤーを選ぶスペルで無ければ FieldRequired、対象を選ばないスペルに付けた・選べない対象は FieldNotFound） */
  target?: number | null | undefined;
  /** 対象のクリーチャーがいる領地の位置（spellChoices の targetPositions の中から選ぶ。クリーチャーを選ぶスペルで無ければ FieldRequired、それ以外のスペルに付けた・選べない位置は FieldNotFound） */
  targetPosition?: BoardPositionInput | null | undefined;
};

export type RegisterAvatarMutationVariables = Exact<{
  input: RegisterAvatarInput;
}>;


export type RegisterAvatarMutation = { registerAvatar:
    | { __typename: 'AvatarLimitReachedError', max: number }
    | { __typename: 'AvatarNameAlreadyInUseError' }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RegisterAvatarSuccess', avatar: { id: string } }
    | { __typename: 'ValidationErrors', errors: Array<
        | { __typename: 'FieldInvalidFormat' }
        | { __typename: 'FieldNotFound' }
        | { __typename: 'FieldNotGreaterThan' }
        | { __typename: 'FieldOutOfRange' }
        | { __typename: 'FieldRequired' }
        | { __typename: 'FieldTooLong', max: number }
        | { __typename: 'FieldTooMany' }
        | { __typename: 'FieldTooSmall' }
      > }
   };

export type AvatarIdsQueryVariables = Exact<{ [key: string]: never; }>;


export type AvatarIdsQuery = { me:
    | { __typename: 'Player', avatars: Array<{ id: string }> }
    | { __typename: 'PlayerNotRegisteredError' }
   };

export type BoardQueryVariables = Exact<{
  id: string;
}>;


export type BoardQuery = { board:
    | { __typename: 'Board', id: string, name: string, width: number, height: number, tiles: Array<
        | { __typename: 'BaseTile', x: number, y: number }
        | { __typename: 'BridgeTile', x: number, y: number }
        | { __typename: 'CardShopTile', x: number, y: number }
        | { __typename: 'CheckpointTile', x: number, y: number }
        | { __typename: 'LandTile', element: BoardTileElement, x: number, y: number }
        | { __typename: 'ProphecyShopTile', x: number, y: number }
        | { __typename: 'SanctuaryTile', x: number, y: number }
        | { __typename: 'ShrineTile', x: number, y: number }
        | { __typename: 'WarpTile', x: number, y: number }
      >, pairs: Array<{ a: { x: number, y: number }, b: { x: number, y: number } }>, defaultRules: { targetMagic: number, startingMagic: number, lapBonus: number, checkpointBonus: number, roundLimit: number, diceMin: number, diceMax: number, baseLandValue: number, lapBonusPerTerritory: number } }
    | { __typename: 'BoardNotFoundError' }
    | { __typename: 'PlayerNotRegisteredError' }
   };

export type BoardsQueryVariables = Exact<{
  after?: string | null | undefined;
}>;


export type BoardsQuery = { boards:
    | { __typename: 'BoardsConnection', edges: Array<{ node: { id: string, name: string, width: number, height: number, tileCounts: { land: number, base: number, checkpoint: number, fire: number, earth: number, water: number, wind: number, neutral: number, multi: number, warp: number, bridge: number, sanctuary: number, shrine: number, prophecyShop: number, cardShop: number }, defaultRules: { targetMagic: number, startingMagic: number, lapBonus: number, checkpointBonus: number, roundLimit: number, diceMin: number, diceMax: number, baseLandValue: number, lapBonusPerTerritory: number } } }>, pageInfo: { hasNextPage: boolean, endCursor: string | null } }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'ValidationErrors' }
   };

export type CardQueryVariables = Exact<{
  id: string;
}>;


export type CardQuery = { card:
    | { __typename: 'CardNotFoundError' }
    | { __typename: 'CreatureCardInfo', id: string, name: string, cost: number, rarity: CardRarity, elements: Array<CreatureElement>, attack: number, hitPoints: number, itemRestrictions: Array<ItemCategory>, placementRestrictions: Array<BoardTileElement>, effects: Array<
        | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
        | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
        | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
        | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
        | { __typename: 'ForbidMovementEffect', kind: EffectKind }
        | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
        | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
        | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
        | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
        | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
        | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
        | { __typename: 'StrikeFirstEffect', kind: EffectKind }
        | { __typename: 'StrikeLastEffect', kind: EffectKind }
        | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
        | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
      > }
    | { __typename: 'ItemCardInfo', id: string, name: string, cost: number, rarity: CardRarity, category: ItemCategory, effects: Array<
        | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
        | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
        | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
        | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
        | { __typename: 'ForbidMovementEffect', kind: EffectKind }
        | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
        | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
        | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
        | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
        | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
        | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
        | { __typename: 'StrikeFirstEffect', kind: EffectKind }
        | { __typename: 'StrikeLastEffect', kind: EffectKind }
        | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
        | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
      > }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity, effect:
        | { __typename: 'DamageSpellEffect', amount: number }
        | { __typename: 'DrawCardsSpellEffect', count: number }
        | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
        | { __typename: 'GainMagicSpellEffect', perLap: number }
        | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
       | null }
   };

export type CollectionQueryVariables = Exact<{
  filter?: CollectionFilter | null | undefined;
  after?: string | null | undefined;
}>;


export type CollectionQuery = { me:
    | { __typename: 'Player', collection:
        | { __typename: 'CollectionCardConnection', edges: Array<{ node: { count: number, card:
                | { __typename: 'CreatureCardInfo', elements: Array<CreatureElement>, attack: number, hitPoints: number, itemRestrictions: Array<ItemCategory>, placementRestrictions: Array<BoardTileElement>, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                    | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                    | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                    | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                    | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                    | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                    | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                    | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                    | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                    | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                    | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                    | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                    | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                    | { __typename: 'StrikeLastEffect', kind: EffectKind }
                    | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                    | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
                  > }
                | { __typename: 'ItemCardInfo', category: ItemCategory, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                    | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                    | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                    | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                    | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                    | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                    | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                    | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                    | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                    | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                    | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                    | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                    | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                    | { __typename: 'StrikeLastEffect', kind: EffectKind }
                    | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                    | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
                  > }
                | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity, effect:
                    | { __typename: 'DamageSpellEffect', amount: number }
                    | { __typename: 'DrawCardsSpellEffect', count: number }
                    | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
                    | { __typename: 'GainMagicSpellEffect', perLap: number }
                    | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
                   | null }
               } }>, pageInfo: { hasNextPage: boolean, endCursor: string | null } }
        | { __typename: 'ValidationErrors' }
       }
    | { __typename: 'PlayerNotRegisteredError' }
   };

export type PlayerDeckQueryVariables = Exact<{
  id: string;
}>;


export type PlayerDeckQuery = { deck:
    | { __typename: 'Deck', id: string, name: string, totalCount: number, cards: Array<{ count: number, card:
          | { __typename: 'CreatureCardInfo', elements: Array<CreatureElement>, attack: number, hitPoints: number, itemRestrictions: Array<ItemCategory>, placementRestrictions: Array<BoardTileElement>, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
              | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
              | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
              | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
              | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
              | { __typename: 'ForbidMovementEffect', kind: EffectKind }
              | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
              | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
              | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
              | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
              | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
              | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
              | { __typename: 'StrikeFirstEffect', kind: EffectKind }
              | { __typename: 'StrikeLastEffect', kind: EffectKind }
              | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
              | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
            > }
          | { __typename: 'ItemCardInfo', category: ItemCategory, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
              | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
              | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
              | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
              | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
              | { __typename: 'ForbidMovementEffect', kind: EffectKind }
              | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
              | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
              | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
              | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
              | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
              | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
              | { __typename: 'StrikeFirstEffect', kind: EffectKind }
              | { __typename: 'StrikeLastEffect', kind: EffectKind }
              | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
              | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
            > }
          | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity, effect:
              | { __typename: 'DamageSpellEffect', amount: number }
              | { __typename: 'DrawCardsSpellEffect', count: number }
              | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
              | { __typename: 'GainMagicSpellEffect', perLap: number }
              | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
             | null }
         }> }
    | { __typename: 'DeckNotFoundError' }
    | { __typename: 'PlayerNotRegisteredError' }
   };

export type PlayerDecksQueryVariables = Exact<{ [key: string]: never; }>;


export type PlayerDecksQuery = { me:
    | { __typename: 'Player', decks: Array<{ id: string, name: string, totalCount: number, typeCounts: { creature: number, item: number, spell: number } }> }
    | { __typename: 'PlayerNotRegisteredError' }
   };

export type MatchScreenQueryVariables = Exact<{
  id: string;
}>;


export type MatchScreenQuery = { match:
    | { __typename: 'Match', id: string, roomId: string | null, number: number | null, revision: number, round: number, phase: MatchPhase, actionChoices: Array<MatchAction>, dice: number | null, remainingSteps: number, placeChoices: Array<number>, invadeChoices: Array<number>, itemChoices: Array<number>, creatureAsItemChoices: Array<number>, currentParticipant: number | null, awaitingParticipant: number | null, pathChoices: Array<{ x: number, y: number }>, pathStops: Array<{ x: number, y: number }>, spellChoices: Array<{ handIndex: number, targets: Array<number>, targetPositions: Array<{ x: number, y: number }> }>, placeUnselectables: Array<{ handIndex: number, reasons: Array<MatchUnselectableReason> }>, invadeUnselectables: Array<{ handIndex: number, reasons: Array<MatchUnselectableReason> }>, spellUnselectables: Array<{ handIndex: number, reasons: Array<MatchUnselectableReason> }>, itemUnselectables: Array<{ handIndex: number, reasons: Array<MatchUnselectableReason> }>, exchangeUnselectables: Array<{ handIndex: number, reasons: Array<MatchUnselectableReason>, position: { x: number, y: number } }>, relinquishChoices: Array<{ x: number, y: number }>, moveChoices: Array<{ from: { x: number, y: number }, to: { x: number, y: number } }>, lands: Array<{ level: number, element: BoardTileElement, position: { x: number, y: number } }>, levelUpChoices: Array<{ level: number, magic: number, position: { x: number, y: number } }>, exchangeChoices: Array<{ handIndex: number, magic: number, position: { x: number, y: number } }>, elementChangeChoices: Array<{ element: BoardTileElement, magic: number, position: { x: number, y: number } }>, invasion: { hitPoints: number, position: { x: number, y: number }, card: { __typename: 'CreatureCardInfo', id: string, name: string, cost: number, rarity: CardRarity, elements: Array<CreatureElement>, attack: number, hitPoints: number } } | null, territories: Array<{ owner: number, chainCount: number, value: number, toll: number, relinquishMagic: number, position: { x: number, y: number }, creature: { id: number, hitPoints: number, card: { __typename: 'CreatureCardInfo', id: string, name: string, cost: number, rarity: CardRarity, elements: Array<CreatureElement>, attack: number, hitPoints: number, itemRestrictions: Array<ItemCategory>, placementRestrictions: Array<BoardTileElement>, effects: Array<
              | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
              | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
              | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
              | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
              | { __typename: 'ForbidMovementEffect', kind: EffectKind }
              | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
              | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
              | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
              | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
              | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
              | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
              | { __typename: 'StrikeFirstEffect', kind: EffectKind }
              | { __typename: 'StrikeLastEffect', kind: EffectKind }
              | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
              | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
            > } } }>, outcome: { winners: Array<number>, reason: MatchEndReason, ranks: Array<number> } | null, rewardPacks: Array<{ key: string, name: string }>, rules: { targetMagic: number, startingMagic: number, lapBonus: number, checkpointBonus: number, roundLimit: number, diceMin: number, diceMax: number, baseLandValue: number, lapBonusPerTerritory: number, maxHandCards: number, startingHandCards: number, tollPercentage: number, relinquishPercentage: number }, board: { width: number, height: number, tiles: Array<
          | { __typename: 'BaseTile', x: number, y: number }
          | { __typename: 'BridgeTile', x: number, y: number }
          | { __typename: 'CardShopTile', x: number, y: number }
          | { __typename: 'CheckpointTile', x: number, y: number }
          | { __typename: 'LandTile', element: BoardTileElement, x: number, y: number }
          | { __typename: 'ProphecyShopTile', x: number, y: number }
          | { __typename: 'SanctuaryTile', x: number, y: number }
          | { __typename: 'ShrineTile', x: number, y: number }
          | { __typename: 'WarpTile', x: number, y: number }
        >, pairs: Array<{ a: { x: number, y: number }, b: { x: number, y: number } }> }, participants: Array<{ kind: MatchParticipantKind, playerId: string | null, magic: number, totalMagic: number, drawPileCount: number, turnOrder: number, laps: number, rewardReceived: boolean, avatar: { name: string }, position: { x: number, y: number }, hand: Array<
          | { __typename: 'CreatureCardInfo', elements: Array<CreatureElement>, attack: number, hitPoints: number, itemRestrictions: Array<ItemCategory>, placementRestrictions: Array<BoardTileElement>, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
              | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
              | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
              | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
              | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
              | { __typename: 'ForbidMovementEffect', kind: EffectKind }
              | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
              | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
              | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
              | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
              | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
              | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
              | { __typename: 'StrikeFirstEffect', kind: EffectKind }
              | { __typename: 'StrikeLastEffect', kind: EffectKind }
              | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
              | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
            > }
          | { __typename: 'ItemCardInfo', category: ItemCategory, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
              | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
              | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
              | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
              | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
              | { __typename: 'ForbidMovementEffect', kind: EffectKind }
              | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
              | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
              | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
              | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
              | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
              | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
              | { __typename: 'StrikeFirstEffect', kind: EffectKind }
              | { __typename: 'StrikeLastEffect', kind: EffectKind }
              | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
              | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
            > }
          | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity, effect:
              | { __typename: 'DamageSpellEffect', amount: number }
              | { __typename: 'DrawCardsSpellEffect', count: number }
              | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
              | { __typename: 'GainMagicSpellEffect', perLap: number }
              | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
             | null }
        >, discardPile: Array<
          | { id: string, name: string }
          | { id: string, name: string }
          | { id: string, name: string }
        >, lastingSpellEffect: { remainingTurns: number, effect:
            | { __typename: 'DamageSpellEffect' }
            | { __typename: 'DrawCardsSpellEffect' }
            | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
            | { __typename: 'GainMagicSpellEffect' }
            | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
           } | null, passedCheckpoints: Array<{ x: number, y: number }>, rewardCards: Array<
          | { name: string }
          | { name: string }
          | { name: string }
        > }> }
    | { __typename: 'MatchNotFoundError' }
    | { __typename: 'PlayerNotRegisteredError' }
   };

export type MatchEventsQueryVariables = Exact<{
  id: string;
  after: number;
}>;


export type MatchEventsQuery = { matchEvents:
    | { __typename: 'MatchEventList', events: Array<
        | { __typename: 'MatchAllRewardsReceivedEvent', revision: number, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchBattleCreatureEffectActivatedEvent', side: MatchBattleSide, revision: number, card:
            | { __typename: 'CreatureCardInfo', elements: Array<CreatureElement>, attack: number, hitPoints: number, itemRestrictions: Array<ItemCategory>, placementRestrictions: Array<BoardTileElement>, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'ItemCardInfo', category: ItemCategory, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity, effect:
                | { __typename: 'DamageSpellEffect', amount: number }
                | { __typename: 'DrawCardsSpellEffect', count: number }
                | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
                | { __typename: 'GainMagicSpellEffect', perLap: number }
                | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
               | null }
          , change: { attackDelta: number, hitPointsDelta: number, attack: number, hitPoints: number } | null, activatedEffect:
            | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
            | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
            | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
            | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
            | { __typename: 'ForbidMovementEffect', kind: EffectKind }
            | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
            | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
            | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
            | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
            | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
            | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
            | { __typename: 'StrikeFirstEffect', kind: EffectKind }
            | { __typename: 'StrikeLastEffect', kind: EffectKind }
            | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
            | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
          , changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchBattleItemEffectActivatedEvent', side: MatchBattleSide, revision: number, card:
            | { __typename: 'CreatureCardInfo', elements: Array<CreatureElement>, attack: number, hitPoints: number, itemRestrictions: Array<ItemCategory>, placementRestrictions: Array<BoardTileElement>, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'ItemCardInfo', category: ItemCategory, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity, effect:
                | { __typename: 'DamageSpellEffect', amount: number }
                | { __typename: 'DrawCardsSpellEffect', count: number }
                | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
                | { __typename: 'GainMagicSpellEffect', perLap: number }
                | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
               | null }
          , activatedEffect:
            | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
            | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
            | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
            | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
            | { __typename: 'ForbidMovementEffect', kind: EffectKind }
            | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
            | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
            | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
            | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
            | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
            | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
            | { __typename: 'StrikeFirstEffect', kind: EffectKind }
            | { __typename: 'StrikeLastEffect', kind: EffectKind }
            | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
            | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
          , opponentChange: { attackDelta: number, hitPointsDelta: number, attack: number, hitPoints: number } | null, change: { attackDelta: number, hitPointsDelta: number, attack: number, hitPoints: number } | null, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchBattleStartedEvent', revision: number, attacker: { attack: number, hitPoints: number }, defender: { attack: number, hitPoints: number }, attackerItem:
            | { __typename: 'CreatureCardInfo', elements: Array<CreatureElement>, attack: number, hitPoints: number, itemRestrictions: Array<ItemCategory>, placementRestrictions: Array<BoardTileElement>, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'ItemCardInfo', category: ItemCategory, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity, effect:
                | { __typename: 'DamageSpellEffect', amount: number }
                | { __typename: 'DrawCardsSpellEffect', count: number }
                | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
                | { __typename: 'GainMagicSpellEffect', perLap: number }
                | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
               | null }
           | null, defenderItem:
            | { __typename: 'CreatureCardInfo', elements: Array<CreatureElement>, attack: number, hitPoints: number, itemRestrictions: Array<ItemCategory>, placementRestrictions: Array<BoardTileElement>, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'ItemCardInfo', category: ItemCategory, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity, effect:
                | { __typename: 'DamageSpellEffect', amount: number }
                | { __typename: 'DrawCardsSpellEffect', count: number }
                | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
                | { __typename: 'GainMagicSpellEffect', perLap: number }
                | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
               | null }
           | null, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchBattleSupportEffectActivatedEvent', side: MatchBattleSide, bonusPerTerritory: number, revision: number, positions: Array<{ x: number, y: number }>, change: { attackDelta: number, hitPointsDelta: number, attack: number, hitPoints: number } | null, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchBattleTerrainEffectActivatedEvent', side: MatchBattleSide, element: BoardTileElement, level: number, bonusPerLevel: number, revision: number, change: { attackDelta: number, hitPointsDelta: number, attack: number, hitPoints: number } | null, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchBoardCreatureDestroyedEvent', participant: number, owner: number, revision: number, position: { x: number, y: number }, card:
            | { __typename: 'CreatureCardInfo', id: string, name: string, cost: number, rarity: CardRarity }
            | { __typename: 'ItemCardInfo', id: string, name: string, cost: number, rarity: CardRarity }
            | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity }
          , changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchCardDiscardedEvent', participant: number, handIndex: number, revision: number, card:
            | { __typename: 'CreatureCardInfo', elements: Array<CreatureElement>, attack: number, hitPoints: number, itemRestrictions: Array<ItemCategory>, placementRestrictions: Array<BoardTileElement>, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'ItemCardInfo', category: ItemCategory, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity, effect:
                | { __typename: 'DamageSpellEffect', amount: number }
                | { __typename: 'DrawCardsSpellEffect', count: number }
                | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
                | { __typename: 'GainMagicSpellEffect', perLap: number }
                | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
               | null }
          , changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchCardDrawnEvent', participant: number, revision: number, card:
            | { __typename: 'CreatureCardInfo', elements: Array<CreatureElement>, attack: number, hitPoints: number, itemRestrictions: Array<ItemCategory>, placementRestrictions: Array<BoardTileElement>, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'ItemCardInfo', category: ItemCategory, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity, effect:
                | { __typename: 'DamageSpellEffect', amount: number }
                | { __typename: 'DrawCardsSpellEffect', count: number }
                | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
                | { __typename: 'GainMagicSpellEffect', perLap: number }
                | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
               | null }
          , changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchCardReturnedToHandEvent', participant: number, owner: number, revision: number, card:
            | { __typename: 'CreatureCardInfo', elements: Array<CreatureElement>, attack: number, hitPoints: number, itemRestrictions: Array<ItemCategory>, placementRestrictions: Array<BoardTileElement>, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'ItemCardInfo', category: ItemCategory, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity, effect:
                | { __typename: 'DamageSpellEffect', amount: number }
                | { __typename: 'DrawCardsSpellEffect', count: number }
                | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
                | { __typename: 'GainMagicSpellEffect', perLap: number }
                | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
               | null }
          , changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchCheckpointPassedEvent', participant: number, magic: number, revision: number, checkpoint: { x: number, y: number }, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchCreatedEvent', revision: number, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchCreatureAsItemChosenEvent', participant: number, itemChoices: Array<number>, creatureAsItemChoices: Array<number>, handIndex: number, revision: number, card:
            | { __typename: 'CreatureCardInfo', elements: Array<CreatureElement>, attack: number, hitPoints: number, itemRestrictions: Array<ItemCategory>, placementRestrictions: Array<BoardTileElement>, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'ItemCardInfo', category: ItemCategory, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity, effect:
                | { __typename: 'DamageSpellEffect', amount: number }
                | { __typename: 'DrawCardsSpellEffect', count: number }
                | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
                | { __typename: 'GainMagicSpellEffect', perLap: number }
                | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
               | null }
          , changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchCreatureExchangedEvent', participant: number, handIndex: number, creature: number, cost: number, revision: number, exchangeChoices: Array<{ handIndex: number }>, exchangeUnselectables: Array<{ handIndex: number, reasons: Array<MatchUnselectableReason>, position: { x: number, y: number } }>, position: { x: number, y: number }, card:
            | { __typename: 'CreatureCardInfo', elements: Array<CreatureElement>, attack: number, hitPoints: number, itemRestrictions: Array<ItemCategory>, placementRestrictions: Array<BoardTileElement>, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'ItemCardInfo', category: ItemCategory, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity, effect:
                | { __typename: 'DamageSpellEffect', amount: number }
                | { __typename: 'DrawCardsSpellEffect', count: number }
                | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
                | { __typename: 'GainMagicSpellEffect', perLap: number }
                | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
               | null }
          , returnedCard:
            | { __typename: 'CreatureCardInfo', elements: Array<CreatureElement>, attack: number, hitPoints: number, itemRestrictions: Array<ItemCategory>, placementRestrictions: Array<BoardTileElement>, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'ItemCardInfo', category: ItemCategory, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity, effect:
                | { __typename: 'DamageSpellEffect', amount: number }
                | { __typename: 'DrawCardsSpellEffect', count: number }
                | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
                | { __typename: 'GainMagicSpellEffect', perLap: number }
                | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
               | null }
          , changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchCreatureMovedEvent', participant: number, creature: number, revision: number, from: { x: number, y: number }, to: { x: number, y: number }, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchCreaturePlacedEvent', participant: number, placeChoices: Array<number>, handIndex: number, creature: number, cost: number, revision: number, placeUnselectables: Array<{ handIndex: number, reasons: Array<MatchUnselectableReason> }>, card:
            | { __typename: 'CreatureCardInfo', elements: Array<CreatureElement>, attack: number, hitPoints: number, itemRestrictions: Array<ItemCategory>, placementRestrictions: Array<BoardTileElement>, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'ItemCardInfo', category: ItemCategory, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity, effect:
                | { __typename: 'DamageSpellEffect', amount: number }
                | { __typename: 'DrawCardsSpellEffect', count: number }
                | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
                | { __typename: 'GainMagicSpellEffect', perLap: number }
                | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
               | null }
          , position: { x: number, y: number }, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchCreatureStruckEvent', striker: MatchBattleSide, attack: number, damage: number, remainingHitPoints: number, revision: number, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchCreatureUsedAsItemEvent', participant: number, handIndex: number, cost: number, revision: number, card:
            | { __typename: 'CreatureCardInfo', elements: Array<CreatureElement>, attack: number, hitPoints: number, itemRestrictions: Array<ItemCategory>, placementRestrictions: Array<BoardTileElement>, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'ItemCardInfo', category: ItemCategory, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity, effect:
                | { __typename: 'DamageSpellEffect', amount: number }
                | { __typename: 'DrawCardsSpellEffect', count: number }
                | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
                | { __typename: 'GainMagicSpellEffect', perLap: number }
                | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
               | null }
          , changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchDefendingCreatureDestroyedEvent', participant: number, owner: number, revision: number, position: { x: number, y: number }, card:
            | { __typename: 'CreatureCardInfo', id: string, name: string, cost: number, rarity: CardRarity }
            | { __typename: 'ItemCardInfo', id: string, name: string, cost: number, rarity: CardRarity }
            | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity }
          , changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchDestructionCreatureEffectActivatedEvent', participant: number, owner: number, revision: number, card:
            | { __typename: 'CreatureCardInfo', elements: Array<CreatureElement>, attack: number, hitPoints: number, itemRestrictions: Array<ItemCategory>, placementRestrictions: Array<BoardTileElement>, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'ItemCardInfo', category: ItemCategory, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity, effect:
                | { __typename: 'DamageSpellEffect', amount: number }
                | { __typename: 'DrawCardsSpellEffect', count: number }
                | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
                | { __typename: 'GainMagicSpellEffect', perLap: number }
                | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
               | null }
          , activatedEffect:
            | { __typename: 'AttackModifierEffect', kind: EffectKind }
            | { __typename: 'AttackMultiplierEffect', kind: EffectKind }
            | { __typename: 'AttackOverrideEffect', kind: EffectKind }
            | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
            | { __typename: 'ForbidMovementEffect', kind: EffectKind }
            | { __typename: 'GainMagicOnDestructionEffect', amount: number, kind: EffectKind }
            | { __typename: 'HitPointsModifierEffect', kind: EffectKind }
            | { __typename: 'HitPointsOverrideEffect', kind: EffectKind }
            | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
            | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind }
            | { __typename: 'ReturnToHandOnDestructionEffect', kind: EffectKind }
            | { __typename: 'StrikeFirstEffect', kind: EffectKind }
            | { __typename: 'StrikeLastEffect', kind: EffectKind }
            | { __typename: 'TollMultiplierEffect', kind: EffectKind }
            | { __typename: 'UseCreatureAsItemEffect', kind: EffectKind }
          , changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchDiceRolledEvent', participant: number, value: number, dice: Array<number>, revision: number, spellEffect:
            | { __typename: 'DamageSpellEffect' }
            | { __typename: 'DrawCardsSpellEffect' }
            | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
            | { __typename: 'GainMagicSpellEffect' }
            | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
           | null, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchDiscardPileShuffledEvent', participant: number, drawPileCount: number, revision: number, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchDrawPilesShuffledEvent', revision: number, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchEndedEvent', winners: Array<number>, ranks: Array<number>, reason: MatchEndReason, revision: number, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchHandLimitExceededEvent', participant: number, handCount: number, maxHandCards: number, revision: number, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchHandsDealtEvent', cards: number, revision: number, hands: Array<{ participant: number, drawPileCount: number, cards: Array<
              | { __typename: 'CreatureCardInfo', elements: Array<CreatureElement>, attack: number, hitPoints: number, itemRestrictions: Array<ItemCategory>, placementRestrictions: Array<BoardTileElement>, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                  | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                  | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                  | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                  | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                  | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                  | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                  | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                  | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                  | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                  | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                  | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                  | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                  | { __typename: 'StrikeLastEffect', kind: EffectKind }
                  | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                  | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
                > }
              | { __typename: 'ItemCardInfo', category: ItemCategory, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                  | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                  | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                  | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                  | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                  | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                  | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                  | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                  | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                  | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                  | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                  | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                  | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                  | { __typename: 'StrikeLastEffect', kind: EffectKind }
                  | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                  | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
                > }
              | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity, effect:
                  | { __typename: 'DamageSpellEffect', amount: number }
                  | { __typename: 'DrawCardsSpellEffect', count: number }
                  | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
                  | { __typename: 'GainMagicSpellEffect', perLap: number }
                  | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
                 | null }
            > }>, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchInvadingCreatureDestroyedEvent', participant: number, revision: number, position: { x: number, y: number }, card:
            | { __typename: 'CreatureCardInfo', id: string, name: string, cost: number, rarity: CardRarity }
            | { __typename: 'ItemCardInfo', id: string, name: string, cost: number, rarity: CardRarity }
            | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity }
          , changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchInvasionFailedEvent', participant: number, territoryHitPoints: number, returnedHitPoints: number | null, returnedToHand: boolean, revision: number, returnedTo: { x: number, y: number } | null, position: { x: number, y: number }, card:
            | { __typename: 'CreatureCardInfo', elements: Array<CreatureElement>, attack: number, hitPoints: number, itemRestrictions: Array<ItemCategory>, placementRestrictions: Array<BoardTileElement>, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'ItemCardInfo', category: ItemCategory, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity, effect:
                | { __typename: 'DamageSpellEffect', amount: number }
                | { __typename: 'DrawCardsSpellEffect', count: number }
                | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
                | { __typename: 'GainMagicSpellEffect', perLap: number }
                | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
               | null }
          , changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchInvasionSucceededEvent', participant: number, creature: number, territoryHitPoints: number, revision: number, position: { x: number, y: number }, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchItemChoiceConcealedEvent', participant: number, revision: number, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchItemChosenEvent', participant: number, itemChoices: Array<number>, creatureAsItemChoices: Array<number>, handIndex: number, revision: number, card:
            | { __typename: 'CreatureCardInfo', elements: Array<CreatureElement>, attack: number, hitPoints: number, itemRestrictions: Array<ItemCategory>, placementRestrictions: Array<BoardTileElement>, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'ItemCardInfo', category: ItemCategory, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity, effect:
                | { __typename: 'DamageSpellEffect', amount: number }
                | { __typename: 'DrawCardsSpellEffect', count: number }
                | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
                | { __typename: 'GainMagicSpellEffect', perLap: number }
                | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
               | null }
          , changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchItemSkippedEvent', participant: number, itemChoices: Array<number>, creatureAsItemChoices: Array<number>, revision: number, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchItemUsedEvent', participant: number, handIndex: number, cost: number, revision: number, card:
            | { __typename: 'CreatureCardInfo', elements: Array<CreatureElement>, attack: number, hitPoints: number, itemRestrictions: Array<ItemCategory>, placementRestrictions: Array<BoardTileElement>, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'ItemCardInfo', category: ItemCategory, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity, effect:
                | { __typename: 'DamageSpellEffect', amount: number }
                | { __typename: 'DrawCardsSpellEffect', count: number }
                | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
                | { __typename: 'GainMagicSpellEffect', perLap: number }
                | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
               | null }
          , changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchLandElementChangedEvent', participant: number, element: BoardTileElement, magic: number, baseLandValue: number, multiplier: number, revision: number, position: { x: number, y: number }, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchLandLeveledUpEvent', participant: number, level: number, magic: number, revision: number, position: { x: number, y: number }, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchLapCompletedEvent', participant: number, magic: number, lapBonus: number, territoryBonus: number, territoryCount: number, lapBonusPerTerritory: number, revision: number, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchLapCreatureHitPointsRecoveredEvent', participant: number, creature: number, amount: number, hitPoints: number, revision: number, position: { x: number, y: number }, card:
            | { __typename: 'CreatureCardInfo', id: string, name: string, cost: number, rarity: CardRarity }
            | { __typename: 'ItemCardInfo', id: string, name: string, cost: number, rarity: CardRarity }
            | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity }
          , changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchMagicDepletedEvent', participant: number, magic: number, revision: number, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchMagicGainedEvent', participant: number, magic: number, laps: number, magicPerLap: number, revision: number, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchMagicReceivedEvent', participant: number, owner: number, magic: number, revision: number, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchPieceMovedEvent', participant: number, revision: number, to: { x: number, y: number }, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchRewardDrawnEvent', participant: number, pack: string, revision: number, rewardCards: Array<
            | { name: string }
            | { name: string }
            | { name: string }
          >, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchSpellCreatureDamagedEvent', participant: number, creature: number, damage: number, remainingHitPoints: number, revision: number, position: { x: number, y: number }, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchSpellEffectEndedEvent', participant: number, revision: number, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchSpellEffectStartedEvent', participant: number, target: number, revision: number, effect: { remainingTurns: number, effect:
              | { __typename: 'DamageSpellEffect' }
              | { __typename: 'DrawCardsSpellEffect' }
              | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
              | { __typename: 'GainMagicSpellEffect' }
              | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
             }, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchSpellUsedEvent', participant: number, handIndex: number, cost: number, revision: number, spellChoices: Array<{ handIndex: number }>, spellUnselectables: Array<{ handIndex: number, reasons: Array<MatchUnselectableReason> }>, card:
            | { __typename: 'CreatureCardInfo', id: string, name: string, cost: number, rarity: CardRarity }
            | { __typename: 'ItemCardInfo', id: string, name: string, cost: number, rarity: CardRarity }
            | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity }
          , changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchTerritoryInvadedByMoveEvent', participant: number, creature: number, revision: number, from: { x: number, y: number }, position: { x: number, y: number }, card:
            | { __typename: 'CreatureCardInfo', elements: Array<CreatureElement>, attack: number, hitPoints: number, itemRestrictions: Array<ItemCategory>, placementRestrictions: Array<BoardTileElement>, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'ItemCardInfo', category: ItemCategory, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity, effect:
                | { __typename: 'DamageSpellEffect', amount: number }
                | { __typename: 'DrawCardsSpellEffect', count: number }
                | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
                | { __typename: 'GainMagicSpellEffect', perLap: number }
                | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
               | null }
          , defendingCreatureCard:
            | { name: string }
            | { name: string }
            | { name: string }
          , changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchTerritoryInvadedEvent', participant: number, invadeChoices: Array<number>, handIndex: number, cost: number, revision: number, invadeUnselectables: Array<{ handIndex: number, reasons: Array<MatchUnselectableReason> }>, card:
            | { __typename: 'CreatureCardInfo', elements: Array<CreatureElement>, attack: number, hitPoints: number, itemRestrictions: Array<ItemCategory>, placementRestrictions: Array<BoardTileElement>, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'ItemCardInfo', category: ItemCategory, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity, effect:
                | { __typename: 'DamageSpellEffect', amount: number }
                | { __typename: 'DrawCardsSpellEffect', count: number }
                | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
                | { __typename: 'GainMagicSpellEffect', perLap: number }
                | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
               | null }
          , position: { x: number, y: number }, defendingCreatureCard:
            | { name: string }
            | { name: string }
            | { name: string }
          , changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchTerritoryRelinquishedEvent', participant: number, creature: number, magic: number, revision: number, position: { x: number, y: number }, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchTollCreatureEffectActivatedEvent', percent: number, toll: number, multipliedToll: number, revision: number, position: { x: number, y: number }, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchTollPaidEvent', participant: number, owner: number, magic: number, revision: number, position: { x: number, y: number }, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchTurnEndedEvent', participant: number, revision: number, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
        | { __typename: 'MatchTurnOrderDecidedEvent', order: Array<number>, revision: number, changes: { phase: MatchPhase | null, totalMagics: Array<{ participant: number, totalMagic: number }>, territoryValues: Array<{ value: number, toll: number, level: number, chainCount: number, previousChainCount: number | null, position: { x: number, y: number } }> } }
      > }
    | { __typename: 'MatchNotFoundError' }
    | { __typename: 'PlayerNotRegisteredError' }
   };

export type DrawMatchCardMutationVariables = Exact<{
  input: DrawMatchCardInput;
}>;


export type DrawMatchCardMutation = { drawMatchCard:
    | { __typename: 'DrawMatchCardSuccess' }
    | { __typename: 'MatchNotFoundError' }
    | { __typename: 'MatchNotYourTurnError' }
    | { __typename: 'MatchPhaseNotAllowedError' }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RevisionConflictError' }
   };

export type DiscardMatchCardMutationVariables = Exact<{
  input: DiscardMatchCardInput;
}>;


export type DiscardMatchCardMutation = { discardMatchCard:
    | { __typename: 'DiscardMatchCardSuccess' }
    | { __typename: 'MatchNotFoundError' }
    | { __typename: 'MatchNotYourTurnError' }
    | { __typename: 'MatchPhaseNotAllowedError' }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RevisionConflictError' }
    | { __typename: 'ValidationErrors', errors: Array<
        | { __typename: 'FieldInvalidFormat', field: string }
        | { __typename: 'FieldNotFound', field: string }
        | { __typename: 'FieldNotGreaterThan', field: string }
        | { __typename: 'FieldOutOfRange', min: number, max: number, field: string }
        | { __typename: 'FieldRequired', field: string }
        | { __typename: 'FieldTooLong', field: string }
        | { __typename: 'FieldTooMany', field: string }
        | { __typename: 'FieldTooSmall', field: string }
      > }
   };

export type UseMatchSpellMutationVariables = Exact<{
  input: UseMatchSpellInput;
}>;


export type UseMatchSpellMutation = { useMatchSpell:
    | { __typename: 'MatchNotFoundError' }
    | { __typename: 'MatchNotYourTurnError' }
    | { __typename: 'MatchPhaseNotAllowedError' }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RevisionConflictError' }
    | { __typename: 'UseMatchSpellSuccess' }
    | { __typename: 'ValidationErrors', errors: Array<
        | { __typename: 'FieldInvalidFormat', field: string }
        | { __typename: 'FieldNotFound', field: string }
        | { __typename: 'FieldNotGreaterThan', field: string }
        | { __typename: 'FieldOutOfRange', min: number, max: number, field: string }
        | { __typename: 'FieldRequired', field: string }
        | { __typename: 'FieldTooLong', field: string }
        | { __typename: 'FieldTooMany', field: string }
        | { __typename: 'FieldTooSmall', field: string }
      > }
   };

export type PlaceMatchCreatureMutationVariables = Exact<{
  input: PlaceMatchCreatureInput;
}>;


export type PlaceMatchCreatureMutation = { placeMatchCreature:
    | { __typename: 'MatchNotFoundError' }
    | { __typename: 'MatchNotYourTurnError' }
    | { __typename: 'MatchPhaseNotAllowedError' }
    | { __typename: 'PlaceMatchCreatureSuccess' }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RevisionConflictError' }
    | { __typename: 'ValidationErrors', errors: Array<
        | { __typename: 'FieldInvalidFormat', field: string }
        | { __typename: 'FieldNotFound', field: string }
        | { __typename: 'FieldNotGreaterThan', field: string }
        | { __typename: 'FieldOutOfRange', min: number, max: number, field: string }
        | { __typename: 'FieldRequired', field: string }
        | { __typename: 'FieldTooLong', field: string }
        | { __typename: 'FieldTooMany', field: string }
        | { __typename: 'FieldTooSmall', field: string }
      > }
   };

export type RelinquishMatchTerritoryMutationVariables = Exact<{
  input: RelinquishMatchTerritoryInput;
}>;


export type RelinquishMatchTerritoryMutation = { relinquishMatchTerritory:
    | { __typename: 'MatchNotFoundError' }
    | { __typename: 'MatchNotYourTurnError' }
    | { __typename: 'MatchPhaseNotAllowedError' }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RelinquishMatchTerritorySuccess' }
    | { __typename: 'RevisionConflictError' }
    | { __typename: 'ValidationErrors', errors: Array<
        | { __typename: 'FieldInvalidFormat', field: string }
        | { __typename: 'FieldNotFound', field: string }
        | { __typename: 'FieldNotGreaterThan', field: string }
        | { __typename: 'FieldOutOfRange', field: string }
        | { __typename: 'FieldRequired', field: string }
        | { __typename: 'FieldTooLong', field: string }
        | { __typename: 'FieldTooMany', field: string }
        | { __typename: 'FieldTooSmall', field: string }
      > }
   };

export type LevelUpMatchLandMutationVariables = Exact<{
  input: LevelUpMatchLandInput;
}>;


export type LevelUpMatchLandMutation = { levelUpMatchLand:
    | { __typename: 'LevelUpMatchLandSuccess' }
    | { __typename: 'MatchNotFoundError' }
    | { __typename: 'MatchNotYourTurnError' }
    | { __typename: 'MatchPhaseNotAllowedError' }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RevisionConflictError' }
    | { __typename: 'ValidationErrors', errors: Array<
        | { __typename: 'FieldInvalidFormat', field: string }
        | { __typename: 'FieldNotFound', field: string }
        | { __typename: 'FieldNotGreaterThan', field: string }
        | { __typename: 'FieldOutOfRange', field: string }
        | { __typename: 'FieldRequired', field: string }
        | { __typename: 'FieldTooLong', field: string }
        | { __typename: 'FieldTooMany', field: string }
        | { __typename: 'FieldTooSmall', field: string }
      > }
   };

export type MoveMatchCreatureMutationVariables = Exact<{
  input: MoveMatchCreatureInput;
}>;


export type MoveMatchCreatureMutation = { moveMatchCreature:
    | { __typename: 'MatchNotFoundError' }
    | { __typename: 'MatchNotYourTurnError' }
    | { __typename: 'MatchPhaseNotAllowedError' }
    | { __typename: 'MoveMatchCreatureSuccess' }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RevisionConflictError' }
    | { __typename: 'ValidationErrors', errors: Array<
        | { __typename: 'FieldInvalidFormat', field: string }
        | { __typename: 'FieldNotFound', field: string }
        | { __typename: 'FieldNotGreaterThan', field: string }
        | { __typename: 'FieldOutOfRange', field: string }
        | { __typename: 'FieldRequired', field: string }
        | { __typename: 'FieldTooLong', field: string }
        | { __typename: 'FieldTooMany', field: string }
        | { __typename: 'FieldTooSmall', field: string }
      > }
   };

export type ChangeMatchLandElementMutationVariables = Exact<{
  input: ChangeMatchLandElementInput;
}>;


export type ChangeMatchLandElementMutation = { changeMatchLandElement:
    | { __typename: 'ChangeMatchLandElementSuccess' }
    | { __typename: 'MatchNotFoundError' }
    | { __typename: 'MatchNotYourTurnError' }
    | { __typename: 'MatchPhaseNotAllowedError' }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RevisionConflictError' }
    | { __typename: 'ValidationErrors', errors: Array<
        | { __typename: 'FieldInvalidFormat', field: string }
        | { __typename: 'FieldNotFound', field: string }
        | { __typename: 'FieldNotGreaterThan', field: string }
        | { __typename: 'FieldOutOfRange', field: string }
        | { __typename: 'FieldRequired', field: string }
        | { __typename: 'FieldTooLong', field: string }
        | { __typename: 'FieldTooMany', field: string }
        | { __typename: 'FieldTooSmall', field: string }
      > }
   };

export type ExchangeMatchCreatureMutationVariables = Exact<{
  input: ExchangeMatchCreatureInput;
}>;


export type ExchangeMatchCreatureMutation = { exchangeMatchCreature:
    | { __typename: 'ExchangeMatchCreatureSuccess' }
    | { __typename: 'MatchNotFoundError' }
    | { __typename: 'MatchNotYourTurnError' }
    | { __typename: 'MatchPhaseNotAllowedError' }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RevisionConflictError' }
    | { __typename: 'ValidationErrors', errors: Array<
        | { __typename: 'FieldInvalidFormat', field: string }
        | { __typename: 'FieldNotFound', field: string }
        | { __typename: 'FieldNotGreaterThan', field: string }
        | { __typename: 'FieldOutOfRange', field: string }
        | { __typename: 'FieldRequired', field: string }
        | { __typename: 'FieldTooLong', field: string }
        | { __typename: 'FieldTooMany', field: string }
        | { __typename: 'FieldTooSmall', field: string }
      > }
   };

export type RollMatchDiceMutationVariables = Exact<{
  input: RollMatchDiceInput;
}>;


export type RollMatchDiceMutation = { rollMatchDice:
    | { __typename: 'MatchNotFoundError' }
    | { __typename: 'MatchNotYourTurnError' }
    | { __typename: 'MatchPhaseNotAllowedError' }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RevisionConflictError' }
    | { __typename: 'RollMatchDiceSuccess' }
   };

export type ChooseMatchPathMutationVariables = Exact<{
  input: ChooseMatchPathInput;
}>;


export type ChooseMatchPathMutation = { chooseMatchPath:
    | { __typename: 'ChooseMatchPathSuccess' }
    | { __typename: 'MatchNotFoundError' }
    | { __typename: 'MatchNotYourTurnError' }
    | { __typename: 'MatchPhaseNotAllowedError' }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RevisionConflictError' }
    | { __typename: 'ValidationErrors', errors: Array<
        | { __typename: 'FieldInvalidFormat', field: string }
        | { __typename: 'FieldNotFound', field: string }
        | { __typename: 'FieldNotGreaterThan', field: string }
        | { __typename: 'FieldOutOfRange', min: number, max: number, field: string }
        | { __typename: 'FieldRequired', field: string }
        | { __typename: 'FieldTooLong', field: string }
        | { __typename: 'FieldTooMany', field: string }
        | { __typename: 'FieldTooSmall', field: string }
      > }
   };

export type EndMatchTurnMutationVariables = Exact<{
  input: EndMatchTurnInput;
}>;


export type EndMatchTurnMutation = { endMatchTurn:
    | { __typename: 'EndMatchTurnSuccess' }
    | { __typename: 'MatchNotFoundError' }
    | { __typename: 'MatchNotYourTurnError' }
    | { __typename: 'MatchPhaseNotAllowedError' }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RevisionConflictError' }
   };

export type ChooseMatchRewardPackMutationVariables = Exact<{
  input: ChooseMatchRewardPackInput;
}>;


export type ChooseMatchRewardPackMutation = { chooseMatchRewardPack:
    | { __typename: 'ChooseMatchRewardPackSuccess' }
    | { __typename: 'MatchNotFoundError' }
    | { __typename: 'MatchPhaseNotAllowedError' }
    | { __typename: 'MatchRewardAlreadyReceivedError' }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RevisionConflictError' }
    | { __typename: 'ValidationErrors', errors: Array<
        | { __typename: 'FieldInvalidFormat', field: string }
        | { __typename: 'FieldNotFound', field: string }
        | { __typename: 'FieldNotGreaterThan', field: string }
        | { __typename: 'FieldOutOfRange', field: string }
        | { __typename: 'FieldRequired', field: string }
        | { __typename: 'FieldTooLong', field: string }
        | { __typename: 'FieldTooMany', field: string }
        | { __typename: 'FieldTooSmall', field: string }
      > }
   };

export type InvadeMatchTerritoryMutationVariables = Exact<{
  input: InvadeMatchTerritoryInput;
}>;


export type InvadeMatchTerritoryMutation = { invadeMatchTerritory:
    | { __typename: 'InvadeMatchTerritorySuccess' }
    | { __typename: 'MatchNotFoundError' }
    | { __typename: 'MatchNotYourTurnError' }
    | { __typename: 'MatchPhaseNotAllowedError' }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RevisionConflictError' }
    | { __typename: 'ValidationErrors', errors: Array<
        | { __typename: 'FieldInvalidFormat', field: string }
        | { __typename: 'FieldNotFound', field: string }
        | { __typename: 'FieldNotGreaterThan', field: string }
        | { __typename: 'FieldOutOfRange', min: number, max: number, field: string }
        | { __typename: 'FieldRequired', field: string }
        | { __typename: 'FieldTooLong', field: string }
        | { __typename: 'FieldTooMany', field: string }
        | { __typename: 'FieldTooSmall', field: string }
      > }
   };

export type AttackMatchTerritoryMutationVariables = Exact<{
  input: AttackMatchTerritoryInput;
}>;


export type AttackMatchTerritoryMutation = { attackMatchTerritory:
    | { __typename: 'AttackMatchTerritorySuccess' }
    | { __typename: 'MatchNotFoundError' }
    | { __typename: 'MatchNotYourTurnError' }
    | { __typename: 'MatchPhaseNotAllowedError' }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RevisionConflictError' }
    | { __typename: 'ValidationErrors', errors: Array<
        | { __typename: 'FieldInvalidFormat', field: string }
        | { __typename: 'FieldNotFound', field: string }
        | { __typename: 'FieldNotGreaterThan', field: string }
        | { __typename: 'FieldOutOfRange', min: number, max: number, field: string }
        | { __typename: 'FieldRequired', field: string }
        | { __typename: 'FieldTooLong', field: string }
        | { __typename: 'FieldTooMany', field: string }
        | { __typename: 'FieldTooSmall', field: string }
      > }
   };

export type UseMatchCreatureAsItemMutationVariables = Exact<{
  input: UseMatchCreatureAsItemInput;
}>;


export type UseMatchCreatureAsItemMutation = { useMatchCreatureAsItem:
    | { __typename: 'MatchNotFoundError' }
    | { __typename: 'MatchNotYourTurnError' }
    | { __typename: 'MatchPhaseNotAllowedError' }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RevisionConflictError' }
    | { __typename: 'UseMatchCreatureAsItemSuccess' }
    | { __typename: 'ValidationErrors', errors: Array<
        | { __typename: 'FieldInvalidFormat', field: string }
        | { __typename: 'FieldNotFound', field: string }
        | { __typename: 'FieldNotGreaterThan', field: string }
        | { __typename: 'FieldOutOfRange', field: string }
        | { __typename: 'FieldRequired', field: string }
        | { __typename: 'FieldTooLong', field: string }
        | { __typename: 'FieldTooMany', field: string }
        | { __typename: 'FieldTooSmall', field: string }
      > }
   };

export type PayMatchTollMutationVariables = Exact<{
  input: PayMatchTollInput;
}>;


export type PayMatchTollMutation = { payMatchToll:
    | { __typename: 'MatchNotFoundError' }
    | { __typename: 'MatchNotYourTurnError' }
    | { __typename: 'MatchPhaseNotAllowedError' }
    | { __typename: 'PayMatchTollSuccess' }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RevisionConflictError' }
   };

export type DefendMatchTerritoryMutationVariables = Exact<{
  input: DefendMatchTerritoryInput;
}>;


export type DefendMatchTerritoryMutation = { defendMatchTerritory:
    | { __typename: 'DefendMatchTerritorySuccess' }
    | { __typename: 'MatchNotFoundError' }
    | { __typename: 'MatchNotYourTurnError' }
    | { __typename: 'MatchPhaseNotAllowedError' }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RevisionConflictError' }
    | { __typename: 'ValidationErrors', errors: Array<
        | { __typename: 'FieldInvalidFormat', field: string }
        | { __typename: 'FieldNotFound', field: string }
        | { __typename: 'FieldNotGreaterThan', field: string }
        | { __typename: 'FieldOutOfRange', min: number, max: number, field: string }
        | { __typename: 'FieldRequired', field: string }
        | { __typename: 'FieldTooLong', field: string }
        | { __typename: 'FieldTooMany', field: string }
        | { __typename: 'FieldTooSmall', field: string }
      > }
   };

export type MatchPathCourseQueryVariables = Exact<{
  id: string;
  stop: BoardPositionInput;
  through: Array<BoardPositionInput> | BoardPositionInput;
}>;


export type MatchPathCourseQuery = { matchPathCourse:
    | { __typename: 'MatchNotFoundError' }
    | { __typename: 'MatchPathCourse', revision: number, count: number, tiles: Array<{ x: number, y: number }>, routes: Array<{ path: Array<{ x: number, y: number }>, positions: Array<{ x: number, y: number }> }> }
    | { __typename: 'PlayerNotRegisteredError' }
   };

export type NpcAvatarQueryVariables = Exact<{
  id: string;
}>;


export type NpcAvatarQuery = { npcAvatar:
    | { __typename: 'NpcAvatar', id: string, name: string, decks: Array<{ id: string, name: string, totalCount: number, cards: Array<{ count: number, card:
            | { __typename: 'CreatureCardInfo', elements: Array<CreatureElement>, attack: number, hitPoints: number, itemRestrictions: Array<ItemCategory>, placementRestrictions: Array<BoardTileElement>, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'ItemCardInfo', category: ItemCategory, id: string, name: string, cost: number, rarity: CardRarity, effects: Array<
                | { __typename: 'AttackModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'AttackMultiplierEffect', percent: number, kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'AttackOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'ForbidInvasionEffect', kind: EffectKind }
                | { __typename: 'ForbidMovementEffect', kind: EffectKind }
                | { __typename: 'GainMagicOnDestructionEffect', destructions: Array<EffectDestruction>, amount: number, kind: EffectKind }
                | { __typename: 'HitPointsModifierEffect', value: number, kind: EffectKind }
                | { __typename: 'HitPointsOverrideEffect', minimum: number, maximum: number, kind: EffectKind }
                | { __typename: 'NullifyOpponentTerrainEffect', kind: EffectKind }
                | { __typename: 'NullifyReceivedDamageEffect', kind: EffectKind, constraints: Array<{ elements: Array<CreatureElement>, kind: EffectConstraintKind }> }
                | { __typename: 'ReturnToHandOnDestructionEffect', destructions: Array<EffectDestruction>, kind: EffectKind }
                | { __typename: 'StrikeFirstEffect', kind: EffectKind }
                | { __typename: 'StrikeLastEffect', kind: EffectKind }
                | { __typename: 'TollMultiplierEffect', percent: number, kind: EffectKind }
                | { __typename: 'UseCreatureAsItemEffect', elements: Array<CreatureElement>, kind: EffectKind }
              > }
            | { __typename: 'SpellCardInfo', id: string, name: string, cost: number, rarity: CardRarity, effect:
                | { __typename: 'DamageSpellEffect', amount: number }
                | { __typename: 'DrawCardsSpellEffect', count: number }
                | { __typename: 'FixedDiceSpellEffect', value: number, turns: number }
                | { __typename: 'GainMagicSpellEffect', perLap: number }
                | { __typename: 'MultipleDiceSpellEffect', count: number, turns: number }
               | null }
           }> }> }
    | { __typename: 'NpcAvatarNotFoundError' }
    | { __typename: 'PlayerNotRegisteredError' }
   };

export type NpcAvatarsQueryVariables = Exact<{ [key: string]: never; }>;


export type NpcAvatarsQuery = { me:
    | { __typename: 'Player', npcAvatars: Array<{ id: string, name: string, decks: Array<{ id: string, name: string }> }> }
    | { __typename: 'PlayerNotRegisteredError' }
   };

export type RoomDetailQueryVariables = Exact<{
  id: string;
}>;


export type RoomDetailQuery = { room:
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'Room', id: string, revision: number, name: string, status: RoomStatus, match: { id: string } | null, matches: Array<{ id: string, number: number }>, capabilities: { changeSeats: boolean, changeMatchRules: boolean, publish: boolean, declareReady: boolean, declareNext: boolean, resume: boolean, close: boolean, rename: boolean } | null, participants: Array<{ playerId: string, owner: boolean, ready: boolean, continues: boolean | null }>, seats: Array<{ kind: RoomSeatKind, playerId: string | null, choiceChangeable: boolean | null, avatar: { id: string, name: string } | null, deck: { id: string, name: string } | null, mindset: { id: string, name: string } | null }>, matchRules: { targetMagic: number, startingMagic: number, lapBonus: number, checkpointBonus: number, roundLimit: number, diceMin: number, diceMax: number, baseLandValue: number, lapBonusPerTerritory: number, board: { id: string, name: string } } | null }
    | { __typename: 'RoomNotFoundError' }
  , me:
    | { __typename: 'Player', id: string, avatars: Array<{ id: string, name: string }>, decks: Array<{ id: string, name: string }>, boards: Array<{ id: string, name: string, defaultRules: { targetMagic: number, startingMagic: number, lapBonus: number, checkpointBonus: number, roundLimit: number, diceMin: number, diceMax: number, baseLandValue: number, lapBonusPerTerritory: number } }>, npcAvatars: Array<{ id: string, name: string, decks: Array<{ id: string, name: string }>, mindsets: Array<{ id: string, name: string }> }> }
    | { __typename: 'PlayerNotRegisteredError' }
  , gameRules:
    | { __typename: 'GameRules', match: { minPlayers: number, maxPlayers: number } }
    | { __typename: 'PlayerNotRegisteredError' }
   };

export type CreateRoomMutationVariables = Exact<{
  input: CreateRoomInput;
}>;


export type CreateRoomMutation = { createRoom:
    | { __typename: 'CreateRoomSuccess', id: string, revision: number }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RoomRequirementsNotMetError' }
    | { __typename: 'ValidationErrors', errors: Array<
        | { __typename: 'FieldInvalidFormat' }
        | { __typename: 'FieldNotFound' }
        | { __typename: 'FieldNotGreaterThan' }
        | { __typename: 'FieldOutOfRange' }
        | { __typename: 'FieldRequired' }
        | { __typename: 'FieldTooLong', max: number }
        | { __typename: 'FieldTooMany' }
        | { __typename: 'FieldTooSmall' }
      > }
   };

export type RenameRoomMutationVariables = Exact<{
  input: RenameRoomInput;
}>;


export type RenameRoomMutation = { renameRoom:
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RenameRoomSuccess', id: string, revision: number }
    | { __typename: 'RevisionConflictError' }
    | { __typename: 'RoomNotFoundError' }
    | { __typename: 'RoomNotResponsibleError' }
    | { __typename: 'RoomStatusNotAllowedError' }
    | { __typename: 'ValidationErrors', errors: Array<
        | { __typename: 'FieldInvalidFormat', field: string }
        | { __typename: 'FieldNotFound', field: string }
        | { __typename: 'FieldNotGreaterThan', field: string }
        | { __typename: 'FieldOutOfRange', field: string }
        | { __typename: 'FieldRequired', field: string }
        | { __typename: 'FieldTooLong', max: number, field: string }
        | { __typename: 'FieldTooMany', field: string }
        | { __typename: 'FieldTooSmall', field: string }
      > }
   };

export type ChangeRoomSeatsMutationVariables = Exact<{
  input: ChangeRoomSeatsInput;
}>;


export type ChangeRoomSeatsMutation = { changeRoomSeats:
    | { __typename: 'ChangeRoomSeatsSuccess', id: string, revision: number }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RevisionConflictError' }
    | { __typename: 'RoomNotFoundError' }
    | { __typename: 'RoomNotResponsibleError' }
    | { __typename: 'RoomStatusNotAllowedError' }
    | { __typename: 'ValidationErrors', errors: Array<
        | { __typename: 'FieldInvalidFormat', field: string }
        | { __typename: 'FieldNotFound', field: string }
        | { __typename: 'FieldNotGreaterThan', than: string, field: string }
        | { __typename: 'FieldOutOfRange', min: number, max: number, field: string }
        | { __typename: 'FieldRequired', field: string }
        | { __typename: 'FieldTooLong', field: string }
        | { __typename: 'FieldTooMany', max: number, field: string }
        | { __typename: 'FieldTooSmall', min: number, field: string }
      > }
   };

export type ChangeRoomMatchRulesMutationVariables = Exact<{
  input: ChangeRoomMatchRulesInput;
}>;


export type ChangeRoomMatchRulesMutation = { changeRoomMatchRules:
    | { __typename: 'ChangeRoomMatchRulesSuccess', id: string, revision: number }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RevisionConflictError' }
    | { __typename: 'RoomAlreadyReadyError' }
    | { __typename: 'RoomConditionLockedError' }
    | { __typename: 'RoomNotFoundError' }
    | { __typename: 'RoomNotResponsibleError' }
    | { __typename: 'RoomStatusNotAllowedError' }
    | { __typename: 'ValidationErrors', errors: Array<
        | { __typename: 'FieldInvalidFormat', field: string }
        | { __typename: 'FieldNotFound', field: string }
        | { __typename: 'FieldNotGreaterThan', than: string, field: string }
        | { __typename: 'FieldOutOfRange', min: number, max: number, field: string }
        | { __typename: 'FieldRequired', field: string }
        | { __typename: 'FieldTooLong', field: string }
        | { __typename: 'FieldTooMany', max: number, field: string }
        | { __typename: 'FieldTooSmall', min: number, field: string }
      > }
   };

export type ChangeRoomSeatChoiceMutationVariables = Exact<{
  input: ChangeRoomSeatChoiceInput;
}>;


export type ChangeRoomSeatChoiceMutation = { changeRoomSeatChoice:
    | { __typename: 'ChangeRoomSeatChoiceSuccess', id: string, revision: number }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RevisionConflictError' }
    | { __typename: 'RoomAlreadyReadyError' }
    | { __typename: 'RoomConditionLockedError' }
    | { __typename: 'RoomNotFoundError' }
    | { __typename: 'RoomNotResponsibleError' }
    | { __typename: 'RoomSeatsNotDecidedError' }
    | { __typename: 'RoomStatusNotAllowedError' }
    | { __typename: 'ValidationErrors', errors: Array<
        | { __typename: 'FieldInvalidFormat', field: string }
        | { __typename: 'FieldNotFound', field: string }
        | { __typename: 'FieldNotGreaterThan', than: string, field: string }
        | { __typename: 'FieldOutOfRange', min: number, max: number, field: string }
        | { __typename: 'FieldRequired', field: string }
        | { __typename: 'FieldTooLong', field: string }
        | { __typename: 'FieldTooMany', max: number, field: string }
        | { __typename: 'FieldTooSmall', min: number, field: string }
      > }
   };

export type PublishRoomMutationVariables = Exact<{
  input: PublishRoomInput;
}>;


export type PublishRoomMutation = { publishRoom:
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'PublishRoomSuccess', id: string, revision: number }
    | { __typename: 'RevisionConflictError' }
    | { __typename: 'RoomNotFoundError' }
    | { __typename: 'RoomNotResponsibleError' }
    | { __typename: 'RoomSeatsNotDecidedError' }
    | { __typename: 'RoomStatusNotAllowedError' }
   };

export type DeclareRoomReadyMutationVariables = Exact<{
  input: DeclareRoomReadyInput;
}>;


export type DeclareRoomReadyMutation = { declareRoomReady:
    | { __typename: 'DeclareRoomReadySuccess', id: string, revision: number }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RevisionConflictError' }
    | { __typename: 'RoomAlreadyReadyError' }
    | { __typename: 'RoomConditionsNotDecidedError' }
    | { __typename: 'RoomNotFoundError' }
    | { __typename: 'RoomNotResponsibleError' }
    | { __typename: 'RoomStatusNotAllowedError' }
   };

export type DeclareRoomNextMutationVariables = Exact<{
  input: DeclareRoomNextInput;
}>;


export type DeclareRoomNextMutation = { declareRoomNext:
    | { __typename: 'DeclareRoomNextSuccess', id: string, revision: number }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RevisionConflictError' }
    | { __typename: 'RoomAlreadyDeclaredNextError' }
    | { __typename: 'RoomNotFoundError' }
    | { __typename: 'RoomStatusNotAllowedError' }
   };

export type ResumeRoomMutationVariables = Exact<{
  input: ResumeRoomInput;
}>;


export type ResumeRoomMutation = { resumeRoom:
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'ResumeRoomSuccess', id: string, revision: number }
    | { __typename: 'RevisionConflictError' }
    | { __typename: 'RoomNotFoundError' }
    | { __typename: 'RoomNotResponsibleError' }
    | { __typename: 'RoomStatusNotAllowedError' }
   };

export type CloseRoomMutationVariables = Exact<{
  input: CloseRoomInput;
}>;


export type CloseRoomMutation = { closeRoom:
    | { __typename: 'CloseRoomSuccess', id: string, revision: number }
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RevisionConflictError' }
    | { __typename: 'RoomNotFoundError' }
    | { __typename: 'RoomNotResponsibleError' }
    | { __typename: 'RoomStatusNotAllowedError' }
   };

export type RoomRevisionQueryVariables = Exact<{
  id: string;
}>;


export type RoomRevisionQuery = { room:
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'Room', revision: number }
    | { __typename: 'RoomNotFoundError' }
   };

export type RoomMatchQueryVariables = Exact<{
  id: string;
}>;


export type RoomMatchQuery = { room:
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'Room', status: RoomStatus, match: { id: string } | null }
    | { __typename: 'RoomNotFoundError' }
   };

export type MyRoomsQueryVariables = Exact<{
  after?: string | null | undefined;
}>;


export type MyRoomsQuery = { me:
    | { __typename: 'Player', roomRequirements: Array<RoomRequirement> }
    | { __typename: 'PlayerNotRegisteredError' }
  , myRooms:
    | { __typename: 'PlayerNotRegisteredError' }
    | { __typename: 'RoomsConnection', edges: Array<{ node: { id: string, name: string, status: RoomStatus, seats: Array<{ kind: RoomSeatKind }>, matchRules: { board: { name: string } } | null } }>, pageInfo: { hasNextPage: boolean, endCursor: string | null } }
    | { __typename: 'ValidationErrors' }
   };

export type MeQueryVariables = Exact<{ [key: string]: never; }>;


export type MeQuery = { me:
    | { __typename: 'Player', id: string, starterGrant: StarterGrantStatus, avatars: Array<{ id: string, name: string }> }
    | { __typename: 'PlayerNotRegisteredError' }
   };

export type RegisterPlayerMutationVariables = Exact<{ [key: string]: never; }>;


export type RegisterPlayerMutation = { registerPlayer: { __typename: 'RegisterPlayerSuccess' } };

export class TypedDocumentString<TResult, TVariables>
  extends String
  implements DocumentTypeDecoration<TResult, TVariables>
{
  __apiType?: NonNullable<DocumentTypeDecoration<TResult, TVariables>['__apiType']>;
  private value: string;
  public __meta__?: Record<string, any> | undefined;

  constructor(value: string, __meta__?: Record<string, any> | undefined) {
    super(value);
    this.value = value;
    this.__meta__ = __meta__;
  }

  override toString(): string & DocumentTypeDecoration<TResult, TVariables> {
    return this.value;
  }
}

export const RegisterAvatarDocument = new TypedDocumentString(`
    mutation RegisterAvatar($input: RegisterAvatarInput!) {
  registerAvatar(input: $input) {
    __typename
    ... on RegisterAvatarSuccess {
      avatar {
        id
      }
    }
    ... on ValidationErrors {
      errors {
        __typename
        ... on FieldTooLong {
          max
        }
      }
    }
    ... on AvatarLimitReachedError {
      max
    }
  }
}
    `) as unknown as TypedDocumentString<RegisterAvatarMutation, RegisterAvatarMutationVariables>;
export const AvatarIdsDocument = new TypedDocumentString(`
    query AvatarIds {
  me {
    __typename
    ... on Player {
      avatars {
        id
      }
    }
  }
}
    `) as unknown as TypedDocumentString<AvatarIdsQuery, AvatarIdsQueryVariables>;
export const BoardDocument = new TypedDocumentString(`
    query Board($id: UUID!) {
  board(id: $id) {
    __typename
    ... on Board {
      id
      name
      width
      height
      tiles {
        __typename
        x
        y
        ... on LandTile {
          element
        }
      }
      pairs {
        a {
          x
          y
        }
        b {
          x
          y
        }
      }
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
  }
}
    `) as unknown as TypedDocumentString<BoardQuery, BoardQueryVariables>;
export const BoardsDocument = new TypedDocumentString(`
    query Boards($after: String) {
  boards(after: $after) {
    __typename
    ... on BoardsConnection {
      edges {
        node {
          id
          name
          width
          height
          tileCounts {
            land
            base
            checkpoint
            fire
            earth
            water
            wind
            neutral
            multi
            warp
            bridge
            sanctuary
            shrine
            prophecyShop
            cardShop
          }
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
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
}
    `) as unknown as TypedDocumentString<BoardsQuery, BoardsQueryVariables>;
export const CardDocument = new TypedDocumentString(`
    query Card($id: UUID!) {
  card(id: $id) {
    __typename
    ... on CardInfo {
      id
      name
      cost
      rarity
    }
    ... on CreatureCardInfo {
      elements
      attack
      hitPoints
      itemRestrictions
      placementRestrictions
      effects {
        __typename
        kind
        ... on AttackModifierEffect {
          value
        }
        ... on HitPointsModifierEffect {
          value
        }
        ... on AttackOverrideEffect {
          minimum
          maximum
        }
        ... on HitPointsOverrideEffect {
          minimum
          maximum
        }
        ... on AttackMultiplierEffect {
          percent
          constraints {
            kind
            ... on OpponentCreatureElementConstraint {
              elements
            }
          }
        }
        ... on NullifyReceivedDamageEffect {
          constraints {
            kind
            ... on OpponentCreatureElementConstraint {
              elements
            }
          }
        }
        ... on TollMultiplierEffect {
          percent
        }
        ... on ReturnToHandOnDestructionEffect {
          destructions
        }
        ... on GainMagicOnDestructionEffect {
          destructions
          amount
        }
        ... on UseCreatureAsItemEffect {
          elements
        }
      }
    }
    ... on ItemCardInfo {
      category
      effects {
        __typename
        kind
        ... on AttackModifierEffect {
          value
        }
        ... on HitPointsModifierEffect {
          value
        }
        ... on AttackOverrideEffect {
          minimum
          maximum
        }
        ... on HitPointsOverrideEffect {
          minimum
          maximum
        }
        ... on AttackMultiplierEffect {
          percent
          constraints {
            kind
            ... on OpponentCreatureElementConstraint {
              elements
            }
          }
        }
        ... on NullifyReceivedDamageEffect {
          constraints {
            kind
            ... on OpponentCreatureElementConstraint {
              elements
            }
          }
        }
        ... on TollMultiplierEffect {
          percent
        }
        ... on ReturnToHandOnDestructionEffect {
          destructions
        }
        ... on GainMagicOnDestructionEffect {
          destructions
          amount
        }
        ... on UseCreatureAsItemEffect {
          elements
        }
      }
    }
    ... on SpellCardInfo {
      effect {
        __typename
        ... on DrawCardsSpellEffect {
          count
        }
        ... on GainMagicSpellEffect {
          perLap
        }
        ... on MultipleDiceSpellEffect {
          count
          turns
        }
        ... on FixedDiceSpellEffect {
          value
          turns
        }
        ... on DamageSpellEffect {
          amount
        }
      }
    }
  }
}
    `) as unknown as TypedDocumentString<CardQuery, CardQueryVariables>;
export const CollectionDocument = new TypedDocumentString(`
    query Collection($filter: CollectionFilter, $after: String) {
  me {
    __typename
    ... on Player {
      collection(filter: $filter, after: $after) {
        __typename
        ... on CollectionCardConnection {
          edges {
            node {
              count
              card {
                __typename
                id
                name
                cost
                rarity
                ... on CreatureCardInfo {
                  elements
                  attack
                  hitPoints
                  itemRestrictions
                  placementRestrictions
                  effects {
                    __typename
                    kind
                    ... on AttackModifierEffect {
                      value
                    }
                    ... on HitPointsModifierEffect {
                      value
                    }
                    ... on AttackOverrideEffect {
                      minimum
                      maximum
                    }
                    ... on HitPointsOverrideEffect {
                      minimum
                      maximum
                    }
                    ... on AttackMultiplierEffect {
                      percent
                      constraints {
                        kind
                        ... on OpponentCreatureElementConstraint {
                          elements
                        }
                      }
                    }
                    ... on NullifyReceivedDamageEffect {
                      constraints {
                        kind
                        ... on OpponentCreatureElementConstraint {
                          elements
                        }
                      }
                    }
                    ... on TollMultiplierEffect {
                      percent
                    }
                    ... on ReturnToHandOnDestructionEffect {
                      destructions
                    }
                    ... on GainMagicOnDestructionEffect {
                      destructions
                      amount
                    }
                    ... on UseCreatureAsItemEffect {
                      elements
                    }
                  }
                }
                ... on ItemCardInfo {
                  category
                  effects {
                    __typename
                    kind
                    ... on AttackModifierEffect {
                      value
                    }
                    ... on HitPointsModifierEffect {
                      value
                    }
                    ... on AttackOverrideEffect {
                      minimum
                      maximum
                    }
                    ... on HitPointsOverrideEffect {
                      minimum
                      maximum
                    }
                    ... on AttackMultiplierEffect {
                      percent
                      constraints {
                        kind
                        ... on OpponentCreatureElementConstraint {
                          elements
                        }
                      }
                    }
                    ... on NullifyReceivedDamageEffect {
                      constraints {
                        kind
                        ... on OpponentCreatureElementConstraint {
                          elements
                        }
                      }
                    }
                    ... on TollMultiplierEffect {
                      percent
                    }
                    ... on ReturnToHandOnDestructionEffect {
                      destructions
                    }
                    ... on GainMagicOnDestructionEffect {
                      destructions
                      amount
                    }
                    ... on UseCreatureAsItemEffect {
                      elements
                    }
                  }
                }
                ... on SpellCardInfo {
                  effect {
                    __typename
                    ... on DrawCardsSpellEffect {
                      count
                    }
                    ... on GainMagicSpellEffect {
                      perLap
                    }
                    ... on MultipleDiceSpellEffect {
                      count
                      turns
                    }
                    ... on FixedDiceSpellEffect {
                      value
                      turns
                    }
                    ... on DamageSpellEffect {
                      amount
                    }
                  }
                }
              }
            }
          }
          pageInfo {
            hasNextPage
            endCursor
          }
        }
      }
    }
  }
}
    `) as unknown as TypedDocumentString<CollectionQuery, CollectionQueryVariables>;
export const PlayerDeckDocument = new TypedDocumentString(`
    query PlayerDeck($id: UUID!) {
  deck(id: $id) {
    __typename
    ... on Deck {
      id
      name
      totalCount
      cards {
        count
        card {
          __typename
          id
          name
          cost
          rarity
          ... on CreatureCardInfo {
            elements
            attack
            hitPoints
            itemRestrictions
            placementRestrictions
            effects {
              __typename
              kind
              ... on AttackModifierEffect {
                value
              }
              ... on HitPointsModifierEffect {
                value
              }
              ... on AttackOverrideEffect {
                minimum
                maximum
              }
              ... on HitPointsOverrideEffect {
                minimum
                maximum
              }
              ... on AttackMultiplierEffect {
                percent
                constraints {
                  kind
                  ... on OpponentCreatureElementConstraint {
                    elements
                  }
                }
              }
              ... on NullifyReceivedDamageEffect {
                constraints {
                  kind
                  ... on OpponentCreatureElementConstraint {
                    elements
                  }
                }
              }
              ... on TollMultiplierEffect {
                percent
              }
              ... on ReturnToHandOnDestructionEffect {
                destructions
              }
              ... on GainMagicOnDestructionEffect {
                destructions
                amount
              }
              ... on UseCreatureAsItemEffect {
                elements
              }
            }
          }
          ... on ItemCardInfo {
            category
            effects {
              __typename
              kind
              ... on AttackModifierEffect {
                value
              }
              ... on HitPointsModifierEffect {
                value
              }
              ... on AttackOverrideEffect {
                minimum
                maximum
              }
              ... on HitPointsOverrideEffect {
                minimum
                maximum
              }
              ... on AttackMultiplierEffect {
                percent
                constraints {
                  kind
                  ... on OpponentCreatureElementConstraint {
                    elements
                  }
                }
              }
              ... on NullifyReceivedDamageEffect {
                constraints {
                  kind
                  ... on OpponentCreatureElementConstraint {
                    elements
                  }
                }
              }
              ... on TollMultiplierEffect {
                percent
              }
              ... on ReturnToHandOnDestructionEffect {
                destructions
              }
              ... on GainMagicOnDestructionEffect {
                destructions
                amount
              }
              ... on UseCreatureAsItemEffect {
                elements
              }
            }
          }
          ... on SpellCardInfo {
            effect {
              __typename
              ... on DrawCardsSpellEffect {
                count
              }
              ... on GainMagicSpellEffect {
                perLap
              }
              ... on MultipleDiceSpellEffect {
                count
                turns
              }
              ... on FixedDiceSpellEffect {
                value
                turns
              }
              ... on DamageSpellEffect {
                amount
              }
            }
          }
        }
      }
    }
  }
}
    `) as unknown as TypedDocumentString<PlayerDeckQuery, PlayerDeckQueryVariables>;
export const PlayerDecksDocument = new TypedDocumentString(`
    query PlayerDecks {
  me {
    __typename
    ... on Player {
      decks {
        id
        name
        totalCount
        typeCounts {
          creature
          item
          spell
        }
      }
    }
  }
}
    `) as unknown as TypedDocumentString<PlayerDecksQuery, PlayerDecksQueryVariables>;
export const MatchScreenDocument = new TypedDocumentString(`
    query MatchScreen($id: UUID!) {
  match(id: $id) {
    __typename
    ... on Match {
      id
      roomId
      number
      revision
      round
      phase
      actionChoices
      dice
      remainingSteps
      pathChoices {
        x
        y
      }
      pathStops {
        x
        y
      }
      spellChoices {
        handIndex
        targets
        targetPositions {
          x
          y
        }
      }
      placeChoices
      invadeChoices
      itemChoices
      creatureAsItemChoices
      placeUnselectables {
        handIndex
        reasons
      }
      invadeUnselectables {
        handIndex
        reasons
      }
      spellUnselectables {
        handIndex
        reasons
      }
      itemUnselectables {
        handIndex
        reasons
      }
      exchangeUnselectables {
        position {
          x
          y
        }
        handIndex
        reasons
      }
      relinquishChoices {
        x
        y
      }
      moveChoices {
        from {
          x
          y
        }
        to {
          x
          y
        }
      }
      lands {
        position {
          x
          y
        }
        level
        element
      }
      levelUpChoices {
        position {
          x
          y
        }
        level
        magic
      }
      exchangeChoices {
        position {
          x
          y
        }
        handIndex
        magic
      }
      elementChangeChoices {
        position {
          x
          y
        }
        element
        magic
      }
      invasion {
        position {
          x
          y
        }
        card {
          __typename
          id
          name
          cost
          rarity
          elements
          attack
          hitPoints
        }
        hitPoints
      }
      territories {
        position {
          x
          y
        }
        owner
        chainCount
        value
        toll
        relinquishMagic
        creature {
          id
          hitPoints
          card {
            __typename
            id
            name
            cost
            rarity
            elements
            attack
            hitPoints
            itemRestrictions
            placementRestrictions
            effects {
              __typename
              kind
              ... on AttackModifierEffect {
                value
              }
              ... on HitPointsModifierEffect {
                value
              }
              ... on AttackOverrideEffect {
                minimum
                maximum
              }
              ... on HitPointsOverrideEffect {
                minimum
                maximum
              }
              ... on AttackMultiplierEffect {
                percent
                constraints {
                  kind
                  ... on OpponentCreatureElementConstraint {
                    elements
                  }
                }
              }
              ... on NullifyReceivedDamageEffect {
                constraints {
                  kind
                  ... on OpponentCreatureElementConstraint {
                    elements
                  }
                }
              }
              ... on TollMultiplierEffect {
                percent
              }
              ... on ReturnToHandOnDestructionEffect {
                destructions
              }
              ... on GainMagicOnDestructionEffect {
                destructions
                amount
              }
              ... on UseCreatureAsItemEffect {
                elements
              }
            }
          }
        }
      }
      outcome {
        winners
        reason
        ranks
      }
      rewardPacks {
        key
        name
      }
      rules {
        targetMagic
        startingMagic
        lapBonus
        checkpointBonus
        roundLimit
        diceMin
        diceMax
        baseLandValue
        lapBonusPerTerritory
        maxHandCards
        startingHandCards
        tollPercentage
        relinquishPercentage
      }
      board {
        width
        height
        tiles {
          __typename
          x
          y
          ... on LandTile {
            element
          }
        }
        pairs {
          a {
            x
            y
          }
          b {
            x
            y
          }
        }
      }
      participants {
        kind
        playerId
        avatar {
          name
        }
        position {
          x
          y
        }
        magic
        totalMagic
        hand {
          __typename
          id
          name
          cost
          rarity
          ... on CreatureCardInfo {
            elements
            attack
            hitPoints
            itemRestrictions
            placementRestrictions
            effects {
              __typename
              kind
              ... on AttackModifierEffect {
                value
              }
              ... on HitPointsModifierEffect {
                value
              }
              ... on AttackOverrideEffect {
                minimum
                maximum
              }
              ... on HitPointsOverrideEffect {
                minimum
                maximum
              }
              ... on AttackMultiplierEffect {
                percent
                constraints {
                  kind
                  ... on OpponentCreatureElementConstraint {
                    elements
                  }
                }
              }
              ... on NullifyReceivedDamageEffect {
                constraints {
                  kind
                  ... on OpponentCreatureElementConstraint {
                    elements
                  }
                }
              }
              ... on TollMultiplierEffect {
                percent
              }
              ... on ReturnToHandOnDestructionEffect {
                destructions
              }
              ... on GainMagicOnDestructionEffect {
                destructions
                amount
              }
              ... on UseCreatureAsItemEffect {
                elements
              }
            }
          }
          ... on ItemCardInfo {
            category
            effects {
              __typename
              kind
              ... on AttackModifierEffect {
                value
              }
              ... on HitPointsModifierEffect {
                value
              }
              ... on AttackOverrideEffect {
                minimum
                maximum
              }
              ... on HitPointsOverrideEffect {
                minimum
                maximum
              }
              ... on AttackMultiplierEffect {
                percent
                constraints {
                  kind
                  ... on OpponentCreatureElementConstraint {
                    elements
                  }
                }
              }
              ... on NullifyReceivedDamageEffect {
                constraints {
                  kind
                  ... on OpponentCreatureElementConstraint {
                    elements
                  }
                }
              }
              ... on TollMultiplierEffect {
                percent
              }
              ... on ReturnToHandOnDestructionEffect {
                destructions
              }
              ... on GainMagicOnDestructionEffect {
                destructions
                amount
              }
              ... on UseCreatureAsItemEffect {
                elements
              }
            }
          }
          ... on SpellCardInfo {
            effect {
              __typename
              ... on DrawCardsSpellEffect {
                count
              }
              ... on GainMagicSpellEffect {
                perLap
              }
              ... on MultipleDiceSpellEffect {
                count
                turns
              }
              ... on FixedDiceSpellEffect {
                value
                turns
              }
              ... on DamageSpellEffect {
                amount
              }
            }
          }
        }
        drawPileCount
        discardPile {
          id
          name
        }
        lastingSpellEffect {
          remainingTurns
          effect {
            __typename
            ... on MultipleDiceSpellEffect {
              count
              turns
            }
            ... on FixedDiceSpellEffect {
              value
              turns
            }
          }
        }
        turnOrder
        passedCheckpoints {
          x
          y
        }
        laps
        rewardReceived
        rewardCards {
          name
        }
      }
      currentParticipant
      awaitingParticipant
    }
  }
}
    `) as unknown as TypedDocumentString<MatchScreenQuery, MatchScreenQueryVariables>;
export const MatchEventsDocument = new TypedDocumentString(`
    query MatchEvents($id: UUID!, $after: Int!) {
  matchEvents(id: $id, after: $after) {
    __typename
    ... on MatchEventList {
      events {
        __typename
        revision
        changes {
          phase
          totalMagics {
            participant
            totalMagic
          }
          territoryValues {
            position {
              x
              y
            }
            value
            toll
            level
            chainCount
            previousChainCount
          }
        }
        ... on MatchHandsDealtEvent {
          cards
          hands {
            participant
            drawPileCount
            cards {
              __typename
              id
              name
              cost
              rarity
              ... on CreatureCardInfo {
                elements
                attack
                hitPoints
                itemRestrictions
                placementRestrictions
                effects {
                  __typename
                  kind
                  ... on AttackModifierEffect {
                    value
                  }
                  ... on HitPointsModifierEffect {
                    value
                  }
                  ... on AttackOverrideEffect {
                    minimum
                    maximum
                  }
                  ... on HitPointsOverrideEffect {
                    minimum
                    maximum
                  }
                  ... on AttackMultiplierEffect {
                    percent
                    constraints {
                      kind
                      ... on OpponentCreatureElementConstraint {
                        elements
                      }
                    }
                  }
                  ... on NullifyReceivedDamageEffect {
                    constraints {
                      kind
                      ... on OpponentCreatureElementConstraint {
                        elements
                      }
                    }
                  }
                  ... on TollMultiplierEffect {
                    percent
                  }
                  ... on ReturnToHandOnDestructionEffect {
                    destructions
                  }
                  ... on GainMagicOnDestructionEffect {
                    destructions
                    amount
                  }
                  ... on UseCreatureAsItemEffect {
                    elements
                  }
                }
              }
              ... on ItemCardInfo {
                category
                effects {
                  __typename
                  kind
                  ... on AttackModifierEffect {
                    value
                  }
                  ... on HitPointsModifierEffect {
                    value
                  }
                  ... on AttackOverrideEffect {
                    minimum
                    maximum
                  }
                  ... on HitPointsOverrideEffect {
                    minimum
                    maximum
                  }
                  ... on AttackMultiplierEffect {
                    percent
                    constraints {
                      kind
                      ... on OpponentCreatureElementConstraint {
                        elements
                      }
                    }
                  }
                  ... on NullifyReceivedDamageEffect {
                    constraints {
                      kind
                      ... on OpponentCreatureElementConstraint {
                        elements
                      }
                    }
                  }
                  ... on TollMultiplierEffect {
                    percent
                  }
                  ... on ReturnToHandOnDestructionEffect {
                    destructions
                  }
                  ... on GainMagicOnDestructionEffect {
                    destructions
                    amount
                  }
                  ... on UseCreatureAsItemEffect {
                    elements
                  }
                }
              }
              ... on SpellCardInfo {
                effect {
                  __typename
                  ... on DrawCardsSpellEffect {
                    count
                  }
                  ... on GainMagicSpellEffect {
                    perLap
                  }
                  ... on MultipleDiceSpellEffect {
                    count
                    turns
                  }
                  ... on FixedDiceSpellEffect {
                    value
                    turns
                  }
                  ... on DamageSpellEffect {
                    amount
                  }
                }
              }
            }
          }
        }
        ... on MatchTurnOrderDecidedEvent {
          order
        }
        ... on MatchCardDrawnEvent {
          participant
          card {
            __typename
            id
            name
            cost
            rarity
            ... on CreatureCardInfo {
              elements
              attack
              hitPoints
              itemRestrictions
              placementRestrictions
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on ItemCardInfo {
              category
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on SpellCardInfo {
              effect {
                __typename
                ... on DrawCardsSpellEffect {
                  count
                }
                ... on GainMagicSpellEffect {
                  perLap
                }
                ... on MultipleDiceSpellEffect {
                  count
                  turns
                }
                ... on FixedDiceSpellEffect {
                  value
                  turns
                }
                ... on DamageSpellEffect {
                  amount
                }
              }
            }
          }
        }
        ... on MatchSpellUsedEvent {
          participant
          spellChoices {
            handIndex
          }
          spellUnselectables {
            handIndex
            reasons
          }
          handIndex
          cost
          card {
            __typename
            id
            name
            cost
            rarity
          }
        }
        ... on MatchDiscardPileShuffledEvent {
          participant
          drawPileCount
        }
        ... on MatchHandLimitExceededEvent {
          participant
          handCount
          maxHandCards
        }
        ... on MatchCardDiscardedEvent {
          participant
          handIndex
          card {
            __typename
            id
            name
            cost
            rarity
            ... on CreatureCardInfo {
              elements
              attack
              hitPoints
              itemRestrictions
              placementRestrictions
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on ItemCardInfo {
              category
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on SpellCardInfo {
              effect {
                __typename
                ... on DrawCardsSpellEffect {
                  count
                }
                ... on GainMagicSpellEffect {
                  perLap
                }
                ... on MultipleDiceSpellEffect {
                  count
                  turns
                }
                ... on FixedDiceSpellEffect {
                  value
                  turns
                }
                ... on DamageSpellEffect {
                  amount
                }
              }
            }
          }
        }
        ... on MatchCreaturePlacedEvent {
          participant
          placeChoices
          placeUnselectables {
            handIndex
            reasons
          }
          handIndex
          card {
            __typename
            id
            name
            cost
            rarity
            ... on CreatureCardInfo {
              elements
              attack
              hitPoints
              itemRestrictions
              placementRestrictions
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on ItemCardInfo {
              category
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on SpellCardInfo {
              effect {
                __typename
                ... on DrawCardsSpellEffect {
                  count
                }
                ... on GainMagicSpellEffect {
                  perLap
                }
                ... on MultipleDiceSpellEffect {
                  count
                  turns
                }
                ... on FixedDiceSpellEffect {
                  value
                  turns
                }
                ... on DamageSpellEffect {
                  amount
                }
              }
            }
          }
          creature
          position {
            x
            y
          }
          cost
        }
        ... on MatchTerritoryInvadedEvent {
          participant
          invadeChoices
          invadeUnselectables {
            handIndex
            reasons
          }
          handIndex
          card {
            __typename
            id
            name
            cost
            rarity
            ... on CreatureCardInfo {
              elements
              attack
              hitPoints
              itemRestrictions
              placementRestrictions
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on ItemCardInfo {
              category
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on SpellCardInfo {
              effect {
                __typename
                ... on DrawCardsSpellEffect {
                  count
                }
                ... on GainMagicSpellEffect {
                  perLap
                }
                ... on MultipleDiceSpellEffect {
                  count
                  turns
                }
                ... on FixedDiceSpellEffect {
                  value
                  turns
                }
                ... on DamageSpellEffect {
                  amount
                }
              }
            }
          }
          position {
            x
            y
          }
          cost
          defendingCreatureCard {
            name
          }
        }
        ... on MatchItemUsedEvent {
          participant
          handIndex
          card {
            __typename
            id
            name
            cost
            rarity
            ... on CreatureCardInfo {
              elements
              attack
              hitPoints
              itemRestrictions
              placementRestrictions
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on ItemCardInfo {
              category
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on SpellCardInfo {
              effect {
                __typename
                ... on DrawCardsSpellEffect {
                  count
                }
                ... on GainMagicSpellEffect {
                  perLap
                }
                ... on MultipleDiceSpellEffect {
                  count
                  turns
                }
                ... on FixedDiceSpellEffect {
                  value
                  turns
                }
                ... on DamageSpellEffect {
                  amount
                }
              }
            }
          }
          cost
        }
        ... on MatchCreatureUsedAsItemEvent {
          participant
          handIndex
          card {
            __typename
            id
            name
            cost
            rarity
            ... on CreatureCardInfo {
              elements
              attack
              hitPoints
              itemRestrictions
              placementRestrictions
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on ItemCardInfo {
              category
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on SpellCardInfo {
              effect {
                __typename
                ... on DrawCardsSpellEffect {
                  count
                }
                ... on GainMagicSpellEffect {
                  perLap
                }
                ... on MultipleDiceSpellEffect {
                  count
                  turns
                }
                ... on FixedDiceSpellEffect {
                  value
                  turns
                }
                ... on DamageSpellEffect {
                  amount
                }
              }
            }
          }
          cost
        }
        ... on MatchItemChosenEvent {
          participant
          itemChoices
          creatureAsItemChoices
          handIndex
          card {
            __typename
            id
            name
            cost
            rarity
            ... on CreatureCardInfo {
              elements
              attack
              hitPoints
              itemRestrictions
              placementRestrictions
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on ItemCardInfo {
              category
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on SpellCardInfo {
              effect {
                __typename
                ... on DrawCardsSpellEffect {
                  count
                }
                ... on GainMagicSpellEffect {
                  perLap
                }
                ... on MultipleDiceSpellEffect {
                  count
                  turns
                }
                ... on FixedDiceSpellEffect {
                  value
                  turns
                }
                ... on DamageSpellEffect {
                  amount
                }
              }
            }
          }
        }
        ... on MatchCreatureAsItemChosenEvent {
          participant
          itemChoices
          creatureAsItemChoices
          handIndex
          card {
            __typename
            id
            name
            cost
            rarity
            ... on CreatureCardInfo {
              elements
              attack
              hitPoints
              itemRestrictions
              placementRestrictions
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on ItemCardInfo {
              category
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on SpellCardInfo {
              effect {
                __typename
                ... on DrawCardsSpellEffect {
                  count
                }
                ... on GainMagicSpellEffect {
                  perLap
                }
                ... on MultipleDiceSpellEffect {
                  count
                  turns
                }
                ... on FixedDiceSpellEffect {
                  value
                  turns
                }
                ... on DamageSpellEffect {
                  amount
                }
              }
            }
          }
        }
        ... on MatchItemChoiceConcealedEvent {
          participant
        }
        ... on MatchItemSkippedEvent {
          participant
          itemChoices
          creatureAsItemChoices
        }
        ... on MatchBattleStartedEvent {
          attacker {
            attack
            hitPoints
          }
          defender {
            attack
            hitPoints
          }
          attackerItem {
            __typename
            id
            name
            cost
            rarity
            ... on CreatureCardInfo {
              elements
              attack
              hitPoints
              itemRestrictions
              placementRestrictions
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on ItemCardInfo {
              category
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on SpellCardInfo {
              effect {
                __typename
                ... on DrawCardsSpellEffect {
                  count
                }
                ... on GainMagicSpellEffect {
                  perLap
                }
                ... on MultipleDiceSpellEffect {
                  count
                  turns
                }
                ... on FixedDiceSpellEffect {
                  value
                  turns
                }
                ... on DamageSpellEffect {
                  amount
                }
              }
            }
          }
          defenderItem {
            __typename
            id
            name
            cost
            rarity
            ... on CreatureCardInfo {
              elements
              attack
              hitPoints
              itemRestrictions
              placementRestrictions
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on ItemCardInfo {
              category
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on SpellCardInfo {
              effect {
                __typename
                ... on DrawCardsSpellEffect {
                  count
                }
                ... on GainMagicSpellEffect {
                  perLap
                }
                ... on MultipleDiceSpellEffect {
                  count
                  turns
                }
                ... on FixedDiceSpellEffect {
                  value
                  turns
                }
                ... on DamageSpellEffect {
                  amount
                }
              }
            }
          }
        }
        ... on MatchBattleSupportEffectActivatedEvent {
          side
          positions {
            x
            y
          }
          bonusPerTerritory
          change {
            attackDelta
            hitPointsDelta
            attack
            hitPoints
          }
        }
        ... on MatchBattleTerrainEffectActivatedEvent {
          side
          element
          level
          bonusPerLevel
          change {
            attackDelta
            hitPointsDelta
            attack
            hitPoints
          }
        }
        ... on MatchBattleCreatureEffectActivatedEvent {
          side
          card {
            __typename
            id
            name
            cost
            rarity
            ... on CreatureCardInfo {
              elements
              attack
              hitPoints
              itemRestrictions
              placementRestrictions
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on ItemCardInfo {
              category
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on SpellCardInfo {
              effect {
                __typename
                ... on DrawCardsSpellEffect {
                  count
                }
                ... on GainMagicSpellEffect {
                  perLap
                }
                ... on MultipleDiceSpellEffect {
                  count
                  turns
                }
                ... on FixedDiceSpellEffect {
                  value
                  turns
                }
                ... on DamageSpellEffect {
                  amount
                }
              }
            }
          }
          change {
            attackDelta
            hitPointsDelta
            attack
            hitPoints
          }
          activatedEffect {
            __typename
            kind
            ... on AttackModifierEffect {
              value
            }
            ... on HitPointsModifierEffect {
              value
            }
            ... on AttackOverrideEffect {
              minimum
              maximum
            }
            ... on HitPointsOverrideEffect {
              minimum
              maximum
            }
            ... on AttackMultiplierEffect {
              percent
              constraints {
                kind
                ... on OpponentCreatureElementConstraint {
                  elements
                }
              }
            }
            ... on NullifyReceivedDamageEffect {
              constraints {
                kind
                ... on OpponentCreatureElementConstraint {
                  elements
                }
              }
            }
            ... on TollMultiplierEffect {
              percent
            }
            ... on ReturnToHandOnDestructionEffect {
              destructions
            }
            ... on GainMagicOnDestructionEffect {
              destructions
              amount
            }
            ... on UseCreatureAsItemEffect {
              elements
            }
          }
        }
        ... on MatchBattleItemEffectActivatedEvent {
          side
          card {
            __typename
            id
            name
            cost
            rarity
            ... on CreatureCardInfo {
              elements
              attack
              hitPoints
              itemRestrictions
              placementRestrictions
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on ItemCardInfo {
              category
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on SpellCardInfo {
              effect {
                __typename
                ... on DrawCardsSpellEffect {
                  count
                }
                ... on GainMagicSpellEffect {
                  perLap
                }
                ... on MultipleDiceSpellEffect {
                  count
                  turns
                }
                ... on FixedDiceSpellEffect {
                  value
                  turns
                }
                ... on DamageSpellEffect {
                  amount
                }
              }
            }
          }
          activatedEffect {
            __typename
            kind
            ... on AttackModifierEffect {
              value
            }
            ... on HitPointsModifierEffect {
              value
            }
            ... on AttackOverrideEffect {
              minimum
              maximum
            }
            ... on HitPointsOverrideEffect {
              minimum
              maximum
            }
            ... on AttackMultiplierEffect {
              percent
              constraints {
                kind
                ... on OpponentCreatureElementConstraint {
                  elements
                }
              }
            }
            ... on NullifyReceivedDamageEffect {
              constraints {
                kind
                ... on OpponentCreatureElementConstraint {
                  elements
                }
              }
            }
            ... on TollMultiplierEffect {
              percent
            }
            ... on ReturnToHandOnDestructionEffect {
              destructions
            }
            ... on GainMagicOnDestructionEffect {
              destructions
              amount
            }
            ... on UseCreatureAsItemEffect {
              elements
            }
          }
          opponentChange {
            attackDelta
            hitPointsDelta
            attack
            hitPoints
          }
          change {
            attackDelta
            hitPointsDelta
            attack
            hitPoints
          }
        }
        ... on MatchCreatureStruckEvent {
          striker
          attack
          damage
          remainingHitPoints
        }
        ... on MatchInvasionSucceededEvent {
          participant
          position {
            x
            y
          }
          creature
          territoryHitPoints
        }
        ... on MatchInvasionFailedEvent {
          participant
          territoryHitPoints
          returnedTo {
            x
            y
          }
          returnedHitPoints
          position {
            x
            y
          }
          card {
            __typename
            id
            name
            cost
            rarity
            ... on CreatureCardInfo {
              elements
              attack
              hitPoints
              itemRestrictions
              placementRestrictions
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on ItemCardInfo {
              category
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on SpellCardInfo {
              effect {
                __typename
                ... on DrawCardsSpellEffect {
                  count
                }
                ... on GainMagicSpellEffect {
                  perLap
                }
                ... on MultipleDiceSpellEffect {
                  count
                  turns
                }
                ... on FixedDiceSpellEffect {
                  value
                  turns
                }
                ... on DamageSpellEffect {
                  amount
                }
              }
            }
          }
          returnedToHand
        }
        ... on MatchDestructionCreatureEffectActivatedEvent {
          participant
          owner
          card {
            __typename
            id
            name
            cost
            rarity
            ... on CreatureCardInfo {
              elements
              attack
              hitPoints
              itemRestrictions
              placementRestrictions
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on ItemCardInfo {
              category
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on SpellCardInfo {
              effect {
                __typename
                ... on DrawCardsSpellEffect {
                  count
                }
                ... on GainMagicSpellEffect {
                  perLap
                }
                ... on MultipleDiceSpellEffect {
                  count
                  turns
                }
                ... on FixedDiceSpellEffect {
                  value
                  turns
                }
                ... on DamageSpellEffect {
                  amount
                }
              }
            }
          }
          activatedEffect {
            __typename
            kind
            ... on GainMagicOnDestructionEffect {
              amount
            }
          }
        }
        ... on MatchCardReturnedToHandEvent {
          participant
          owner
          card {
            __typename
            id
            name
            cost
            rarity
            ... on CreatureCardInfo {
              elements
              attack
              hitPoints
              itemRestrictions
              placementRestrictions
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on ItemCardInfo {
              category
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on SpellCardInfo {
              effect {
                __typename
                ... on DrawCardsSpellEffect {
                  count
                }
                ... on GainMagicSpellEffect {
                  perLap
                }
                ... on MultipleDiceSpellEffect {
                  count
                  turns
                }
                ... on FixedDiceSpellEffect {
                  value
                  turns
                }
                ... on DamageSpellEffect {
                  amount
                }
              }
            }
          }
        }
        ... on MatchMagicReceivedEvent {
          participant
          owner
          magic
        }
        ... on MatchTollCreatureEffectActivatedEvent {
          position {
            x
            y
          }
          percent
          toll
          multipliedToll
        }
        ... on MatchTollPaidEvent {
          participant
          owner
          position {
            x
            y
          }
          magic
        }
        ... on MatchLandLeveledUpEvent {
          participant
          position {
            x
            y
          }
          level
          magic
        }
        ... on MatchCreatureMovedEvent {
          participant
          from {
            x
            y
          }
          to {
            x
            y
          }
          creature
        }
        ... on MatchTerritoryInvadedByMoveEvent {
          participant
          from {
            x
            y
          }
          position {
            x
            y
          }
          creature
          card {
            __typename
            id
            name
            cost
            rarity
            ... on CreatureCardInfo {
              elements
              attack
              hitPoints
              itemRestrictions
              placementRestrictions
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on ItemCardInfo {
              category
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on SpellCardInfo {
              effect {
                __typename
                ... on DrawCardsSpellEffect {
                  count
                }
                ... on GainMagicSpellEffect {
                  perLap
                }
                ... on MultipleDiceSpellEffect {
                  count
                  turns
                }
                ... on FixedDiceSpellEffect {
                  value
                  turns
                }
                ... on DamageSpellEffect {
                  amount
                }
              }
            }
          }
          defendingCreatureCard {
            name
          }
        }
        ... on MatchLandElementChangedEvent {
          participant
          position {
            x
            y
          }
          element
          magic
          baseLandValue
          multiplier
        }
        ... on MatchCreatureExchangedEvent {
          participant
          exchangeChoices {
            handIndex
          }
          exchangeUnselectables {
            position {
              x
              y
            }
            handIndex
            reasons
          }
          position {
            x
            y
          }
          handIndex
          card {
            __typename
            id
            name
            cost
            rarity
            ... on CreatureCardInfo {
              elements
              attack
              hitPoints
              itemRestrictions
              placementRestrictions
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on ItemCardInfo {
              category
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on SpellCardInfo {
              effect {
                __typename
                ... on DrawCardsSpellEffect {
                  count
                }
                ... on GainMagicSpellEffect {
                  perLap
                }
                ... on MultipleDiceSpellEffect {
                  count
                  turns
                }
                ... on FixedDiceSpellEffect {
                  value
                  turns
                }
                ... on DamageSpellEffect {
                  amount
                }
              }
            }
          }
          creature
          cost
          returnedCard {
            __typename
            id
            name
            cost
            rarity
            ... on CreatureCardInfo {
              elements
              attack
              hitPoints
              itemRestrictions
              placementRestrictions
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on ItemCardInfo {
              category
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on SpellCardInfo {
              effect {
                __typename
                ... on DrawCardsSpellEffect {
                  count
                }
                ... on GainMagicSpellEffect {
                  perLap
                }
                ... on MultipleDiceSpellEffect {
                  count
                  turns
                }
                ... on FixedDiceSpellEffect {
                  value
                  turns
                }
                ... on DamageSpellEffect {
                  amount
                }
              }
            }
          }
        }
        ... on MatchTerritoryRelinquishedEvent {
          participant
          position {
            x
            y
          }
          creature
          magic
        }
        ... on MatchMagicDepletedEvent {
          participant
          magic
        }
        ... on MatchDiceRolledEvent {
          participant
          value
          dice
          spellEffect {
            __typename
            ... on MultipleDiceSpellEffect {
              count
              turns
            }
            ... on FixedDiceSpellEffect {
              value
              turns
            }
          }
        }
        ... on MatchSpellEffectStartedEvent {
          participant
          target
          effect {
            remainingTurns
            effect {
              __typename
              ... on MultipleDiceSpellEffect {
                count
                turns
              }
              ... on FixedDiceSpellEffect {
                value
                turns
              }
            }
          }
        }
        ... on MatchSpellEffectEndedEvent {
          participant
        }
        ... on MatchSpellCreatureDamagedEvent {
          participant
          position {
            x
            y
          }
          creature
          damage
          remainingHitPoints
        }
        ... on MatchBoardCreatureDestroyedEvent {
          participant
          owner
          position {
            x
            y
          }
          card {
            __typename
            id
            name
            cost
            rarity
          }
        }
        ... on MatchInvadingCreatureDestroyedEvent {
          participant
          position {
            x
            y
          }
          card {
            __typename
            id
            name
            cost
            rarity
          }
        }
        ... on MatchDefendingCreatureDestroyedEvent {
          participant
          owner
          position {
            x
            y
          }
          card {
            __typename
            id
            name
            cost
            rarity
          }
        }
        ... on MatchMagicGainedEvent {
          participant
          magic
          laps
          magicPerLap
        }
        ... on MatchPieceMovedEvent {
          participant
          to {
            x
            y
          }
        }
        ... on MatchCheckpointPassedEvent {
          participant
          checkpoint {
            x
            y
          }
          magic
        }
        ... on MatchLapCompletedEvent {
          participant
          magic
          lapBonus
          territoryBonus
          territoryCount
          lapBonusPerTerritory
        }
        ... on MatchLapCreatureHitPointsRecoveredEvent {
          participant
          position {
            x
            y
          }
          creature
          card {
            __typename
            id
            name
            cost
            rarity
          }
          amount
          hitPoints
        }
        ... on MatchTurnEndedEvent {
          participant
        }
        ... on MatchEndedEvent {
          winners
          ranks
          reason
        }
        ... on MatchRewardDrawnEvent {
          participant
          pack
          rewardCards {
            name
          }
        }
      }
    }
  }
}
    `) as unknown as TypedDocumentString<MatchEventsQuery, MatchEventsQueryVariables>;
export const DrawMatchCardDocument = new TypedDocumentString(`
    mutation DrawMatchCard($input: DrawMatchCardInput!) {
  drawMatchCard(input: $input) {
    __typename
  }
}
    `) as unknown as TypedDocumentString<DrawMatchCardMutation, DrawMatchCardMutationVariables>;
export const DiscardMatchCardDocument = new TypedDocumentString(`
    mutation DiscardMatchCard($input: DiscardMatchCardInput!) {
  discardMatchCard(input: $input) {
    __typename
    ... on ValidationErrors {
      errors {
        __typename
        field
        ... on FieldOutOfRange {
          min
          max
        }
      }
    }
  }
}
    `) as unknown as TypedDocumentString<DiscardMatchCardMutation, DiscardMatchCardMutationVariables>;
export const UseMatchSpellDocument = new TypedDocumentString(`
    mutation UseMatchSpell($input: UseMatchSpellInput!) {
  useMatchSpell(input: $input) {
    __typename
    ... on ValidationErrors {
      errors {
        __typename
        field
        ... on FieldOutOfRange {
          min
          max
        }
      }
    }
  }
}
    `) as unknown as TypedDocumentString<UseMatchSpellMutation, UseMatchSpellMutationVariables>;
export const PlaceMatchCreatureDocument = new TypedDocumentString(`
    mutation PlaceMatchCreature($input: PlaceMatchCreatureInput!) {
  placeMatchCreature(input: $input) {
    __typename
    ... on ValidationErrors {
      errors {
        __typename
        field
        ... on FieldOutOfRange {
          min
          max
        }
      }
    }
  }
}
    `) as unknown as TypedDocumentString<PlaceMatchCreatureMutation, PlaceMatchCreatureMutationVariables>;
export const RelinquishMatchTerritoryDocument = new TypedDocumentString(`
    mutation RelinquishMatchTerritory($input: RelinquishMatchTerritoryInput!) {
  relinquishMatchTerritory(input: $input) {
    __typename
    ... on ValidationErrors {
      errors {
        __typename
        field
      }
    }
  }
}
    `) as unknown as TypedDocumentString<RelinquishMatchTerritoryMutation, RelinquishMatchTerritoryMutationVariables>;
export const LevelUpMatchLandDocument = new TypedDocumentString(`
    mutation LevelUpMatchLand($input: LevelUpMatchLandInput!) {
  levelUpMatchLand(input: $input) {
    __typename
    ... on ValidationErrors {
      errors {
        __typename
        field
      }
    }
  }
}
    `) as unknown as TypedDocumentString<LevelUpMatchLandMutation, LevelUpMatchLandMutationVariables>;
export const MoveMatchCreatureDocument = new TypedDocumentString(`
    mutation MoveMatchCreature($input: MoveMatchCreatureInput!) {
  moveMatchCreature(input: $input) {
    __typename
    ... on ValidationErrors {
      errors {
        __typename
        field
      }
    }
  }
}
    `) as unknown as TypedDocumentString<MoveMatchCreatureMutation, MoveMatchCreatureMutationVariables>;
export const ChangeMatchLandElementDocument = new TypedDocumentString(`
    mutation ChangeMatchLandElement($input: ChangeMatchLandElementInput!) {
  changeMatchLandElement(input: $input) {
    __typename
    ... on ValidationErrors {
      errors {
        __typename
        field
      }
    }
  }
}
    `) as unknown as TypedDocumentString<ChangeMatchLandElementMutation, ChangeMatchLandElementMutationVariables>;
export const ExchangeMatchCreatureDocument = new TypedDocumentString(`
    mutation ExchangeMatchCreature($input: ExchangeMatchCreatureInput!) {
  exchangeMatchCreature(input: $input) {
    __typename
    ... on ValidationErrors {
      errors {
        __typename
        field
      }
    }
  }
}
    `) as unknown as TypedDocumentString<ExchangeMatchCreatureMutation, ExchangeMatchCreatureMutationVariables>;
export const RollMatchDiceDocument = new TypedDocumentString(`
    mutation RollMatchDice($input: RollMatchDiceInput!) {
  rollMatchDice(input: $input) {
    __typename
  }
}
    `) as unknown as TypedDocumentString<RollMatchDiceMutation, RollMatchDiceMutationVariables>;
export const ChooseMatchPathDocument = new TypedDocumentString(`
    mutation ChooseMatchPath($input: ChooseMatchPathInput!) {
  chooseMatchPath(input: $input) {
    __typename
    ... on ValidationErrors {
      errors {
        __typename
        field
        ... on FieldOutOfRange {
          min
          max
        }
      }
    }
  }
}
    `) as unknown as TypedDocumentString<ChooseMatchPathMutation, ChooseMatchPathMutationVariables>;
export const EndMatchTurnDocument = new TypedDocumentString(`
    mutation EndMatchTurn($input: EndMatchTurnInput!) {
  endMatchTurn(input: $input) {
    __typename
  }
}
    `) as unknown as TypedDocumentString<EndMatchTurnMutation, EndMatchTurnMutationVariables>;
export const ChooseMatchRewardPackDocument = new TypedDocumentString(`
    mutation ChooseMatchRewardPack($input: ChooseMatchRewardPackInput!) {
  chooseMatchRewardPack(input: $input) {
    __typename
    ... on ValidationErrors {
      errors {
        __typename
        field
      }
    }
  }
}
    `) as unknown as TypedDocumentString<ChooseMatchRewardPackMutation, ChooseMatchRewardPackMutationVariables>;
export const InvadeMatchTerritoryDocument = new TypedDocumentString(`
    mutation InvadeMatchTerritory($input: InvadeMatchTerritoryInput!) {
  invadeMatchTerritory(input: $input) {
    __typename
    ... on ValidationErrors {
      errors {
        __typename
        field
        ... on FieldOutOfRange {
          min
          max
        }
      }
    }
  }
}
    `) as unknown as TypedDocumentString<InvadeMatchTerritoryMutation, InvadeMatchTerritoryMutationVariables>;
export const AttackMatchTerritoryDocument = new TypedDocumentString(`
    mutation AttackMatchTerritory($input: AttackMatchTerritoryInput!) {
  attackMatchTerritory(input: $input) {
    __typename
    ... on ValidationErrors {
      errors {
        __typename
        field
        ... on FieldOutOfRange {
          min
          max
        }
      }
    }
  }
}
    `) as unknown as TypedDocumentString<AttackMatchTerritoryMutation, AttackMatchTerritoryMutationVariables>;
export const UseMatchCreatureAsItemDocument = new TypedDocumentString(`
    mutation UseMatchCreatureAsItem($input: UseMatchCreatureAsItemInput!) {
  useMatchCreatureAsItem(input: $input) {
    __typename
    ... on ValidationErrors {
      errors {
        __typename
        field
      }
    }
  }
}
    `) as unknown as TypedDocumentString<UseMatchCreatureAsItemMutation, UseMatchCreatureAsItemMutationVariables>;
export const PayMatchTollDocument = new TypedDocumentString(`
    mutation PayMatchToll($input: PayMatchTollInput!) {
  payMatchToll(input: $input) {
    __typename
  }
}
    `) as unknown as TypedDocumentString<PayMatchTollMutation, PayMatchTollMutationVariables>;
export const DefendMatchTerritoryDocument = new TypedDocumentString(`
    mutation DefendMatchTerritory($input: DefendMatchTerritoryInput!) {
  defendMatchTerritory(input: $input) {
    __typename
    ... on ValidationErrors {
      errors {
        __typename
        field
        ... on FieldOutOfRange {
          min
          max
        }
      }
    }
  }
}
    `) as unknown as TypedDocumentString<DefendMatchTerritoryMutation, DefendMatchTerritoryMutationVariables>;
export const MatchPathCourseDocument = new TypedDocumentString(`
    query MatchPathCourse($id: UUID!, $stop: BoardPositionInput!, $through: [BoardPositionInput!]!) {
  matchPathCourse(id: $id, stop: $stop, through: $through) {
    __typename
    ... on MatchPathCourse {
      revision
      tiles {
        x
        y
      }
      count
      routes {
        path {
          x
          y
        }
        positions {
          x
          y
        }
      }
    }
  }
}
    `) as unknown as TypedDocumentString<MatchPathCourseQuery, MatchPathCourseQueryVariables>;
export const NpcAvatarDocument = new TypedDocumentString(`
    query NpcAvatar($id: UUID!) {
  npcAvatar(id: $id) {
    __typename
    ... on NpcAvatar {
      id
      name
      decks {
        id
        name
        totalCount
        cards {
          count
          card {
            __typename
            id
            name
            cost
            rarity
            ... on CreatureCardInfo {
              elements
              attack
              hitPoints
              itemRestrictions
              placementRestrictions
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on ItemCardInfo {
              category
              effects {
                __typename
                kind
                ... on AttackModifierEffect {
                  value
                }
                ... on HitPointsModifierEffect {
                  value
                }
                ... on AttackOverrideEffect {
                  minimum
                  maximum
                }
                ... on HitPointsOverrideEffect {
                  minimum
                  maximum
                }
                ... on AttackMultiplierEffect {
                  percent
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on NullifyReceivedDamageEffect {
                  constraints {
                    kind
                    ... on OpponentCreatureElementConstraint {
                      elements
                    }
                  }
                }
                ... on TollMultiplierEffect {
                  percent
                }
                ... on ReturnToHandOnDestructionEffect {
                  destructions
                }
                ... on GainMagicOnDestructionEffect {
                  destructions
                  amount
                }
                ... on UseCreatureAsItemEffect {
                  elements
                }
              }
            }
            ... on SpellCardInfo {
              effect {
                __typename
                ... on DrawCardsSpellEffect {
                  count
                }
                ... on GainMagicSpellEffect {
                  perLap
                }
                ... on MultipleDiceSpellEffect {
                  count
                  turns
                }
                ... on FixedDiceSpellEffect {
                  value
                  turns
                }
                ... on DamageSpellEffect {
                  amount
                }
              }
            }
          }
        }
      }
    }
  }
}
    `) as unknown as TypedDocumentString<NpcAvatarQuery, NpcAvatarQueryVariables>;
export const NpcAvatarsDocument = new TypedDocumentString(`
    query NpcAvatars {
  me {
    __typename
    ... on Player {
      npcAvatars {
        id
        name
        decks {
          id
          name
        }
      }
    }
  }
}
    `) as unknown as TypedDocumentString<NpcAvatarsQuery, NpcAvatarsQueryVariables>;
export const RoomDetailDocument = new TypedDocumentString(`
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
    `) as unknown as TypedDocumentString<RoomDetailQuery, RoomDetailQueryVariables>;
export const CreateRoomDocument = new TypedDocumentString(`
    mutation CreateRoom($input: CreateRoomInput!) {
  createRoom(input: $input) {
    __typename
    ... on CreateRoomSuccess {
      id
      revision
    }
    ... on ValidationErrors {
      errors {
        __typename
        ... on FieldTooLong {
          max
        }
      }
    }
  }
}
    `) as unknown as TypedDocumentString<CreateRoomMutation, CreateRoomMutationVariables>;
export const RenameRoomDocument = new TypedDocumentString(`
    mutation RenameRoom($input: RenameRoomInput!) {
  renameRoom(input: $input) {
    __typename
    ... on RenameRoomSuccess {
      id
      revision
    }
    ... on ValidationErrors {
      errors {
        __typename
        field
        ... on FieldTooLong {
          max
        }
      }
    }
  }
}
    `) as unknown as TypedDocumentString<RenameRoomMutation, RenameRoomMutationVariables>;
export const ChangeRoomSeatsDocument = new TypedDocumentString(`
    mutation ChangeRoomSeats($input: ChangeRoomSeatsInput!) {
  changeRoomSeats(input: $input) {
    __typename
    ... on ChangeRoomSeatsSuccess {
      id
      revision
    }
    ... on ValidationErrors {
      errors {
        __typename
        field
        ... on FieldOutOfRange {
          min
          max
        }
        ... on FieldTooSmall {
          min
        }
        ... on FieldTooMany {
          max
        }
        ... on FieldNotGreaterThan {
          than
        }
      }
    }
  }
}
    `) as unknown as TypedDocumentString<ChangeRoomSeatsMutation, ChangeRoomSeatsMutationVariables>;
export const ChangeRoomMatchRulesDocument = new TypedDocumentString(`
    mutation ChangeRoomMatchRules($input: ChangeRoomMatchRulesInput!) {
  changeRoomMatchRules(input: $input) {
    __typename
    ... on ChangeRoomMatchRulesSuccess {
      id
      revision
    }
    ... on ValidationErrors {
      errors {
        __typename
        field
        ... on FieldOutOfRange {
          min
          max
        }
        ... on FieldTooSmall {
          min
        }
        ... on FieldTooMany {
          max
        }
        ... on FieldNotGreaterThan {
          than
        }
      }
    }
  }
}
    `) as unknown as TypedDocumentString<ChangeRoomMatchRulesMutation, ChangeRoomMatchRulesMutationVariables>;
export const ChangeRoomSeatChoiceDocument = new TypedDocumentString(`
    mutation ChangeRoomSeatChoice($input: ChangeRoomSeatChoiceInput!) {
  changeRoomSeatChoice(input: $input) {
    __typename
    ... on ChangeRoomSeatChoiceSuccess {
      id
      revision
    }
    ... on ValidationErrors {
      errors {
        __typename
        field
        ... on FieldOutOfRange {
          min
          max
        }
        ... on FieldTooSmall {
          min
        }
        ... on FieldTooMany {
          max
        }
        ... on FieldNotGreaterThan {
          than
        }
      }
    }
  }
}
    `) as unknown as TypedDocumentString<ChangeRoomSeatChoiceMutation, ChangeRoomSeatChoiceMutationVariables>;
export const PublishRoomDocument = new TypedDocumentString(`
    mutation PublishRoom($input: PublishRoomInput!) {
  publishRoom(input: $input) {
    __typename
    ... on PublishRoomSuccess {
      id
      revision
    }
  }
}
    `) as unknown as TypedDocumentString<PublishRoomMutation, PublishRoomMutationVariables>;
export const DeclareRoomReadyDocument = new TypedDocumentString(`
    mutation DeclareRoomReady($input: DeclareRoomReadyInput!) {
  declareRoomReady(input: $input) {
    __typename
    ... on DeclareRoomReadySuccess {
      id
      revision
    }
  }
}
    `) as unknown as TypedDocumentString<DeclareRoomReadyMutation, DeclareRoomReadyMutationVariables>;
export const DeclareRoomNextDocument = new TypedDocumentString(`
    mutation DeclareRoomNext($input: DeclareRoomNextInput!) {
  declareRoomNext(input: $input) {
    __typename
    ... on DeclareRoomNextSuccess {
      id
      revision
    }
  }
}
    `) as unknown as TypedDocumentString<DeclareRoomNextMutation, DeclareRoomNextMutationVariables>;
export const ResumeRoomDocument = new TypedDocumentString(`
    mutation ResumeRoom($input: ResumeRoomInput!) {
  resumeRoom(input: $input) {
    __typename
    ... on ResumeRoomSuccess {
      id
      revision
    }
  }
}
    `) as unknown as TypedDocumentString<ResumeRoomMutation, ResumeRoomMutationVariables>;
export const CloseRoomDocument = new TypedDocumentString(`
    mutation CloseRoom($input: CloseRoomInput!) {
  closeRoom(input: $input) {
    __typename
    ... on CloseRoomSuccess {
      id
      revision
    }
  }
}
    `) as unknown as TypedDocumentString<CloseRoomMutation, CloseRoomMutationVariables>;
export const RoomRevisionDocument = new TypedDocumentString(`
    query RoomRevision($id: UUID!) {
  room(id: $id) {
    __typename
    ... on Room {
      revision
    }
  }
}
    `) as unknown as TypedDocumentString<RoomRevisionQuery, RoomRevisionQueryVariables>;
export const RoomMatchDocument = new TypedDocumentString(`
    query RoomMatch($id: UUID!) {
  room(id: $id) {
    __typename
    ... on Room {
      status
      match {
        id
      }
    }
  }
}
    `) as unknown as TypedDocumentString<RoomMatchQuery, RoomMatchQueryVariables>;
export const MyRoomsDocument = new TypedDocumentString(`
    query MyRooms($after: String) {
  me {
    __typename
    ... on Player {
      roomRequirements
    }
  }
  myRooms(after: $after) {
    __typename
    ... on RoomsConnection {
      edges {
        node {
          id
          name
          status
          seats {
            kind
          }
          matchRules {
            board {
              name
            }
          }
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
}
    `) as unknown as TypedDocumentString<MyRoomsQuery, MyRoomsQueryVariables>;
export const MeDocument = new TypedDocumentString(`
    query Me {
  me {
    __typename
    ... on Player {
      id
      starterGrant
      avatars {
        id
        name
      }
    }
  }
}
    `) as unknown as TypedDocumentString<MeQuery, MeQueryVariables>;
export const RegisterPlayerDocument = new TypedDocumentString(`
    mutation RegisterPlayer {
  registerPlayer {
    __typename
  }
}
    `) as unknown as TypedDocumentString<RegisterPlayerMutation, RegisterPlayerMutationVariables>;