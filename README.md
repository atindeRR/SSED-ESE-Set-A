# Online Bookstore · Kubernetes deployment and monitoring

SSED (AI316B), ESE Set A. Both questions use the supplied React/Vite frontend, Express API and PostgreSQL database in the Kubernetes namespace `bookstore`. In the verified Kind deployment all five workloads reached Ready, the catalogue returned HTTP 200 through the frontend NodePort, and a browser order returned HTTP 201. Prometheus scraped the API and kubelet. Grafana evaluated the API error-rate rule against that traffic. [Assignment](ASSIGNMENT.md) · [Cluster output](evidence/kubernetes.txt) · [Evidence directory](evidence/)

## Reproduce the deployment

Use Docker, Kind, kubectl, Bash and OpenSSL on Linux with a default StorageClass. The reproduction below creates a single-node Kind cluster. The recorded run used an existing Kind node named `taskflow-submission-control-plane`. Use the kubectl context for the intended lab cluster.

```bash
git clone https://github.com/avinash9-7/SSED-ESE-Set-A.git
cd SSED-ESE-Set-A
# Use the checkout containing this submission.
kind create cluster --name bookstore
export BOOKSTORE_KIND_NODE=bookstore-control-plane
kubectl config current-context
./scripts/kind-images.sh
./scripts/deploy.sh
kubectl -n bookstore get deploy,pods,svc,pvc -o wide
```

The image script builds and pushes the two tagged images into a loopback registry and pulls those tags into Kind. The deployment script creates random hex passwords once, applies the YAML, provisions Grafana and waits for rollouts. It mounts the Kind kubelet's public certificate chain and verifies its DNS name for HTTPS scraping. On a different cluster, use registry references that its nodes can pull and configure trust for its kubelet serving certificates. [Image setup](scripts/kind-images.sh) · [Deployment](scripts/deploy.sh) · [Effective scrape configuration](evidence/prometheus-effective.yml)

| Image verified | Registry tag listing on the lab host | Push evidence |
|---|---|---|
| `localhost:5051/bookstore-frontend:1.0.0` | [Frontend tags](http://127.0.0.1:5051/v2/bookstore-frontend/tags/list) | [Registry digest](evidence/push-frontend.txt) |
| `localhost:5051/bookstore-backend:1.0.0` | [Backend tags](http://127.0.0.1:5051/v2/bookstore-backend/tags/list) | [Registry digest](evidence/push-backend.txt) |

These registry URLs work on the machine running the registry. For remote evaluator access, the fork includes a manual **Publish bookstore images** workflow. After uploading the submission, run it in GitHub Actions with package write access, make the resulting packages accessible to the evaluator, and record their verified package URLs. Public image publication is pending. [Publication workflow](.github/workflows/images.yml)

### Access the running services

Run each forward in its own terminal using the same kubectl context. The frontend also returned HTTP 200 at `http://172.20.0.2:31473/api/books` on the test host. Node IP and assigned NodePort vary by cluster. [NodePort verification](evidence/nodeport.txt)

```bash
kubectl -n bookstore port-forward svc/frontend 18080:80
kubectl -n bookstore port-forward svc/prometheus 19090:9090
kubectl -n bookstore port-forward svc/grafana 13000:3000
```

Open the [bookstore](http://127.0.0.1:18080), [Prometheus targets](http://127.0.0.1:19090/targets) or [Grafana dashboard](http://127.0.0.1:13000/d/online-bookstore/online-bookstore-monitoring). Grafana uses the login `admin`. Retrieve its generated password privately on your cluster with `kubectl -n bookstore get secret grafana-admin -o jsonpath='{.data.password}' | base64 -d`.

## Q1 · Containerization, connectivity and persistence

The [frontend Dockerfile](frontend/Dockerfile) builds the Vite bundle in Node and copies the static output into Nginx. Nginx forwards same-origin API requests to `backend:3000`. The [backend Dockerfile](backend/Dockerfile) installs production dependencies from its lockfile, copies the API source and runs as the Node user. [Frontend build](evidence/build-frontend.txt) · [Backend build](evidence/build-backend.txt)

| Requirement | Implementation and observed result |
|---|---|
| Namespace, workloads and networking | Frontend NodePort, internal backend and PostgreSQL ClusterIP Services, one Deployment per component. Database traffic uses Service DNS `postgres`. [Manifests](k8s/) · [Running resources](evidence/kubernetes.txt) |
| Configuration and credentials | The ConfigMap supplies DB host, DB name and application port. Kubernetes injects the generated Secret and expands the backend's `DATABASE_URL`. [ConfigMap](k8s/01-configmap.yaml) · [Secret manifest example](k8s/secret-template.yaml.example) · [Deployed Secret key names](evidence/secret-metadata.txt) |
| Requests, limits and probes | Frontend requests 25m CPU and 32 MiB, with limits of 200m and 96 MiB. Backend requests 25m and 32 MiB, with limits of 500m and 192 MiB. Backend readiness and liveness both use HTTP `/health`. [Frontend](k8s/06-frontend.yaml) · [Backend](k8s/05-backend.yaml) |
| Catalogue and demo order | The browser listed the seeded books. Clicking **Place demo order** for book 1 returned HTTP 201 and order ID `ORD-1797567990618`. [Catalogue screenshot](evidence/catalogue.png) · [Confirmation screenshot](evidence/demo-order.png) · [Request and response](evidence/order.json) |
| Persistent PostgreSQL storage | The 1 GiB ReadWriteOnce PVC was Bound. An added book, ID 3, retained its price and creation timestamp after PostgreSQL rolled to a new Pod UID. The API temporarily returned 502 during recovery. [Before](evidence/persistence-before.json) · [Pod UIDs](evidence/persistence-pods.txt) · [After](evidence/persistence-after.json) |

The live backend health endpoint returned HTTP 200 and `{"status":"ok"}`. [Probe response](evidence/health.txt)

To repeat the functional check, open the bookstore and click a book's order button. To inspect the HTTP responses directly:

```bash
curl -i http://127.0.0.1:18080/api/books
curl -i -H 'Content-Type: application/json' -d '{"bookIds":[1]}' http://127.0.0.1:18080/api/orders
```

## Q2 · Monitoring, dashboard and alerting

The API exposes `http_requests_total` by method, route and status code alongside Node process metrics. Prometheus scrapes the backend Service every 10 seconds and collects bookstore container CPU from the kubelet cAdvisor endpoint using a service-account token and TLS verification. Both targets reported UP. [Metrics sample](evidence/backend-metrics.txt) · [Scrape configuration](prometheus/prometheus.yml) · [Targets screenshot](evidence/prometheus-targets.png) · [Target status](evidence/prometheus-targets.json)

### Three PromQL checks

Execute the [three expressions](monitoring/queries.promql) in the Prometheus query UI. Values below come from the saved API samples. Screenshots were taken moments later as traffic continued.

| Query | Interpretation of observed output | Evidence |
|---|---|---|
| `sum(rate(http_requests_total[5m]))` | About 0.074 HTTP requests/s across all instrumented routes, including probes and metrics scrapes. | [Screenshot](evidence/query-1.png) · [Values](evidence/query-1.json) |
| `sum by (status_code) (http_requests_total)` | At capture, the live counters totalled 26 HTTP 200 responses, one HTTP 201 and eight controlled HTTP 500 responses. Counters reset when the process restarts. | [Screenshot](evidence/query-2.png) · [Values](evidence/query-2.json) |
| `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore",container!="",container!="POD"}[5m]))` | The namespace used about 0.017 CPU cores, or 17 millicores, across application and monitoring containers. The filters exclude aggregate and sandbox series. | [Screenshot](evidence/query-3.png) · [Values](evidence/query-3.json) |

### Grafana dashboard

**Online Bookstore Monitoring** contains time-series panels for HTTP request rate, cumulative HTTP counts by status, and CPU cores consumed by the backend container. Its CPU expression filters on `container="backend"`. Kube-state-metrics was absent on the verification cluster, so the conditional Pod readiness panel was omitted. Current Pod readiness appears in the Kubernetes output. [Dashboard screenshot](evidence/grafana-dashboard.png) · [Dashboard JSON exported from Grafana](evidence/dashboard-export.json) · [Data source health](evidence/grafana-datasource.json) · [Kube-state-metrics check](evidence/kube-state-metrics.txt)

### Controlled alert demonstration

**Bookstore API 5xx above 5 percent** evaluates every 10 seconds. It computes the percentage of five-minute business API traffic returning 5xx, excludes probes and scrapes, and requires at least 0.1 API requests/s. The denominator has a floor and absent errors evaluate to zero. The percentage must exceed 5 for two consecutive minutes.

In the recorded test on 18 December 2026, the rule entered Pending at 04:27:20 UTC and Firing at 04:29:20 UTC. The Grafana screenshot shows a 98.01% business-API error rate against the 5% threshold.

Run `./scripts/test-alert.sh` on the lab cluster with the frontend forward active. A temporary PostgreSQL trigger rejects inserts with one reserved demonstration title. The script sends one such request per second for 210 requests. Other titles and catalogue reads continue to work. An exit trap removes the test trigger and function. In Grafana, open **Alerting → Alert rules → Bookstore API 5xx above 5 percent** to inspect the rule. [Rule configuration](monitoring/grafana/alert.yaml) · [Traffic log](evidence/alert-test.txt) · [Pending evaluation](evidence/alert-pending.json) · [Firing evaluation](evidence/alert-firing.json) · [Grafana alert screenshot](evidence/grafana-alert.png)

After the test, PostgreSQL reported zero remaining test triggers and the catalogue returned HTTP 200. [Cleanup check](evidence/test-cleanup.txt) · [Post-test catalogue](evidence/post-test-catalogue.txt)

## Screenshots for the submission document

| Verification | Screenshots |
|---|---|
| Q1 image tagging and push | [Live registry tags and saved push digests](evidence/terminal-registry.png) |
| Q1 Kubernetes deployment | [Running/Ready Pods, Services and Bound PVC](evidence/terminal-cluster.png) |
| Q1 application connectivity and demo order | [NodePort catalogue and HTTP 201](evidence/terminal-app.png) · [Browser catalogue](evidence/catalogue.png) · [Browser order confirmation](evidence/demo-order.png) |
| Q2 instrumentation and scraping | [Backend metrics endpoint](evidence/terminal-metrics.png) · [Prometheus targets UP](evidence/prometheus-targets.png) |
| Q2 PromQL results | [Request rate](evidence/query-1.png) · [Counts by status](evidence/query-2.png) · [Namespace CPU](evidence/query-3.png) |
| Q2 dashboard and alert | [Dashboard with live data](evidence/grafana-dashboard.png) · [5xx rule and Firing status](evidence/grafana-alert.png) |

## Submission

Avinash Kumar, university roll number 202401100300079. [Submission report (PDF)](Bookstore-Submission.pdf) · [Editable report (Word)](Bookstore-Submission.docx) · [Complete link index](SUBMISSION-LINKS.md)

The [student fork](https://github.com/avinash9-7/SSED-ESE-Set-A) is the repository destination. The completed work and evidence were verified locally. Upload the submission commit to the fork, then open the mandatory PR to the instructor's original repository. Include the student's name, university roll number, deployment details, application access URL and task summary in its description. Submit the fork URL, PR URL, project files, README and evidence on Moodle. A PR URL can be recorded here after creation.
