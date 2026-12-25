import { PipeTransform } from "@nestjs/common";
import { ApiException } from "./api-exception";
import { INT4_MAX } from "./dto-fields";

/**
 * Разбирает идентификатор из пути. Нечисловое значение или значение вне
 * диапазона `1..INT4_MAX` даёт 404 с переданным сообщением: такого ресурса
 * заведомо нет, а запрос к БД с ним завершился бы ошибкой.
 */
export class ParseIdPipe implements PipeTransform<string, number> {
  constructor(private readonly notFoundMessage: string) {}

  transform(value: string): number {
    if (!/^\d{1,10}$/.test(value)) {
      throw ApiException.notFound(this.notFoundMessage);
    }
    const id = Number(value);
    if (id < 1 || id > INT4_MAX) {
      throw ApiException.notFound(this.notFoundMessage);
    }
    return id;
  }
}
