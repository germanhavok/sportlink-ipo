import { zodResolver } from '@hookform/resolvers/zod';
import { infer as InferType, object, string } from 'zod';
import { validateCommentBody } from './comments';

/** Текст вопроса или ответа: после обрезки пробелов 1..2000 символов (правило и тексты ошибок — в `comments.ts`). */
const commentFormSchema = object({
  body: string().superRefine((value, ctx) => {
    const message = validateCommentBody(value);
    if (message) {
      ctx.addIssue({ code: 'custom', message });
    }
  }),
});

export const commentFormResolver = zodResolver(commentFormSchema);

export type ICommentFormValues = InferType<typeof commentFormSchema>;

export const commentFormInitialValues: ICommentFormValues = { body: '' };
