import { language } from '@/content';
import { SUPPORT_EMAIL } from '@/lib/support';

export const metadata = { title: `${language.appName} privacy policy` };

// The public privacy policy the App Store asks for (docs/app-store-listing.md §5). It says what Settings → Privacy says.
export default function Privacy() {
  const app = language.appName;
  return (
    <main style={{ maxWidth: 640, margin: '0 auto', padding: '32px 16px', lineHeight: 1.55, fontFamily: 'system-ui, sans-serif' }}>
      <h1>{app} privacy policy</h1>
      <p>Updated 2026-12-03.</p>
      <p>{app} is a language-learning app. This is what it does with your information.</p>
      <h2>What we collect</h2>
      <p>
        When it is your turn in a conversation, the microphone is on and what you say is sent to our server. The server turns it into text and writes the reply of the person you are talking with. We keep the text of your
        conversations, your progress, and a random identifier for your phone, so the people you meet remember you. We do not ask for your name, email or any account, and we do not collect your location, contacts or photos.
        We do not keep recordings of your voice, except from testers who have agreed to help us improve the app.
      </p>
      <h2>Who processes it</h2>
      <p>
        The server uses three outside services: Groq (speech to text), Anthropic (writing the characters&apos; replies) and ElevenLabs (the characters&apos; voices). Your speech or text goes to them only to produce the result.
        We do not sell your data, share it for advertising, or track you across other apps or websites.
      </p>
      <h2>Your progress is tied to your phone</h2>
      <p>
        There is no account. Deleting the app removes it from your phone. To have your saved conversations deleted from our server, email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
      </p>
      <h2>Children</h2>
      <p>{app} is not directed to children under 13.</p>
      <h2>Changes</h2>
      <p>If this changes, we will update this page.</p>
      <h2>Contact</h2>
      <p>
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
      </p>
    </main>
  );
}
