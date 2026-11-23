import { Num } from '../ui/Num';
import { Bone } from '../ui/Oreo';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The bone store: crates of a hundred, boxes of ten and loose bones. Part of "Oreo's things". */
export function BoneStore({ total }: { total: number }) {
  const crates = Math.floor(total / 100), boxes = Math.floor((total % 100) / 10), loose = total % 10;
  return (
    <div className="store">
      <div className="shelf" role="img" aria-label={`${total} bones`} data-testid="store">
        {Array.from({ length: crates }, (_, i) => <div key={`c${i}`} className="crate">100</div>)}
        {Array.from({ length: boxes }, (_, i) => (
          <div key={`b${i}`} className="bbox">{Array.from({ length: 10 }, (_, j) => <Bone key={j} />)}</div>
        ))}
        <div className="btray">
          {Array.from({ length: loose }, (_, j) => <Bone key={j} />)}
          <span className="empty">{Array.from({ length: 10 - loose }, (_, j) => <Bone key={j} />)}</span>
        </div>
      </div>
      <p className="storecap">
        {total ? (
          <>
            {crates ? `${plural(crates, 'crate', 'crates')} of a hundred, ` : ''}
            <b className="tt">{plural(boxes, 'box', 'boxes')} of ten</b> and <b className="oo">{plural(loose, 'bone', 'bones')}</b>.
            {' '}That is <Num n={total} /> bones!
          </>
        ) : 'Your bone store is empty. Win a bone every time you are right first go.'}
      </p>
    </div>
  );
}
