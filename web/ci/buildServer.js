import { build } from 'esbuild';

build({
  entryPoints: ['server.mts'],
  outfile: 'dist-server/index.js',
  bundle: true,
  platform: 'node',
  target: 'node22',
  minify: true,
  sourcemap: false,
  external: ['next'],
}).catch(() => process.exit(1));
