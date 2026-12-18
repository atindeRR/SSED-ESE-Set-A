# SSED (AI316B) — End Semester Examination
## Set A: Deployment and Monitoring of an Online Bookstore

| Particular | Details |
|---|---|
| Student Name | Honey Priya |
| University Roll Number | 202401100300127 |
| Subject | SSED (AI316B) |
| Date | 18 December 2026 |
| Repository | https://github.com/Honey186/SSED-ESE-Set-A |
| Pull Request URL | https://github.com/atindeRR/SSED-ESE-Set-A/pull/185 |

## 1. Aim and objectives

To build and publish container images for a three-tier Online Bookstore, deploy the application on Kubernetes, verify catalogue retrieval and demo order placement, and monitor request traffic, HTTP status codes, CPU usage and elevated HTTP 5xx error rates.

## 2. Architecture

Browser → Nginx / React frontend → Express backend service → PostgreSQL service and persistent volume.

Prometheus scrapes the Express application's metrics endpoint and the Kubernetes kubelet cAdvisor endpoint. Grafana queries Prometheus and evaluates an HTTP 5xx threshold alert.

## 3. Q1 — Containerization and Kubernetes deployment

### 3.1 Repository setup and Docker images

The starter repository was forked and cloned. The frontend uses a multi-stage Node.js build and an Nginx runtime; the backend runs on Node.js Alpine with its production dependencies. The API's database connection string comes from environment variables.

| Image | Registry tag | Local disk usage at verification |
|---|---|---:|
| Backend | honeypriya186/bookstore-backend:v1 | 271 MB |
| Frontend | honeypriya186/bookstore-frontend:v1 | 93.8 MB |

Both images were pushed to Docker Hub.

![Forked repository](screenshots/01_GitHub_Fork.png)

### 3.2 Kubernetes manifests

The Minikube profile bookstore-lab was initialized using the Docker driver. The deployment defines namespace bookstore, Deployments and Services for all three components, a ConfigMap, Secret, PostgreSQL PVC, resource requests and limits, backend health probes, and a frontend NodePort Service. The backend was restarted once PostgreSQL became ready. All three application pods subsequently reached Running and Ready status.

The catalogue loaded through localhost:8080 and the demo order endpoint returned HTTP 201 in testing.

![Bookstore catalogue](screenshots/07_Bookstore_Catalogue.png)

![Successful demo order](screenshots/08_Demo_Order_Accepted.png)

## 4. Q2 — Monitoring and alerting

### 4.1 Prometheus

A Prometheus ServiceAccount and restricted cluster RBAC permit cAdvisor scraping via the Kubernetes API. Application metrics are scraped every 15 seconds. The application and cAdvisor targets were both verified UP.

![Prometheus targets](screenshots/09_Prometheus_Targets.png)

### 4.2 Query 1: HTTP request rate

```promql
sum(rate(http_requests_total[5m]))
```

This captures the average request rate per second over a five-minute window.

![HTTP request rate](screenshots/10_HTTP_Request_Rate.png)

### 4.3 Query 2: Requests by HTTP status code

```promql
sum by (status_code) (http_requests_total)
```

At the recorded observation, there were 233 HTTP 200 responses and 3 HTTP 201 responses, totalling 236 successful requests.

![HTTP status codes](screenshots/11_HTTP_Status_Codes.png)

### 4.4 Query 3: Container CPU usage

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore",container!="",container!="POD"}[5m]))
```

The query reports the combined CPU usage rate in cores for application and monitoring containers in the bookstore namespace.

![Container CPU usage](screenshots/12_Container_CPU_Usage.png)

### 4.5 Grafana dashboard

The **Online Bookstore Monitoring** dashboard uses four panels: request rate, request count by status, backend CPU and backend scrape availability. The observed dashboard recorded 458 HTTP 200 and 3 HTTP 201 responses. Backend scrape availability was 1 (UP). Scrape availability is used as a proxy because kube-state-metrics is not installed.

![Grafana dashboard](screenshots/14_Grafana_Dashboard.png)

### 4.6 Grafana alert rule and controlled test

The rule **Bookstore High HTTP 5xx Error Rate** uses a 5% threshold, a one-minute evaluation interval, a two-minute pending period, and minimum traffic of 0.05 requests/second. The query uses clamp_min and a zero fallback to avoid division by zero and misleading alerts at low traffic.

![Alert configuration](screenshots/15_Alert_Rule_Configuration.png)

A controlled invalid-price POST request to the local API generated HTTP 500 responses without inserting invalid books. The alert progressed from Normal to Pending with an observed error rate of 29.91%, exceeding the 5% threshold.

![Controlled error test](screenshots/16_Controlled_Error_Test.png)
![Alert pending](screenshots/17_Alert_Pending.png)

The alert subsequently reached its Firing state, with a recorded error rate of approximately 43.78%.

![Final alert firing](screenshots/18_Alert_Firing.png)

## 5. Access and verification

- Application: http://localhost:8080
- Backend API / metrics: http://localhost:3003/metrics
- Prometheus: http://localhost:9091/targets
- Grafana dashboard: http://localhost:3002/d/bookstore-monitoring/online-bookstore-monitoring
- Repository: https://github.com/Honey186/SSED-ESE-Set-A

Consult README.md for setup and port-forward commands. These localhost URLs require the cluster and port-forward processes to be active.

## 6. Conclusion

The Online Bookstore was containerized, deployed and monitored in a local Kubernetes cluster. The monitoring stack captured application and container metrics, and the threshold-based Grafana alert responded to a controlled test. The project demonstrates an end-to-end DevOps workflow for deployment and observability.

## 7. Pull request

[Pull request #185](https://github.com/atindeRR/SSED-ESE-Set-A/pull/185) was opened from the student fork to the instructor repository.

![Open pull request](screenshots/19_Pull_Request_Open.png)
