# [SSED ESE Set A] Online Bookstore Kubernetes Deployment and Monitoring

## Student Details
- **Name:** Mukesh Chauhan
- **University Roll Number:** 2400291520157
- **Course:** SSED (AI316B)
- **Set:** A

## Project
Online Bookstore – Deployment and Monitoring using Docker, Kubernetes, Prometheus and Grafana.

## Repository Details
- **Student Fork:** https://github.com/mukesh9555/SSED-ESE-Set-A
- **Original Repository:** https://github.com/atindeRR/SSED-ESE-Set-A

## Deployment Details
- **Kubernetes Platform:** Docker Desktop (kind)
- **Kubernetes Namespace:** `bookstore`
- **Frontend Image:** `mukesh9555/bookstore-frontend:v1`
- **Backend Image:** `mukesh9555/bookstore-backend:v1`
- **Application URL:** http://localhost:8080
- **Application Access:** `kubectl port-forward -n bookstore svc/frontend 8080:80`
- **Prometheus:** http://localhost:9090
- **Grafana:** http://localhost:3001

## Summary of Completed Tasks

1. Created Dockerfiles and built/pushed frontend and backend Docker images.
2. Deployed frontend, backend and PostgreSQL on Kubernetes.
3. Configured Namespace, Deployments, Services, ConfigMap, Secret and PVC.
4. Configured resource requests, limits and backend health probes.
5. Implemented Prometheus metrics and scrape configuration.
6. Created Grafana dashboard with four monitoring panels.
7. Configured and tested HTTP 5xx error alerting.
8. Added deployment documentation, monitoring configuration and screenshots.

## Verification
The application deployment, database persistence, monitoring dashboard and alert configuration have been tested successfully.

