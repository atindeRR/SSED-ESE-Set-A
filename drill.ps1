. "$PSScriptRoot/context.ps1"
if ((kubectl get deployment backend -n bookstore -o jsonpath='{.spec.template.spec.containers[0].env[*].name}') -match 'DRILL') {throw 'A drill is already configured'}
try {
 kubectl set env -n bookstore deploy/backend DRILL=true
 kubectl rollout status -n bookstore deploy/backend --timeout=120s
 kubectl exec -n bookstore deploy/backend -- node -e "const wait=ms=>new Promise(r=>setTimeout(r,ms));(async()=>{for(let i=1;i<=200;i++){let r=await fetch('http://localhost:3000/drill');await r.text();if(r.status!==503)throw Error(r.status);if(i%20===0)console.log(new Date().toISOString(),i,r.status);await wait(1000)}})()"
} finally {
 kubectl set env -n bookstore deploy/backend DRILL-
 kubectl rollout status -n bookstore deploy/backend --timeout=120s
}
