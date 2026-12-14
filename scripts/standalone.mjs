// Package the editor and a sandboxed in-chat preview without external requests.
import { build } from 'vite'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

mkdirSync('.context/artifacts/loopland', { recursive: true })
const mark = 'data:image/svg+xml;base64,' + readFileSync('public/loop.svg').toString('base64')
for (const embedded of [false, true]) {
  const bundle = await build({
    define: { 'import.meta.env.VITE_EMBEDDED': JSON.stringify(embedded) },
    build: {
      write: false,
      modulePreload: false,
      assetsInlineLimit: 100000,
      rollupOptions: { output: { inlineDynamicImports: true } },
    },
  })
  const html = bundle.output.find((f) => f.fileName === 'index.html').source
  const style = bundle.output.find((f) => f.fileName.endsWith('.css')).source
  const code = bundle.output.find((f) => f.isEntry).code
  const page = html
    .replace('<head>', '<head>\n    <meta name="conductor-theme" content="none">')
    .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + style + '</style>')
    .replace(
      /<script type="module"[^>]*><\/script>/,
      () => '<script type="module">' + code.replaceAll('</script', '<\\/script') + '</script>',
    )
    .replaceAll('/loop.svg', mark)
  writeFileSync(embedded ? '.context/artifacts/loopland/index.html' : '.context/Loopland.html', page)
}
