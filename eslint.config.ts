import eslint from '@eslint/js'
import stylistic from '@stylistic/eslint-plugin'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'

export default defineConfig([
  globalIgnores(['dist/**', 'node_modules/**']),

  eslint.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  stylistic.configs.recommended,

  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // プロジェクト規約として強制したい構文・波括弧スタイルを維持する
      'curly': ['error', 'all'],
      '@stylistic/brace-style': ['error', '1tbs'],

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
])
