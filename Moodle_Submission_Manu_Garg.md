# Online Bookstore Deployment and Monitoring

## Student details

I am Manu Garg, roll number 2400291520149, from CSE-AI-C.

## My submission

I completed the Online Bookstore deployment and monitoring practical using Docker, Kubernetes, Prometheus, and Grafana.

I containerized the React frontend and Node.js/Express backend, connected the application to PostgreSQL, and verified the catalogue and demo-order workflow.

I created Kubernetes resources for the `bookstore` namespace, PostgreSQL persistence, backend and frontend Deployments, Services, ConfigMap, Secret, Ingress, health probes, resource limits, and an HPA.

I configured Prometheus to scrape the backend `/metrics` endpoint. I added an alert rule for an HTTP 5xx rate above 5% for two minutes and exported the Grafana dashboard as `grafana-dashboard.json`.

## My verification

I started Minikube with the Docker driver and applied every file in `k8s/`. I verified that the backend, frontend, and PostgreSQL Pods reached `Running`, and that the PostgreSQL PVC reached `Bound`.

I port-forwarded the frontend Service and verified that:

- I received the seeded book catalogue from `GET /api/books`.
- I received a successful demo order response from `POST /api/orders`.
- I received `{"status":"ok"}` from `GET /health`.
- I received `http_requests_total` from `GET /metrics`.

## Docker images

I published these images to Docker Hub:

- `mg8273/bookstore-backend:latest`
- `mg8273/bookstore-frontend:latest`

## Repository and Pull Request

- I submitted my fork at: https://github.com/mg8273/SSED-ESE-Set-A
- I created Pull Request #8 at: https://github.com/atindeRR/SSED-ESE-Set-A/pull/8

## Files I included

I included the Dockerfiles, Docker Compose configuration, Kubernetes manifests, Prometheus configuration, alert rule, Grafana dashboard export, README, and `SUBMISSION_EVIDENCE.md`.

## Reproduction commands

```bash
minikube start --driver=docker --cpus=2 --memory=3500mb
kubectl apply -f k8s/
kubectl get pods,svc,pvc -n bookstore
kubectl port-forward svc/frontend 8080:80 -n bookstore
```

I stopped Minikube after verification so it would not continue using system memory or battery.
