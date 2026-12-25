import { AccountSidebar } from '@/widgets/account-sidebar';
import { MyParticipationsWidget } from '@/widgets/my-participations';

const Page = () => {
  return (
    <main className="sl-page sl-account-layout">
      <AccountSidebar />
      <div className="sl-account-content">
        <MyParticipationsWidget />
      </div>
    </main>
  );
};

export default Page;
