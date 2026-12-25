import { z } from 'zod';

export const duplicateEventSchema = z.object({
  weekly: z.boolean(),
  count: z
    .string()
    .nullable()
    .refine((value) => value !== null && /^(?:[2-9]|1[0-2])$/.test(value), 'Выберите количество от 2 до 12'),
  startsAt: z.iso
    .datetime({ offset: true, error: 'Выберите дату и время' })
    .refine((value) => Date.parse(value) > Date.now(), 'Выберите дату и время в будущем'),
});

export type IDuplicateEventValues = z.infer<typeof duplicateEventSchema>;
