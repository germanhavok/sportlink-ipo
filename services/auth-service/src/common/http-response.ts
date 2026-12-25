/**
 * Минимальный интерфейс ответа HTTP-платформы, нужный контроллерам, которые
 * сами выбирают код ответа через `@Res({ passthrough: true })`.
 */
export interface StatusSettableResponse {
  status(code: number): unknown;
}
