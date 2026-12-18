# Q2 Complete Verification Report (Monitoring, Dashboarding & Alerting)

- **Student:** Shreya Mittal (Roll Number: 240)
- **Cluster:** Minikube `v1.39.0` (Kubernetes `v1.37.0`)
- **Namespaces:** `bookstore` (application), `monitoring` (`prometheus` + `grafana`)
- **Verification Date:** 2026-12-18

---

## Requirement-by-Requirement Verification Matrix

### 1. Application Metrics (`backend/src/metrics.js`, `backend/src/server.js`)

| Requirement | Verification Evidence | Status |
|---|---|---|
| `/metrics` responds | `GET /metrics` -> `HTTP/1.1 200 OK`, `Content-Type: text/plain; version=0.0.4; charset=utf-8` | **PASS** |
| HTTP request metric exists | `http_requests_total` Counter exported | **PASS** |
| Status code labels exist | `status_code` labels observed for `200`, `400`, `404`, `500` | **PASS** |
| Process metrics exist | `process_cpu_seconds_total`, `process_resident_memory_bytes`, `nodejs_version_info`, `bookstore_app_info`, `http_request_duration_seconds` exported | **PASS** |
| Metrics change with traffic | Single `GET /api/books` incremented `http_requests_total{method="GET",route="/api/books",status_code="200"}` from `2053` to `2054` | **PASS** |

### 2. Prometheus (`monitoring/prometheus/`)

| Requirement | Verification Evidence | Status |
|---|---|---|
| Prometheus is Running | `pod/prometheus-7487ddf87f-lngr8` `1/1 Running` (`0` restarts); `service/prometheus` `NodePort 9090:30090` | **PASS** |
| Configuration is valid | `promtool check config /etc/prometheus/prometheus.yml` -> `SUCCESS: /etc/prometheus/prometheus.yml is valid prometheus config file syntax` | **PASS** |
| Backend target is UP | `bookstore-backend` (`http://backend.bookstore.svc.cluster.local:3000/metrics`) `health=up`, `err=none` (alongside `kubernetes-cadvisor` `up` and `prometheus` `up`) | **PASS** |
| Query 1 (`sum(rate(http_requests_total[5m]))`) | `status=success`, value = `6.392805579698174` req/s | **PASS** |
| Query 2 (`sum by (status_code) (http_requests_total)`) | `status=success`, values = `200: 2575`, `404: 5`, `400: 4`, `500: 110` | **PASS** |
| Query 3 (`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`) | `status=success`, value = `0.05168686463151551` CPU cores (`~51.7m`) via kubelet cAdvisor | **PASS** |

### 3. Grafana (`monitoring/grafana/`)

| Requirement | Verification Evidence | Status |
|---|---|---|
| Grafana is Running | `pod/grafana-7df967789b-99vh5` `1/1 Running` (`0` restarts); `/api/health` -> `database: ok`, `version: 11.5.2`; `service/grafana` `NodePort 3000:30300` | **PASS** |
| Data source is connected | `/api/datasources/uid/prometheus/health` -> `status: OK` (`Successfully queried the Prometheus API.`) | **PASS** |
| Dashboard exists | `Online Bookstore Monitoring` (`uid: online-bookstore-monitoring`) provisioned and accessible | **PASS** |
| All 4 panels exist | Panel 1: HTTP Request Rate; Panel 2: HTTP Requests by Status Code; Panel 3: Backend CPU Usage; Panel 4: Backend Pod Availability / Readiness | **PASS** |
| Panel queries return live data | `/api/ds/query` returned `P1=6.3928`, `P2={200:2575,404:5,400:4,500:110}`, `P3=0.03330`, `P4=1` | **PASS** |
| Dashboard export exists | `monitoring/grafana/dashboards/online-bookstore-monitoring.json` exists and passes JSON validation (`4` panels) | **PASS** |

### 4. Alerting (`monitoring/grafana/alerting-configmap.yaml`)

| Requirement | Verification Evidence | Status |
|---|---|---|
| Rule exists | `Online Bookstore - High HTTP 5xx Error Rate` (`uid: online-bookstore-high-5xx-rate`) | **PASS** |
| Threshold is correct | `$A > 5` (`> 5%` 5xx error rate over `[5m]`) | **PASS** |
| Pending duration is 2 minutes | `for: 2m`, `eval_interval=30s` | **PASS** |
| No-traffic & error behavior configured | `or vector(0)` on numerator + `$B > 0.05` min-traffic guard + `noDataState: OK` + `execErrState: Error` | **PASS** |
| Controlled alert test & recovery work | Phase 10 live trace (`evidence/alerting-verification.md`): `inactive (0.0%)` -> `pending (33.33%)` -> `firing (47.37% after 2m)` -> `inactive (2.11%)`; current live state `inactive` (`health=ok`) | **PASS** |

---

## Q2 50-Mark Audit (Current Evidence-Backed Score)

| Requirement | Max Marks | Verified Status | Marks Supported by Current Evidence | Notes |
|---|---:|---|---:|---|
| Backend metrics endpoint and instrumentation | 6 | PASS | 6 | `http_requests_total`, `http_request_duration_seconds`, `process_*`, `nodejs_*`, `bookstore_app_info` |
| Prometheus scrape configuration and target verification | 6 | PASS | 6 | Valid config, `bookstore-backend`, `kubernetes-cadvisor`, `prometheus` targets all `UP` |
| Three PromQL queries and interpretation | 8 | PASS | 8 | All 3 exact assignment PromQL queries live-verified & documented in `monitoring/prometheus/promql-queries.md` |
| Grafana data source and dashboard panels | 15 | PASS | 15 | Connected Prometheus datasource, 4 live panels, exportable dashboard JSON |
| Alert rule configuration and demonstration | 10 | PASS | 10 | 2m pending `> 5%` rule + min-traffic guard; full Normal -> Pending -> Firing -> Normal verified |
| Documentation and evidence | 5 | PARTIAL | 4 | PromQL docs, JSON export, live outputs, alerting trace, Prometheus screenshots & `README.md` complete; authenticated Grafana UI screenshots noted as optional manual browser captures |
| **Total (Currently Verified)** | **50** | — | **49 / 50** | Remaining 1 mark: optional authenticated Grafana dashboard/alerting UI screenshots |
