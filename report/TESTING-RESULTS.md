# Testing Results

## Kubernetes

| Check | Result |
|---|---|
| `bookstore` namespace | PASS |
| Backend Pod Ready | PASS |
| Frontend Pod Ready | PASS |
| PostgreSQL Pod Ready | PASS |
| Prometheus Pod Ready | PASS |
| Grafana Pod Ready | PASS |
| PostgreSQL PVC Bound | PASS |
| Backend ClusterIP Service | PASS |
| PostgreSQL ClusterIP Service | PASS |
| Frontend NodePort Service | PASS |
| Direct NodePort host access | FAIL |
| Kubernetes verification through port-forward | PASS |

## Application

| Check | Result |
|---|---|
| Frontend at `http://localhost:8090` | PASS |
| Catalogue displayed | PASS, two seeded books |
| Demo order submitted | PASS |
| Backend `/health` | PASS |
| Backend `/metrics` | PASS |
| PostgreSQL accepting connections | PASS |

## Docker

| Check | Result |
|---|---|
| Backend image built | PASS |
| Frontend image built | PASS |
| Backend pushed to Docker Hub | PASS |
| Frontend pushed to Docker Hub | PASS |
| Registry: `akull07` | PASS |

## Prometheus

| Check | Result |
|---|---|
| Backend target UP | PASS |
| cAdvisor target UP | PASS |
| Request-rate query | PASS |
| Status-code query | PASS |
| Container CPU query | PASS |

## Grafana

| Check | Result |
|---|---|
| Grafana health | PASS |
| Prometheus datasource provisioned | PASS |
| Dashboard provisioned | PASS |
| Four panels provisioned | PASS |
| Alert provisioned | PASS |
| Controlled 5xx test | PASS |
| Alert Pending | PASS |
| Alert Firing | PASS |
| Alert Normal recovery | PASS |

## Pending

- Student name
- University roll number
- Missing terminal evidence screenshots
- Ingress addon
- Metrics Server and HPA actual CPU values
- Commit, push and PR approval
