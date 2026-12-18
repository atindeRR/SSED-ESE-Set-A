# Deployment evidence

The app and monitoring images are screenshots of the running deployment. The command images display captured Docker, Docker Hub API, and kubectl output, also included as text.

| Evidence | What it shows |
| --- | --- |
| [01 — Docker builds](01-builds.png) · [output](01-builds.txt) | Both image builds and tags |
| [02 — Docker Hub](02-registry.png) · [output](02-registry.txt) | Public tags and image digests |
| [03 — Pods](03-pods.png) · [output](03-pods.txt) | Ready bookstore pods |
| [04 — Services](04-services.png) · [output](04-services.txt) | NodePort and ClusterIP Services |
| [05 — PostgreSQL PVC](05-pvc.png) · [output](05-pvc.txt) | Bound claim and data retained after restart |
| [06 — Frontend](06-frontend.png) | Campus Bookstore open in the browser |
| [07 — Catalogue](07-catalogue.png) | Books returned from PostgreSQL |
| [08 — Order](08-order.png) | Demo order confirmed in the UI |
| [09 — Metrics](09-metrics.png) | API request counts and process metrics |
| [10 — Prometheus targets](10-targets.png) | Backend, cAdvisor and kube-state-metrics UP |
| [11 — Request rate](11-request-rate.png) | Required HTTP requests per second query |
| [12 — Status totals](12-http-status.png) | Required counts by HTTP status code query |
| [13 — Container CPU](13-container-cpu.png) | Required bookstore namespace CPU query |
| [14 — Grafana dashboard](14-dashboard.png) | Four populated panels |
| [15 — Grafana alert](15-alert.png) · [evaluation states](15-alert.txt) | Threshold, evaluation interval and the Firing state |
