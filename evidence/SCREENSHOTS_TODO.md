# Screenshots Checklist (`SCREENSHOTS_TODO.md`)

Headless Playwright screenshots have already been captured in `evidence/screenshots/`:
- [01-bookstore-ui-catalogue.png](screenshots/01-bookstore-ui-catalogue.png)
- [02-bookstore-ui-order-success.png](screenshots/02-bookstore-ui-order-success.png)
- [03-prometheus-targets.png](screenshots/03-prometheus-targets.png)
- [04-promql-query1.png](screenshots/04-promql-query1.png)
- [05-promql-query2.png](screenshots/05-promql-query2.png)
- [06-promql-query3.png](screenshots/06-promql-query3.png)
- [07-grafana-dashboard.png](screenshots/07-grafana-dashboard.png)
- [08-grafana-alert-rule.png](screenshots/08-grafana-alert-rule.png)

If you also need a live terminal screenshot or a live **Firing** screenshot in the Grafana UI for your Moodle PDF/report, follow the steps below.

---

## Q1 — Containerization & Kubernetes Deployment

1. **Docker Hub Images**
   - URL: `https://hub.docker.com/r/amrendra21/bookstore-backend` and `https://hub.docker.com/r/amrendra21/bookstore-frontend`
   - Capture: Tags `v1` and `v2` (backend) and `v1` (frontend) on Docker Hub.

2. **Kubernetes Resources (`kubectl get pods,svc,pvc,ingress -n bookstore`)**
   - Command:
     ```bash
     kubectl get pods,svc,pvc,ingress,hpa -n bookstore
     ```
   - Capture: Terminal showing `postgres`, `backend`, and `frontend` Pods `1/1 Running`, `postgres-pvc` `Bound`, Services, and `bookstore-ingress`.

3. **Online Bookstore UI — Book Catalogue & Order Success** *(already captured in `01` & `02`)*
   - Command: `kubectl port-forward -n bookstore svc/frontend 8080:80`
   - URL: `http://localhost:8080/`

---

## Q2 — Prometheus, Grafana Dashboard & Alerting

4. **Prometheus Targets Page (`UP`)** *(already captured in `03`)*
   - Command: `kubectl port-forward -n monitoring svc/monitoring-kube-prometheus-prometheus 9090:9090`
   - URL: `http://localhost:9090/targets`

5. **PromQL Query Results (1, 2, 3)** *(already captured in `04`, `05`, `06`)*
   - URL: `http://localhost:9090/graph`
   - Queries:
     - `sum(rate(http_requests_total[5m]))`
     - `sum by (status_code) (http_requests_total)`
     - `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`

6. **Grafana Dashboard (`Online Bookstore Monitoring`)** *(already captured in `07`)*
   - Command:
     ```bash
     kubectl port-forward -n monitoring svc/monitoring-grafana 3001:80
     kubectl get secret -n monitoring monitoring-grafana -o jsonpath="{.data.admin-password}" | base64 -d ; echo
     ```
   - URL: `http://localhost:3001/d/online-bookstore-monitoring/online-bookstore-monitoring`

7. **Grafana Alert Rule (`Bookstore High 5xx Error Rate`) — Live Firing State Screenshot**
   - Rule view (already captured in Normal/resolved state in `08`): `http://localhost:3001/alerting/grafana/fg7m4bbuqdibkc/view`
   - To capture a UI screenshot while the rule badge shows **Firing**:
     ```bash
     kubectl port-forward -n bookstore svc/frontend 18080:80 &
     ./scripts/generate-traffic.sh http://127.0.0.1:18080 180 error-burst
     ```
     Wait ~2.5 minutes, refresh `http://localhost:3001/alerting/list`, and take a screenshot showing the red **Firing** badge (API JSON evidence is already saved in `evidence/q2/alert-state-firing.json`).
