import { AccessibilityProvider, parseAccessibilitySettings } from '@/features/accessibility';
import { AuthModal } from '@/features/auth-modal';
import { DuplicateEventModal } from '@/features/duplicate-event';
import { ProfileQuestionModal } from '@/features/participant-profile';
import { PushNotifications } from '@/features/push-notifications';
import { SportLevelQuestionModal } from '@/features/sport-level-question';
import { ECookiesEnum } from '@/shared/lib/constants/cookiesEnum';
import { env } from '@/shared/lib/env';
import '@/shared/ui/theme/globals.css';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import NextTopLoader from 'nextjs-toploader';
import { PropsWithChildren } from 'react';
import { QueryProvider } from './_providers/QueryProvider';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  metadataBase: new URL(env.NEXT_PUBLIC_WEBSITE_URL),
  referrer: 'strict-origin-when-cross-origin',
  title: 'SportLink — спортивные встречи',
  description: 'Бесплатные спортивные встречи: находите людей, выбирайте мероприятия и занимайтесь вместе.',
  icons: {
    icon: [{ url: '/sportlink/icon.svg', type: 'image/svg+xml' }],
    apple: [{ url: '/apple-icon.png' }],
  },
  manifest: '/manifest.json',
  other: {
    'msapplication-TileColor': '#ffffff',
    'theme-color': '#59358e',
  },
};

const RootLayout = async ({ children }: Readonly<PropsWithChildren>) => {
  const cookieStore = await cookies();
  const theme = cookieStore.get(ECookiesEnum.Theme)?.value === 'dark' ? 'dark' : 'light';
  const accessibility = parseAccessibilitySettings(cookieStore.get(ECookiesEnum.Accessibility)?.value);

  return (
    <html
      lang="ru"
      data-theme={theme}
      data-a11y-theme={accessibility.theme}
      data-a11y-line-height={accessibility.lineHeight}
      data-a11y-letter-spacing={accessibility.letterSpacing}
      data-a11y-images={accessibility.images}
    >
      <body>
        <NextTopLoader
          color="#59358e"
          initialPosition={0.08}
          crawlSpeed={200}
          height={3}
          crawl={true}
          showSpinner={true}
          easing="ease"
          speed={200}
          shadow="0 0 10px #59358e,0 0 5px #59358e"
          template='<div class="bar" role="bar"><div class="peg"></div></div></div>'
          zIndex={4600}
          showAtBottom={false}
        />
        <AccessibilityProvider>
          <QueryProvider>
            {children}
            <AuthModal />
            <DuplicateEventModal />
            <ProfileQuestionModal />
            <SportLevelQuestionModal />
            <PushNotifications />
          </QueryProvider>
        </AccessibilityProvider>
      </body>
    </html>
  );
};

export default RootLayout;
