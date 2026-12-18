# SSED ESE Set-A — Master Summary

| Field | Details |
|---|---|
| **Student Name** | Mayank Chaudhary |
| **University Roll Number** | `202401100300152` |
| **Program & Branch** | B.Tech — CSE AI - C |
| **Course** | Software System Engineering and DevOps (`AI316B`) |
| **Examination** | End Semester Examination — **Set A** (100 Marks: Q1 50 Marks + Q2 50 Marks) |
| **Upstream Repository** | https://github.com/atindeRR/SSED-ESE-Set-A |
| **Forked Repository** | https://github.com/Mayankchaudhary2004/SSED-ESE-Set-A |
| **Pull Request** | https://github.com/atindeRR/SSED-ESE-Set-A/pull/84 |
| **Technical Verification Score** | **18 / 18 Automated Technical Checks PASSED** |
| **GitHub Submission Check** | **1 / 1 PASSED (Fork + PR #84 Live)** |

---

## 1. Completed Questions & Verified vs. Optional Scope

| Question | Scope | Status |
|---|---|---|
| **Q1 (50 Marks)** | Multi-stage Docker builds, Docker Hub `1.0.0` push & manifest audit, Kubernetes deployment in `bookstore` namespace, ConfigMap/Secret Service DNS, Bound `1Gi` PVC verified across PostgreSQL Pod deletion/recreation, 0-restart Pod stability (`wait-for-postgres` initContainer + `pg.Pool` error handler), NodePort `30080` verified end-to-end, live HPA CPU via `metrics-server` (`11%–18%/70%`) | **PASS** |
| **Q2 (50 Marks)** | Backend `/metrics` (`http_requests_total`, `http_request_duration_seconds`, process CPU/memory), Prometheus (5/5 targets `UP`), 3 required PromQL queries verified live, Grafana Prometheus datasource test (`OK`), **Online Bookstore Monitoring** dashboard (5 live panels + exported JSON), Grafana Unified Alerting rule (`>5%` HTTP 5xx for `2m` + min-traffic guard) verified live in **Firing** state | **PASS** |
| **Optional: Ingress** | `k8s/07-ingress.yaml` (`networking.k8s.io/v1`, `ingressClassName: nginx`) | **Optional / Not Active in Local `kind`** (NodePort `30080` is the verified active frontend access path) |

---

## 2. Published Docker Hub Artifacts

| Service | Image Tag | Size | Registry Link |
|---|---|---|---|
| **Backend API** | `chaudharymayank2544/bookstore-backend:1.0.0` | 219 MB | https://hub.docker.com/r/chaudharymayank2544/bookstore-backend |
| **Frontend UI** | `chaudharymayank2544/bookstore-frontend:1.0.0` | 73.8 MB | https://hub.docker.com/r/chaudharymayank2544/bookstore-frontend |

---

## 3. Deliverables Map
- **Word Report:** `SSED_ESE_Set_A_Report_Mayank_Chaudhary_202401100300152.docx` (also mirrored in `EXAM_DELIVERABLES/`)
- **Verification Script:** `verify-set-a.ps1` (18 technical checks)
- **Screenshots (14 genuine live screenshots):** `screenshots/`
- **Organized Deliverables:** `EXAM_DELIVERABLES/QUESTION_1/`, `EXAM_DELIVERABLES/QUESTION_2/`, `VERIFICATION_REPORT.md`, `EXECUTION_COMMANDS.md`, `FINAL_EXAM_REVISION.md`
