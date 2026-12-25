import { AccountSidebar } from '@/widgets/account-sidebar';
import { SocialFeed } from '@/widgets/social-feed';

export default function FeedContent() {
  return (
    <main className="sl-page sl-account-layout">
      <AccountSidebar />
      <div className="sl-account-content">
        <SocialFeed />
      </div>
    </main>
  );
}
