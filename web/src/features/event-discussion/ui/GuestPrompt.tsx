'use client';

import { useAuthModalStore } from '@/features/auth-modal';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button } from '@heroui/react';

export interface IGuestPromptProps {
  /** Вызывается перед окном входа: боковая панель календаря закрывается, чтобы окно не наложилось на неё. */
  onBeforeLogin?: () => void;
}

/** Гостю читать можно, писать — после входа; вернуть его нужно на то же место страницы. */
export const GuestPrompt = ({ onBeforeLogin }: IGuestPromptProps) => {
  const openLogin = useAuthModalStore((store) => store.openWithReturn);

  const handlePress = () => {
    const returnTo = `${window.location.pathname}${window.location.search}`;
    onBeforeLogin?.();
    openLogin(returnTo);
  };

  return (
    <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-zinc-300 p-4">
      <p className="text-base text-zinc-600">Читать обсуждение можно без аккаунта, а писать — после входа.</p>
      <Button type="button" className={primaryButtonClassName} onPress={handlePress}>
        Войти, чтобы задать вопрос
      </Button>
    </div>
  );
};
