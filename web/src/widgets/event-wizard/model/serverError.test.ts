import { ApiError } from '@/shared/api/errors';
import { describe, expect, it } from 'vitest';
import { mapServerErrorToBlocks, mapServerErrorToStep } from './serverError';

describe('ошибка 400 ведёт на шаг', () => {
  it('сопоставляет поле с шагом и берёт самый ранний', () => {
    expect(
      mapServerErrorToStep(
        new ApiError({ status: 400, message: 'Проверьте поля', details: ['latitude must be a number'] }),
      ),
    ).toBe('where');
    expect(mapServerErrorToStep(new ApiError({ status: 400, message: 'title should not be empty' }))).toBe(
      'description',
    );
    expect(
      mapServerErrorToStep(
        new ApiError({ status: 400, message: 'Ошибка', details: ['title is empty', 'latitude is required'] }),
      ),
    ).toBe('where');
    expect(mapServerErrorToStep(new ApiError({ status: 400, message: 'customSportName is too short' }))).toBe('what');
  });

  it('не уводит с шага, если сервер не назвал поле', () => {
    expect(mapServerErrorToStep(new ApiError({ status: 403, message: 'Организация ещё не допущена' }))).toBeNull();
  });
});

describe('ошибка 400 раскрывает блок настроек', () => {
  it('поле блока ведёт на «Проверьте» и раскрывает его блок', () => {
    const error = new ApiError({ status: 400, message: 'Ошибка', details: ['roles.0.capacity must be > 0'] });

    expect(mapServerErrorToStep(error)).toBe('review');
    expect(mapServerErrorToBlocks(error)).toEqual(['composition']);
    for (const message of [
      'Некорректный код роли',
      'Некорректные роли',
      'Коды ролей не должны повторяться',
      'Мест роли: некорректное целое число',
      'Команды допустимы только для игры с составом и командного формата',
      'Укажите количество команд и размер команды вместе',
    ]) {
      const serverError = new ApiError({ status: 400, message });
      expect(mapServerErrorToStep(serverError)).toBe('review');
      expect(mapServerErrorToBlocks(serverError)).toEqual(['composition']);
    }
  });
});
