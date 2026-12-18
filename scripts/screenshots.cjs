const { chromium } = require('playwright');
const fs = require('fs');
const { execFileSync } = require('child_process');
const prom = 'http://127.0.0.1:19090';
const graf = 'http://127.0.0.1:13000';
(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({viewport:{width:1500,height:1050}});
    async function shot(url,name) {
      await page.goto(url);
      await page.waitForTimeout(4000);
      const body = await page.locator('body').innerText();
      console.log(name, body.slice(-650));
      await page.screenshot({path:'evidence/'+name+'.png',fullPage:true});
    }
    if (!process.argv.includes('--alert')) {
      await shot(prom+'/targets','targets');
      const queries = fs.readFileSync('prometheus/queries.txt','utf8').trim().split('\n');
      for (const [i,q] of queries.entries()) {
        await shot(prom+'/graph?g0.expr='+encodeURIComponent(q)+'&g0.tab=1&g0.range_input=1h','query-'+(i+1));
      }
    }
    const secret = execFileSync('kubectl',['--context','minikube','-n','bookstore','get','secret','grafana-admin','-o','jsonpath={.data.password}']);
    const login = await page.request.post(graf+'/login',{data:{user:'admin',password:Buffer.from(secret.toString(),'base64').toString()}});
    if (!login.ok()) throw Error('Grafana login failed');
    if (!process.argv.includes('--alert')) {
      await shot(graf+'/d/bookstore/online-bookstore-monitoring?from=now-5m&to=now','dashboard');
    }
    const url = graf+'/alerting/grafana/bookstore-errors/view';
    if (process.argv.includes("--wait")) {
      for (let i=0;i<75 && !(await (await page.request.get(graf+'/api/prometheus/grafana/api/v1/rules')).json()).data.groups.some(g=>g.rules.some(r=>r.uid==='bookstore-errors' && r.state==='firing'));i++) await page.waitForTimeout(3000);
    }
    await shot(url,process.argv.includes('--wait')?'rule-firing':'rule');
  } finally { await browser.close(); }
})();
