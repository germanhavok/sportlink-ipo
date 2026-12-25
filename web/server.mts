import { createServer } from 'http';
import next from 'next';
import { parse } from 'url';
import { EHeadersEnum } from './src/shared/lib/constants/headersEnum';

const port = parseInt(process.env.PORT || '3000', 10);
const dev = process.env.NODE_ENV !== 'production';
const app = next({ dev });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  createServer((req, res) => {
    if (req.url === '/.well-known/appspecific/com.chrome.devtools.json') {
      res.statusCode = 404;
      res.end();
      return;
    }

    const parsedUrl = parse(req.url!, true);
    req.headers[EHeadersEnum.RequestedFromClient] = 'next-router-state-tree' in req.headers ? '1' : '0';
    handle(req, res, parsedUrl);
  }).listen(port);

  console.log(`> Server listening at http://localhost:${port} as ${dev ? 'development' : process.env.NODE_ENV}`);
});
