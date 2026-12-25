import { NextResponse } from 'next/server';

const OPENAPI_SPEC = {
  openapi: '3.0.0',
  info: {
    title: 'API аутентификации',
    version: '1.0.0',
    description: 'Эндпоинты для управления сессиями и cookies',
  },
  servers: [
    {
      url: '/api/v1',
      description: 'API версии 1',
    },
  ],
  paths: {
    '/panic-logout': {
      get: {
        summary: 'Аварийный выход из системы',
        description: `|
          Используется когда refresh токен валиден, но backend возвращает 401 
          (принудительный выход администратором). Вызывается во время рендеринга,
          когда middleware не перехватила ошибку. Удаляет все cookies сессии и 
          перенаправляет на главную страницу.`,
        operationId: 'panicLogout',
        tags: ['Аутентификация'],
        responses: {
          '302': {
            description: 'Перенаправление на главную страницу после удаления cookies',
            headers: {
              Location: {
                schema: { type: 'string' },
                description: 'Перенаправление на главную текущего хоста',
              },
            },
            content: {
              'text/plain': {
                schema: { type: 'string' },
                example: 'Redirecting to /',
              },
            },
          },
        },
      },
    },
    '/refresh-token': {
      put: {
        summary: 'Обновление токенов',
        description: `|
          Обновляет access и refresh токены. Использует механизм блокировки для 
          предотвращения множественных одновременных запросов на обновление.
          Требует наличия валидных refresh токена и session ID в cookies.`,
        operationId: 'refreshToken',
        tags: ['Аутентификация'],
        parameters: [
          {
            name: 'Cookie',
            in: 'header',
            required: true,
            description: 'Cookies содержащие refreshToken и sessionId',
            schema: { type: 'string' },
            example: 'refreshToken=xxx; sessionId=yyy',
          },
        ],
        responses: {
          '200': {
            description: 'Токены успешно обновлены',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string', enum: ['fulfilled'] },
                    accessToken: { type: 'string', description: 'Новый access токен' },
                    refreshToken: { type: 'string', description: 'Новый refresh токен' },
                  },
                  required: ['status', 'accessToken', 'refreshToken'],
                  example: {
                    status: 'fulfilled',
                    accessToken: 'eyJhbGciOiJIUzI1NiIs...',
                    refreshToken: 'eyJhbGciOiJIUzI1NiIs...',
                  },
                },
              },
            },
          },
          '403': {
            description: 'Отказано в доступе (невалидные или просроченные токены)',
            content: {
              'text/plain': {
                schema: { type: 'string' },
                example: 'Forbidden',
              },
            },
          },
        },
      },
    },
    '/set-cookie': {
      post: {
        summary: 'Установка HTTP-only cookie',
        description: `|
          Устанавливает HTTP-only cookie с заданными параметрами. Используется для 
          безопасной установки cookies с флагами httpOnly, secure, sameSite.`,
        operationId: 'setCookie',
        tags: ['Cookies'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string', description: 'Имя cookie' },
                  value: { type: 'string', description: 'Значение cookie' },
                  options: {
                    type: 'object',
                    description: 'Дополнительные параметры cookie',
                    properties: {
                      httpOnly: { type: 'boolean', default: true },
                      secure: { type: 'boolean', default: true },
                      sameSite: { type: 'string', enum: ['lax', 'strict', 'none'], default: 'lax' },
                      maxAge: { type: 'number', description: 'Время жизни в секундах' },
                      path: { type: 'string', default: '/' },
                      domain: { type: 'string' },
                      priority: { type: 'string', enum: ['low', 'medium', 'high'] },
                    },
                  },
                },
                required: ['name', 'value'],
                example: {
                  name: 'sessionId',
                  value: 'abc-123-xyz',
                  options: {
                    maxAge: 3600,
                    sameSite: 'strict',
                  },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Cookie успешно установлена',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'Cookie "sessionId" set successfully' },
                  },
                },
              },
            },
          },
          '400': {
            description: 'Не указано имя или значение cookie',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    error: { type: 'string', example: 'Cookie name and value are required' },
                  },
                },
              },
            },
          },
          '500': {
            description: 'Внутренняя ошибка сервера',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    error: { type: 'string', example: 'Internal server error' },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      IFulfilledRefreshLock: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['fulfilled'] },
          accessToken: { type: 'string' },
          refreshToken: { type: 'string' },
        },
        required: ['status', 'accessToken', 'refreshToken'],
      },
      IRejectedRefreshLock: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['rejected'] },
        },
        required: ['status'],
      },
    },
    securitySchemes: {
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'refreshToken',
        description: 'Аутентификация через refresh token в cookies',
      },
    },
  },
  security: [{ cookieAuth: [] }],
};

export const GET = () => {
  if (process.env.NODE_ENV !== 'development') {
    return new NextResponse('Not found', { status: 404 });
  }

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Swagger OpenAPI</title>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <link rel="stylesheet" type="text/css" 
              href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css" />
      </head>
      <body>
        <div id="swagger-ui"></div>
        <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
        <script>
          window.onload = () => {
            SwaggerUIBundle({
              spec: ${JSON.stringify(OPENAPI_SPEC)},
              dom_id: '#swagger-ui',
            });
          };
        </script>
      </body>
    </html>
  `;

  return new NextResponse(html, { headers: { 'Content-Type': 'text/html' } });
};
