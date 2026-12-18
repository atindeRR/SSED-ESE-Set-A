# SET A — Online Bookstore (AI316B)

## Included
React/Vite frontend; Express/PostgreSQL backend; Dockerfiles; Kubernetes Namespace, Deployments, Services, ConfigMap, Secret, PVC, probes and resource limits; Prometheus/Grafana manifests; PromQL and alert instructions.

## Build and publish
Replace `YOUR_DOCKERHUB_USERNAME` in `k8s/backend.yaml` and `k8s/frontend.yaml`.
```bash
docker login
docker build -t YOUR_DOCKERHUB_USERNAME/bookstore-backend:1.0 ./backend
docker build -t YOUR_DOCKERHUB_USERNAME/bookstore-frontend:1.0 ./frontend
docker push YOUR_DOCKERHUB_USERNAME/bookstore-backend:1.0
docker push YOUR_DOCKERHUB_USERNAME/bookstore-frontend:1.0
```

## Deploy
```bash
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/config-secret.yaml
kubectl apply -f k8s/postgres.yaml
kubectl apply -f k8s/backend.yaml
kubectl apply -f k8s/frontend.yaml
kubectl apply -f monitoring/prometheus.yaml
kubectl apply -f monitoring/grafana-provisioning.yaml
kubectl apply -f monitoring/dashboard-configmap.yaml
kubectl apply -f monitoring/grafana.yaml
kubectl get pods,svc,pvc -n bookstore
```
Frontend: `kubectl port-forward -n bookstore svc/frontend 8080:80` then visit http://localhost:8080.
Backend: `kubectl port-forward -n bookstore svc/backend 3000:3000`.

## Test API
```bash
curl http://localhost:3000/health
curl http://localhost:3000/api/books
curl -X POST http://localhost:3000/api/orders -H 'Content-Type: application/json' -d '{"bookId":1,"quantity":1,"studentName":"Demo Student"}'
curl http://localhost:3000/metrics
```

## Monitoring access
```bash
kubectl port-forward -n bookstore svc/prometheus 9090:9090
kubectl port-forward -n bookstore svc/grafana 3001:3000
```
Grafana demo login: admin / admin123. Provision Prometheus datasource URL `http://prometheus.bookstore.svc.cluster.local:9090`. Import `monitoring/dashboard.json` if the dashboard does not appear automatically.

## Submission checklist
- Fork instructor repository, copy/merge project into your fork, commit and push, then open PR to instructor repository.
- Add name, roll number, deployment URL and summary to PR.
- Capture genuine screenshots: Pods/Services/PVC, frontend catalogue, successful order, Prometheus target UP, PromQL outputs, Grafana panels and alert evaluation.
- Submit fork URL, PR URL, source and screenshots on Moodle.

## Important
This is a ready-to-run reference implementation, not proof of a live deployment. You must use your own Docker Hub/GitHub accounts and Kubernetes cluster to push images, deploy, create the required PR, and capture genuine screenshots. The Grafana alert must be created in the Grafana UI using the expression in `monitoring/queries-and-alert.md`. Demo credentials should be changed outside a classroom environment.
