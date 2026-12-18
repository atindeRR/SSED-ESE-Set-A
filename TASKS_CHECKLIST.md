# TASKS_CHECKLIST — SET A, ESE SSED (AI316B)

Student: **Ayush Pandey** · Roll No: **202401100300085**
Task: Online Bookstore on Kubernetes + Monitoring

Legend: `[ ]` not done · `[x]` done and verified with real output in `evidence/`

---

## General Instructions (README lines 14–41)

- [ ] Both questions attempted on the **same** Online Bookstore application
- [ ] Standard Kubernetes cluster used (Minikube, Kind, or any available cluster)
- [ ] Application images built and pushed to an accessible registry (Docker Hub)
- [ ] Only standard Kubernetes resources and YAML; **no cloud-provider-specific services**
- [ ] Ingress used where available; otherwise NodePort or `kubectl port-forward`
- [ ] Supplied React frontend, Node.js/Express backend, PostgreSQL used as baseline
- [ ] Source code and configuration modified only as needed
- [ ] Deliverables: source, Dockerfiles, manifests, Prometheus config, Grafana dashboard export, screenshots, README with URLs
- [ ] Repository forked into own GitHub account (not cloned from instructor repo)
- [ ] Fork cloned locally and all work done on the fork
- [ ] Changes committed regularly with meaningful messages and pushed
- [ ] Pull Request created from fork to `atindeRR/SSED-ESE-Set-A`
- [ ] PR description contains name, roll number, deployment details, application URL, task summary
- [ ] Moodle submission prepared (repo URL, PR URL, source, screenshots, README) — **manual**

---

## Q1 — Containerization and Kubernetes Deployment (50 marks)

### Part A — Docker Containerization (10 marks)

- [ ] Frontend and backend source code reviewed in full
- [ ] Frontend Dockerfile created/optimised as **multi-stage** (`node` build → `nginx` serve)
- [ ] Backend Dockerfile created/optimised (`node:alpine`, **production deps only**, **non-root user**)
- [ ] `/api` from the browser reaches the backend (nginx proxy **and** Ingress path)
- [ ] `.dockerignore` added for frontend and backend
- [ ] Both images built and tagged `<DOCKERHUB_USER>/bookstore-frontend:v1` and `<DOCKERHUB_USER>/bookstore-backend:v1`
- [ ] Both images pushed to Docker Hub; registry links recorded in README
- [ ] Backend reads DB connection from env vars (`DATABASE_URL`, or `DB_HOST/DB_NAME/DB_USER/DB_PASSWORD`) supplied by ConfigMap + Secret
- [ ] **No hardcoded passwords in application code**

### Part B — Kubernetes Deployment (30 marks)

- [ ] Namespace `bookstore`
- [ ] Deployment: frontend
- [ ] Deployment: backend
- [ ] Deployment: PostgreSQL
- [ ] ClusterIP Service: backend
- [ ] ClusterIP Service: postgres
- [ ] Frontend Service type **NodePort**
- [ ] Ingress for the frontend (works with ingress-nginx on Kind)
- [ ] ConfigMap with DB host (Service DNS name), DB name, DB port
- [ ] Secret with PostgreSQL user and password
- [ ] PVC for PostgreSQL, mounted at the data directory (with `subPath` where needed)
- [ ] CPU and memory **requests and limits** on frontend and backend
- [ ] Backend **liveness** probe on `/health`
- [ ] Backend **readiness** probe on `/health`
- [ ] DB init (schema + seed books) handled by the app **or** an init Job
- [ ] Backend→DB communication uses Kubernetes Service DNS
- [ ] `kubectl apply` of every manifest succeeds
- [ ] `kubectl get pods,svc,pvc,ingress -n bookstore`: all pods Ready, PVC **Bound**
- [ ] `GET /api/books` returns books through the frontend URL / port-forward (curl output saved)
- [ ] `POST /api/orders` returns success through the frontend URL / port-forward (curl output saved)
- [ ] Frontend UI loads the catalogue
- [ ] Frontend UI can place a demo order

### Q1 deliverables

- [ ] Frontend and backend Dockerfiles committed
- [ ] Image names + registry links in README
- [ ] Namespace/Deployment/Service/ConfigMap/Secret/PVC/Ingress manifests committed
- [ ] Screenshot/command output of successful deployment in `evidence/`
- [ ] Application URL + book/order test evidence in `evidence/`

---

## Q2 — Monitoring, Dashboarding and Alerting (50 marks)

### Part A — Application metrics and Prometheus (20 marks)

- [ ] `/metrics` endpoint verified on the backend
- [ ] `http_requests_total` present **with a `status_code` label**
- [ ] Backend instrumented with `prom-client`: default process metrics + request counter middleware labelled `method`, `route`, `status_code`
- [ ] Rebuilt and pushed as `:v2`; Deployment updated; Q1 re-verified on v2
- [ ] Prometheus installed in namespace `monitoring`
- [ ] Grafana installed in namespace `monitoring`
- [ ] kube-prometheus-stack used via Helm (values saved to `monitoring/values.yaml`)
- [ ] kube-state-metrics included
- [ ] cAdvisor (kubelet) metrics included
- [ ] Prometheus configured to scrape the backend Service in `bookstore`
- [ ] `monitoring/prometheus-scrape-config.yaml` saved (ServiceMonitor or extra scrape config)
- [ ] Backend Service has a **named port**
- [ ] Scrape target shows **UP** in Prometheus (evidence saved)
- [ ] PromQL 1 `sum(rate(http_requests_total[5m]))` executed, output saved
- [ ] PromQL 2 `sum by (status_code) (http_requests_total)` executed, output saved
- [ ] PromQL 3 `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` executed, output saved
- [ ] 2–3 line explanation of each query written in `docs/PROMQL.md`
- [ ] Any label-name deviations documented

### Part B — Grafana dashboard (15 marks)

- [ ] Prometheus data source configured in Grafana
- [ ] Dashboard named exactly **`Online Bookstore Monitoring`**
- [ ] Panel (a): HTTP request rate over time (time series)
- [ ] Panel (b): HTTP requests by status code (time series or bar)
- [ ] Panel (c): Backend CPU usage, filtered to backend pods
- [ ] Panel (d): Backend pod availability/readiness (stat or gauge)
- [ ] Every panel has a meaningful title
- [ ] Every panel shows data
- [ ] Dashboard created via API/provisioning and exported to `monitoring/grafana-dashboard.json`

### Part C — Alerting (10 marks)

- [ ] Grafana alert rule named **`Bookstore High 5xx Error Rate`**
- [ ] Condition: 5xx error rate > 5% for 2 consecutive minutes
- [ ] Pending period = 2m
- [ ] Evaluation interval = 1m
- [ ] Minimum-traffic guard (rate > 0.05 req/s or `clamp_min`) applied
- [ ] Rule exported to `monitoring/alert-rule.yaml`
- [ ] `/api/test-error` demo endpoint (clearly labelled) returns HTTP 500
- [ ] Alert demonstrated: Normal → Pending → Firing → back to Normal
- [ ] False-alert avoidance with zero traffic documented

### Part D — Verification and documentation (5 marks)

- [ ] Prometheus target status demonstrated
- [ ] All dashboard panels demonstrated with data
- [ ] Alert rule + evaluation status demonstrated
- [ ] Prometheus config, Grafana dashboard JSON, PromQL queries submitted
- [ ] Traffic generator for `/api/books` and `/api/orders` committed
- [ ] Prometheus and Grafana UI access documented (port-forward commands + admin credentials)

---

## Documentation and submission

- [ ] Top-level `README.md` with: project overview, image names + Docker Hub links, repo structure, setup/deploy steps, application URL, monitoring reproduction steps, verification commands, Prometheus and Grafana URLs, alert demo steps, student name + roll number
- [ ] `SCREENSHOTS_GUIDE.md` with exact command/URL, what must be visible, and file name for every required screenshot
- [ ] Real command outputs saved under `evidence/`
- [ ] Everything committed and pushed to the fork
- [ ] PR opened against `atindeRR/SSED-ESE-Set-A`
- [ ] Manual: take screenshots per `SCREENSHOTS_GUIDE.md`
- [ ] Manual: submit repo URL, PR URL and screenshots on Moodle
