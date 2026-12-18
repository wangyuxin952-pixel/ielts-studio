// Bundle the static distribution, including independently compressed dictionary shards.
import { readFileSync as read, writeFileSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { join } from 'node:path'
const target = process.argv[2] || 'dist/IELTS-Studio.html'
const dict = Object.fromEntries(
  readdirSync('dist/dict')
    .filter((f) => f.endsWith('.json'))
    .map((f) => [f.slice(0, -5), gzipSync(read(join('dist/dict', f)), { level: 9 }).toString('base64')])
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
    '<script>window.__DICT__=' +
    JSON.stringify(dict) +
    '</script><script type="module">' +
    asset('.js').replace(/<\/script/gi, '<\\/script') +
    '</script></body>'
)
writeFileSync(target, html)
console.log(target, Object.keys(dict).length, 'shards', Buffer.byteLength(html), 'bytes')
