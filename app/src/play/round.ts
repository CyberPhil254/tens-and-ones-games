import type { ReactNode } from 'react';
import type { Piece } from '../speech/script';

/** What a game can tell the round it is played in. */
export interface RoundApi {
  /** The question has been answered right; nothing more can be tapped. */
  readonly over: boolean;
  /** Sets what the speaker button repeats, and says it now. Called by <Prompt>. */
  ask(say: Piece[]): void;
  /** The right answer. `msg` explains why it is right; `say` is spoken instead of it when given. */
  win(msg: ReactNode, say?: Piece[]): void;
  /** A wrong answer. `msg` explains or hints, never a bare "wrong". The question no longer earns a bone. */
  wrong(msg: ReactNode, say?: Piece[]): void;
  /** A remark that is neither right nor wrong ("There are more to pack. Keep going!"). */
  note(msg: ReactNode, kind: 'ok' | 'hint', say?: Piece[] | false): void;
  /**
   * One short sentence from Oreo while a picture plays itself: spoken, and the promise is kept when the sentence has
   * ended. A picture waits for it before its next move, so a move never cuts a sentence off. It also waits for
   * whatever was being said before (the hint after a miss, the praise after a right answer). With the sound off it
   * takes the time the sentence takes to read. `quiet`: nothing is said, only that time passes.
   */
  tell(say: Piece[], quiet?: boolean): Promise<void>;
  /** Takes the remark away again, when the child starts over. */
  clear(): void;
  /** The question starts only now (something was shown first): the time she takes is counted from here. */
  started(): void;
  /** She asked for the help picture. It costs nothing: the bone is hers if she then answers right. The engine takes note and gives her more practice. */
  helped(): void;
  /** How long a picture that is seen for a moment stays before it is covered, in milliseconds, in this lesson now. */
  readonly look: number;
  /** Oreo has shown how this lesson's picture is looked at: she does not show it again. */
  seen(): void;
}
