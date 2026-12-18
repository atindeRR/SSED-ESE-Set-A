# Online Bookstore — SSED ESE Set A

| Student | University roll number | Course |
| --- | --- | --- |
| Mohammad Fahim | 2400291520153 | AI316B |

## Deployment

The starter React app runs in Nginx, which sends catalogue and order requests to Express. PostgreSQL stores the catalogue on a 1 GiB volume. The bookstore uses its own `bookstore` namespace on a local Kind v1.32.2 cluster. The frontend Service uses NodePort 30080. Express and PostgreSQL use ClusterIP Services and connect through Kubernetes service DNS.

In the separate `monitoring` namespace, Prometheus scrapes the API, kubelet cAdvisor and kube-state-metrics. Grafana shows request rate, HTTP status totals, backend CPU in cores, and ready backend pods. It evaluates the percentage of API responses with HTTP 5xx every 30 seconds. The rule requires over 5% for two minutes with at least 20 estimated requests in the five-minute window.

## Verification

| Check | Result | Evidence |
| --- | --- | --- |
| Frontend multi-stage build and backend production image | PASS | [Build output](screenshots/01-builds.png) |
| Both Docker Hub tags published, publicly listed and pulled | PASS | [Registry results](screenshots/02-registry.png) |
| Application pods, Services, ConfigMap, Secret and probes | PASS | [Pods](screenshots/03-pods.png), [Services](screenshots/04-services.png) |
| PostgreSQL claim and data after a restart | PASS | [Bound PVC and retained book ID 3](screenshots/05-pvc.png) |
| Frontend, catalogue and HTTP 201 order | PASS | [Frontend](screenshots/06-frontend.png), [catalogue](screenshots/07-catalogue.png), [order](screenshots/08-order.png) |
| Backend health, request counts and process metrics | PASS | [Metrics](screenshots/09-metrics.png) |
| Backend, cAdvisor and kube-state-metrics scrape targets | PASS | [Prometheus targets](screenshots/10-targets.png) |
| Required HTTP rate, status counts and namespace CPU queries | PASS | [Rate](screenshots/11-request-rate.png), [status](screenshots/12-http-status.png), [CPU](screenshots/13-container-cpu.png) |
| Grafana dashboard with four populated panels | PASS | [Dashboard](screenshots/14-dashboard.png) |
| Grafana 5xx alert evaluation and controlled demo | PASS | [Firing rule](screenshots/15-alert.png), [evaluation states](screenshots/15-alert.txt) |
| React production build, Compose configuration, Kubernetes schemas and PowerShell syntax | PASS | [Setup and commands](../README.md) |

One live Prometheus verification showed about 0.045 API requests/s, 26 HTTP 200s, one HTTP 201, and 0.0032 CPU cores across the bookstore containers. These values change as new traffic arrives. Grafana showed one ready backend pod during dashboard capture.

During the controlled HTTP 503 demo, the alert entered Pending at 04:43:10 UTC and Firing at 04:45:10 UTC. Grafana reported healthy evaluations and about 98% HTTP 5xx at capture time.

After the demo, the backend returned HTTP 404 on the demo route. The next demo order returned HTTP 201. The catalogue was restored to the two starter books after removing the persistence test record.

Kind hit Docker Hub's anonymous pull rate limit when fetching PostgreSQL. I loaded the Linux amd64 dependency images from Docker Desktop into the Kind node and verified the rollout. The running setup keeps Prometheus history in the monitoring pod, while PostgreSQL persists across pod replacement.

## URLs

- [GitHub fork](https://github.com/Mohammad-Fahim05/SSED-ESE-Set-A)
- [Instructor draft pull request #21](https://github.com/atindeRR/SSED-ESE-Set-A/pull/21)
- [Docker Hub backend](https://hub.docker.com/r/fahim05/bookstore-backend/tags) and [Docker Hub frontend](https://hub.docker.com/r/fahim05/bookstore-frontend/tags), both tagged `1.0`
- [Bookstore](http://localhost:8180), [Prometheus](http://localhost:9090), and [Grafana dashboard](http://localhost:3300/d/online-bookstore) on the local machine

## Moodle submission

Submit the fork URL, the instructor PR URL, the source and configuration files, the [project README](../README.md), this report, and the [screenshots and command evidence](screenshots/README.md). The configuration includes the [Grafana dashboard export](../grafana/online-bookstore.json), [alert provisioning](../grafana/alerting.yaml), and [Prometheus configuration](../prometheus/prometheus.yml).
