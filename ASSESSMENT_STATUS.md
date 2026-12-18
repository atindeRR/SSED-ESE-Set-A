# Assessment status

| Requirement | Status | Evidence | Remaining issue |
|---|---|---|---|
| Docker builds | Completed | frontend/Dockerfile, backend/Dockerfile | None |
| Docker Hub pushes | Completed | Image tags in README | None |
| Kubernetes resources | Completed | k8s/, evidence/kubernetes.txt | Ingress and HPA optional, not applied |
| ConfigMap and Secret | Completed | k8s/01-configmap.yaml, k8s/02-secret.yaml | Secret file is a placeholder |
| PostgreSQL persistence | Completed | evidence/orders.txt, evidence/kubernetes.txt | Order stored on PVC |
| Connectivity and probes | Completed | evidence/application.txt, k8s/05-backend.yaml | NodePort used |
| Application demonstration | Completed | screenshots/q1/11_bookstore_home.png, screenshots/q1/13_demo_order.png | None |
| Metrics and Prometheus | Completed | evidence/metrics.txt, evidence/monitoring.txt | None |
| PromQL queries | Completed | evidence/monitoring.txt, prometheus/queries.md | None |
| Grafana dashboard | Completed | screenshots/q2/06_grafana_dashboard.png | None |
| Alert configuration | Completed | grafana/alerting/, evidence/alert-rule.json | Evaluation demonstration recorded separately |
| Alert demonstration | Completed | screenshots/q2/08_alert_evaluation.png, screenshots/q2/09_alert_pending.png | None |
| Documentation | Completed | README.md | None |
| GitHub fork and PR | Blocked | GitHub CLI authentication required | Complete device authorization |
| Submission archive | Completed | bookstore-submission.zip | Local archive |


