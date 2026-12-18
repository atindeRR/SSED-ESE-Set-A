# Evidence Index

The PNG files below are genuine screenshots captured from the running Kubernetes services:

- `kubernetes-frontend.png` - frontend catalogue
- `grafana-dashboard.png` - imported dashboard with request rate, status codes, backend CPU, and availability panels
- `grafana-dashboard-alert-test.png` - dashboard after the controlled error test
- `prometheus-targets.png` - backend and cAdvisor scrape targets
- `prometheus-query.png` - executed PromQL request-rate query
- `prometheus-alerts.png` - alert rule inactive before its controlled trigger test
- `prometheus-alerts-firing.png` - Prometheus rule in Firing state

## Verified Kubernetes results

- The original `minikube` profile had missing/stale kubeconfig certificate paths and an `apiserver-kubelet-client` certificate signed by a different CA. Its pre-existing Kind CNI/workloads were preserved; the profile was stopped, not deleted.
- A separate `bookstore` Minikube profile started successfully. `minikube status -p bookstore` reported host, kubelet, and apiserver running; `kubectl get nodes` reported the `bookstore` node Ready.
- All five application/monitoring Pods reached Ready: PostgreSQL, backend, frontend, Prometheus, and Grafana. Services are present and `postgres-pvc` is Bound at 1 GiB.
- Frontend, `/health`, `/api/books`, `/api/orders`, and `/metrics` were verified through a Kubernetes frontend Service port-forward. The catalogue returned two books and a demo order returned `Demo order accepted` with an order ID.
- Prometheus reported both `bookstore-backend` and `kubernetes-cadvisor` targets UP. The required PromQL results were: request rate `0.2028` req/s, HTTP counters `200=126`, `201=1`, `500=24`, and cAdvisor CPU `0.0193` cores (snapshot during the controlled alert test).
- Grafana's provisioned Prometheus datasource was verified; `Online Bookstore Monitoring` was imported and rendered all four panels with backend availability `Up`.
- The alert rule was evaluated with health `ok`. Twenty-four controlled invalid-price book submissions returned HTTP 500 without inserting books; after 12 additional requests once the counter series had been scraped, the 5xx rate reached 20.7% and `BookstoreHighHTTP5xxErrorRate` entered Firing after its configured 2-minute hold. The catalogue still contained its original two books.
- Direct host access to Docker-driver NodePorts timed out in this Windows environment; port-forwards were used for verified requests and screenshots.
- No Minikube profile, PostgreSQL PVC, Compose volume, or project data was deleted.

## Earlier verified command evidence

- Frontend production build: PASS (`vite v5.4.21`, 30 modules transformed)
- Docker image builds and Docker Hub pushes: PASS
- Docker Compose stack: PASS (`db` healthy, backend and frontend running)
- Compose backend `/health`: PASS (`{"status":"ok"}`)
- Compose frontend `/api/books`: PASS (2 starter books returned)
- Compose demo order: PASS (`Demo order accepted`, order ID generated)
- Compose backend `/metrics`: PASS (`http_requests_total` and `process_cpu_*` lines returned)
