import { cn } from '@/shared/lib/cn';
import { Alert } from '@heroui/react';

export interface IErrorAlertProps {
  title?: string;
  message: string;
  /** Уточнения по полям (`details` из ответа бэкенда). */
  details?: string[];
  className?: string;
}

/** Заметное сообщение об ошибке формы или запроса; озвучивается скринридером сразу при появлении. */
export const ErrorAlert = ({ title, message, details = [], className }: IErrorAlertProps) => {
  return (
    <Alert status="danger" role="alert" className={cn('w-full', className)}>
      <Alert.Indicator />
      <Alert.Content>
        {title && <Alert.Title className="text-base font-semibold">{title}</Alert.Title>}
        <Alert.Description className="text-base">{message}</Alert.Description>
        {details.length > 0 && (
          <ul className="mt-1 list-disc pl-5 text-base">
            {details.map((detail) => (
              <li key={detail}>{detail}</li>
            ))}
          </ul>
        )}
      </Alert.Content>
    </Alert>
  );
};
