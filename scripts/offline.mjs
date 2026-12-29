// Bundle the static distribution, including independently compressed dictionary shards.
import { readFileSync as read, writeFileSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { join } from 'node:path'
const target = process.argv[2] || 'dist/IELTS-Studio.html'
if (readdirSync('dist/assets').filter((f) => f.endsWith('.js')).length !== 1) {
  throw Error('请先运行 pnpm offline，离线版需要将所有模块打包到同一文件。')
}
const dict = Object.fromEntries(
  readdirSync('dist/dict')
    .filter((f) => f.endsWith('.json'))
    .map((f) => [f.slice(0, -5), gzipSync(read(join('dist/dict', f)), { level: 9 }).toString('base64')])
)
const drills = Object.fromEntries(
  readdirSync('dist/drills').map((name) => {
    const mime = name.endsWith('.mp3') ? 'audio/mpeg' : 'image/svg+xml'
    return [name, 'data:' + mime + ';base64,' + read(join('dist/drills', name)).toString('base64')]
  })
)
let html = read('dist/index.html', 'utf8')
const asset = (ext) =>
  read(
    join(
      'dist/assets',
      readdirSync('dist/assets').find((f) => f.endsWith(ext))
    ),
    'utf8'
  )
html = html
  .replace(/<script[^>]*src="[^"]+"><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + asset('.css') + '</style>')
html = html.replace(
  '</body>',
  () =>
    '<script>window.__PAPER_WORKER__=' +
    JSON.stringify(read('node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs').toString('base64')) +
    ';window.__DAILY_FILES__=' +
    JSON.stringify(drills) +
    ';window.__DICT__=' +
    JSON.stringify(dict) +
    '</script><script type="module">' +
    asset('.js').replace(/<\/script/gi, '<\\/script') +
    '</script></body>'
)
writeFileSync(target, html)
console.log(target, Object.keys(dict).length, 'shards', Buffer.byteLength(html), 'bytes')
