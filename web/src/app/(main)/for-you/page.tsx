import { ForYouPageContent } from '@/widgets/for-you';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Для вас — SportLink',
  description: 'Ваша подборка спортивных встреч, новых видов спорта, участников и организаций SportLink.',
};

export default function Page() {
  return <ForYouPageContent />;
}
