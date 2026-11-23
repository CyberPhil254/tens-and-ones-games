import { ACCOUNTS, OPERATOR } from './config';

/**
 * The privacy page, word for word as in docs/data-protection.md (version of 24 November 2026), its
 * sections in that order. Linked from the sign-in screens and the parents' area.
 * A build without accounts shows only what is true of it: who is responsible, and that everything stays on the device.
 */
export function Privacy({ onBack }: { onBack: () => void }) {
  return (
    <section className="parents privacy" data-testid="privacy">
      <div className="gbar"><button className="back" type="button" onClick={onBack}>← Back</button></div>
      <h1 className="ptitle">Privacy</h1>

      <div className="pcard">
        <h2>Who is responsible</h2>
        <p>Pawstep is run by {OPERATOR.name}, a parent in Nairobi, Kenya. He decides what is stored and is responsible for it.</p>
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
            <h2>With an account: what is stored, and why</h2>
            <table className="ptable">
              <thead><tr><th>Stored</th><th>Why</th></tr></thead>
              <tbody>
                <tr><td>Your email address</td><td>To sign in and to get back into the account. Only sign-in emails are sent to it.</td></tr>
                <tr><td>For each child: nickname, animal picture, stage</td><td>To show the child’s profile.</td></tr>
                <tr><td>For each child: progress</td><td>Which lessons she has done, her bones and Oreo’s treasures and tricks, when lessons come back for practice, and her recent answers: the skill, the step, right or wrong, whether a hint was used, how long the answer took, and the date.</td></tr>
                <tr><td>That you agreed, and when</td><td>As proof of your consent.</td></tr>
              </tbody>
            </table>
            <p>Nothing else. We ask for a nickname, not a real name. We store no birth date, no school, no photo, no location and nothing a child types. There is no advertising and no tracking of how the app is used. Nothing is sold or passed on.</p>
          </div>

          <div className="pcard">
            <h2>Why we may store it</h2>
            <p>Because you, the child’s parent or guardian, agreed. Nothing is stored before you agree, and you can take your agreement back at any time by deleting the account. The app then works on the device alone. The data is used only to teach your child and to show you how she is getting on.</p>
          </div>

          <div className="pcard">
            <h2>Where it is kept, and who helps us</h2>
            <ul>
              <li>Supabase keeps the data for us on a server in Frankfurt, Germany, where the data protection law of the European Union applies. Only you, signed in, can read or change your family’s data.</li>
              <li>A mail service in the United States (Resend) delivers the sign-in email. It is given your email address for that and nothing else.</li>
              <li>Cloudflare delivers the app to your device. It receives no account data.</li>
            </ul>
            <p>Every connection is encrypted. Like any server, these see the internet address of a device that connects; we keep no record of addresses or devices ourselves. Because the data is kept outside Kenya, we ask for your agreement to that separately.</p>
          </div>

          <div className="pcard">
            <h2>How long</h2>
            <p>For as long as your account exists. When you delete the account, your email address, every child and all progress are removed from the server at once: removed, not hidden.</p>
          </div>

          <div className="pcard">
            <h2>Your rights</h2>
            <p>In the grown-ups’ area, under “Your account”, you can at any time:</p>
            <ul>
              <li>see what is stored and download all of it as a file</li>
              <li>correct a child’s nickname, picture or stage</li>
              <li>remove one child, which deletes her from the server</li>
              <li>delete your account, which deletes everything</li>
            </ul>
            <p>You can also write to us to ask what we hold, to have it corrected or deleted, or to object to how it is used. We answer within seven days. If you are unhappy with the answer, you can complain to the Office of the Data Protection Commissioner of Kenya (www.odpc.go.ke).</p>
          </div>

          <div className="pcard">
            <h2>Children</h2>
            <p>Only a parent or guardian creates an account and signs in. A child never sees a sign-in screen and is never asked for an email address or a name.</p>
          </div>

          <div className="pcard">
            <h2>If something goes wrong</h2>
            <p>If data in your account is ever exposed to someone who should not have it, we tell you by email without delay and report it to the Data Commissioner as the law requires.</p>
          </div>

          <div className="pcard">
            <h2>Changes</h2>
            <p>If what we store or where we keep it changes, we ask for your agreement again before it applies to you.</p>
          </div>
        </>
      )}

      <p className="h2note">Version of 24 November 2026.</p>
    </section>
  );
}
