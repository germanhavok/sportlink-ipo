import { boolean, infer as InferType, object, string } from 'zod';
import type { IJoinPayload } from './types';

export const APPLICATION_TEXT_MAX_LENGTH = 500;

const TOO_LONG_MESSAGE = `Не больше ${APPLICATION_TEXT_MAX_LENGTH} символов`;

export const applicationFormSchema = object({
  message: string().trim().max(APPLICATION_TEXT_MAX_LENGTH, { message: TOO_LONG_MESSAGE }),
  answer: string().trim().max(APPLICATION_TEXT_MAX_LENGTH, { message: TOO_LONG_MESSAGE }),
  firstTime: boolean().optional(),
  meetRequest: boolean().optional(),
});

export type IApplicationFormValues = InferType<typeof applicationFormSchema>;

export const applicationFormInitialValues: IApplicationFormValues = {
  message: '',
  answer: '',
  firstTime: false,
  meetRequest: false,
};

/** Собирает текст и независимые отметки участника; пустые текстовые поля не отправляет. */
export const buildJoinPayload = (values: Partial<IApplicationFormValues>): IJoinPayload => {
  const message = values.message?.trim();
  const answer = values.answer?.trim();

  return {
    ...(message ? { message } : {}),
    ...(answer ? { answer } : {}),
    ...(values.firstTime !== undefined ? { firstTime: values.firstTime } : {}),
    ...(values.meetRequest !== undefined ? { meetRequest: values.meetRequest } : {}),
  };
};
