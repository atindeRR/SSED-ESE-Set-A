#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:$PATH"
root="$PWD"; state="$root/.git/bookstore"
mkdir -p "$state" evidence
chmod 700 "$state"
export KUBECONFIG="$state/kubeconfig" NO_PROXY=localhost,127.0.0.1 no_proxy=localhost,127.0.0.1
profile=bookstore-a
k(){ kubectl --context="$profile" -n bookstore "$@"; }
app=http://127.0.0.1:8082
prom=http://127.0.0.1:9091
gf=http://127.0.0.1:3002
safe(){ [[ -f "$state/owned" && $(kubectl config current-context) == "$profile" && $(kubectl config view --minify -o jsonpath='{.clusters[0].cluster.server}') == https://127.0.0.1:* ]] || { echo 'Expected local bookstore-a profile'; exit 1; }; }
roll(){ k rollout status deployment/"$1" --timeout=240s || { k get pods,pvc; k get events --sort-by=.lastTimestamp|tail -16; return 1; }; }
config(){ k create configmap "$1" --from-file="$2" --dry-run=client -o yaml | k apply -f -; }
mode=${1:-deploy}
if [[ "$mode" == deploy ]]; then
 docker info >/dev/null
 [[ $(docker context inspect --format '{{.Endpoints.docker.Host}}') == unix://* && -z ${DOCKER_HOST:-} ]] || exit 1
 for a in backend frontend; do
   img=shahidsiddiqui28/bookstore-$a:set-a-1
   docker build -t "$img" "$a"
   docker push "$img" | tee "evidence/$a-push.txt"
 done
 if [[ ! -f "$state/owned" ]]; then
   [[ ! -d "$HOME/.minikube/profiles/$profile" ]] || { echo 'Unrelated profile exists'; exit 1; }
   touch "$state/owned"
 fi
 minikube start -p "$profile" --driver=docker --container-runtime=docker --cpus=2 --memory=2550mb --kubernetes-version=v1.34.0
 minikube -p "$profile" update-context
 safe
 for img in shahidsiddiqui28/bookstore-{frontend,backend}:set-a-1 postgres:16-alpine prom/prometheus:v3.5.0 grafana/grafana:12.3.1; do
   docker image inspect "$img" >/dev/null 2>&1 || docker pull "$img"
   docker save "$img" | docker exec -i "$profile" docker load
 done
 k apply -f k8s/00-namespace.yaml
 k apply -f k8s/01-configmap.yaml
 if ! k get secret db-auth >/dev/null 2>&1; then
   sed "s/__USER__/bookuser/;s/__PASSWORD__/$(openssl rand -hex 24)/" k8s/02-secret.yaml | k create -f -
 fi
 k apply -f k8s/03-database-pvc.yaml
 k apply -f k8s/04-database.yaml
 roll postgres
 k apply -f k8s/05-backend.yaml
 roll backend
 k apply -f k8s/06-frontend.yaml
 roll frontend
 k get pods,svc,pvc | tee evidence/deployment.txt
 k apply -f k8s/09-metrics-access.yaml
 ip=$(k get nodes -o json | jq -er '.items[0].status.addresses[]|select(.type=="InternalIP")|.address'|head -1)
 sed "s/__NODE_IP__/$ip/g" prometheus/prometheus.yml > "$state/prometheus.yml"
 config prom-settings "$state/prometheus.yml"
 config grafana-ds grafana/datasource.yaml
 config grafana-provider grafana/provider.yaml
 config grafana-board grafana/dashboard.json
 config grafana-alerts grafana/alert.yaml
 if ! k get secret grafana-auth >/dev/null 2>&1; then
    openssl rand -hex 20 | tr -d '\n' > "$state/grafana-pass"
    k create secret generic grafana-auth --from-file=password="$state/grafana-pass"
 fi
 k apply -f k8s/10-monitoring.yaml
 roll prometheus
 roll grafana || { k logs deployment/grafana --tail=30; exit 1; }
 k get pods,svc,pvc | tee evidence/cluster.txt
 mode=view
fi
safe
case "$mode" in
view)
 pids=()
 cleanup(){ for p in "${pids[@]}"; do kill "$p" 2>/dev/null || true; done; }
 trap cleanup EXIT
 trap 'exit 0' INT TERM
 for pair in frontend:8082:80 prometheus:9091:9090 grafana:3002:3000; do
   k port-forward "svc/${pair%%:*}" "${pair#*:}" > "$state/${pair%%:*}.log" 2>&1 &
   pids+=("$!")
 done
 sleep 4
 for p in "${pids[@]}"; do kill -0 "$p" || { tail "$state"/*.log; exit 1; }; done
 curl -fsS "$app/api/books" | jq -e 'select(length>0)' | tee evidence/books.json
 curl -fsSi -H 'Content-Type: application/json' -d '{"bookIds":[1]}' "$app/api/orders" | tee evidence/order.txt
 curl -fsS "$app/metrics" >evidence/metrics.txt
 echo
 echo "KEEP THIS TERMINAL OPEN. In another Terminal run:"
 echo "cd ~/Downloads/Bookstore-SetA && bash run.sh demo"
 echo "Bookstore $app | Prometheus $prom/targets | Grafana $gf/d/bookstore/online-bookstore-monitoring"
 echo "Grafana user admin. Copy password with bash run.sh password"
 open "$app" || true
 wait
 ;;
password) pbcopy < "$state/grafana-pass"; echo 'Grafana password copied. Paste only in local Grafana.' ;;
demo)
 curl -fsS "$app/health"
 echo 'Controlled test: local pod generates one HTTP 503 per second for about 3 minutes. Keep this window open.'
 k exec deployment/backend -- node -e 'let i=0; const t=setInterval(async()=>{if(++i>=190)clearInterval(t);const r=await fetch("http://127.0.0.1:3000/internal/alert-demo");if(r.status!==503)process.exit(1);if(i%15===0)console.log(i,"seconds | controlled 503")},1000)' &
 loadpid=$!
 sleep 28
 curl -fsS "$prom/api/v1/targets" | jq '.data.activeTargets[]|{scrapeUrl,health,lastError}' | tee evidence/targets.txt
 i=0
 while IFS= read -r q; do
   i=$((i+1))
   echo "$q"
   curl -fsSG "$prom/api/v1/query" --data-urlencode "query=$q" | jq '.data.result' | tee "evidence/query-$i.json"
   url=$(jq -rn --arg q "$q" '$q|@uri')
   echo "$prom/graph?g0.expr=$url&g0.tab=1"
 done < prometheus/queries.txt
 curl -fsS "$app/metrics" > evidence/metrics.txt
 wait "$loadpid"
 echo 'Demo ended. Open Grafana Alerting > Alert rules now.'
 ;;
export)
 curl -fsS -u "admin:$(cat "$state/grafana-pass")" "$gf/api/dashboards/uid/bookstore" | jq -e '.dashboard | select(.panels|length>=4)' > evidence/dashboard-export.json
 curl -fsS -u "admin:$(cat "$state/grafana-pass")" "$gf/api/prometheus/grafana/api/v1/rules" | jq '.data.groups[].rules[] | {name,state,health,lastError}' | tee evidence/alert-status.txt
 k get pods,svc,pvc | tee evidence/cluster.txt
 open evidence || true ;;
*) echo 'Use deploy, view, password, demo or export'; exit 1;;
esac
