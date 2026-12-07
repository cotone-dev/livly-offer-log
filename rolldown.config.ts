import gasPlugin from '@gas-plugin/unplugin/rolldown';
import { defineConfig } from 'rolldown';

export default defineConfig({
  input: 'src/index.ts',
  tsconfig: true,
  output: {
    dir: 'dist',
    entryFileNames: 'Code.js',
    format: 'es',
    cleanDir: true,
    codeSplitting: false,
  },
  plugins: [
    gasPlugin({
      manifest: 'appsscript.json',
      autoGlobals: true,
    }),
  ],
});
