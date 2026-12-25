import { getApiErrorMessage } from '@/shared/api/errors';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button } from '@heroui/react';

export interface IProfileLoadErrorProps {
  error: unknown;
  onRetry: () => void;
}

export const ProfileLoadError = ({ error, onRetry }: IProfileLoadErrorProps) => (
  <div className="flex flex-col items-start gap-3">
    <ErrorAlert title="Не удалось загрузить профиль" message={getApiErrorMessage(error)} />
    <Button className={secondaryButtonClassName} onPress={onRetry}>
      Повторить
    </Button>
  </div>
);
