# Online Bookstore — Kubernetes Deployment and Monitoring

**SSED (AI316B), ESE Set A** · **Divyanshi Tyagi** · **Roll: 202401100300106**

- **Student fork:** https://github.com/divyanshityagi16/SSED-ESE-Set-A
- **Instructor repository:** https://github.com/atindeRR/SSED-ESE-Set-A — default branch `main`
- **Supplementary report:** [Download the DOCX report](submission/Divyanshi_Tyagi_202401100300106_Report.docx) (review before submission).

[Setup](#reproduce-the-deployment) · [Verification](#verify-application-and-persistence) ·
[Queries](#prometheus-queries-and-dashboard) · [Alert demo](#grafana-alert-and-controlled-demonstration) ·
[Evidence](#evidence) · [Submission](#submission-checklist-and-pr-details)

The supplied React/Node.js/PostgreSQL application is containerized, deployed on
Kind, and monitored with Prometheus and Grafana. Deployment, database persistence,
published images, all three assignment queries, four dashboard panels, and the
Grafana alert's Pending → Firing → Normal transition were verified on
**18 December 2026**. Screenshots are embedded [below](#evidence).
**The mandatory upstream PR and Moodle submission are still pending.
Submission branch: `submission/202401100300106-bookstore`; no PR URL has been created.**

## Local URLs

| Component | URL | Access |
|---|---|---|
| Bookstore | http://localhost:8080 | Frontend NodePort `30080` mapped to host `8080` |
| Backend health | http://localhost:3000/health | Backend port-forward |
| Backend metrics | http://localhost:3000/metrics | Backend port-forward |
| Prometheus / targets | http://localhost:9090 / http://localhost:9090/targets | Prometheus port-forward |
| Grafana / dashboard | http://localhost:3001 / http://localhost:3001/d/online-bookstore | Grafana port-forward |

**These are loopback demonstration URLs, not publicly hosted endpoints.** The
cluster must be running; backend, Prometheus and Grafana require separate port-forwards.

## Architecture and deliverables

```text
Browser → localhost:8080 → frontend (Nginx + React)
                              └─ /api → backend:3000 → postgres:5432 → PVC
Prometheus → backend /metrics + kubelet/cAdvisor + kube-state-metrics
Grafana → Prometheus datasource → four-panel dashboard + managed 5xx alert
```

| Deliverable | Files |
|---|---|
| Application source and optimized images | [frontend/](frontend/), [backend/](backend/); multi-stage frontend and non-root backend |
| Kubernetes resources | [k8s/](k8s/): namespace, Deployments, Services, ConfigMap, demo Secret, PostgreSQL PVC, resource budgets and probes |
| Local cluster / frontend exposure | [k8s/cluster/kind-config.yaml](k8s/cluster/kind-config.yaml); NodePort, no Ingress controller required |
| Prometheus discovery / monitoring / alert provisioning | [monitoring/backend-servicemonitor.yaml](monitoring/backend-servicemonitor.yaml), [monitoring/values.yaml](monitoring/values.yaml) |
| Grafana dashboard export | [grafana/bookstore-dashboard.json](grafana/bookstore-dashboard.json) |
| Standalone scrape reference | [prometheus/prometheus.yml](prometheus/prometheus.yml) — **not** a replacement for the Operator-generated configuration |
| Reproducible local test traffic | [scripts/traffic.py](scripts/traffic.py), Python standard library only |
| Deployment and monitoring evidence | [12 screenshots](docs/evidence/screenshots/), [DOCX report](submission/Divyanshi_Tyagi_202401100300106_Report.docx) |

## Published application images

Both images were built and pushed to the authorized Docker Hub account `divyanshii02`.
Publication was verified on **2026-12-18**; the manifests use tag `ese-set-a`.
Digests below identify the published versions; rebuilding a mutable tag can change its digest.

| Image / Docker Hub | Verified registry digest |
|---|---|
| [`divyanshii02/bookstore-frontend:ese-set-a`](https://hub.docker.com/r/divyanshii02/bookstore-frontend) | `sha256:8820b1d04f5ad9e8d75517bb5be36b7184adc144ed11a23434cbed8605104ddf` |
| [`divyanshii02/bookstore-backend:ese-set-a`](https://hub.docker.com/r/divyanshii02/bookstore-backend) | `sha256:33dbb4faf17a0b477d68d8a91d0fb00bfea3aec63ee303f2f779b76e0ffb6251` |

<details>
<summary>Build and publish from source</summary>

```powershell
docker build --platform linux/amd64 -t divyanshii02/bookstore-backend:ese-set-a ./backend
docker build --platform linux/amd64 -t divyanshii02/bookstore-frontend:ese-set-a ./frontend
docker login
docker push divyanshii02/bookstore-backend:ese-set-a
docker push divyanshii02/bookstore-frontend:ese-set-a
```

Push to `divyanshii02` only with its owner's authorization. Other users should substitute
their own registry namespace in the build commands and Kubernetes manifests.
Loading images into Kind alone does **not** satisfy the assignment's registry-push requirement.

</details>

## Reproduce the deployment

### 1. Prerequisites and verified environment

Use **PowerShell from the repository root** with Docker Desktop's WSL2
**Linux-container** backend, Git, Python 3, `kubectl`, Kind and Helm 3 on `PATH`.
Use `py -3` instead of `python` if needed. Check `docker info`, `kind version`,
`kubectl version --client`, and `helm version` before proceeding.

The verified host was **Windows 11 Pro**, with about **7.6 GiB** available to Docker,
**Kind v0.31.0** and **Kubernetes v1.34.3**. Its older WSL kernel **5.15 / cgroup v1**
prevented Kubernetes 1.35's kubelet from starting; the Kind configuration therefore
pins node image `kindest/node:v1.34.3`. This is a local compatibility choice, not a
production support recommendation.

```powershell
git clone https://github.com/divyanshityagi16/SSED-ESE-Set-A.git
Set-Location SSED-ESE-Set-A
kind create cluster --name bookstore --config k8s/cluster/kind-config.yaml
kubectl config use-context kind-bookstore
```

If `bookstore` already exists, inspect it with `kind get clusters`; do not delete a
cluster or PVC to repair port mappings without first considering data loss.

### 2. Load images and deploy the application

The successful runtime used **single-platform archives**. Docker Desktop's
multi-platform image store caused `kind load docker-image` missing-digest errors,
and anonymous pulls from inside the node encountered HTTP 429. Pull/build on the
host, export `linux/amd64`, then use `kind load image-archive`:

```powershell
docker pull --platform linux/amd64 divyanshii02/bookstore-backend:ese-set-a
docker pull --platform linux/amd64 divyanshii02/bookstore-frontend:ese-set-a
docker pull --platform linux/amd64 postgres:17-alpine
docker image save --platform=linux/amd64 -o "$env:TEMP\bookstore-images.tar" divyanshii02/bookstore-backend:ese-set-a divyanshii02/bookstore-frontend:ese-set-a postgres:17-alpine
kind load image-archive "$env:TEMP\bookstore-images.tar" --name bookstore
kubectl apply -f k8s/
kubectl -n bookstore rollout status deployment --timeout=180s
kubectl -n bookstore get pods,services,pvc
```

`kubectl apply -f k8s/` is intentionally **not recursive**: `k8s/cluster/` contains
Kind configuration, not Kubernetes resources. The Deployments use `IfNotPresent`.
The frontend proxies `/api` to the backend ClusterIP Service; the backend gets
database credentials from the Secret and connects using Service DNS `postgres`.
PostgreSQL uses the `postgres-data` PVC. `ENABLE_DEMO_ERRORS` should remain **false**
except during the controlled alert demonstration.

### 3. Install monitoring

Chart **kube-prometheus-stack 69.8.2** is pinned. Downloading its release archive
directly avoids the Helm repository-index timeout encountered on this host.
Create the external Grafana admin Secret **once**; skip its creation for an existing installation.

```powershell
$chart = "$env:TEMP\kube-prometheus-stack-69.8.2.tgz"
Invoke-WebRequest -UseBasicParsing -Uri https://github.com/prometheus-community/helm-charts/releases/download/kube-prometheus-stack-69.8.2/kube-prometheus-stack-69.8.2.tgz -OutFile $chart
kubectl create namespace monitoring --dry-run=client -o yaml | kubectl apply -f -
$grafanaPassword = python -c "import secrets; print(secrets.token_urlsafe(24))"
kubectl -n monitoring create secret generic bookstore-grafana-admin --from-literal=admin-user=admin --from-literal="admin-password=$grafanaPassword"
Remove-Variable grafanaPassword
```

Preload the monitoring images using the same archive approach before installing Helm:

<details>
<summary>Monitoring image preload commands (used on the verified host)</summary>

These versions match the pinned chart, including its admission-webhook helper.

```powershell
$monitoringImages = @(
  "docker.io/grafana/grafana:11.5.2"
  "quay.io/kiwigrid/k8s-sidecar:1.30.0"
  "quay.io/prometheus-operator/prometheus-operator:v0.80.1"
  "quay.io/prometheus-operator/prometheus-config-reloader:v0.80.1"
  "quay.io/prometheus/prometheus:v3.2.1"
  "registry.k8s.io/kube-state-metrics/kube-state-metrics:v2.15.0"
  "registry.k8s.io/ingress-nginx/kube-webhook-certgen:v1.5.1"
)
foreach ($image in $monitoringImages) { docker pull --platform linux/amd64 $image }
docker image save --platform=linux/amd64 -o "$env:TEMP\bookstore-monitoring-images.tar" $monitoringImages
kind load image-archive "$env:TEMP\bookstore-monitoring-images.tar" --name bookstore
```

</details>

```powershell
helm upgrade --install bookstore-monitoring $chart --namespace monitoring --create-namespace -f monitoring/values.yaml --wait --timeout 10m
```

On a first-install CRD registration race (`Prometheus` / `ServiceMonitor` kind not
found), wait for registration, then **rerun the same Helm command**; do not delete CRDs:

```powershell
kubectl wait --for=condition=Established crd/prometheuses.monitoring.coreos.com crd/servicemonitors.monitoring.coreos.com --timeout=60s
```

After Helm succeeds, register the backend scrape and dashboard:

```powershell
kubectl apply -f monitoring/backend-servicemonitor.yaml
kubectl create configmap bookstore-dashboard --namespace monitoring --from-file=bookstore-dashboard.json=grafana/bookstore-dashboard.json --dry-run=client -o yaml | kubectl label --local -f - grafana_dashboard=1 --dry-run=client -o yaml | kubectl apply -f -
kubectl -n monitoring get pods,services
kubectl -n bookstore get servicemonitor bookstore-backend
```

The backend Service's `app: backend` label and named port `http` match the
ServiceMonitor; its `release: bookstore-monitoring` label selects it for Prometheus.
Grafana's provisioned datasource UID is `prometheus`. Reapply the dashboard ConfigMap
after JSON changes; rerun Helm after changing values or the provisioned alert.

### 4. Open the local services

Run **each command in its own terminal** and keep it running:

```powershell
kubectl -n bookstore port-forward --address 127.0.0.1 svc/backend 3000:3000
kubectl -n monitoring port-forward --address 127.0.0.1 svc/bookstore-monitoring-kube-prometheus 9090:9090
kubectl -n monitoring port-forward --address 127.0.0.1 svc/bookstore-monitoring-grafana 3001:80
```

If the Kind host mapping is unavailable, use a separate frontend port-forward:
`kubectl -n bookstore port-forward --address 127.0.0.1 svc/frontend 8080:80`.
**Restart the backend port-forward whenever its Pod is replaced**, including when
enabling/disabling demo errors.

Grafana user: **`admin`**. Retrieve the generated password locally only when needed:

```powershell
$encoded = kubectl -n monitoring get secret bookstore-grafana-admin -o jsonpath='{.data.admin-password}'
[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($encoded))
Remove-Variable encoded
```

Do not capture this output or commit the password, Secret output, or registry credentials.

## Verify application and persistence

```powershell
(Invoke-WebRequest -UseBasicParsing http://localhost:3000/health).StatusCode
(Invoke-WebRequest -UseBasicParsing http://localhost:8080/api/books).StatusCode
Invoke-RestMethod http://localhost:8080/api/books
(Invoke-WebRequest -UseBasicParsing -Method Post -Uri http://localhost:8080/api/orders -ContentType application/json -Body '{"bookIds":[1]}').StatusCode
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
kubectl -n bookstore describe deployment backend
```

Observed: health and catalogue **HTTP 200**, demo order **HTTP 201**, application
Pods Ready, database PVC **Bound**, backend `/health` probes and frontend/backend
resource requests/limits present. Use the direct backend URL for `/health` and
`/metrics`; the frontend's SPA fallback is not backend-health evidence.

Database persistence was tested by inserting a uniquely named test book, replacing
the PostgreSQL Pod, reading the same row back through the API, and deleting **only**
that test row. The original catalogue remained intact.
**Demo orders are acknowledgements, not persistent purchases.**

## Prometheus queries and dashboard

Generate traffic while Prometheus collects samples:

```powershell
python scripts/traffic.py --mode normal --duration 360
```

This defaults to approximately one request/second. Check the backend target is
**UP** at http://localhost:9090/targets, then execute the three required queries
**exactly**. All three returned nonempty results in the verified deployment.

**1. HTTP request rate**

```promql
sum(rate(http_requests_total[5m]))
```

Total requests/second averaged over five minutes across instrumented instances.

**2. HTTP requests grouped by status code**

```promql
sum by (status_code) (http_requests_total)
```

Cumulative counts per status code, not request rates; counters reset on backend restart.

**3. Container CPU usage in the bookstore namespace**

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

CPU cores across **all application containers in `bookstore`**, excluding empty
and infrastructure `POD` series. This uses kubelet/cAdvisor, not Node.js process metrics.
It is **not backend-only CPU**.

The **Online Bookstore Monitoring** dashboard has four populated time-series panels:

| Panel | Scope / interpretation |
|---|---|
| HTTP request rate | `bookstore` HTTP metrics, responsive **1m** rate window |
| HTTP request counters by status code | Cumulative status counters scoped to `bookstore` |
| Backend container CPU usage | **5m** rate with `pod=~"backend.*"`; cores per backend Pod |
| Backend Pod readiness | `kube_pod_status_ready{condition="true"}` from kube-state-metrics; 1 = Ready, 0 = Not ready |

Exact panel queries are in the [dashboard JSON](grafana/bookstore-dashboard.json).
Readiness is not an uptime/SLO calculation; deleted Pods become absent rather
than zero. Empty series are not proof of success: check target health, Service
labels, cAdvisor/kube-state-metrics availability, and allow multiple scrapes.

## Grafana alert and controlled demonstration

**Bookstore HTTP 5xx above 5 percent** is a **Grafana-managed** rule provisioned in
[monitoring/values.yaml](monitoring/values.yaml), folder **Bookstore**, group
`bookstore-http`, UID `bookstore-high-5xx`.

- Fires when **5xx / total requests > 5% AND total traffic > 0.05 requests/second**,
  continuously for **2 minutes**, evaluated every **30 seconds**.
- Both numerator and denominator use `namespace="bookstore"` and a **1m rate window**
  (distinct from the assignment's 5m example). `/health` and `/metrics` are excluded
  by the application so probes/scrapes cannot dilute the ratio.
- The Boolean product is 1 only when both conditions hold; Grafana reduces the
  last value and applies `> 0.5`. A missing 5xx series becomes zero; the denominator
  is clamped. `noDataState: OK` avoids idle alerts, while `execErrState: Error`
  exposes evaluation errors. This rule does **not** detect a missing scrape target.
- Alertmanager and external notifications are not required for this demonstration;
  this is not a substitute PrometheusRule.

Enable controlled errors **only locally**, then wait for the backend rollout:

```powershell
kubectl -n bookstore set env deployment/backend ENABLE_DEMO_ERRORS=true
kubectl -n bookstore rollout status deployment/backend --timeout=180s
python scripts/traffic.py --mode error --error-ratio 0.20 --duration 600
```

Error mode interleaves catalogue GETs and controlled `POST /api/demo/error` requests
at about one request/second; the POST must return **500**, not 404. The script
restricts error mode to loopback hosts. Restart the backend metrics port-forward
after rollout. Allow the scrape/rate window and two-minute pending period before
expecting **Pending → Firing** in **Grafana → Alerting → Alert rules**.

After capturing Firing, stop error traffic, disable the demo route, restart its
port-forward, and continue successful traffic until the alert recovers:

```powershell
kubectl -n bookstore set env deployment/backend ENABLE_DEMO_ERRORS=false
kubectl -n bookstore rollout status deployment/backend --timeout=180s
python scripts/traffic.py --mode normal --duration 180
```

Keep the ConfigMap default false as well. Restore the ConfigMap-backed environment
entry by reapplying `k8s/05-backend.yaml` if desired. Do not disrupt the database or
readiness probes to manufacture errors.

The recorded API observations on **2026-12-18** include `lastEvaluation` values
**Pending 04:56:20Z**, **Firing 04:57:50Z**, and **recovered Normal 05:01:50Z**.
These are sampled evaluation timestamps, not the exact onset of each state.
Browser screenshots use the browser's display timezone and include a separate
capture of the actual rule in Firing.

## Evidence

All 12 screenshots below are from the running local deployment. Expand the
supporting groups for metrics, exact assignment-query outputs and alert details.

### Application and accepted demo order

![Bookstore catalogue at localhost:8080 with Demo order accepted confirmation](docs/evidence/screenshots/01-demo-order.png)

**01.** Populated catalogue and UI acknowledgement. The separate API verification returned HTTP 201.

### Kubernetes application resources

![Ready bookstore Pods, ClusterIP and NodePort Services, and Bound PostgreSQL PVC](docs/evidence/screenshots/09-kubernetes-resources.png)

**09.** All three application Pods are Running/Ready; backend/PostgreSQL are
ClusterIP Services, frontend exposes `30080`, and `postgres-data` is Bound.
The updated screenshot includes each of the three exact verification commands.

### Four-panel Grafana dashboard

![Online Bookstore Monitoring dashboard showing request rate, status counters, backend CPU and readiness](docs/evidence/screenshots/07-grafana-dashboard.png)

**07.** All required panels contain data; CPU is backend-specific and readiness is shown per Pod.

### Actual Grafana rule Firing

![Grafana alert list showing the bookstore managed rule in Firing state with healthy evaluation](docs/evidence/screenshots/12-grafana-alert-firing.png)

**12.** The **rule itself is Firing**, with healthy evaluation and the 30-second
group interval visible—not merely a threshold-expression preview.

<details>
<summary>Metrics, backend target UP, and all three assignment-query outputs (02–06)</summary>

![Backend metrics including Node.js metrics and HTTP request counters by method, route and status](docs/evidence/screenshots/02-backend-metrics.png)

**02.** Direct backend `/metrics`, including `http_requests_total` and process/runtime metrics.

![Prometheus backend ServiceMonitor target UP](docs/evidence/screenshots/04-prometheus-target-up.png)

**04.** `serviceMonitor/bookstore/bookstore-backend/0` is **1/1 UP**, scraping `/metrics`.

![Prometheus graph for the exact five-minute HTTP request-rate query](docs/evidence/screenshots/03-promql-request-rate.png)

**03.** Assignment query 1: nonempty five-minute aggregate request rate.

![Prometheus graph for cumulative HTTP request counts grouped by status code](docs/evidence/screenshots/05-promql-status-counts.png)

**05.** Assignment query 2: cumulative requests grouped by `status_code`.

![Prometheus graph for the exact bookstore namespace container CPU query](docs/evidence/screenshots/06-promql-container-cpu.png)

**06.** Assignment query 3: namespace-wide container CPU usage in cores, not backend-only usage.

</details>

<details>
<summary>Grafana Normal, alert definition, and actual Pending state (08, 10, 11)</summary>

![Grafana alert group with one rule in Normal state](docs/evidence/screenshots/08-grafana-alert-normal.png)

**08.** The provisioned Grafana-managed rule in **Normal** state. API evidence above
separately records recovery after the controlled-error run.

![Grafana provisioned alert query, Boolean traffic guard, reduce and threshold expressions](docs/evidence/screenshots/10-grafana-alert-configuration.png)

**10.** Definition showing the >5% error condition, >0.05 requests/second traffic
guard and 30-second evaluation interval. The overall rule is **Pending** in this
capture; the threshold card's “Firing” label alone does **not** prove the rule has fired.

![Grafana alert list showing the managed bookstore rule in Pending state](docs/evidence/screenshots/11-grafana-alert-pending.png)

**11.** Actual rule **Pending** during the configured two-minute wait.

</details>

## Security and local limitations

- This is an unauthenticated **local assessment demo**, not a production bookstore;
  there is no payment processing. Bind host exposure and port-forwards to loopback.
- `k8s/02-secret.yaml` contains demo PostgreSQL credentials. Replace them before
  nonlocal use; base64 encoding in a Kubernetes Secret is **not encryption**.
- Grafana's random password lives in external Secret `bookstore-grafana-admin`,
  not chart values or Git. Never submit kubeconfig, passwords, tokens or private keys.
- Keep `ENABLE_DEMO_ERRORS=false` outside the explicit alert test.
- The frontend toolchain was upgraded to **Vite 6.4.6**; the verified dependency
  audit reported **zero vulnerabilities**. Production serves static files with
  Nginx, not Vite's development server. Continue checking dependency updates.
- Monitoring uses small local resource budgets and **ephemeral storage**:
  Prometheus retains up to 6h/512MB, but restarts can lose history. Provisioned
  dashboards/rules reload; UI-only changes may not survive. PostgreSQL uses a PVC,
  but cluster/PVC deletion is not a safe persistence test or a backup strategy.

## Submission checklist and PR details

The assessment requires submission on **Moodle** of the **fork URL**, a
**mandatory PR URL**, completed source/configuration, screenshots/evidence, and this
README with setup instructions and URLs. **A submission without a valid PR is incomplete.**
The repository specifies a **three-hour assessment duration**, not an explicit
submission deadline; confirm the actual deadline, allowed extensions/upload size,
and archive format on Moodle or with the instructor.

The linked DOCX is **supplementary**. DOCX/PDF acceptance is not explicitly specified
in the assignment and must be confirmed; neither replaces the code, configuration,
dashboard export, README, evidence, or PR.

- [x] Container images published; application, PVC/persistence and API responses verified.
- [x] Backend scrape UP, all three PromQL outputs, four dashboard panels and managed alert verified.
- [x] All 12 proof screenshots embedded in this single README.
- [x] Demo errors disabled after the test; final DOCX/screenshots reviewed for secrets.
- [x] Selectively commit deliverables and **only one Markdown file: `README.md`**;
  exclude local helper/test tools, extra Markdown documents and diagnostic logs.
- [ ] Push to `divyanshityagi16/SSED-ESE-Set-A`; open a PR to `atindeRR/SSED-ESE-Set-A:main`.
- [ ] Record the actual PR URL and submit all required items on Moodle.

Do not blindly stage the entire working directory. Review staged files and diff,
and confirm the screenshot assets and final report accompany their README links.
**PR URL: pending creation.**

<details>
<summary>Suggested PR title and description</summary>

**Title:** `Divyanshi Tyagi (202401100300106): Bookstore Kubernetes deployment and monitoring`

**Student:** Divyanshi Tyagi — **University roll number:** 202401100300106

**Fork:** https://github.com/divyanshityagi16/SSED-ESE-Set-A

**Deployment:** Windows 11 Pro / Docker Desktop WSL2, Kind v0.31.0,
Kubernetes v1.34.3. Application namespace `bookstore`; frontend NodePort `30080`
maps to host `8080`. Monitoring namespace `monitoring`, Helm release
`bookstore-monitoring`, chart 69.8.2.

**Application URL:** http://localhost:8080

**Monitoring URLs:** Grafana http://localhost:3001; Prometheus http://localhost:9090.

These URLs require the local cluster/port-forwards and are not publicly hosted.

**Completed:** optimized frontend/backend Dockerfiles; published `divyanshii02` images;
Kubernetes Deployments/Services, ConfigMap/Secret, PostgreSQL PVC, resource budgets
and health probes; catalogue HTTP 200 and demo order HTTP 201; database persistence;
Prometheus metrics/UP target and all three assignment queries; populated four-panel
Grafana dashboard; managed >5% 5xx alert with traffic guard, 2m pending period,
30s interval, and observed Pending/Firing/recovery.

**Reproduction and evidence:**
[README with screenshots](https://github.com/divyanshityagi16/SSED-ESE-Set-A/blob/submission/202401100300106-bookstore/README.md#evidence),
[dashboard JSON](https://github.com/divyanshityagi16/SSED-ESE-Set-A/blob/submission/202401100300106-bookstore/grafana/bookstore-dashboard.json),
[monitoring configuration](https://github.com/divyanshityagi16/SSED-ESE-Set-A/blob/submission/202401100300106-bookstore/monitoring/values.yaml),
[supplementary DOCX](https://github.com/divyanshityagi16/SSED-ESE-Set-A/blob/submission/202401100300106-bookstore/submission/Divyanshi_Tyagi_202401100300106_Report.docx).

Review the final branch/evidence links and state any outstanding work before posting this draft.

</details>

## Original assessment appendix

<details>
<summary>Original Set A question paper — preserved assessment text</summary>

## Task: Deployment of Fullstack Applications in Kubernetes

| Particular | Details |
|---|---|
| Task | Deployment and Monitoring of an Online Bookstore |
| Duration | 3 Hours |
| Maximum Marks | 100 |
| Questions | 2 (50 marks each) |

## General Instructions

1. Attempt both questions. Both questions are based on the **same Online Bookstore application** supplied in the Set A starter project.
2. Use Minikube, Kind, or any available Kubernetes cluster.
3. Build and push application images to Docker Hub or another accessible container registry.
4. Use standard Kubernetes resources and YAML manifests. Do not use cloud-provider-specific services.
5. Use Ingress where available; otherwise use NodePort or `kubectl port-forward`.
6. Use the supplied React frontend, Node.js/Express backend, and PostgreSQL database as the application baseline.
7. You may modify the supplied source code and configuration to complete the tasks.
8. Submit source code, Dockerfiles, Kubernetes manifests, Prometheus configuration, Grafana dashboard export, screenshots, and a README containing URLs.
9. **Fork the Repository:** Before cloning the starter project, students must fork the official Set A repository into their own GitHub account.

10. **Clone Your Fork:** Clone the forked repository to your local system. Do not directly clone the instructor's original repository.

11. **Work on Your Fork:** Complete all tasks, including Dockerfiles, Kubernetes manifests, Prometheus configuration, Grafana dashboard exports, and documentation, within your forked repository.

12. **Commit and Push:** Commit your changes regularly with meaningful commit messages and push them to your forked GitHub repository.

13. **Create a Pull Request:** Once all tasks are completed, create a Pull Request (PR) from your forked repository to the original instructor repository.

14. **PR Documentation:** Include your name, university roll number, deployment details, application URL, and a summary of completed tasks in the Pull Request description.

15. **Final Submission:** Submit the following on Moodle:
    - GitHub repository URL (forked repository).
    - Pull Request URL.
    - Completed project source code and configuration files.
    - Screenshots and evidence of successful deployment and monitoring.
    - README.md containing setup instructions, application URLs, and verification steps.

**Important:** Submission through a GitHub Pull Request is mandatory. Submissions without a valid Pull Request will be considered incomplete.

---

# Q1. Containerization and Kubernetes Deployment of the Online Bookstore (50 Marks)

## Scenario

A university wants to deploy an Online Bookstore where students can browse books, view book details, and place demo orders.

The supplied starter application contains:

- **Frontend:** React with Vite.
- **Backend:** Node.js/Express REST API.
- **Database:** PostgreSQL.
- **API endpoints:** `/api/books`, `/api/orders`, `/health`, and `/metrics`.

Your task is to containerize the application and deploy it on Kubernetes.

### Part A — Docker Containerization (10 Marks)

1. Review the supplied frontend and backend source code.
2. Create or optimize Dockerfiles for the React frontend and Node.js backend.
3. Use a multi-stage build for the frontend and an appropriately optimized backend image.
4. Build and tag both images.
5. Push both images to Docker Hub or another accessible registry.
6. Ensure the backend receives its PostgreSQL connection string through environment variables.

### Part B — Kubernetes Deployment (30 Marks)

Create and apply Kubernetes manifests to deploy the application.

1. Create a Namespace named `bookstore`.
2. Create Deployments for frontend, backend, and PostgreSQL.
3. Create ClusterIP Services for backend and PostgreSQL.
4. Expose the frontend using Ingress or NodePort.
5. Create a ConfigMap for non-sensitive configuration such as database host, database name, and application port.
6. Create a Secret for PostgreSQL username and password.
7. Create a PVC for PostgreSQL data persistence.
8. Configure CPU and memory requests and limits for frontend and backend.
9. Configure liveness and readiness probes for the backend using `/health`.
10. Configure the application to use Kubernetes Service DNS for backend-to-database communication.
11. Verify that the frontend can retrieve the book catalogue and submit a demo order through the backend.

### Verification

- `kubectl get pods -n bookstore` shows the application Pods Running/Ready.
- `kubectl get svc -n bookstore` shows the expected Services.
- `kubectl get pvc -n bookstore` shows the database PVC Bound, where dynamic provisioning is available.
- The frontend is accessible through the configured URL or port-forward.
- The book catalogue loads and a demo order request returns a successful response.

### Q1 Deliverables

- Frontend and backend Dockerfiles.
- Docker image names and registry links.
- Namespace, Deployment, Service, ConfigMap, Secret, PVC, and Ingress/NodePort manifests.
- Screenshots or command output showing successful deployment.
- Application URL and test evidence for listing books and placing a demo order.

### Q1 Marking Scheme

| Component | Marks |
|---|---:|
| Frontend and backend Dockerfiles/builds | 6 |
| Image tagging and registry push | 4 |
| Namespace, Deployments and Services | 10 |
| ConfigMap and Secret | 4 |
| PostgreSQL PVC and persistence configuration | 4 |
| Ingress/NodePort and application connectivity | 4 |
| Resource requests/limits and health probes | 4 |
| Demonstration and deployment evidence | 4 |
| Documentation and submission quality | 4 |
| **Total** | **50** |

---

# Q2. Monitoring, Dashboarding and Alerting for the Online Bookstore (50 Marks)

## Scenario

The Online Bookstore has been deployed successfully. The university now wants to monitor application traffic, HTTP errors, and backend resource usage so that operational problems can be identified quickly.

Continue working with the **same Online Bookstore deployment from Q1**. Do not create a different application.

### Part A — Application Metrics and Prometheus (20 Marks)

1. Verify that the backend exposes Prometheus-compatible metrics at `/metrics`.
2. If required, instrument the backend using a Prometheus client library.
3. Ensure that the metrics include HTTP request counts and process/container metrics where available.
4. Configure Prometheus to scrape the backend Service in the `bookstore` Namespace.
5. Verify that the backend scrape target is `UP`.
6. Execute and explain these PromQL queries. Adjust label names only when your instrumentation uses different names.

**Query 1 — HTTP request rate**
```promql
sum(rate(http_requests_total[5m]))
```

**Query 2 — HTTP requests grouped by status code**
```promql
sum by (status_code) (http_requests_total)
```

**Query 3 — CPU usage for containers in the bookstore namespace**
```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

### Part B — Grafana Dashboard (15 Marks)

Connect Grafana to Prometheus and create a dashboard named **Online Bookstore Monitoring**.

Include the following panels:

1. HTTP request rate over time.
2. HTTP requests grouped by status code.
3. Backend CPU usage.
4. Backend Pod availability or readiness, if kube-state-metrics is available.

For each panel, provide a meaningful title, correct query, and suitable visualization.

### Part C — Alerting (10 Marks)

Create one Grafana alert rule:

- Alert condition: HTTP 5xx error rate exceeds 5% for 2 consecutive minutes.
- Use a minimum-traffic condition or explain how you avoid false alerts when no requests are being served.
- Configure an alert evaluation interval and a meaningful rule name.
- Demonstrate the alert rule using a controlled test condition or simulated metric if necessary. External email delivery is not required.

An example error-rate expression, if the relevant metric labels are available:

```promql
(
  sum(rate(http_requests_total{status_code=~"5.."}[5m]))
  /
  clamp_min(sum(rate(http_requests_total[5m])), 0.001)
) * 100
```

### Part D — Verification and Documentation (5 Marks)

1. Demonstrate the Prometheus target status.
2. Demonstrate all dashboard panels with collected data.
3. Show the configured alert rule and its evaluation status.
4. Submit the Prometheus configuration, Grafana dashboard JSON export, screenshots, and PromQL queries.

### Q2 Deliverables

- Backend metrics endpoint evidence.
- Prometheus scrape configuration.
- Three PromQL queries and their output screenshots.
- Grafana dashboard JSON export.
- Dashboard screenshots showing the required panels.
- Alert rule configuration and screenshot.
- Short README explaining how to reproduce the monitoring setup.

**Expected Outcome:** The deployed Online Bookstore is monitored through Prometheus, visualized in Grafana, and protected by an alert rule for elevated HTTP 5xx errors.

### Q2 Marking Scheme

| Component | Marks |
|---|---:|
| Backend metrics endpoint and instrumentation | 6 |
| Prometheus scrape configuration and target verification | 6 |
| Three PromQL queries and interpretation | 8 |
| Grafana data source and dashboard panels | 15 |
| Alert rule configuration and demonstration | 10 |
| Documentation and evidence | 5 |
| **Total** | **50** |

---

Best of Luck

</details>
