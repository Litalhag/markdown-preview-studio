// Bundles src/preview (JS) and src/styles (CSS) into the single files that the preview loads:
// media/preview.js and media/preview.css. Use --watch to rebuild on every save.
import { context, build } from 'esbuild'

const options = {
  entryPoints: {
    preview: 'src/preview/index.js',
  },
  bundle: true,
  format: 'iife',
  target: 'es2022',
  outdir: 'media',
  logLevel: 'info',
}

const styles = {
  entryPoints: { preview: 'src/styles/index.css' },
  bundle: true,
  outdir: 'media',
  logLevel: 'info',
}

if (process.argv.includes('--watch')) {
  for (const config of [options, styles]) await (await context(config)).watch()
} else {
  await build(options)
  await build(styles)
}
