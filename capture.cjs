const {chromium}=require('playwright'), fs=require('fs'), queries=["sum(rate(http_requests_total[5m]))","sum by (status_code) (http_requests_total)","sum(rate(container_cpu_usage_seconds_total{namespace=\"bookstore\", container!=\"\", container!=\"POD\"}[5m]))"];
fs.mkdirSync('evidence/audit',{recursive:true});
(async()=>{
let b=await chromium.launch({channel:'chrome'});try{
let p=await b.newPage({viewport:{width:1440,height:900}}),wait=ms=>p.waitForTimeout(ms),shot=async n=>{await wait(1400);await p.screenshot({path:'evidence/audit/'+n+'.png'});console.log(n,(await p.locator('body').innerText()).slice(-330))};
p.setDefaultTimeout(12000)
let app='http://127.0.0.1:28080',prom='http://127.0.0.1:29090',g='http://127.0.0.1:23000'
if(process.argv[2]=='app'){
await p.goto(app);await p.locator('button').first().waitFor();await shot('catalogue')
let response=p.waitForResponse(r=>r.url().endsWith('/api/orders'));await p.locator('button').first().click();let r=await response;console.log(r.status(),await r.text());await shot('order')
await p.goto(app+'/metrics');await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));await shot('metrics')}
if(process.argv[2]=='prom'){
await p.goto(prom+'/targets');await shot('targets')
for(let [i,q] of queries.entries()){
await p.goto(prom+'/graph?g0.expr='+encodeURIComponent(q)+'&g0.tab=1');await shot('q'+(i+1))}}
if(['graf','recovery'].includes(process.argv[2])){
let res=await p.request.post(g+'/login',{data:{user:'admin',password:process.env.GPASS}});if(!res.ok())throw Error('Login failed'); if(process.argv[2]=='recovery'){await p.goto(g+'/alerting/grafana/books5xx/view');await wait(3000);await shot('recovery');return}
let data=await (await p.request.get(g+'/api/dashboards/uid/books')).json();fs.writeFileSync('evidence/audit/export.json',JSON.stringify(data.dashboard,null,2))
await p.goto(g+'/d/books/online-bookstore-monitoring?kiosk');await wait(3800);await shot('dashboard')
await p.goto(g+'/alerting/list');await wait(2500);await shot('rules')
await p.goto(g+'/alerting/grafana/books5xx/view');await wait(2000);await shot('rule');await p.mouse.move(900,700);await p.mouse.wheel(0,640);await shot('threshold')}
}finally{await b.close()}
})()


