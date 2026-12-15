import { defineConfig } from 'rolldown';

export default defineConfig([
  {
    input: 'lib/index.ts',
    external: ['zxing-wasm/reader'],
    output: [
      {
        file: 'dist/umd/index.js',
        format: 'umd',
        name: 'NanoScan',
        globals: { 'zxing-wasm/reader': 'ZXingWASM' },
        minify: true,
      },
      {
        file: 'dist/esm/index.js',
        format: 'esm',
        minify: true,
      },
    ],
  },
  {
    input: 'docs/entry.js',
    output: {
      file: 'docs/nano-scan.js',
      format: 'esm',
      name: 'NanoScan',
    },
  },
]);
