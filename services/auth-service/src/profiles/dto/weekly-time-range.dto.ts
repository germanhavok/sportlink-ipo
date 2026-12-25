import { ApiSchema } from "@nestjs/swagger";
import { IntField } from "../../common/dto-fields";
import { MINUTES_IN_WEEK } from "../weekly-time-ranges";

/**
 * Диапазон удобного времени. Используется и во входе, и в ответе; то, что
 * `from < to`, проверяет сервис (`validateRanges`).
 */
@ApiSchema({
  description:
    "Полуоткрытый диапазон [from, to) в минутах недели по Москве: пн 00:00 = 0, вс 24:00 = 10080",
})
export class WeeklyTimeRangeDto {
  @IntField({ minimum: 0, maximum: MINUTES_IN_WEEK - 1 })
  from!: number;

  @IntField({ minimum: 1, maximum: MINUTES_IN_WEEK })
  to!: number;
}
