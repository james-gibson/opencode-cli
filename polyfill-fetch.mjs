// Polyfill fetch, Headers, Request, Response for Node.js
// Must be loaded before any code that uses @opencode-ai/sdk
import nodeFetch from 'node-fetch';

global.Headers = nodeFetch.Headers;
global.Request = nodeFetch.Request;
global.Response = nodeFetch.Response;
global.fetch = nodeFetch;

console.log('[Polyfill] Loaded node-fetch polyfill for Headers/Request/Response/fetch');
