# Pull Request description (copy this into the PR)

**Name:** Aryan Raj Pandey
**University Roll No.:** 202401100300070
**Branch / Section:** CSE (AI), Section A

## Deployment details
- Cluster: Minikube (Docker driver) in GitHub Codespaces
- Namespace: `bookstore` (app), `monitoring` (Prometheus + Grafana via kube-prometheus-stack)
- Images: `arprtp/bookstore-backend:v1`, `arprtp/bookstore-frontend:v1` (Docker Hub)
- Exposure: Ingress `bookstore-ingress` (nginx) + NodePort 30080

## Application URL
- Ingress: `http://192.168.49.2/`
- Browser (port-forward): `https://laughing-cod-5grjvjpxv4pq2r9-8080.app.github.dev`
- Grafana: `https://laughing-cod-5grjvjpxv4pq2r9-3001.app.github.dev` · Prometheus: `https://laughing-cod-5grjvjpxv4pq2r9-9090.app.github.dev`

## Completed tasks
**Q1**
- [x] Backend Dockerfile (Alpine, prod deps only, non-root) and multi-stage frontend Dockerfile (Node build → Nginx)
- [x] Images built, tagged (`v1`, `latest`) and pushed to Docker Hub
- [x] Namespace, Deployments (frontend, backend x2, PostgreSQL), ClusterIP Services (backend, postgres)
- [x] ConfigMap (DB host via Service DNS, DB name, port) and Secret (DB user/password)
- [x] PVC for PostgreSQL (Bound) + persistence test
- [x] Ingress + NodePort for the frontend
- [x] CPU/memory requests and limits; liveness/readiness probes on `/health`
- [x] Book catalogue loads and demo order returns 201

**Q2**
- [x] `/metrics` with `http_requests_total{method,route,status_code}` + default process metrics
- [x] Prometheus scrape job `bookstore-backend` (target UP)
- [x] Three PromQL queries executed and explained (README §7.3)
- [x] Grafana dashboard "Online Bookstore Monitoring" (5 panels) + JSON export
- [x] Grafana alert "Bookstore - High HTTP 5xx Error Rate" (> 5% for 2m, minimum-traffic guard, 1m evaluation) demonstrated with `/api/simulate-error`

Screenshots are in `screenshots/`; full steps in `README.md`.
