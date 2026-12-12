import { keptFrom, type OldProgress } from '../data/oldGame';

/**
 * A grown-up arrived from the old game with its saved progress: this page says what it holds and asks which child
 * it is for. Nothing is changed until she chooses.
 */
export function Carry({ old, name, onGive, onOther, onLater }: { old: OldProgress; name: string; onGive: () => void; onOther: () => void; onLater: () => void }) {
  const kept = keptFrom(old);
  return (
    <section className="parents" data-testid="carry">
      <h1 className="ptitle">Progress from the old game</h1>
      <div className="pcard">
        <p>The progress of the old game has come along to this device. Give it to {name}, and {name} goes on from where the old game left off.</p>
        <ul className="carrylist" data-testid="carry-kept">
          {kept.map((k) => (
            <li key={k.lesson.id} data-lesson={k.lesson.id}>
              <strong>{k.lesson.title}</strong>: {k.all ? 'known already' : `${k.steps} of ${k.lesson.steps.length} steps done`}
            </li>
          ))}
          {old.bones > 0 && <li data-testid="carry-bones"><strong>Bones</strong>: {old.bones}</li>}
        </ul>
        <p className="h2note">Lessons that are known already show as done on the path and come back for a short review. Treasures are earned only by what is learned here. Whatever {name} has already done here stays.</p>
        <div className="trow">
          <button type="button" className="soundbtn" data-testid="carry-give" onClick={onGive}>Give it to {name}</button>
          <button type="button" className="soundbtn" onClick={onOther}>It is for another child</button>
          <button type="button" className="soundbtn" onClick={onLater}>Later</button>
        </div>
      </div>
    </section>
  );
}
