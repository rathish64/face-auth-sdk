import path from 'path';
import { fileURLToPath } from 'url';
import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import typescript from '@rollup/plugin-typescript';
import alias from '@rollup/plugin-alias';
import terser from '@rollup/plugin-terser';
import dts from 'rollup-plugin-dts';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const pkg = require('./package.json');
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const production = process.env.NODE_ENV === 'production';

export default [
  // ESM build
  {
    input: 'src/index.ts',
    output: {
      file: pkg.module,
      format: 'es',
      sourcemap: !production,
      exports: 'named',
    },
    external: [],
    plugins: [
      alias({
        entries: [
          { find: '@/*', replacement: path.resolve(__dirname, 'src') },
          { find: '@sdk-types/*', replacement: path.resolve(__dirname, 'src/types') },
          { find: '@utils/*', replacement: path.resolve(__dirname, 'src/utils') },
          { find: '@core/*', replacement: path.resolve(__dirname, 'src/core') },
          { find: '@camera/*', replacement: path.resolve(__dirname, 'src/camera') },
          { find: '@liveness/*', replacement: path.resolve(__dirname, 'src/liveness') },
          { find: '@antiSpoof/*', replacement: path.resolve(__dirname, 'src/antiSpoof') },
          { find: '@upload/*', replacement: path.resolve(__dirname, 'src/upload') },
          { find: '@ui/*', replacement: path.resolve(__dirname, 'src/ui') },
          { find: '@security/*', replacement: path.resolve(__dirname, 'src/security') },
          { find: '@workers/*', replacement: path.resolve(__dirname, 'src/workers') },
        ],
      }),
      resolve({
        browser: true,
        preferBuiltins: false,
      }),
      commonjs(),
      typescript({
        tsconfig: './tsconfig.json',
        compilerOptions: {
          declaration: false,
          declarationMap: false,
        },
        exclude: ['**/*.test.ts', 'node_modules'],
      }),
      production && terser({
        compress: {
          drop_console: true,
          passes: 2,
        },
        output: {
          comments: false,
        },
      }),
    ],
  },
  // UMD build
  {
    input: 'src/index.ts',
    output: {
      file: pkg.main,
      format: 'umd',
      name: 'LivenessSDK',
      sourcemap: !production,
      exports: 'named',
      globals: {},
    },
    external: [],
    plugins: [
      alias({
        entries: [
          { find: '@/*', replacement: path.resolve(__dirname, 'src') },
          { find: '@sdk-types/*', replacement: path.resolve(__dirname, 'src/types') },
          { find: '@utils/*', replacement: path.resolve(__dirname, 'src/utils') },
          { find: '@core/*', replacement: path.resolve(__dirname, 'src/core') },
          { find: '@camera/*', replacement: path.resolve(__dirname, 'src/camera') },
          { find: '@liveness/*', replacement: path.resolve(__dirname, 'src/liveness') },
          { find: '@antiSpoof/*', replacement: path.resolve(__dirname, 'src/antiSpoof') },
          { find: '@upload/*', replacement: path.resolve(__dirname, 'src/upload') },
          { find: '@ui/*', replacement: path.resolve(__dirname, 'src/ui') },
          { find: '@security/*', replacement: path.resolve(__dirname, 'src/security') },
          { find: '@workers/*', replacement: path.resolve(__dirname, 'src/workers') },
        ],
      }),
      resolve({
        browser: true,
        preferBuiltins: false,
      }),
      commonjs(),
      typescript({
        tsconfig: './tsconfig.json',
        compilerOptions: {
          declaration: false,
          declarationMap: false,
        },
        exclude: ['**/*.test.ts', 'node_modules'],
      }),
      production && terser({
        compress: {
          drop_console: true,
          passes: 2,
        },
        output: {
          comments: false,
        },
      }),
    ],
  },
  // Type definitions
  {
    input: 'src/index.ts',
    output: {
      file: pkg.types,
      format: 'es',
    },
    plugins: [dts()],
    external: [],
  },
];
