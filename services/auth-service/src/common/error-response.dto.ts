import { ApiProperty } from "@nestjs/swagger";

/**
 * Единый формат тела ошибки всех эндпоинтов сервиса.
 */
export class ErrorResponseDto {
  @ApiProperty({ type: "integer", example: 400 })
  statusCode!: number;

  @ApiProperty({ type: "string", example: "Bad Request" })
  error!: string;

  @ApiProperty({ type: "string", example: "Некорректные данные" })
  message!: string;

  @ApiProperty({ type: "string", isArray: true, required: false })
  details?: string[];
}
