# Bookstore Monitoring — Prometheus and Grafana

## 1. Architecture
- Backend: Node.js + Express
- Metrics library: prom-client
- Metrics endpoint: /metrics
- Monitoring: Prometheus
- Visualization: Grafana
- Deployment: Kubernetes (Minikube)

## 2. Start monitoring

Keep the Kubernetes backend port-forward running:

kubectl port-forward -n bookstore svc/backend 3000:3000

Start Prometheus and Grafana:

docker compose -f docker-compose.monitoring.yml up -d

URLs:
- Prometheus: http://localhost:9090
- Prometheus Targets: http://localhost:9090/targets
- Grafana: http://localhost:3001

Grafana default login: admin / admin

## 3. Prometheus scrape configuration

Configuration file: prometheus/prometheus.yml

Backend scrape target: host.docker.internal:3000
Metrics path: /metrics
Scrape interval: 15 seconds.

## 4. PromQL queries

### Query 1: Total HTTP request rate
sum(rate(http_requests_total[5m]))

Interpretation: Average HTTP requests per second over five minutes.

### Query 2: HTTP 5xx error rate
sum(rate(http_requests_total{status_code=~"5.."}[5m]))

Interpretation: HTTP 5xx server errors per second.

### Query 3: HTTP 5xx error percentage
100 * sum(rate(http_requests_total{status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)

Interpretation: Percentage of HTTP requests resulting in 5xx errors.

## 5. Grafana dashboard

Dashboard: Bookstore Monitoring Dashboard

Panels:
1. Total HTTP Request Rate
2. HTTP 5xx Error Rate
3. HTTP 5xx Error Percentage
4. Backend Availability

Dashboard JSON:
monitoring/grafana/dashboards/bookstore-dashboard.json

## 6. Alert configuration

Alert: BookstoreHighHTTP5xxErrorRate
Condition: HTTP 5xx error percentage > 5%
Duration: 2 minutes
Evaluation interval: 15 seconds
Minimum traffic: 0.1 requests/second
Severity: critical

Alert rule file: monitoring/alerts.yml

## 7. Controlled alert test

1. Temporarily scale the database deployment to zero.
2. Send requests to /api/books.
3. Verify HTTP 500 responses.
4. Open Prometheus Alerts.
5. Verify the alert transitions from PENDING to FIRING.
6. Restore the database deployment.
7. Verify backend health and API responses.

Observed test: 204 HTTP 500 responses.
Recovery: Database and application returned to healthy state.

## 8. Useful verification commands

kubectl get pods -n bookstore
kubectl get services -n bookstore
curl http://localhost:3000/health
curl http://localhost:3000/metrics

docker ps
