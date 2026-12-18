# Set A evidence

| Check | Recorded output |
|---|---|
| Frontend and backend builds | [Frontend build](docker-frontend-build.txt), [backend build](docker-backend-build.txt) |
| Docker Hub publication and anonymous manifest verification | [Frontend push](docker-frontend-push.txt), [backend push](docker-backend-push.txt), [registry verification](docker-registry-verification.txt) |
| Compose catalogue smoke test | [Compose output](compose-smoke.txt) |
| Minikube application and monitoring rollouts | [Application rollout](application-rollout.txt), [monitoring rollout](monitoring-rollout.txt), [NodePort check](nodeport.txt) |
| PostgreSQL persistence across a Pod replacement | [PostgreSQL check](postgres-persistence.txt) |
| Catalogue, demo order, metrics, live queries and Grafana provisioning | [Initial verification](verification.txt), [post-demo verification](final-verification.txt), [traffic generation](traffic-generation.txt) |
| Prometheus syntax validation and kubelet RBAC | [Configuration and permissions](prometheus-config-and-rbac.txt) |
| Grafana-managed alert evaluation during controlled 503 traffic | [Alert demonstration](alert-demonstration.txt), [firing error-rate sample](alert-live-metrics.txt), [recovery to Normal](alert-recovery.txt) |
| GitHub submission | [Opened pull request verification](github-submission.txt) |

## Browser screenshots

- [Bookstore catalogue](catalogue.jpg) and [Prometheus targets](prometheus-targets.jpg)
- [Request-rate query](promql-request-rate.jpg), [status-code query](promql-status-count.jpg), and [container CPU query](promql-container-cpu.jpg)
- [Grafana dashboard during the controlled test](grafana-dashboard.jpg), [provisioned alert](grafana-alert-rule.jpg), and [firing alert](grafana-alert-firing.jpg)

See the [submission report](../SUBMISSION.md) for results and screenshots.
