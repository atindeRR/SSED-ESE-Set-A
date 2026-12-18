# Deploy and monitor the Online Bookstore

Mohammad Fahim · University roll number 2400291520153 · AI316B Set A

The deployment uses the original Campus Bookstore and targets a local Kubernetes cluster in the `bookstore` namespace. Nginx serves the React frontend and proxies API requests to Express. A persistent volume stores PostgreSQL data. The application URL for the demonstration is [http://localhost:8180](http://localhost:8180) after starting the frontend port-forward in the README.

- Built a multi-stage frontend Dockerfile and a production backend Dockerfile.
- Added app Deployments, Services, ConfigMap, Secret template, PVC and backend health probes.
- Added Prometheus scrapes for the bookstore API, container CPU and pod readiness.
- Added the **Online Bookstore Monitoring** Grafana dashboard and a 5xx alert with a two-minute wait and minimum traffic requirement.

Verified on a local Kind cluster. The demo order returned HTTP 201, the test book survived a PostgreSQL pod restart, and all three Prometheus targets were UP. Grafana showed live data in four panels. The HTTP 503 demo took the alert from Pending to Firing in two minutes.

See the [submission report](submission-report.md) and the [deployment evidence](screenshots/README.md) for the results.
