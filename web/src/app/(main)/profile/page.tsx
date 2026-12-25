import { FC } from 'react';
import ProfilePageContent from './_content';

// Профиль читается с access-токеном, который доступен только на клиенте, поэтому серверного префетча нет
const Page: FC = () => {
  return <ProfilePageContent />;
};

export default Page;
