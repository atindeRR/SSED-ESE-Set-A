// Pipe into node inside the backend Pod. Only Pod loopback can simulate failures.
const duration = Number(process.argv[2] || 240);
const failures = process.argv[3] === 'errors';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
(async () => {
  const end = Date.now() + duration * 1000;
  const counts = {};
  let i = 0;
  while (Date.now() < end) {
    const test = failures && i++ % 3 === 0;
    const url = 'http://127.0.0.1:3000' + (test ? '/internal/test-error' : '/api/books');
    const res = await fetch(url, { method: test ? 'POST' : 'GET' });
    await res.text();
    if (res.status !== (test ? 503 : 200)) throw new Error('Unexpected status ' + res.status);
    counts[res.status] = (counts[res.status] || 0) + 1;
    await sleep(450);
  }
  console.log(counts);
})().catch(e => { console.error(e); process.exitCode = 1; });
