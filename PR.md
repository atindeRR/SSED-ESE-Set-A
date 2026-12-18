**Ankit Singh Yadav · 202401100300050 · Morning shift · Set A**

[Submission branch](https://github.com/ankitsinghyadav0/SSED-ESE-Set-A/tree/ankitsinghyadav/bookstore) · [Setup and verification](https://github.com/ankitsinghyadav0/SSED-ESE-Set-A/blob/ankitsinghyadav/bookstore/README.md) · [Successful verification run](https://github.com/ankitsinghyadav0/SSED-ESE-Set-A/actions/runs/50226731764) · [Screenshots and command output](https://github.com/ankitsinghyadav0/SSED-ESE-Set-A/tree/ankitsinghyadav/bookstore/evidence)

### Q1 — Online Bookstore
I deployed the supplied React frontend, Express API and PostgreSQL database in the bookstore namespace on Kind. All five application and monitoring pods reached Ready, the 1 GiB claim was Bound, and the frontend received NodePort 31681. The catalogue loaded two books and a demo order returned HTTP 201.

The application is available at http://localhost:8080 after deployment and port forwarding. The verification runner removed the temporary cluster after testing.

Images are [rax909/bookstore-frontend:v1](https://hub.docker.com/r/rax909/bookstore-frontend/tags) and [rax909/bookstore-backend:v1](https://hub.docker.com/r/rax909/bookstore-backend/tags).

### Q2 — Monitoring
Prometheus reported the backend and cAdvisor UP. The evidence includes all three PromQL results and the four-panel Online Bookstore Monitoring dashboard. The 5xx rule evaluates every 30 seconds and requires at least 20 API requests in five minutes. Controlled 503 responses took the rule from Pending to Firing after the error rate stayed above 5% for two minutes. The test disabled the error route during cleanup.
