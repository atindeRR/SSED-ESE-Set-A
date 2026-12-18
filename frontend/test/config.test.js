import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import config from '../vite.config.js';

test('local Vite development forwards same-origin backend endpoints', () => {
  for (const path of ['/api', '/health', '/metrics']) {
    assert.equal(config.server.proxy?.[path]?.target, 'http://localhost:3000');
    assert.equal(config.server.proxy[path].rewrite, undefined, 'API prefix must be preserved');
  }
});

test('nginx forwards API, health and metrics without rewriting paths', async () => {
  const nginx = await readFile(new URL('../nginx.conf', import.meta.url), 'utf8');
  for (const location of ['location /api/', 'location = /health', 'location = /metrics']) {
    assert.ok(nginx.includes(location), `missing ${location}`);
  }
  assert.match(nginx, /proxy_pass http:\/\/backend:3000;/);
  assert.doesNotMatch(nginx, /proxy_pass http:\/\/backend:3000\//, 'a URI would rewrite the original request');
  assert.match(nginx, /try_files \$uri \$uri\/ \/index.html/);
});

test('frontend image separates the build toolchain from nginx runtime', async () => {
  const dockerfile = await readFile(new URL('../Dockerfile', import.meta.url), 'utf8');
  assert.match(dockerfile, /FROM node:24-alpine AS build/);
  assert.match(dockerfile, /COPY package\*\.json/);
  assert.match(dockerfile, /npm ci/);
  assert.match(dockerfile, /npm run build/);
  assert.match(dockerfile, /FROM nginx:[\w.-]+/);
  assert.match(dockerfile, /COPY --from=build \/app\/dist \/usr\/share\/nginx\/html/);
  assert.match(dockerfile, /EXPOSE 80/);
});
