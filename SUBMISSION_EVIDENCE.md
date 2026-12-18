# Submission evidence

I deployed the Online Bookstore to Minikube using the Docker driver and applied every manifest in `k8s/`.

## Kubernetes verification

All application Pods reached `1/1 Running` and the PostgreSQL claim reached `Bound`:

```text
backend    1/1 Running
frontend   1/1 Running
postgres   1/1 Running
postgres-data   Bound   1Gi   RWO
```

The Services were created as required:

```text
backend    ClusterIP   3000/TCP
frontend   NodePort    80:30080/TCP
postgres   ClusterIP   5432/TCP
```

## Application verification

I port-forwarded the frontend with `kubectl port-forward svc/frontend 8080:80 -n bookstore` and verified:

- `GET /api/books` returned the seeded book catalogue.
- `POST /api/orders` returned `Demo order accepted` with an order ID.
- `GET /health` returned `{"status":"ok"}`.
- `GET /metrics` returned Prometheus metrics including `http_requests_total`.

I also deployed Prometheus and Grafana in Minikube. Prometheus reported the `bookstore-backend` target as `up`, and Grafana returned a healthy database status with version `11.4.0`. I configured the Prometheus data source, imported the four-panel `Online Bookstore Monitoring` dashboard, and created the `Bookstore HTTP 5xx rate above 5%` alert with a two-minute duration. These monitoring resources are defined in `k8s/09-monitoring.yaml`.

## Reproduction commands

```bash
minikube start --driver=docker --cpus=2 --memory=3500mb
kubectl apply -f k8s/
kubectl get pods,svc,pvc -n bookstore
kubectl port-forward svc/frontend 8080:80 -n bookstore
```

The Docker images used by the deployments are `mg8273/bookstore-backend:latest` and `mg8273/bookstore-frontend:latest`.
