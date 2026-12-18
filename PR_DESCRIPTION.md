## SSED ESE Set-A Submission

| Student detail | Value |
|---|---|
| Name | Ankit Kumar Gupta |
| University Roll Number | 202401100300048 |
| Branch | CSE (AI) |
| Section | A |
| Set | A |
| Date | 18 December 2026 |

### Deployment details

- Local Kubernetes: Kind v0.33.0, Kubernetes v1.37.0
- Namespace: `bookstore`
- Application access during evaluation: `kubectl port-forward -n bookstore service/frontend 18080:80`
- Application URL after port-forward: `http://localhost:18080`
- Backend image: `ankit5661/bookstore-backend:1.0.0`
- Frontend image: `ankit5661/bookstore-frontend:1.0.0`

### Completed work

- Multi-stage frontend and non-root backend containers
- PostgreSQL deployment with Secret, ConfigMap and persistent storage
- Frontend/backend Deployments, Services, probes and resource limits
- Verified catalogue, demo order and persistence across PostgreSQL Pod replacement
- Prometheus backend and cAdvisor scraping with all required PromQL queries
- Provisioned Online Bookstore Monitoring Grafana dashboard with four panels
- 5xx alert with 5% threshold, two-minute duration and minimum-traffic protection
- Controlled Kubernetes alert demonstration with Prometheus FIRING and Grafana active
- Reproduction documentation, execution report, viva notes and genuine evidence

### Verification

All seven final application/monitoring Pods were Running/Ready. The PostgreSQL PVC was Bound. Docker Hub tags are public. Complete evidence and limitations are documented in `EXECUTION_REPORT.md` and `MASTER_CHECKLIST.md`.
