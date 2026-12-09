# Contact page — Adhithyan Sivakumar

A Next.js contact page with:

- **Ink-dot portrait.** The photo is drawn as thousands of dots that drift slightly. Around the cursor they darken like spreading ink, then fade back.
- **Cycling “Reply to” examples** that blur in and out letter by letter.
- **Live local clock.**
- **Voice and Video notes.** People can record in the browser (up to 3 min of voice or 90 s of video), play the note back, then send it.
- **Email delivery** of each enquiry through [Resend](https://resend.com). Recordings arrive as a link, or as an attachment for small voice notes.
- Responsive layouts for desktop, tablet and phone, and it respects “reduce motion”.

## Quick live link: GitHub Pages (static version)

`index.html` (in the repository root, with an identical copy in `docs/`) is a single-file static version of the same page. It has every animation, plus voice and video recording in the browser, and needs no server.

1. In this repository on GitHub, go to **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **Deploy from a branch**. Set **Branch** to `main` and the folder to `/ (root)` or `/docs` (both work), then click **Save**.
3. After about a minute the page is live at **https://happy-identity.github.io/adhithyan-sivakumar/**.

**To switch sending on** in the static version: open `index.html` (and `docs/index.html`), find `const CONTACT_EMAIL = '';` and put your inbox between the quotes. Messages, with voice and video notes attached (up to 10 MB), are delivered by [FormSubmit](https://formsubmit.co). The first message sends you a one-time confirmation email.

The Next.js version (everything outside `docs/`) is the fuller option: emails go through Resend, and longer recordings go to Vercel Blob. See below.

## 1. Run it on your computer

```bash
npm install
cp .env.example .env.local   # then fill in the values (see step 3)
npm run dev
```

Open http://localhost:3000/contact

## 2. Make it yours

Everything you're likely to change is at the top of **`app/contact/page.tsx`**:

```ts
const SITE = {
  name: "Adhithyan Sivakumar",
  location: "India",
  timeZone: "Asia/Kolkata",
  portfolioUrl: "/",
  aboutUrl: "/",
  portrait: "/portrait.jpg",
  social: [ … your Telegram / Instagram / LinkedIn / email links … ],
}
```

- **Portrait:** `public/portrait.jpg` (and `adhi-eyes.jpg` for the static page) is a band cropped around Adhi's eyes, from the eyebrows to the nose. The About page uses the full photo, `adhi.jpg`. To reframe it, set `zoom`, `focusY` or `offsetY` on `<StippleImage …/>` in the same file. `inkStrength`, `inkRadius`, `inkFade`, `shimmer` and `density` tune the effect.
- **Reply-to examples:** edit `REPLY_EXAMPLES` in `components/ContactForm.tsx`.
- **Colours and fonts:** edit the variables at the top of `app/globals.css`.

## 3. Set up email and recordings

| Variable | What it is |
| --- | --- |
| `RESEND_API_KEY` | Create a free account at resend.com and go to **API Keys** |
| `CONTACT_TO_EMAIL` | Your inbox. Separate several addresses with commas |
| `CONTACT_FROM_EMAIL` | A sender on a domain you verified in Resend, e.g. `Portfolio <hello@yourdomain.com>`. Until you verify a domain, `onboarding@resend.dev` can only send to the email you signed up to Resend with. |
| `BLOB_READ_WRITE_TOKEN` | Storage for voice and video recordings, from Vercel Blob (see below) |

Without `BLOB_READ_WRITE_TOKEN`, voice notes under 4 MB are still emailed as attachments. Video and longer recordings need Blob storage.

## 4. Put it online (Vercel)

1. Push this folder to a GitHub repository.
2. Go to vercel.com and choose **Add New → Project**, then import the repo.
3. In the project, open **Storage → Create → Blob** and connect it. This adds `BLOB_READ_WRITE_TOKEN` automatically.
4. In **Settings → Environment Variables**, add `RESEND_API_KEY`, `CONTACT_TO_EMAIL` and `CONTACT_FROM_EMAIL`, then redeploy.
5. Your page is at `https://<your-project>.vercel.app/contact`. Add your own domain under **Settings → Domains**.

**Using it with your Framer site:** point the Framer nav’s “Contacts” link to this page’s URL. Or serve it under your Framer domain as `/contact` using a reverse proxy or a Framer rewrite (Site Settings → Rewrites).

## Files

```
app/contact/page.tsx          the page (edit SITE at the top)
app/api/contact/route.ts      emails the enquiry via Resend
app/api/upload/route.ts       lets the browser upload recordings to Vercel Blob
components/StippleImage.tsx   ink-dot portrait
components/CyclingPlaceholder.tsx
components/ContactForm.tsx    form, Voice/Video recorder UI, sending
components/useRecorder.ts     browser recording (MediaRecorder)
components/LocalClock.tsx
app/globals.css               all styles and breakpoints
```

Recording needs HTTPS (or localhost) and the visitor's permission to use the mic and camera. Browsers that can't record show a message and the visitor can still type.
