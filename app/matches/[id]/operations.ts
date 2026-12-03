// 対戦の画面とデバッグのページが読む query。操作の mutation は ../operations.ts
import { graphql } from "@/graphql";

export const matchScreenQuery = graphql(`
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
            # 領地にカーソルを合わせたときに、手札と同じカードの裏を出す（game#129）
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
`);

export const matchEventsQuery = graphql(`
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
`);
