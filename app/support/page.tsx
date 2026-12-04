import { language } from '@/content';
import { SUPPORT_EMAIL } from '@/lib/support';

export const metadata = { title: `${language.appName} support` };

// The support page the App Store asks for
export default function Support() {
  const app = language.appName;
  return (
    <main style={{ maxWidth: 640, margin: '0 auto', padding: '32px 16px', lineHeight: 1.55, fontFamily: 'system-ui, sans-serif' }}>
      <h1>{app} support</h1>
      <p>
        Questions, something that played wrong, or a request to delete your saved conversations: email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. Say which country you were in and roughly when.
      </p>
      <p>
        <a href="/privacy">Privacy policy</a>
      </p>
    </main>
  );
}
