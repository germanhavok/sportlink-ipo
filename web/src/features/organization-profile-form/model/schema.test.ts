import { describe, expect, it } from 'vitest';
import {
  IOrganizationProfileFormValues,
  isValidContactPhone,
  organizationProfileFormInitialValues,
  organizationProfileFormSchema,
  sportNameValidator,
  SPORTS_LIMIT_MESSAGE,
  SPORTS_REQUIRED_MESSAGE,
} from './schema';

const validValues: IOrganizationProfileFormValues = {
  ...organizationProfileFormInitialValues,
  organizationName: 'Клуб «Ладья»',
  description: 'Шахматы для всех',
  sportIds: [1],
};

const issuesFor = (values: Partial<IOrganizationProfileFormValues>) => {
  const result = organizationProfileFormSchema.safeParse({ ...validValues, ...values });
  return result.success
    ? []
    : result.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
};

const messagesAt = (values: Partial<IOrganizationProfileFormValues>, path: string) =>
  issuesFor(values)
    .filter((issue) => issue.path === path)
    .map((issue) => issue.message);

describe('organizationProfileFormSchema', () => {
  it('принимает минимально заполненный профиль, необязательные поля — пустые строки', () => {
    expect(issuesFor({})).toEqual([]);
  });

  describe('название: 2..150', () => {
    it('граничные значения', () => {
      expect(messagesAt({ organizationName: 'Аб' }, 'organizationName')).toEqual([]);
      expect(messagesAt({ organizationName: 'А'.repeat(150) }, 'organizationName')).toEqual([]);
      expect(messagesAt({ organizationName: 'А' }, 'organizationName')).toEqual(['Название — не короче 2 символов']);
      expect(messagesAt({ organizationName: 'А'.repeat(151) }, 'organizationName')).toEqual([
        'Название — не длиннее 150 символов',
      ]);
    });

    it('пустое или из пробелов — первой показывается просьба указать название', () => {
      // Форма (zodResolver) показывает первую ошибку поля
      expect(messagesAt({ organizationName: '   ' }, 'organizationName')[0]).toBe('Укажите название организации');
    });
  });

  describe('описание: 10..2000', () => {
    it('граничные значения', () => {
      expect(messagesAt({ description: 'а'.repeat(10) }, 'description')).toEqual([]);
      expect(messagesAt({ description: 'а'.repeat(2000) }, 'description')).toEqual([]);
      expect(messagesAt({ description: 'а'.repeat(9) }, 'description')).toEqual([
        'Опишите деятельность подробнее — не меньше 10 символов',
      ]);
      expect(messagesAt({ description: 'а'.repeat(2001) }, 'description')).toEqual([
        'Описание — не длиннее 2000 символов',
      ]);
    });

    it('считает длину без пробелов по краям', () => {
      expect(messagesAt({ description: `   ${'а'.repeat(9)}   ` }, 'description')).toHaveLength(1);
    });
  });

  describe('виды спорта: итог от 1 до 20, своих — до 5', () => {
    it('требует хотя бы один вид спорта', () => {
      expect(messagesAt({ sportIds: [], newSportNames: [] }, 'sportIds')).toEqual([SPORTS_REQUIRED_MESSAGE]);
    });

    it('засчитывает свой вариант вместо выбора из списка', () => {
      expect(messagesAt({ sportIds: [], newSportNames: ['Падел'] }, 'sportIds')).toEqual([]);
    });

    it('принимает ровно 20 и отклоняет 21 вид спорта', () => {
      const twenty = Array.from({ length: 20 }, (_, index) => index + 1);
      expect(messagesAt({ sportIds: twenty }, 'sportIds')).toEqual([]);
      expect(
        messagesAt({ sportIds: twenty.slice(0, 16), newSportNames: ['а1', 'а2', 'а3', 'а4', 'а5'] }, 'sportIds'),
      ).toEqual([SPORTS_LIMIT_MESSAGE]);
    });

    it('не считает повторяющиеся id дважды', () => {
      const twenty = Array.from({ length: 20 }, (_, index) => index + 1);
      expect(messagesAt({ sportIds: [...twenty, 1] }, 'sportIds')).toEqual([]);
    });

    it('ограничивает число своих вариантов пятью', () => {
      expect(messagesAt({ newSportNames: ['аа', 'бб', 'вв', 'гг', 'дд', 'ее'] }, 'newSportNames')).toEqual([
        'Можно добавить не больше 5 своих видов спорта',
      ]);
    });
  });

  describe('город и контакты (необязательные)', () => {
    it('город — до 100 символов', () => {
      expect(messagesAt({ city: 'г'.repeat(100) }, 'city')).toEqual([]);
      expect(messagesAt({ city: 'г'.repeat(101) }, 'city')).toEqual(['Название города — не длиннее 100 символов']);
    });

    it('почта — формат и длина до 254', () => {
      expect(messagesAt({ contactEmail: 'club@mail.ru' }, 'contactEmail')).toEqual([]);
      expect(messagesAt({ contactEmail: 'club@' }, 'contactEmail')).toEqual([
        'Проверьте адрес почты, например: club@mail.ru',
      ]);
      expect(messagesAt({ contactEmail: `${'a'.repeat(250)}@x.ru` }, 'contactEmail')).toContain(
        'Адрес почты — не длиннее 254 символов',
      );
    });

    it('телефон — цифры и символы + ( ) -, не длиннее 32', () => {
      expect(messagesAt({ contactPhone: '+7 (900) 123-45-67' }, 'contactPhone')).toEqual([]);
      expect(messagesAt({ contactPhone: 'позвоните мне' }, 'contactPhone')).toEqual([
        'Укажите телефон цифрами, например: +7 900 123-45-67',
      ]);
      expect(messagesAt({ contactPhone: '1'.repeat(33) }, 'contactPhone')).toEqual([
        'Телефон — не длиннее 32 символов',
      ]);
    });

    it('сайт — адрес с доменом, схему можно не писать', () => {
      expect(messagesAt({ website: 'example.ru' }, 'website')).toEqual([]);
      expect(messagesAt({ website: 'https://vk.com/club1' }, 'website')).toEqual([]);
      expect(messagesAt({ website: 'javascript:alert(1)' }, 'website')).toEqual([
        'Укажите адрес сайта, например: example.ru',
      ]);
      expect(messagesAt({ website: `example.ru/${'a'.repeat(300)}` }, 'website')).toEqual([
        'Адрес сайта — не длиннее 300 символов',
      ]);
    });
  });
});

describe('sportNameValidator (2..60)', () => {
  it('граничные значения', () => {
    expect(sportNameValidator.safeParse('Йо').success).toBe(true);
    expect(sportNameValidator.safeParse('а'.repeat(60)).success).toBe(true);
    expect(sportNameValidator.safeParse(' Й ').success).toBe(false);
    expect(sportNameValidator.safeParse('а'.repeat(61)).success).toBe(false);
  });
});

describe('isValidContactPhone', () => {
  it('требует минимум 5 цифр', () => {
    expect(isValidContactPhone('12-34')).toBe(false);
    expect(isValidContactPhone('123-45')).toBe(true);
  });
});
