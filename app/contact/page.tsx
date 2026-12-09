import ContactForm from "@/components/ContactForm"
import LocalClock from "@/components/LocalClock"
import StippleImage from "@/components/StippleImage"

/* ---- Edit these to your own details ---- */
const SITE = {
  name: "Adhithyan Sivakumar",
  location: "India",
  timeZone: "Asia/Kolkata",
  portfolioUrl: "/",
  aboutUrl: "/",
  portrait: "/portrait.jpg",
  social: [
    { label: "Telegram", href: "https://t.me/" },
    { label: "Instagram", href: "https://instagram.com/" },
    { label: "LinkedIn", href: "https://linkedin.com/" },
    { label: "Email", href: "mailto:hello@example.com" },
  ],
}

function Crosses() {
  return (
    <>
      <span className="cross tl" />
      <span className="cross tr" />
      <span className="cross bl" />
      <span className="cross br" />
    </>
  )
}

export default function ContactPage() {
  return (
    <>
      <header className="topbar">
        <a href={SITE.portfolioUrl}>{SITE.name}</a>
        <nav aria-label="Main">
          <a href={SITE.portfolioUrl}>Portfolio,</a>
          <a href={SITE.aboutUrl}>About,</a>
          <a href="/contact" aria-current="page">
            Contacts
          </a>
        </nav>
      </header>

      <main className="main">
        <div className="meta">
          <span>{SITE.location}</span>
          <LocalClock timeZone={SITE.timeZone} />
        </div>

        <div className="framed portrait">
          <div className="portrait-inner">
            <StippleImage src={SITE.portrait} alt={`Portrait of ${SITE.name}`} zoom={1} focusY={50} contrast={1.05} brightness={0.85} density={0.24} />
          </div>
          <Crosses />
        </div>

        <ul className="social">
          {SITE.social.map((s) => (
            <li key={s.label}>
              <a href={s.href} {...(s.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                {s.label}
              </a>
            </li>
          ))}
        </ul>

        <ContactForm />

        <footer className="footer">
          <span>© {new Date().getFullYear()} {SITE.name}</span>
          <a href="/privacy">Privacy &amp; cookies</a>
        </footer>
      </main>

      <div className="vignette" aria-hidden="true" />
    </>
  )
}
