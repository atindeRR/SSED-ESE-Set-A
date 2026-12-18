# Required queries
Run in Prometheus UI at http://127.0.0.1:9090 (port-forward first).
Wait for at least two scrapes and generate traffic; allow five minutes for a full window.
Query 1 (requests per second):
```promql
sum(rate(http_requests_total[5m]))
```
Query 2 (cumulative count by status code since process starts; counters reset on restart):
```promql
sum by (status_code) (http_requests_total)
```
Query 3 (CPU cores used by **all** containers in bookstore, including monitoring):
```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```
Grafana backend-only CPU uses the same cAdvisor metric with container="backend" and pod=~"backend-.*". One core equals one CPU-second per second; 0.1 means roughly 100 millicores.
Ready pods:
```promql
sum(kube_pod_status_ready{namespace="bookstore",pod=~"backend-.*",condition="true"}) or vector(0)
```
Target checks:
```promql
up{job="bookstore-backend"}
up{job="kubelet-cadvisor"}
up{job="kube-state-metrics"}
```
Use individual queries, not all pasted together. The first target uses Service endpoint discovery (each ready backend Pod is scraped directly). Kubernetes kubelet exposes cAdvisor data and kube-state-metrics exposes pod readiness. CPU data is not provided by the Node process metrics endpoint. If the cluster restricts kubelet proxy access, ask its administrator or use a local Minikube cluster; do not invent CPU data.
