// Polyfill fetch, Headers, Request, Response for Node.js 16
// Must be loaded before any code that uses @opencode-ai/sdk
const nf = require('node-fetch');
if (!global.Headers) global.Headers = nf.Headers;
if (!global.Request) global.Request = nf.Request;
if (!global.Response) global.Response = nf.Response;
if (!global.fetch) global.fetch = nf;
console.log('[Polyfill] Loaded node-fetch polyfill for Headers/Request/Response/fetch');
