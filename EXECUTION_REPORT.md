# Execution Report

## Student details

- Name: Ankit Kumar Gupta
- Branch: CSE (AI)
- Section: A
- Set: A
- Roll number: 202401100300048
- Date: 18 December 2026

## Environment baseline

- Host: Windows
- Node.js: 24.13.0
- Docker client: 29.9.3
- Initial Docker engine status: stopped
- Initial Kubernetes context: not configured
- Kind: 0.33.0
- Kubernetes server: 1.37.0

## Completed static checks

- Docker Compose configuration parses successfully.
- Frontend production build succeeds.
- Frontend dependency audit: zero known vulnerabilities after upgrading Vite.
- Backend dependency audit during installation: zero known vulnerabilities.
- All required manifests, dashboard JSON and alert provisioning are present.

## Live execution

- Both application images built successfully with the required student-specific tags.
- PostgreSQL, backend and frontend became healthy.
- `GET /api/books` returned the catalogue; `POST /api/orders` returned HTTP 201 with an order ID.
- `/metrics` exposed request and process metrics; the controlled endpoint returned HTTP 500.
- A student-specific book remained present after restarting the PostgreSQL container, verifying named-volume persistence.
- Prometheus target `http://backend:3000/metrics` was `UP` with no scrape error.
- Request-rate, status-code and backend CPU PromQL queries returned live values.
- Grafana 11.5.2 reported healthy. Its datasource, **Online Bookstore Monitoring** dashboard and 5%/2-minute alert rule were confirmed through the Grafana API.
- The controlled test sent 260/260 successful HTTP 500 responses. Prometheus changed the alert to `firing`; Grafana reported its alert instance `active` with 84.42% 5xx and 1.08 requests/second.
- Browser evidence: `artifacts/evidence/03-book-catalogue.png`.
- Monitoring evidence: `artifacts/evidence/09-prometheus-target.png` and `artifacts/evidence/15-alert-firing.png`.
- Full command-result summary: `artifacts/execution/live-verification.txt`.

Docker Desktop's built-in Kubernetes capability was disabled, so the permitted Kind alternative was used successfully.

## Kubernetes execution results

- A local Kind cluster named `bookstore-assessment` was created successfully.
- Namespace `bookstore` contains two backend Pods, two frontend Pods, PostgreSQL, Prometheus and Grafana; all seven Pods were Running/Ready with zero restarts in the final audit.
- PostgreSQL PVC `postgres-data` is Bound to a 1 Gi `standard` volume.
- Both application Deployments use public Docker Hub images under `ankit5661`.
- The catalogue and demo order APIs passed through the Kubernetes frontend Service.
- A persistence record remained after two PostgreSQL Pod replacements.
- Runtime PostgreSQL and Grafana passwords were generated randomly and stored only in Kubernetes Secrets. Secret values were never committed or included in evidence.
- Prometheus reported both backend targets and the Kubernetes cAdvisor target UP.
- Required PromQL results: request rate `0.4016 req/s`, status count `200=233`, namespace container CPU `0.01830 cores`, backend CPU `0.00370 cores`.
- The clean alert test produced 260/260 controlled HTTP 500 responses. Prometheus reported FIRING at 52.44%; Grafana reported active at 55.91% with 1.61 requests/second.
- The **Online Bookstore Monitoring** dashboard was verified with four populated panels.

Evidence is stored in `artifacts/evidence/16-k8s-book-catalogue.png` through `22-k8s-promql-container-cpu.png` and `artifacts/execution/kubernetes-verification.txt`.

## Registry and source control

- Backend image: `ankit5661/bookstore-backend:1.0.0`, digest `sha256:bcef87e389ba3f2793ce9910346b872470fee18dee365959700d618d220b0581`.
- Frontend image: `ankit5661/bookstore-frontend:1.0.0`, digest `sha256:9dee9f90d58f84f487d36fddc763c215caf69a118608128ef8fd0dbc45856801`.
- Fork: `https://github.com/ankitgupta56/SSED-ESE-Set-A`.
- Pull Request: `https://github.com/atindeRR/SSED-ESE-Set-A/pull/126` (OPEN).
- Academic PDF report: `SSED-ESE-Set-A-202401100300048-Report.pdf`.

## PromQL interpretation

1. `sum(rate(http_requests_total[5m]))` gives the average total backend request rate per second over five minutes.
2. `sum by (status_code) (http_requests_total)` gives cumulative request counts grouped by HTTP response code.
3. The required container CPU query gives total CPU cores consumed by non-infrastructure containers in the `bookstore` namespace over five minutes.
