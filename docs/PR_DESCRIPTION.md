## Student details

- Name: Deepak
- University roll number: 202401100300092
- Assignment: SSED (AI316B), Set A — Online Bookstore Kubernetes deployment and monitoring

## Deployment

- Cluster: dedicated local Kind cluster `bookstore`, Kubernetes v1.32.2, namespace `bookstore`.
- Application: http://127.0.0.1:8080 (local port-forward; not a public hosted URL).
- Prometheus: http://127.0.0.1:9090.
- Grafana: http://127.0.0.1:3002, authenticated.
- Registry: public GHCR images `ghcr.io/deepakchwdhry/ssed-bookstore-backend:ese-v1` and `ghcr.io/deepakchwdhry/ssed-bookstore-frontend:ese-v1`. Anonymous Docker pulls passed for both; exact digests and output are in `evidence/public-registry-verification.json`.

## Completed implementation

- Supplied React/Vite, Express and PostgreSQL baseline retained.
- Multistage frontend image, production-only non-root backend image, lockfiles and automated tests.
- Namespace, Deployments, ClusterIP backend/database Services, frontend NodePort, ConfigMap, generated Secrets, PostgreSQL PVC, requests/limits and backend health probes.
- Frontend same-origin nginx proxy, catalogue listing and demo orders.
- Prometheus scrape configuration for backend metrics, actual kubelet cAdvisor CPU and namespace-scoped kube-state-metrics readiness.
- `Online Bookstore Monitoring` dashboard and exported JSON.
- Grafana 5xx alert: >5% for 2m, >=0.1 request/s traffic gate, evaluation every 15s.
- Reproduction scripts, PromQL explanations, real command/API evidence and screenshots.

## Verification

Actual results and timestamps are indexed in `evidence/README.md`. The backend and frontend test suites and production frontend build have passed. Q1 evidence verifies catalogue HTTP 200, order HTTP 201 and PostgreSQL persistence across Pod replacement. Monitoring evidence contains scrape/query data and the actual alert state transitions; see the recorded files rather than treating this draft as evidence by itself.

## Limitations and disclosure

This is an AI-assisted educational single-node deployment, not production HA hosting. Demo orders are intentionally nonpersistent, matching the starter contract. Local loopback URLs require the cluster and port-forwards to be running on the demonstration machine. No credentials are committed. Moodle submission has not been performed.

**Posted with student approval:** https://github.com/atindeRR/SSED-ESE-Set-A/pull/129. Student identity and public registry access are confirmed. The review-notice footer was excluded from the posted PR body.
