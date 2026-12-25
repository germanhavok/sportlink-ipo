import { AccountSidebar } from '@/widgets/account-sidebar';
import { MyEventsWidget } from '@/widgets/my-events';

const Page = () => {
  return (
    <main className="sl-page sl-account-layout">
      <AccountSidebar />
      <div className="sl-account-content">
        <MyEventsWidget />
      </div>
    </main>
  );
};

export default Page;
