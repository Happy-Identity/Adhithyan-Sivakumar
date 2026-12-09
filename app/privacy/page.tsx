import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Privacy & cookies — Adhithyan Sivakumar",
}

/* Review and adjust this text so it matches how you handle enquiries. */
export default function PrivacyPage() {
  return (
    <>
      <header className="topbar">
        <a href="/">Adhithyan Sivakumar</a>
        <nav aria-label="Main">
          <a href="/">Portfolio,</a>
          <a href="/">About,</a>
          <a href="/contact">Contacts</a>
        </nav>
      </header>
      <main className="main privacy">
        <h1>Privacy &amp; cookies</h1>
        <p>
          When you send the contact form, I receive your name, the contact detail you leave under “Reply to”, your
          message, and any voice or video note you record. I use these only to reply to your enquiry.
        </p>
        <p>
          Messages arrive by email. Voice and video notes are stored with my hosting provider so I can play them, and I
          delete them when they’re no longer needed for your project.
        </p>
        <p>This site doesn’t use advertising or tracking cookies.</p>
        <p>
          To have your message or recording deleted, reply to my email or reach me through any of the links on the{" "}
          <a href="/contact">contact page</a>.
        </p>
      </main>
      <div className="vignette" aria-hidden="true" />
    </>
  )
}
