# Q2: Bookstore Monitoring

**Student:** Anshul Anand  
**Branch:** CSE AI  
**Section:** A  
**Roll No.:** 202401100300056  
**Institute:** KIET Group of Institutions

## Overview

Prometheus scrapes the bookstore backend metrics endpoint at
`backend.bookstore.svc.cluster.local:3000/metrics`.

Grafana is provisioned with Prometheus as its data source. The **Online Bookstore
Monitoring** dashboard displays HTTP request rate, requests by status code,
backend CPU usage, and backend availability.

The `BookstoreHigh5xxErrorRate` alert checks whether HTTP 5xx responses exceed
5% for 2 minutes, when traffic is above 0.01 requests per second. The rule is
evaluated every minute.

## PromQL queries

### HTTP request rate

```promql
sum(rate(http_requests_total[5m]))
```

### HTTP requests by status code

```promql
sum by (status_code) (http_requests_total)
```

### Backend process CPU usage

```promql
rate(process_cpu_seconds_total[5m])
```

## Deploy monitoring

Run these commands from the repository root:

```bash
minikube image load prom/prometheus:v2.54.1
minikube image load grafana/grafana:11.2.0
kubectl apply -f monitoring/prometheus.yaml
kubectl apply -f monitoring/grafana.yaml
kubectl rollout status deployment/prometheus -n monitoring --timeout=180s
kubectl rollout status deployment/grafana -n monitoring --timeout=180s
```

## Access the services

Run each port-forward command in a separate Git Bash terminal and leave it
running.

### Prometheus

```bash
kubectl port-forward -n monitoring svc/prometheus 19090:9090
```

Open: <http://127.0.0.1:19090>

### Grafana

```bash
kubectl port-forward -n monitoring svc/grafana 13000:3000
```

Open: <http://127.0.0.1:13000>

## Exported configuration

- Grafana dashboard: `monitoring/dashboard.json`
- Grafana alert rule: `monitoring/alert-rules.yaml`
- Prometheus and Grafana Kubernetes manifests: `monitoring/prometheus.yaml` and `monitoring/grafana.yaml`