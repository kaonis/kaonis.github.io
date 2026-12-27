// Serves the site for the tests, like GitHub Pages does. The form talks to the local worker and Turnstile's test key.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'

const root = new URL('..', import.meta.url).pathname
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.wasm': 'application/wasm', '.mp4': 'video/mp4', '.xml': 'application/xml', '.txt': 'text/plain' }

createServer(async (req, res) => {
  let path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname))
  if (path.endsWith('/')) path += 'index.html'
  try {
    let body = await readFile(join(root, path))
    if (path === '/index.html') body = String(body).replace(/data-address="[^"]*" data-key="[^"]*"/, 'data-address="http://localhost:4640" data-key="1x00000000000000000000AA"')
    res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(body)
  } catch {
    res.writeHead(404, { 'content-type': TYPES['.html'] }).end(await readFile(join(root, '404.html')))
  }
}).listen(4632, () => console.log('http://localhost:4632'))
