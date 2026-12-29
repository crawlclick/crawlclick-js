// Express middleware that tags each request with the AI agent it claims to be and whether that claim
// verifies, by published IP range and by Web Bot Auth signature. It never blocks a request: the route
// decides what to do with req.crawlclick. Loads once, refreshes hourly, keeps the last good lists
// when a vendor is down. Run: node examples/express-middleware.ts, then curl -A GPTBot localhost:8080
import express from 'express';
import {
  checkIp,
  loadAllKeyDirectories,
  loadRanges,
  loadRegistry,
  verifyWebBotAuth,
  type KeyStore,
  type RangeResult,
  type RangeState,
  type SignatureOutcome,
} from '@crawlclick/sdk';

declare global {
  namespace Express {
    interface Request {
      crawlclick?: { claimed: string | null; ip_range: RangeResult; signature: SignatureOutcome };
    }
  }
}

const onError = (url: string, error: Error) => console.error(`refresh ${url}: ${error.message}`);
let ranges: RangeState;
let keys: KeyStore;

async function refresh(): Promise<void> {
  const registry = await loadRegistry();
  ranges = await loadRanges(registry, { previous: ranges, onError });
  keys = await loadAllKeyDirectories(registry, { previous: keys, onError });
}

export function crawlclickVerify(): express.RequestHandler {
  return (req, res, next) => {
    // req.socket is the TCP peer. Do not use req.ip or X-Forwarded-For here: with
    // app.set('trust proxy') Express reads them from a header any client can forge. Behind a CDN,
    // read the CDN's own client-IP header instead.
    const ip = req.socket.remoteAddress ?? '';
    const range = checkIp(ranges, req.headers['user-agent'], ip);
    const signature = verifyWebBotAuth(ranges.registry, keys, {
      method: req.method,
      path: req.originalUrl.split('?')[0],
      headers: req.headers,
    });
    req.crawlclick = {
      claimed: range.agent?.id ?? signature.agent?.id ?? null,
      ip_range: range.result,
      signature: signature.outcome,
    };
    next();
  };
}

await refresh();
setInterval(() => refresh().catch((e) => console.error('refresh failed, keeping the last load', e)), 3_600_000);

const app = express();
app.use(crawlclickVerify());
app.get('/', (req, res) => {
  console.log(req.crawlclick);
  res.json(req.crawlclick);
});
app.listen(8080);
