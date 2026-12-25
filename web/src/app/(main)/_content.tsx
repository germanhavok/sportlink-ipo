import { HomePage } from '@/widgets/home-page';
import { memo } from 'react';

const HomePageContent = memo(() => <HomePage />);

HomePageContent.displayName = 'HomePageContent';

export default HomePageContent;
