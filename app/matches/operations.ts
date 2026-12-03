// 画面（Server Action・ページ）が読むため、"use server" のファイルには置かない（部屋の operations.ts と同じ）。
// 操作の名前は全体で一意にする（codegen の決まり）
import { graphql } from "@/graphql";

export const drawMatchCardMutation = graphql(`
  mutation DrawMatchCard($input: DrawMatchCardInput!) {
    drawMatchCard(input: $input) {
      __typename
    }
  }
`);

export const discardMatchCardMutation = graphql(`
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
`);

export const useMatchSpellMutation = graphql(`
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
`);

export const placeMatchCreatureMutation = graphql(`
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
`);

export const relinquishMatchTerritoryMutation = graphql(`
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
`);

export const levelUpMatchLandMutation = graphql(`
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
`);

export const moveMatchCreatureMutation = graphql(`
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
`);

export const changeMatchLandElementMutation = graphql(`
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
`);

export const exchangeMatchCreatureMutation = graphql(`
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
`);

export const rollMatchDiceMutation = graphql(`
  mutation RollMatchDice($input: RollMatchDiceInput!) {
    rollMatchDice(input: $input) {
      __typename
    }
  }
`);

export const chooseMatchPathMutation = graphql(`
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
`);

export const endMatchTurnMutation = graphql(`
  mutation EndMatchTurn($input: EndMatchTurnInput!) {
    endMatchTurn(input: $input) {
      __typename
    }
  }
`);

export const chooseMatchRewardPackMutation = graphql(`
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
`);

export const invadeMatchTerritoryMutation = graphql(`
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
`);

export const attackMatchTerritoryMutation = graphql(`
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
`);

export const useMatchCreatureAsItemMutation = graphql(`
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
`);

export const payMatchTollMutation = graphql(`
  mutation PayMatchToll($input: PayMatchTollInput!) {
    payMatchToll(input: $input) {
      __typename
    }
  }
`);

export const defendMatchTerritoryMutation = graphql(`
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
`);

// 分かれ道で止まるマスと押したマスから、core が狭めたコース（押すたびに読む。core#204）
export const matchPathCourseQuery = graphql(`
  query MatchPathCourse(
    $id: UUID!
    $stop: BoardPositionInput!
    $through: [BoardPositionInput!]!
  ) {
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
`);
