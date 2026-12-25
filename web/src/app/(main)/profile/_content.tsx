import { AccountSidebar } from '@/widgets/account-sidebar';
import { MyProfileWidget } from '@/widgets/participant-profile';

const ProfilePageContent = () => {
  return (
    <main className="sl-page sl-account-layout">
      <AccountSidebar />
      <div className="sl-account-content">
        <MyProfileWidget />
      </div>
    </main>
  );
};

export default ProfilePageContent;
