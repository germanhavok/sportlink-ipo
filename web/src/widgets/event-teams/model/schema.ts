import { z } from 'zod';

export const teamFormSchema = z.object({
  name: z.string().trim().max(60, 'Название — не больше 60 символов'),
  lookingFor: z.array(z.string().min(1).max(40)).max(10, 'Выберите не больше 10 ролей'),
});
export type ITeamFormValues = z.infer<typeof teamFormSchema>;
