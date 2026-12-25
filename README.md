# SportLink

Курсовая работа по инженерии программного обеспечения «Платформа совместных спортивных активностей».

[Пояснительная записка](<docs/ИПО курсовая Храповицкий И.В. ИС-23.docx>)

- [Веб-приложение](web) — Next.js и React.
- [Основной сервер](services/auth-service) — NestJS, TypeORM и PostgreSQL. Отвечает за учётные записи, мероприятия, заявки и приглашения.
- [Справочный сервис](services/content-service) — ответы на частые вопросы.

Для запуска нужны локальная база PostgreSQL и настройки окружения. Обязательные параметры сайта перечислены в [env.ts](web/src/shared/lib/env.ts), подключение к базе описано в [database.options.ts](services/auth-service/src/config/database.options.ts).
