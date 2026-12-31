const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { once } = require('node:events');
const { generate } = require('../scripts/auto-mock.cjs');
const { validatePlan } = require('../scripts/config.cjs');
const { capture } = require('../scripts/capture.cjs');
const { compile } = require('../scripts/director/plan.js');
const { run } = require('../scripts/director/shoot.js');
const url = 'https://demo.invalid/';
const collections = { tasks: { count: 3, fields: {
  id: '$id', title: 'Task {id}', state: { $cycle: ['open', 'done'] }
} } };
const routes = {
  'GET /tasks?page=1': { items: '$ref:tasks', count: '$ref:tasks.length' },
  'POST /tasks': '$ref:tasks.1',
  'GET /status': { $responses: ['pending', 'saved'] }
};

test('project fields and related records are deterministic and invalid fixtures fail closed', () => {
  const data = generate({ collections, routes });
  const { items, count } = data.get('GET ' + url + 'tasks?page=1');
  assert.equal(count, 3);
  assert.equal(items[2].state, 'open');
  assert.deepEqual(items[1], { id: 2, title: 'Task 2', state: 'done' });
  assert.equal(data.get('POST ' + url + 'tasks'), items[1]);
  assert.throws(() => generate({ routes }), /unknown reference/);
  assert.throws(() => validatePlan({ url }), /missing configuration/);
  assert.throws(() => validatePlan({ url, autoMock: false }), /static root/);
  assert.throws(() => validatePlan({ url: 'https://example.org', autoMock: {} }), /demo.invalid/);
  assert.throws(() => compile({ url, autoMock: null }), /static root/);
});

test('both capture paths serve static UI and generated JSON with zero requests to a listening backend', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'web-demo-mock-'));
  const hits = [];
  const server = http.createServer((req, res) => { hits.push(req.method); res.end('unexpected'); });
  server.on('upgrade', (req, socket) => { hits.push('ws'); socket.destroy(); });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.close(); fs.rmSync(root, { recursive: true, force: true }); });
  const backend = 'http://127.0.0.1:' + server.address().port;
  fs.writeFileSync(path.join(root, 'index.html'), '<script defer src="/app.js"></script><button>Save</button>');
  fs.writeFileSync(path.join(root, 'app.js'), `
    const backend = '${backend}';
    new WebSocket(backend.replace('http:', 'ws:') + '/events');
    navigator.sendBeacon(backend + '/log', 'test');
    Promise.all(['GET','POST','PATCH','DELETE'].map(method =>
      fetch(backend + '/write', { method }).then(() => false, () => true)
    )).then(async blocked => {
      const data = await (await fetch('/tasks?page=1')).json();
      const button = document.querySelector('button');
      if (blocked.every(Boolean) && data.count === 3) {
        button.onclick = async () => {
          const task = await (await fetch('/tasks', {method:'POST'})).json();
          const status = async () => (await fetch('/status')).json();
          if (task.id === data.items[1].id && await status() === 'pending' && await status() === 'saved') button.id = 'saved';
        };
        button.id = 'ready';
      }
    });`);
  const base = { url, name: 'Tasks', autoMock: { root, collections, routes } };
  const movie = await capture(validatePlan({ ...base, scenes: [
    { caption: 'Open', waitFor: '#ready' },
    { caption: 'Save', click: '#ready', waitFor: '#saved' }
  ] }), path.join(root, 'wide'));
  assert.equal(movie.scenes.length, 2);
  const plan = compile({ ...base, must:['save'], scenes: [
    { id:'save', role:'action', caption:'Save', action:'click', selector:'#ready', waitFor:'#saved' }
  ] });
  fs.writeFileSync(path.join(root, 'plan.json'), JSON.stringify(plan));
  await run([root, '--capture']);
  assert.deepEqual(hits, []);
});
