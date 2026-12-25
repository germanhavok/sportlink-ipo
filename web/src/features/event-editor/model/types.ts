/** Ошибка сохранения формы редактора: сообщение и уточнения по полям из ответа бэкенда. */
export interface ISaveError {
  message: string;
  details: string[];
}
