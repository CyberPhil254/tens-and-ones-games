import { ACCOUNTS, OPERATOR } from './config';

/**
 * The privacy page: what the consent screen says in two sentences, in full. Linked from the sign-in
 * screen and the parents' area. The wording is a draft until a lawyer has seen it (docs/status.md).
 */
export function Privacy({ onBack }: { onBack: () => void }) {
  return (
    <section className="parents privacy" data-testid="privacy">
      <div className="gbar"><button className="back" type="button" onClick={onBack}>← Back</button></div>
      <h1 className="ptitle">Privacy</h1>

      <div className="pcard">
        <h2>Who runs this app</h2>
        <p>Tens and Ones is run by {OPERATOR.name}, a parent, as a test with invited families. It is not a company product.</p>
        <p data-testid="privacy-contact">
          {OPERATOR.contact
            ? <>For any question about your data, or to have it corrected or deleted: <a href={`mailto:${OPERATOR.contact}`}>{OPERATOR.contact}</a>.</>
            : 'For any question about your data, or to have it corrected or deleted, write to the person who invited you.'}
        </p>
      </div>

      <div className="pcard">
        <h2>Without an account</h2>
        <p>Everything stays on the device: a nickname, an animal picture, the stage and how each child gets on. Nothing is sent anywhere.</p>
      </div>

      {ACCOUNTS && (
        <>
          <div className="pcard">
            <h2>With an account: what is stored</h2>
            <table className="ptable">
              <thead><tr><th>Stored</th><th>Why</th></tr></thead>
              <tbody>
                <tr><td>Your email address</td><td>To sign in and to get back into the account. Only sign-in links are sent to it.</td></tr>
                <tr><td>For each child: nickname, animal picture, stage</td><td>To show the child’s profile.</td></tr>
                <tr><td>For each child: progress</td><td>Which lessons she has done, her bones and Oreo’s treasures and tricks, when lessons come back for practice, and her recent answers: the skill, the step, right or wrong, whether a hint was used, how long the answer took, and the date.</td></tr>
                <tr><td>That you agreed, and when</td><td>As proof of your consent.</td></tr>
              </tbody>
            </table>
            <p>Nothing else. We ask for a nickname, not a real name. We store no birth date, no school, no photo, no location and nothing a child types. There is no advertising and no tracking of how the app is used.</p>
          </div>

          <div className="pcard">
            <h2>Where it is kept</h2>
            <p>On a server in Frankfurt, Germany, in the European Union, run for this app by Supabase. It is reached only over an encrypted connection, and only you, signed in, can read or change your family’s data. Like any server, it sees the internet address of a device that connects to it; we keep no record of addresses or devices ourselves.</p>
          </div>

          <div className="pcard">
            <h2>Your rights</h2>
            <p>In the grown-ups’ area, under “Your account”, you can at any time:</p>
            <ul>
              <li>see what is stored and download all of it as a file</li>
              <li>remove one child, which deletes her from the server</li>
              <li>delete your account, which deletes your email address, every child and all progress from the server</li>
            </ul>
            <p>Deleting is real: the data is removed, not hidden. You can also withdraw your agreement by deleting the account; the app then works on the device alone.</p>
          </div>

          <div className="pcard">
            <h2>Children</h2>
            <p>Only a parent or guardian creates an account and signs in. A child never sees a sign-in screen and is never asked for an email address or a name.</p>
          </div>
        </>
      )}

      <p className="h2note">This page is a draft and has not yet been checked by a lawyer. Version of 23 November 2026.</p>
    </section>
  );
}
