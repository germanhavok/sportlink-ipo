#!/usr/bin/env node
/**
 * Генерация и проверка TypeScript-типов из OpenAPI-схем бэкенда.
 *
 *   node scripts/openapi-types.mjs generate — перегенерировать закоммиченные `.d.ts`;
 *   node scripts/openapi-types.mjs check    — сгенерировать во временную папку и сравнить с закоммиченными
 *                                             (ненулевой код выхода при расхождении).
 *
 * Кроссплатформенно: только Node.js API, без shell-утилит и без дополнительных зависимостей.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Схемы бэкенд-сервисов и соответствующие им файлы типов (пути — от корня проекта). */
const TARGETS = [
  {
    name: 'auth-service',
    schema: 'src/shared/api/schema/auth-service.openapi.json',
    output: 'src/shared/api/schema/auth-service.d.ts',
  },
];

const require = createRequire(import.meta.url);
const openapiTypescriptCli = join(dirname(require.resolve('openapi-typescript/package.json')), 'bin', 'cli.js');

const generate = (schemaPath, outputPath) => {
  const result = spawnSync(process.execPath, [openapiTypescriptCli, schemaPath, '--output', outputPath], {
    cwd: projectRoot,
    encoding: 'utf8',
  });

  if (result.status !== 0) {
    process.stderr.write(result.stdout ?? '');
    process.stderr.write(result.stderr ?? '');
    throw new Error(`openapi-typescript завершился с кодом ${result.status ?? 'неизвестно'} для ${schemaPath}`);
  }
};

const normalizeLineEndings = (content) => content.replace(/\r\n/g, '\n');

const runGenerate = () => {
  for (const target of TARGETS) {
    generate(target.schema, target.output);
    console.log(`[openapi] ${target.name}: ${target.output} обновлён`);
  }
};

const runCheck = () => {
  const tempDir = mkdtempSync(join(tmpdir(), 'openapi-check-'));
  const outdated = [];

  try {
    for (const target of TARGETS) {
      const committedPath = resolve(projectRoot, target.output);
      if (!existsSync(committedPath)) {
        outdated.push(`${target.output} отсутствует`);
        continue;
      }

      const generatedPath = join(tempDir, `${target.name}.d.ts`);
      generate(target.schema, generatedPath);

      const generated = normalizeLineEndings(readFileSync(generatedPath, 'utf8'));
      const committed = normalizeLineEndings(readFileSync(committedPath, 'utf8'));
      if (generated !== committed) {
        outdated.push(`${target.output} не соответствует ${target.schema}`);
      }
    }
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }

  if (outdated.length > 0) {
    console.error('[openapi] Типы устарели:');
    for (const message of outdated) {
      console.error(`  - ${message}`);
    }
    console.error('[openapi] Выполните `yarn gen:api` и закоммитьте результат.');
    process.exit(1);
  }

  console.log('[openapi] Типы соответствуют схемам.');
};

const mode = process.argv[2];

try {
  if (mode === 'generate') {
    runGenerate();
  } else if (mode === 'check') {
    runCheck();
  } else {
    console.error('Использование: node scripts/openapi-types.mjs <generate|check>');
    process.exit(2);
  }
} catch (error) {
  console.error(`[openapi] ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
