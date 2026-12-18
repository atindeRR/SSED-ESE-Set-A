# Deployment Guide — Online Bookstore

## 1. Prerequisites

- Docker Desktop / Engine
- `kubectl`
- Local Kubernetes cluster (`kind` cluster `ssed-lab` or Minikube)
- Docker Hub account (`nehaydv06`)

## 2. Build and Push Docker Images

```bash
docker build -t nehaydv06/bookstore-backend:1.0.0 ./backend
docker build -t nehaydv06/bookstore-frontend:1.0.0 ./frontend

docker push nehaydv06/bookstore-backend:1.0.0
docker push nehaydv06/bookstore-frontend:1.0.0
```

For a local Kind cluster (`ssed-lab`), load the built images into the cluster node:

```bash
kind load docker-image nehaydv06/bookstore-backend:1.0.0 --name ssed-lab
kind load docker-image nehaydv06/bookstore-frontend:1.0.0 --name ssed-lab
```

## 3. Deploy Application to Kubernetes (`bookstore` namespace)

Apply the manifests in dependency order:

```bash
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-secret.yaml
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl apply -f k8s/05-backend.yaml
kubectl apply -f k8s/06-frontend.yaml
kubectl apply -f k8s/07-ingress.yaml
kubectl apply -f k8s/08-hpa.yaml
```

Wait for deployments to roll out:

```bash
kubectl rollout status deployment/db -n bookstore
kubectl rollout status deployment/backend -n bookstore
kubectl rollout status deployment/frontend -n bookstore
```

## 4. Access the Application

```bash
kubectl port-forward -n bookstore svc/frontend 8080:80
```

- Frontend UI: `http://localhost:8080`
- Health endpoint (via Nginx proxy): `http://localhost:8080/health`
- Book catalogue: `http://localhost:8080/api/books`
- Demo order endpoint: `POST http://localhost:8080/api/orders`
- NodePort service (`frontend-nodeport`): port `30088` inside cluster nodes.
