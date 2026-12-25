import { FC } from 'react';
import MyOrganizationPageContent from './_content';

// Данные кабинета требуют access-токен, который читается только на клиенте, поэтому серверного префетча нет
const Page: FC = () => {
  return <MyOrganizationPageContent />;
};

export default Page;
