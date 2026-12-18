# Set A requirement audit

The instructor allocates 50 marks to Q1, but its rubric adds to 44. Q1 Parts A and B are labelled 10 and 30. Q2 totals 50. Shared rows do not add marks. This is a verification record, not a predicted score. Evidence paths below are relative to SSED-ESE-Set-A/evidence/audit/. Kubernetes filenames refer to k8s/. Page references use the Word report.

| Requirement | Marks | Implementation | Evidence | Page | Status |
|---|---:|---|---|---:|---|
| Q1 A1–4 Source, optimized Dockerfiles and builds | 6 | frontend and backend Dockerfile, src/ | build-api.txt, build-web.txt | 2 | Completed |
| Q1 A5 Tag, publish and pull | 4 | build.ps1, load.ps1 | docker-hub.txt, publish.png, registry.txt, compare.txt | 3 | Completed |
| Q1 A6 Environment connection | shared | k8s/05-backend.yaml | database.png, resources.txt | 3,5 | Completed |
| Q1 B1–3 Namespace, Deployments, ClusterIP | 10 | k8s/00, 04, 05, 06 | cluster.png, resources.txt | 4 | Completed |
| Q1 B4, B10 NodePort and DNS routing | 4 | 06-frontend.yaml, nginx.conf | cluster.png, database.png | 4–6 | Completed |
| Q1 B5–6 ConfigMap and Secret | 4 | 01-configmap.yaml, 02-secret.yaml, database.ps1 | database.png | 5 | Completed |
| Q1 B7 PVC and mount | 4 | 03-database-pvc.yaml, 04-database.yaml | resources.txt, cluster.png | 4–5 | Completed |
| Q1 B8–9 CPU, memory, probes | 4 | 05-backend.yaml, 06-frontend.yaml | resources.txt | 6 | Completed |
| Q1 B11 Catalogue and demo order | 4 | frontend/src, backend/src | catalogue.png, order.png, app.txt | 7 | Completed |
| Q1 Documentation and submission quality | 4 | README.md, report | Links.md | 1,17 | Completed |
| Q2 A1–3 Instrumentation and process metrics | 6 | backend/src/server.js | metrics.png, metrics.txt | 8 | Completed |
| Q2 A4–5 Scrapes and UP | 6 | prometheus/prometheus.yml, stack.yaml | targets.png, live-prometheus.yml | 9 | Completed |
| Q2 A6 Three queries and explanations | 8 | check.ps1, README.md | q1.png, q2.png, q3.png, prom.txt | 10–12 | Completed |
| Q2 B1–4 Source and four panels | 15 | prometheus/source.yaml, dashboard.json | dashboard.png, export.json, resources.txt | 13 | Completed |
| Q2 C Threshold and minimum traffic | 10 | prometheus/alert.yaml | rule.png, threshold.png | 14 | Completed |
| Q2 C Controlled test and recovery | shared | drill.ps1, watch.ps1 | states.txt, firing.json, recovery.png, recovered.json | 15–16 | Completed |
| Q2 D1–4 Verification and documentation | 5 | README.md, audit.ps1 | check.txt, post-test.png, export.json | 17 | Completed |
| Instructions 1–8 Same app, standard resources, Docker Hub, local registry and URLs | — | README.md and source | running-images.txt, registry.txt | 2–17 | Completed |
| Instructions 9–11 Existing fork and checkout | — | SUMEDHA-UX fork, practice/seta | git.txt | 1,17 | Partially Completed |
| Instruction 12 Commit and push | — | Published practice/seta | [Branch](https://github.com/SUMEDHA-UX/SSED-ESE-Set-A/tree/practice/seta) | 17 | Completed |
| Instructions 13–14 Mandatory upstream PR | — | Open against main | [PR 83](https://github.com/atindeRR/SSED-ESE-Set-A/pull/83) | 17 | Completed |
| Instruction 15 Moodle | — | Reserved for student | No upload authorized | 17 | Blocked |

## Exceptions

The original rehearsal inspected the instructor checkout before the fork URL was supplied. The student fork was cloned separately at the identical starter commit c270a2f. The implementation was transferred to its practice/seta branch and reverified there. This does not retroactively establish fork-first order. Both v1 images are public on Docker Hub. The running Kind deployment uses equivalent local tags. The loopback endpoints require the local setup. Pod readiness is verified with kubectl. No kube-state-metrics deployment was present, so Grafana shows scrape availability.


