import { build } from 'esbuild';

await build({
  entryPoints: ['src/vite-plugin.ts'],
  outfile: 'dist/src/vite-plugin.cjs',
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node18',
  logOverride: {
    'empty-import-meta': 'silent'
  },
  external: [
    '@vue/compiler-dom',
    '@vue/compiler-sfc',
    'vite'
  ]
});
