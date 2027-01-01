import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const server = createServer(async (request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname;
  const file = path === '/' ? '/index.html' : path;
  if (!['/index.html', '/sofas.html'].includes(file)) {
    response.writeHead(404).end();
    return;
  }
  try {
    const html = await readFile('dist' + file);
    response
      .writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
      .end(html);
  } catch {
    response.writeHead(500).end('Run pnpm build first.');
  }
});
server.listen(Number(process.env.PORT ?? 4173), '127.0.0.1', () =>
  console.log('Preview: http://127.0.0.1:' + server.address().port + '/'),
);
