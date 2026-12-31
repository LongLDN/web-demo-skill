'use strict';
const fs = require('node:fs');
const path = require('node:path');
const origin = 'https://demo.invalid';
const object = v => v && typeof v === 'object' && !Array.isArray(v);
function check(ok, message) {
  if (!ok) throw Error('autoMock: ' + message);
}

// A reserved origin prevents accidental live navigation if a plan loses its fixtures.
function validateMock(plan) {
  const enabled = Object.hasOwn(plan, 'autoMock');
  if (!enabled) {
    check(!plan.url || new URL(plan.url).origin !== origin, 'missing configuration');
    return;
  }
  const config = plan.autoMock;
  check(new URL(plan.url).origin === origin, 'use https://demo.invalid/');
  check(!Object.keys(plan.mocks || {}).length, 'remove legacy mocks');
  check(object(config) && typeof config.root === 'string' && config.root.trim() &&
    object(config.routes) && object(config.collections ?? {}), 'provide a static root and routes');
}

function generate(config) {
  const data = Object.create(null);
  function expand(value, i) {
    if (Array.isArray(value)) return value.map(v => expand(v, i));
    if (object(value)) {
      if (Object.hasOwn(value, '$cycle')) {
        const choices = value.$cycle;
        check(Array.isArray(choices) && choices.length && i !== undefined, 'invalid $cycle');
        return expand(choices[i % choices.length], i);
      }
      return Object.fromEntries(Object.entries(value).map(([k,v]) => [k, expand(v, i)]));
    }
    if (typeof value !== 'string') return value;
    if (value.startsWith('$ref:')) {
      return value.slice(5).split('.').reduce((v, key) => {
        check(v != null && Object.hasOwn(v, key), 'unknown reference ' + value);
        return v[key];
      }, data);
    }
    if (i === undefined) return value;
    return value === '$id' ? i + 1 : value.replaceAll('{id}', String(i + 1));
  }
  for (const [name, spec] of Object.entries(config.collections || {})) {
    check(object(spec) && Number.isInteger(spec.count) && spec.count > 0 &&
      spec.count <= 500 && object(spec.fields), 'invalid collection ' + name);
    data[name] = Array.from({ length: spec.count }, (_, i) => expand(spec.fields, i));
  }
  const routes = new Map();
  for (const [key, value] of Object.entries(config.routes)) {
    const match = /^(GET|POST|PUT|PATCH|DELETE) (\S+)$/.exec(key);
    check(match, 'invalid route ' + key);
    const url = new URL(match[2], origin);
    check(/^https?:$/.test(url.protocol) && !url.username && !url.password && !url.hash, 'invalid route URL');
    routes.set(match[1] + ' ' + url.href, expand(value));
  }
  return routes;
}

const types = {
  html:'text/html', css:'text/css', js:'text/javascript', mjs:'text/javascript',
  png:'image/png', jpg:'image/jpeg', jpeg:'image/jpeg', webp:'image/webp',
  svg:'image/svg+xml', ico:'image/x-icon', gif:'image/gif', avif:'image/avif',
  woff:'font/woff', woff2:'font/woff2', ttf:'font/ttf', wasm:'application/wasm'
};

async function isolate(context, plan) {
  validateMock(plan);
  const config = plan.autoMock;
  const root = fs.realpathSync(config.root);
  const routes = generate(config);
  function asset(name) {
    const ext = path.extname(name).slice(1).toLowerCase();
    if (!Object.hasOwn(types, ext) || name.includes('\\') || name.includes(':')) return;
    const file = path.resolve(root, '.' + name);
    if (!fs.existsSync(file)) return;
    const real = fs.realpathSync(file);
    const rel = path.relative(root, real);
    if (rel.startsWith('..') || path.isAbsolute(rel) || !fs.statSync(real).isFile()) return;
    return { path: real, contentType: types[ext] };
  }
  const index = asset('/index.html');
  check(index, 'static root needs index.html');
  const calls = new Map();
  for (const value of routes.values()) {
    if (object(value) && Object.hasOwn(value, '$responses')) {
      check(Array.isArray(value.$responses) && value.$responses.length, 'empty response sequence');
    }
  }
  await context.setOffline(true);
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    const method = req.method();
    const key = method + ' ' + url.href;
    const headers = { 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true' };
    if (method === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: { ...headers,
        'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE',
        'access-control-allow-headers': req.headers()['access-control-request-headers'] || 'content-type' } });
    }
    if (routes.has(key)) {
      let json = routes.get(key);
      if (object(json) && Object.hasOwn(json, '$responses')) {
        const i = calls.get(key) || 0;
        calls.set(key, i + 1);
        json = json.$responses[Math.min(i, json.$responses.length - 1)];
      }
      return route.fulfill({ json, headers });
    }
    if (method === 'GET' && url.origin === origin) {
      let name;
      try { name = decodeURIComponent(url.pathname); } catch { return route.abort(); }
      const file = asset(name);
      if (file) return route.fulfill(file);
      if (req.isNavigationRequest() && !path.extname(name)) return route.fulfill(index);
    }
    console.warn('autoMock blocked', method, req.resourceType(), url.pathname);
    return route.abort('blockedbyclient');
  });
}

module.exports = { validateMock, generate, isolate };
