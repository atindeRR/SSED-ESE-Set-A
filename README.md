# Online Bookstore • Set A

Shahid Siddiqui • 202401100300223 • CSE (AI) D

[Personal fork](https://github.com/AiShahidSiddiqui/SSED-ESE-Set-A/tree/bookstore-set-a) · [Frontend image](https://hub.docker.com/r/shahidsiddiqui28/bookstore-frontend/tags) · [Backend image](https://hub.docker.com/r/shahidsiddiqui28/bookstore-backend/tags)

Both images use the tag `set-a-1` and target the build machine architecture (Apple Silicon). Rebuild for another architecture. The original instructions are in QUESTION.md. This implementation uses AI-assisted configuration and scripts.

## Deployment
Use macOS with Docker Desktop, Git, bash, curl, jq, openssl, Minikube, kubectl and Docker Hub credentials for the target namespace. Other users must replace the Docker namespace in run.sh and the two application manifests before publishing. Run from the project root.

1. Run `docker login` and `bash run.sh deploy`. This builds and pushes both images, starts a separate Minikube Docker profile and imports the tagged images. Keep the terminal open. The profile uses 2 CPUs and 2550 MB memory.
2. The script applies the bookstore namespace and ConfigMap, generates a private database Secret from the template, and provisions a 1 GiB PVC. Do not apply the placeholder Secret directly. PostgreSQL uses Recreate so a single instance owns the volume. The backend uses Kubernetes DNS and its environment to form DATABASE_URL. The frontend proxies same-origin requests through Nginx. Backend and database use ClusterIP. The frontend uses NodePort with a localhost port-forward for Docker Desktop.
3. In another terminal at the repo root, run `export KUBECONFIG="$PWD/.git/bookstore/kubeconfig"` then `kubectl get pods,svc,pvc -n bookstore`. Confirm Ready pods and a Bound claim. Visit [catalogue](http://127.0.0.1:8082), select Place demo order and record the HTTP 201 and order ID. The starter accepts demo orders without storing them. Test [books](http://127.0.0.1:8082/api/books) and [metrics](http://127.0.0.1:8082/metrics). See evidence/ for run outputs.
4. To reopen existing port-forwards after closing the first terminal use `bash run.sh view`. These URLs require local forwarding. No cloud endpoints are provisioned.

## Monitoring
Prometheus scrapes backend.bookstore.svc.cluster.local:3000 and the single node's authenticated kubelet cAdvisor endpoint every 10 seconds. The script fills in the Minikube internal IP. The service account only needs get on nodes/metrics. Kubelet TLS certificate verification is disabled for this isolated lab. Use trusted certificates in production. See [targets](http://127.0.0.1:9091/targets) and [query UI](http://127.0.0.1:9091/query). Wait for both jobs to be UP and at least two scrapes.

Run the three expressions from prometheus/queries.txt separately.

1. `sum(rate(http_requests_total[5m]))` estimates requests per second over five minutes across all HTTP counters.
2. `sum by (status_code) (http_requests_total)` groups cumulative counts by HTTP status since the backend process started.
3. `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` sums CPU seconds per second across application and monitoring containers in the namespace, excluding infrastructure series. The result is in CPU cores.

Open [Online Bookstore Monitoring](http://127.0.0.1:3002/d/bookstore/online-bookstore-monitoring). Sign in as admin after running `bash run.sh password` to copy the local password. The dashboard uses the backend scrape status as an availability proxy because kube-state-metrics is not installed. Grafana reads provisioned configuration from ConfigMaps. Monitoring history is ephemeral.

## Alert demonstration
Run `bash run.sh demo` once the targets are up. The script generates a controlled 503 once per second inside the backend pod for about 190 seconds. The demo route accepts only loopback traffic with DEMO_ENABLED set. This does not represent a production outage. View [Grafana alert rules](http://127.0.0.1:3002/alerting/list). The rule checks the rolling five-minute percentage of HTTP 5xx responses every 30 seconds. It must stay above 5% for two minutes. A minimum 0.1 requests per second gates evaluation and the denominator is clamped to prevent division by zero. Capture Pending and Firing. The rule can remain active until the test requests leave the rolling window. No external notification is configured.

Run `bash run.sh export` while the rule is active. Inspect the dashboard JSON, alert state and command output in evidence/. Keep screenshots free of credentials. The API uses prom-client for HTTP counters and process metrics. The Grafana rule is in grafana/alert.yaml.

The kubelet-resource job collects container CPU counters from /metrics/resource. The cAdvisor job excludes the same counter to avoid counting CPU twice.
