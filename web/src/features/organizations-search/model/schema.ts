import { zodResolver } from '@hookform/resolvers/zod';
import { infer as InferType, object, string } from 'zod';
import { ORGANIZATIONS_SEARCH_MAX_LENGTH } from './params';

export const organizationsSearchFormSchema = object({
  search: string()
    .trim()
    .max(ORGANIZATIONS_SEARCH_MAX_LENGTH, {
      message: `Запрос не может быть длиннее ${ORGANIZATIONS_SEARCH_MAX_LENGTH} символов`,
    }),
});

export type IOrganizationsSearchFormValues = InferType<typeof organizationsSearchFormSchema>;

const organizationsSearchFormResolver = zodResolver(organizationsSearchFormSchema);

export const useOrganizationsSearchFormSchema = () => {
  return { schema: organizationsSearchFormSchema, resolvedSchema: organizationsSearchFormResolver };
};
