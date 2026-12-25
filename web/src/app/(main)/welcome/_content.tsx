import { WelcomeWidget } from '@/widgets/participant-profile';

interface IWelcomePageContentProps {
  returnTo?: string;
}

const WelcomePageContent = ({ returnTo }: IWelcomePageContentProps) => {
  return (
    <main className="sl-page sl-page--narrow">
      <WelcomeWidget returnTo={returnTo} />
    </main>
  );
};

export default WelcomePageContent;
