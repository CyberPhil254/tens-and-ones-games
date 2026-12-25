import type { ComponentType, ReactNode } from 'react';
import type { GameId, QuestionOf } from '../maths/questions';
import type { RoundApi } from '../play/round';
import { BreakATen } from './BreakATen';
import { CountAndGuess } from './CountAndGuess';
import { EqualGroups } from './EqualGroups';
import { FairShares } from './FairShares';
import { FillTheTen } from './FillTheTen';
import { FriendsOf20 } from './FriendsOf20';
import { FriendsOfTen } from './FriendsOfTen';
import { HalvesAndQuarters } from './HalvesAndQuarters';
import { HearAndType } from './HearAndType';
import { HighFive } from './HighFive';
import { JumpInTens } from './JumpInTens';
import { Money } from './Money';
import { MoreOrLess } from './MoreOrLess';
import { MysteryBox } from './MysteryBox';
import { NewPatterns } from './NewPatterns';
import { NumberNames } from './NumberNames';
import { OreosStories } from './OreosStories';
import { OreosWalk } from './OreosWalk';
import { PackTen } from './PackTen';
import { QuickLook } from './QuickLook';
import { SkipAndSpot } from './SkipAndSpot';
import { SumsTo20 } from './SumsTo20';
import { AnotherWay, TenAndMore } from './TenAndMore';
import { TensOnesSums } from './TensOnesSums';

export interface GameProps<G extends GameId> {
  q: QuestionOf[G];
  level: number;
  round: RoundApi;
  /** She has never answered a question of this lesson, and this is the first of the round: a game may show how it goes. */
  first?: boolean;
  /** Oreo as she reacts just now, for a game that has a place for her in its scene (see `oreoInScene`). */
  oreo?: ReactNode;
}

/** The games where Oreo stands in the scene and the round is a row of stepping stones: so far "Oreo wants 9", the first in the new look. */
export const oreoInScene = (game: GameId, level: number): boolean => game === 'sums' && level >= 13;

/** The games that exist in the new app so far. The rest are still only in the live game. */
export const GAMES: { [G in GameId]?: ComponentType<GameProps<G>> } = {
  five: HighFive,
  pack: PackTen,
  look: QuickLook,
  names: NumberNames,
  walk: OreosWalk,
  friends: FriendsOfTen,
  jump: JumpInTens,
  fill: FillTheTen,
  take: BreakATen,
  mystery: MysteryBox,
  story: OreosStories,
  sums: SumsTo20,
  plus: TensOnesSums,
  bonds: FriendsOf20,
  teens: TenAndMore,
  regroup: AnotherWay,
  hear: HearAndType,
  dots: NewPatterns,
  more: MoreOrLess,
  skip: SkipAndSpot,
  groups: EqualGroups,
  share: FairShares,
  parts: HalvesAndQuarters,
  money: Money,
  count: CountAndGuess,
};

