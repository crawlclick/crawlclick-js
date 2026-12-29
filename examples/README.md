# Examples

Each file is a complete program. Build the SDK first (`npm install && npm run build`), then run one
with Node 22.18+ (which runs `.ts` directly) from the repository root. Credentials come only from
environment variables.

| File | Surface |
| --- | --- |
| `partner-answer.ts` | Partner decision API: decide, show the disclosure, confirm with a signed receipt |
| `app-backend.ts` | The backend routes the CrawlClick mobile SDKs call; keys stay on the server |
| `conversion-postback.ts` | Advertiser landing page: keep `cc_click`, report the conversion server-side |
| `verify-crawlers.ts` | Verify AI crawlers by published IP range and Web Bot Auth signature |
| `express-middleware.ts` | Express middleware that tags each request with its verified AI agent (`req.crawlclick`) |
| `check-integration.ts` | Publisher edge integration check |
