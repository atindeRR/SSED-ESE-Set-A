# Validation report — checks actually performed

## Passed in the authoring environment
- npm dependency installation for both projects; package-lock.json files captured.
- React/Vite production build (Vite 5.4.21).
- Backend JavaScript syntax check and Python verification script syntax checks.
- Strict Kubernetes v1.32 JSON-schema validation of all 27 resources in k8s/*.yaml, including optional Ingress and HPA.
- YAML parse of Kubernetes, Kustomize, Compose, Prometheus and Grafana provisioning files; checked Kustomize resource and ConfigMap input file paths.
- Parsed the four dashboard PromQL expressions, four documented metric expressions and alert expression using promql-parser (nine expressions total).
- Real local PostgreSQL 16.16 (temporary embedded PostgreSQL binaries), Node/Express and Vite development proxy: seeded catalogue returned both original books; demo order returned HTTP 201 and an order ID; /health and /metrics worked; HTTP counters and process metrics present.
- Controlled invalid-price test produced four actual HTTP 500 responses; no invalid record inserted; 5xx counter present in /metrics.
- Created a valid book and observed it still exists after restarting the local PostgreSQL process.
- Original exam README and frontend stylesheet preserved byte-for-byte.

## Not run / still required on the student's machine
Docker, kubectl, Minikube and Helm were not installed in the authoring environment. Docker image builds, Docker Compose runtime, Nginx image proxy, registry push, Kustomize rendering, Kubernetes API admission/rollout, PVC binding, actual cAdvisor/kube-state-metrics scraping, Grafana provisioning/dashboard rendering and Grafana rule evaluation were not live-tested. Syntax/schema validation does not guarantee those runtime operations succeed. The local PostgreSQL restart test does not establish Kubernetes PVC binding.

The included dashboard JSON is a provisioning-ready definition, not a dashboard exported from a running instance. No live Kubernetes/Grafana screenshots, Docker Hub links, GitHub repository or PR were fabricated. Follow README and evidence/README.md, then capture the actual evaluation and export the dashboard. Default credentials are demo-only; do not commit actual secrets.

Monitoring images and database data retention choices are appropriate for a student local demo, not a production deployment. Prometheus/Grafana data is ephemeral; database data is persisted using PVC/Compose volume.
