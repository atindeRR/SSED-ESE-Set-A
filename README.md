# Campus Bookstore â€” SSED ESE Set A (AI316B)

Implementation of Q1 (50 marks) and Q2 (50 marks) for the supplied React/Vite + Node/Express + PostgreSQL application. The original exam specification is unchanged in [EXAM_QUESTION_PAPER.md](EXAM_QUESTION_PAPER.md).

**Status:** source and configuration implementation are supplied. Deployment screenshots, registry links and GitHub PR must be generated on your own account/cluster after running the steps below. See [validation report](docs/VALIDATION.md) for actual checks.

## Architecture

```text
Browser -> frontend (NodePort / port-forward / optional Ingress)
           React static site served by Nginx :80
           /api/* -> backend ClusterIP :3000
                       Express -> db ClusterIP :5432 -> PostgreSQL -> PVC
                       /metrics <-- Prometheus (discovers backend Service endpoints)
Kubelet cAdvisor -------- ^     |
kube-state-metrics ------ ^     v
                              Grafana dashboards + alert
```

The two starter books, styling, API routes and demo order behaviour are retained. Demo orders are acknowledged but are not persisted (as in the starter). Frontend requests use same-origin /api; Nginx routes them to the internal backend. Vite development also proxies /api. PostgreSQL connection string is assembled from ConfigMap and Secret values. Startup retries and a transaction with an advisory lock prevent seed races. /health is a process-health probe, not a continuous DB connectivity check.

## Prerequisites

- Docker Desktop/Engine with Docker Compose v2, Docker Hub account
- Git, GitHub account, kubectl, Minikube (Docker driver recommended), Python 3 (optional test scripts)
- Approximately 4 CPU cores, 6 GB available memory for Minikube and all monitoring workloads; a dynamic default storage class.
- Internet access to container registries. Public images are used for this exam; private registries require imagePullSecrets.

Open a terminal in this directory, the one containing this README. Commands work in Bash or PowerShell unless noted. Run one line at a time; keep port-forward commands running in separate terminals.

## 0. Fork and clone (required)

Fork the instructor's official Set A repository using GitHub's Fork button. The starter ZIP does not identify its original URL. Clone **your** fork, not the instructor's repository:

```sh
git clone https://github.com/shivamagarwal2005/SSED-ESE-Set-A.git
cd SSED-ESE-Set-A
git checkout -b bookstore-ese
```

Replace that example URL with your actual fork URL. Copy the contents of this completed project directory (including hidden .dockerignore/.gitignore files) into your clone without replacing its .git directory. Run all remaining commands from the clone.

## 1. Quick local smoke test with Docker Compose (optional but recommended)

```sh
docker compose up -d --build
docker compose ps
python scripts/smoke_test.py
```

Windows: use `py -3` instead of `python` if Python is installed through the launcher. Visit http://127.0.0.1:8080 and place a demo order. Backend: http://127.0.0.1:3000/health and http://127.0.0.1:3000/metrics.

Compose defaults use the demo credentials in .env.example; copy it to .env if you want to customize them. If you change the username/password, update DATABASE_URL too (URL-encode special characters there). Stop local services before Kubernetes port-forwarding:

```sh
docker compose down
```

This preserves the PostgreSQL named volume. Do NOT use `down -v` unless deliberately deleting demo database data. Compose is app-only; Kubernetes monitoring is installed in section 3.

## 2. Q1 â€” Build and publish Docker images

Replace shivam03082005 below with your real lowercase Docker Hub username. Create public repositories bookstore-backend and bookstore-frontend on Docker Hub if required.

```sh
docker login
docker build -t shivam03082005/bookstore-backend:v1 ./backend
docker build -t shivam03082005/bookstore-frontend:v1 ./frontend
docker push shivam03082005/bookstore-backend:v1
docker push shivam03082005/bookstore-frontend:v1
```

Record both actual registry URLs in the submission table below. Dockerfiles use lockfiles via npm ci, a non-root Node runtime, and a multi-stage frontend build (Node build, Nginx runtime).

**Required:** open root `kustomization.yaml`. Under images, change the two `newName` values to shivam03082005/bookstore-backend and shivam03082005/bookstore-frontend respectively. Keep the original `name` and `newTag: v1`. Save.

For an offline local rehearsal only (does NOT satisfy registry push marks), use the original kustomization image names:

```sh
docker build -t bookstore-backend:v1 ./backend
docker build -t bookstore-frontend:v1 ./frontend
minikube image load bookstore-backend:v1
minikube image load bookstore-frontend:v1
```

Start Minikube first (section 3). Public monitoring/base images still need to be available.

## 3. Q1 + Q2 â€” Kubernetes deployment

```sh
minikube start --driver=docker --cpus=4 --memory=6144
kubectl config current-context
kubectl get nodes
kubectl get storageclass
kubectl kustomize .
kubectl apply -k .
kubectl get pods -n bookstore -w
```

Confirm the context is your intended local cluster before applying. Stop the watch with Ctrl+C once all six Deployments are Ready. Kustomize installs the Namespace, application, monitoring, RBAC and generates the ConfigMaps from the actual Prometheus/Grafana files. **Use kubectl apply -k .**, not kubectl apply -f k8s/ (the latter misses generated ConfigMaps and would install optional resources).

For Q1-first assessment you can apply just k8s/00 through 06 in order after editing the two images directly in 05 and 06 (or use the root Kustomize workflow above for both questions). Keep the root image mappings consistent.

```sh
kubectl rollout status deployment/db -n bookstore --timeout=300s
kubectl rollout status deployment/backend -n bookstore --timeout=300s
kubectl rollout status deployment/frontend -n bookstore --timeout=300s
kubectl rollout status deployment/prometheus -n bookstore --timeout=300s
kubectl rollout status deployment/kube-state-metrics -n bookstore --timeout=300s
kubectl rollout status deployment/grafana -n bookstore --timeout=300s
kubectl get pods,svc,pvc -n bookstore
kubectl get deployments -n bookstore
```

Database PVC should be Bound; db uses Recreate to avoid holding one volume from two Pods during updates. Optional HPA and Ingress are intentionally not installed by default. NodePort meets the exposure requirement. Optional:

```sh
minikube service frontend -n bookstore --url
```

On Docker Desktop, keep the resulting tunnel running. Simpler and reliable on Windows: run these four commands in four separate terminals.

```sh
kubectl port-forward -n bookstore svc/frontend 8081:80
kubectl port-forward -n bookstore svc/backend 3000:3000
kubectl port-forward -n bookstore svc/prometheus 9090:9090
kubectl port-forward -n bookstore svc/grafana 3001:3000
```

| Component | Local URL |
|---|---|
| Frontend | http://127.0.0.1:8081 |
| Catalogue | http://127.0.0.1:8081/api/books |
| Backend health | http://127.0.0.1:3000/health |
| Backend metrics | http://127.0.0.1:3000/metrics |
| Prometheus targets | http://127.0.0.1:9090/targets |
| Grafana | http://127.0.0.1:3001 |

These URLs work only while the corresponding port-forwards are running. Do not claim public accessibility.

### Optional Ingress and HPA

```sh
minikube addons enable ingress
kubectl apply -f k8s/07-ingress.yaml
kubectl get ingress -n bookstore
```

Configure bookstore.local in your OS hosts file to point to the reachable Ingress address (Minikube IP, or localhost when using a driver-specific tunnel). The Ingress host is required. NodePort/port-forward do not need this step.

```sh
minikube addons enable metrics-server
kubectl apply -f k8s/08-hpa.yaml
kubectl get hpa -n bookstore
```

HPA is optional, uses metrics-server and is separate from Prometheus cAdvisor scraping.

### Verify the application and persistence

```sh
python scripts/smoke_test.py
kubectl get pvc -n bookstore
kubectl describe deployment backend -n bookstore
```

Open frontend URL. Verify both seeded books and click Place demo order; capture the result. To verify persistence, add a book via POST /api/books (e.g. use Postman with JSON {"title":"Persistence Test","author":"Student","price":10}), record returned ID, then:

```sh
kubectl rollout restart deployment/db -n bookstore
kubectl rollout status deployment/db -n bookstore --timeout=300s
python scripts/smoke_test.py
```

Check the same book is still listed. Restarting db temporarily interrupts catalogue requests. Do not delete the PVC.

## 4. Q2 â€” Prometheus metrics

Open /metrics directly on the backend port-forward. The existing prom-client collects default process metrics and HTTP counters by method, route and status code.

1. Open http://127.0.0.1:9090/targets.
2. Confirm bookstore-backend, kubelet-cadvisor and kube-state-metrics targets are UP.
3. Generate traffic:

```sh
python scripts/generate_traffic.py --mode normal --seconds 90
```

4. Go to the Prometheus query UI (http://127.0.0.1:9090/query). Execute the three required queries in [docs/PROMQL.md](docs/PROMQL.md). Allow at least two scrapes, preferably a full 5-minute window. Capture actual screenshots of results.

Prometheus discovers the backend Service endpoints (including each ready replica). Authenticated Kubernetes API-server proxy to each kubelet collects cAdvisor metrics; it requires a ClusterRole with nodes/proxy GET and should use a trusted local cluster. This permission is powerful and must not be granted broadly in production. kube-state-metrics is scoped to pods in bookstore. On managed clusters with restricted node proxy access, local Minikube is the expected alternative.

## 5. Grafana dashboard and alert

Open http://127.0.0.1:3001. Demo username admin, password bookstore-demo (from k8s/12-grafana.yaml). Grafana has a provisioned Prometheus datasource, folder Bookstore, dashboard **Online Bookstore Monitoring**, and a provisioned rule. Dashboard JSON is at grafana/dashboards/online-bookstore.json.

1. Open Connections / Data sources / Prometheus, verify the connection.
2. Open Dashboards / Bookstore / Online Bookstore Monitoring, set time range to last 15m.
3. Verify the four panels: HTTP request rate, cumulative HTTP count by status, backend CPU cores, ready backend Pods.
4. Capture your actual dashboard. Use the dashboard export feature in the UI to save a final JSON export into evidence/ after verification; the supplied JSON is the editable provisioning definition, not a claimed live export.
5. Open Alerting / Alert rules / Bookstore / High HTTP 5xx Error Rate.

Alert setting: five-minute HTTP 5xx rate / all HTTP request rate Ã— 100; clamp denominator, treat absent series as zero; evaluate every 30s; fire only if >5% for 2m and at least 20 requests in the 5m window. This prevents idle or very low traffic from triggering the rule. If all scrape targets are down, the fallback may produce zero; verify target health separately (this is not an availability alert). External email delivery is not configured or required.

### Demonstrate the alert safely

Use the same local application. The test requests intentionally supply an invalid price to the existing POST /api/books API; PostgreSQL rejects it and the server returns HTTP 500, without inserting a record. It produces error logs; use only this controlled demo cluster.

```sh
python scripts/generate_traffic.py --mode errors --seconds 240 --interval 0.5
```

Observe Grafana alert Pending then Firing. Capture the real status and evaluation screenshot. Depending on prior traffic/scrape history it may take longer than 2 minutes; repeat if needed. Stop the generator (Ctrl+C), generate normal traffic, and wait for the 5-minute window to decay plus the next evaluation to return to Normal. Capture that too if practical. No alert is asserted to have fired until you observe it.

## 6. Troubleshooting

- ImagePullBackOff: verify your Docker Hub image name/tag is exact and repository public. Change kustomization and reapply; inspect `kubectl describe pod POD -n bookstore`.
- PVC Pending: check default storage class and Minikube storage provisioner. `kubectl describe pvc postgres-data -n bookstore`.
- Backend restarting: `kubectl logs deployment/backend -n bookstore --tail=80`, `kubectl logs deployment/db -n bookstore --tail=80`. Check database password, service db and PVC. Changing PostgreSQL env vars after initializing a volume does not change existing DB credentials; migrate them deliberately.
- Frontend catalogue failure: check backend service endpoints using `kubectl get endpoints backend -n bookstore`; verify backend /api/books; check frontend logs, rebuild and push a new tag after any code changes.
- Prometheus targets down: check logs and API-server RBAC using `kubectl auth can-i get nodes/proxy --as=system:serviceaccount:bookstore:prometheus`. Check cAdvisor labels with the metric name by itself.
- Grafana No data: check Prometheus target and query first; wait for consecutive scrapes. If provisioned configuration is edited, apply -k ., then restart the relevant deployment (Prometheus/Grafana) to reload it.
- Grafana and Prometheus use ephemeral monitoring storage in this demo; Pod replacement can reset history and UI-only edits. Provisioned files are source-controlled; export verified dashboard before restarting.
- Default Secret values are **demonstration-only** and deliberately not real credentials. Choose fresh alphanumeric demo passwords before first deployment, keep a real secret out of Git, use a secure method for production; if other characters are needed in K8s DB credentials, change connection-string construction to percent-encode them. Grafana is internal/port-forwarded, not exposed via Ingress.

## 7. Evidence and submission (mandatory)

Read [evidence/README.md](evidence/README.md). Replace the following placeholders **after** deployment:

| Item | Your actual value |
|---|---|
| Student name / university roll number | Shivam Agarwal / 202401100300231 |
| Fork URL | https://github.com/shivamagarwal2005/SSED-ESE-Set-A |
| Instructor repository URL | https://github.com/atindeRR/SSED-ESE-Set-A |
| Pull request URL | https://github.com/atindeRR/SSED-ESE-Set-A/pull/231 |
| Backend registry URL | https://hub.docker.com/r/shivam03082005/bookstore-backend |
| Frontend registry URL | https://hub.docker.com/r/shivam03082005/bookstore-frontend |
| Application URL and access method | http://localhost:8081 (local port-forward) |
| Prometheus and Grafana URL and access method | http://localhost:9090 and http://localhost:3001 (local port-forward) |

Commit meaningful changes to your fork; example sequence after copying all files:

```sh
git add backend frontend docker-compose.yml .env.example .gitignore
git commit -m "Containerize bookstore and connect frontend to API"
git add k8s prometheus grafana kustomization.yaml
git commit -m "Deploy bookstore with Kubernetes monitoring and alerting"
git add README.md EXAM_QUESTION_PAPER.md docs scripts evidence
git commit -m "Document deployment and add verification evidence"
git push -u origin bookstore-ese
```

If adding evidence later, commit and push again. Open your fork on GitHub. Create a PR targeting the instructor's original repository and correct base branch (often main). Include student name, university roll number, deployment details, actual app URL, tasks completed, and evidence. Template: [docs/PR_TEMPLATE.md](docs/PR_TEMPLATE.md).

Submit Moodle: fork URL, PR URL, completed source/configs, verified screenshots, actual Grafana dashboard export, README and PromQL outputs. Do not upload fabricated screenshots or claim unperformed tests.

## Cleanup (only after recording evidence)

```sh
kubectl delete -f k8s/08-hpa.yaml --ignore-not-found
kubectl delete -f k8s/07-ingress.yaml --ignore-not-found
kubectl delete -k .
```

WARNING: The final command deletes the namespace and PVC; it may permanently delete database data. To pause without deleting, use minikube stop.


