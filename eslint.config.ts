import eslint from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import eslintConfigPrettier from 'eslint-config-prettier';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['dist/**', 'node_modules/**']),

  eslint.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,

  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      '@stylistic': stylistic,
    },
    rules: {
      // アロー関数を基本とし、関数式を推奨する
      'func-style': ['error', 'expression', { allowArrowFunctions: true }],
      'prefer-arrow-callback': 'error',

      // 型定義は interface ではなく type を使用し、any 型を禁止する
      '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports' }],
    },
  },

  {
    // GAS エントリーポイントではランタイム認識のため関数宣言を許可する
    files: ['src/index.ts'],
    rules: {
      'func-style': 'off',
    },
  },

  {
    // GAS 実行環境では Node.js 組み込みモジュールを使用不可とする
    files: ['src/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['node:*'],
              message: 'src/ 配下では Node.js 組み込みモジュールを使用できない。',
            },
          ],
        },
      ],
    },
  },

  // Prettier と競合するフォーマット系ルールを無効化する
  eslintConfigPrettier,

  {
    // Prettier 無効化後もプロジェクト規約として強制したい構文ルールを維持する
    plugins: {
      '@stylistic': stylistic,
    },
    rules: {
      curly: ['error', 'all'],
      '@stylistic/brace-style': ['error', '1tbs'],
    },
  },
]);
