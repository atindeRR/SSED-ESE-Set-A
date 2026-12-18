# Set A | Online Bookstore
Work in Ubuntu, in `~/SSED-ESE-Set-A`, on branch `set-a-deployment`. Your fork is https://github.com/upadhyay74aman/SSED-ESE-Set-A. Keep Docker Desktop running if using its Ubuntu integration.

## 1. Source, images and registry (Q1A)
The frontend uses a multi-stage Node/Vite build and an Nginx runtime. Its browser calls same-origin /api routes. Nginx forwards those requests to backend:3000. The backend runs as the node user and reads DATABASE_URL from the environment. PostgreSQL uses a PVC.
```bash
cd ~/SSED-ESE-Set-A
git remote -v
git branch --show-current
docker login -u untamed12wukong
for app in backend frontend; do
  docker build -t "untamed12wukong/bookstore-$app:v1" "$app" &&
  docker push "untamed12wukong/bookstore-$app:v1" || break
done
```
Use public Docker Hub repositories for reproducible pulls. Verify both v1 tags in Docker Hub and capture the actual push digests. Repository pages after publication:
- https://hub.docker.com/r/untamed12wukong/bookstore-backend/tags
- https://hub.docker.com/r/untamed12wukong/bookstore-frontend/tags

## 2. Deploy and check (Q1B)
```bash
minikube start -p ssed-exam --driver=docker
kubectl config current-context
bash scripts/deploy.sh
kubectl get deploy,pods,svc,pvc -n bookstore -o wide
kubectl describe deploy backend -n bookstore
kubectl get cm,secret -n bookstore
kubectl port-forward -n bookstore svc/frontend 18080:80
```
Keep the forward running. Visit http://localhost:18080. Capture the catalogue, click **Place demo order**, and capture its confirmation. In a second Ubuntu terminal:
```bash
curl -sS http://localhost:18080/api/books | jq
curl -isS -H 'Content-Type: application/json' -d '{"bookIds":[1]}' http://localhost:18080/api/orders
curl -sS http://localhost:18080/metrics | grep -E '^(http_requests_total|process_cpu_seconds_total)' | head
```
Show HTTP 201 and the order ID. The NodePort service also supports port-forward. The DB service DNS is db.bookstore.svc.cluster.local. The deploy script injects a random hex password on first deployment and reuses the existing secret on reruns. Keep credential values out of screenshots. The starter's HPA and Ingress files are optional for this NodePort solution.

## 3. Monitoring and evidence (Q2)
```bash
cd ~/SSED-ESE-Set-A
bash scripts/start-monitoring.sh
kubectl get pods,svc -n monitoring
```
Run each port-forward in its own terminal:
```bash
kubectl -n monitoring port-forward svc/mon-kube-prometheus-stack-prometheus 19090:9090
kubectl -n monitoring port-forward svc/mon-grafana 13000:80
```
Open http://localhost:19090/targets, filter by bookstore-api and capture UP. In the Prometheus query page, execute all three expressions in monitoring/queries.md. Save one screenshot per expression, showing both the query and the returned values. CPU in cores comes from the kubelet scrape. The application scrape supplies the HTTP counter.

Open http://localhost:13000. Username: admin. Retrieve the password privately with `kubectl -n monitoring get secret mon-grafana -o jsonpath='{.data.admin-password}' | base64 -d; echo`. Open **Dashboards → Online Bookstore Monitoring**. Select the last 15 minutes, generate several catalogue requests and orders, and wait for two scrapes. Capture the four populated panels. Export JSON from the dashboard's Share/Export menu; save it under monitoring/bookstore-dashboard-export.json. The source dashboard is monitoring/bookstore-dashboard.json.

## 4. Demonstrate the Grafana alert (Q2C)
Open **Alerting → Alert rules → Bookstore API 5xx above five percent**. Capture the rule details and its state. The rule evaluates every 30 seconds and must exceed 5% for two minutes. At least 20 API requests in five minutes are required. Probes and metrics scrapes are excluded from its denominator.
```bash
kubectl -n bookstore set env deploy/backend ALERT_DEMO=true
kubectl -n bookstore rollout status deploy/backend
# One success and one intentional 503 per second for four minutes.
for i in $(seq 1 240); do
  curl -s -o /dev/null http://localhost:18080/api/books
  curl -s -o /dev/null -w '%{http_code}\n' http://localhost:18080/api/demo-status
  sleep 1
done
```
Capture Pending and Firing/Alerting in Grafana while the simulation runs. If the rollout replaces the backend pod, a brief proxy error may occur. After capturing the firing rule:
```bash
kubectl -n bookstore set env deploy/backend ALERT_DEMO-
kubectl -n bookstore rollout status deploy/backend
```
The simulated route is disabled in the submitted deployment. Configuration: monitoring/alert-values.yaml. Screenshot the rule's **state**, not just its definition.

## 5. PDF, commit, PR and Moodle
Use real screenshots at readable zoom. Include your name, roll number, Set A, fork URL, image links, application/monitoring URLs and PR link. Label localhost URLs as local port-forwards. In the PDF, pair each screenshot with its command or page and one sentence explaining the observed result. Capture fork/origin, both registry tags, Ready pods and Bound PVC, catalogue and order, metrics and UP target, all three query results, four Grafana panels, and the alert state. Leave passwords and tokens out. If a check fails, keep it open for correction.
```bash
git status --short
git add backend frontend k8s scripts
git commit -m "Deploy the bookstore frontend, API and persistent PostgreSQL"
git add prometheus monitoring SET-A-STEPS.md README.md
git commit -m "Monitor bookstore traffic, CPU and sustained API errors"
git push -u origin set-a-deployment
```
On GitHub choose **Compare & pull request**. Base: atindeRR/SSED-ESE-Set-A and its default branch. Head: upadhyay74aman/SSED-ESE-Set-A, set-a-deployment. Include name, university roll number, working image links, local URLs, deployment summary, test results, dashboard and alert evidence. After creating the PR, add the PR URL to the PDF and README, commit and push the evidence to the same branch. Submit fork URL, PR URL, PDF, exported JSON and requested project files on Moodle. A local commit or a PR into your own fork does not complete the paper's submission requirement.
