import pluginQuery from '@tanstack/eslint-plugin-query';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import boundaries from 'eslint-plugin-boundaries';
import { defineConfig, globalIgnores } from 'eslint/config';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  ...pluginQuery.configs['flat/recommended'],
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    '*.d.ts',
    'local-deployment/**',
    'dist-server/**',
    'docs/**',
    // Генерируется из OpenAPI (`yarn gen:api`)
    'src/shared/api/schema/**',
  ]),
  {
    rules: {
      '@typescript-eslint/naming-convention': [
        'error',
        {
          selector: 'interface',
          format: ['PascalCase'],
          prefix: ['I'],
        },
        {
          selector: 'typeAlias',
          format: ['PascalCase'],
          prefix: ['I'],
        },
        {
          selector: 'enum',
          format: ['PascalCase'],
          prefix: ['E'],
        },
      ],
    },
  },
  {
    files: ['src/shared/api/client.ts'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },
  {
    files: ['src/instrumentation.ts'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  {
    // react-hooks/refs ложно триггерится на `field` из react-hook-form useController() —
    // объект содержит `ref` среди своих полей, и правило считает "ref-тронутым" весь объект,
    // хотя `field.value`/`field.onChange`/`field.onBlur` рефами не являются.
    files: [
      'src/shared/ui/form/ui/TextInput/**',
      'src/shared/ui/form/ui/PasswordInput/**',
      'src/shared/ui/form/ui/TextAreaInput/**',
      'src/shared/ui/form/ui/FormDateTime/**',
      'src/shared/ui/form/ui/FormDuration/**',
      'src/shared/ui/form/ui/FormStepper/**',
    ],
    rules: {
      'react-hooks/refs': 'off',
    },
  },
  {
    plugins: {
      boundaries,
    },
    settings: {
      'boundaries/elements': [
        { type: 'app', pattern: 'src/app/**/*', mode: 'full' },
        { type: 'widgets', pattern: 'src/widgets/**/*', mode: 'full' },
        { type: 'features', pattern: 'src/features/**/*', mode: 'full' },
        { type: 'entities', pattern: 'src/entities/**/*', mode: 'full' },
        { type: 'shared', pattern: 'src/shared/**/*', mode: 'full' },
      ],
    },
    rules: {
      'boundaries/dependencies': [
        'warn',
        {
          default: 'disallow',
          rules: [
            { from: { type: ['widgets'] }, disallow: { to: { type: ['app'] } } },
            { from: { type: ['features'] }, disallow: { to: { type: ['app', 'widgets'] } } },
            { from: { type: ['entities'] }, disallow: { to: { type: ['app', 'widgets', 'features'] } } },
            { from: { type: ['shared'] }, disallow: { to: { type: ['app', 'widgets', 'features', 'entities'] } } },
            { from: { type: ['app'] }, allow: { to: { type: ['app', 'widgets', 'features', 'entities', 'shared'] } } },
            { from: { type: ['widgets'] }, allow: { to: { type: ['widgets', 'features', 'entities', 'shared'] } } },
            { from: { type: ['features'] }, allow: { to: { type: ['features', 'entities', 'shared'] } } },
            { from: { type: ['entities'] }, allow: { to: { type: ['entities', 'shared'] } } },
            { from: { type: ['shared'] }, allow: { to: { type: ['shared'] } } },
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    ignores: ['src/shared/ui/TransitionLink/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'next/link',
              message: 'Importing next/link is not allowed. Please use TransitionLink instead.',
            },
          ],
        },
      ],
    },
  },
]);

export default eslintConfig;
