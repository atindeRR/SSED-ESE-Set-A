# Online Bookstore — SSED Set A

Deployment of the supplied React/Vite frontend, Node.js/Express API and PostgreSQL application on portable Kubernetes, with Prometheus and Grafana.

- Student: Deepak
- University roll number: 202401100300092
- Fork: https://github.com/Deepakchwdhry/SSED-ESE-Set-A
- Implementation branch: `feat/bookstore-deployment-monitoring` (the fork's default `main` retains the starter until reviewed).
- Original assignment, preserved verbatim: [docs/ASSIGNMENT.md](docs/ASSIGNMENT.md).
- Submission PR: https://github.com/atindeRR/SSED-ESE-Set-A/pull/129 (open; not merged).
- Moodle upload: not performed; submit the fork/branch URL, PR URL, source/configuration archive and evidence to the course assignment.

## Architecture

Browser → frontend NodePort Service → nginx → `backend.bookstore.svc.cluster.local:3000` → `postgres.bookstore.svc.cluster.local:5432` → PVC.

Prometheus scrapes application counters/process metrics, kubelet cAdvisor CPU data, and kube-state-metrics readiness. Grafana uses Prometheus for four panels and a traffic-gated HTTP 5xx alert.

## URLs

After starting the port-forwards below **on the machine hosting the cluster**:

- Application: http://127.0.0.1:8080
- Catalogue: http://127.0.0.1:8080/api/books
- Demo order: POST http://127.0.0.1:8080/api/orders
- Backend metrics (private port-forward): http://127.0.0.1:3001/metrics
- Prometheus: http://127.0.0.1:9090
- Grafana: http://127.0.0.1:3002

These are local URLs, not publicly hosted endpoints. Keep port-forwards bound to loopback. The NodePort is 30080 on cluster nodes; Kind's containerized node IP is not directly reachable from macOS, so use port-forward.

## Prerequisites

```bash
git clone --branch feat/bookstore-deployment-monitoring \
  https://github.com/Deepakchwdhry/SSED-ESE-Set-A.git
cd SSED-ESE-Set-A
```

Docker engine, `kubectl`, Kind (or Minikube/another Kubernetes cluster), Python 3, and Node.js/npm for host-side tests. This submission uses a dedicated Kind cluster named `bookstore` with Kubernetes v1.32.2 and a repository-local kubeconfig, leaving your normal context unchanged. Dynamic storage provisioning is required for the PostgreSQL PVC; Kind provides its default provisioner.

```bash
mkdir -p .local
kind create cluster --name bookstore --image kindest/node:v1.32.2 \
  --kubeconfig "$PWD/.local/kubeconfig" --wait 180s
export KUBECONFIG="$PWD/.local/kubeconfig"
```

If using an existing cluster, set `KUBECONFIG` deliberately and adapt scripts that reference `.local/kubeconfig` to an explicitly selected config. Do not apply to a production cluster.

## Images

```text
ghcr.io/deepakchwdhry/ssed-bookstore-backend:ese-v1
ghcr.io/deepakchwdhry/ssed-bookstore-frontend:ese-v1
```

Registry package links:

- https://github.com/users/Deepakchwdhry/packages/container/package/ssed-bookstore-backend
- https://github.com/users/Deepakchwdhry/packages/container/package/ssed-bookstore-frontend

These published application images are **linux/amd64** only, matching the demonstrated x86-64 Kind node. On an ARM-only cluster, rebuild the Dockerfiles for that architecture under your own registry/tag and update the manifests; do not assume these tags are multi-architecture.

Build and push under your own registry account after authenticating Docker:

```bash
OWNER=your-lowercase-github-login TAG=ese-v1 bash scripts/build-push.sh
```

If changing the owner/tag, update both image fields in `k8s/05-backend.yaml` and `k8s/06-frontend.yaml`. Never put tokens in Dockerfiles or manifests. Pull access and image digests for the actual run are recorded with deployment evidence when verified.

## Deploy Q1

**Registry access:** both GHCR packages are **public**. Anonymous `docker pull` succeeded for both images using a separate empty Docker configuration with no saved credentials; exact output and digests are in `evidence/public-registry-verification.json`. No registry login or image-pull Secret is required for the supplied public images. The initial local cluster run preloaded matching images to work around registry rate limits; anonymous registry access was verified separately after publication.

<details>
<summary>Optional only: authenticated pulls if you rebuild under a private registry/package</summary>

Skip this section for the supplied public images. If using your own private packages, first create the namespace and local Secrets:

```bash
export KUBECONFIG="$PWD/.local/kubeconfig"
python3 scripts/create-secrets.py
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f .local/secrets.yaml
mkdir -p .local/docker
# Interactive: use your own GitHub login and a token with read:packages access.
DOCKER_CONFIG="$PWD/.local/docker" docker login ghcr.io
bash scripts/auth-registry.sh
```

The script creates a standard `kubernetes.io/dockerconfigjson` Secret and sets `imagePullSecrets` on this lab namespace's default ServiceAccount. Neither that Secret nor the local Docker config is published. Do not use a credential helper-only config that contains no actual registry auth.

</details>

Deploy the public images (no registry login required):

```bash
python3 scripts/create-secrets.py
bash scripts/deploy.sh
kubectl --kubeconfig .local/kubeconfig -n bookstore get pods,svc,pvc
```

The generator creates `.local/secrets.yaml` with random database and Grafana passwords, mode 0600, and refuses to overwrite existing credentials. It creates the required standard Kubernetes `Secret` resources. The populated file, Docker credentials and kubeconfig are ignored by Git. The password is hex-encoded so it can safely be interpolated into `DATABASE_URL`. ConfigMap values are non-sensitive; the backend receives the connection string through its environment and uses Service DNS. Database updates use the `Recreate` strategy to avoid concurrent writers to the same PVC.

Frontend and backend define CPU/memory requests and limits. Backend liveness/readiness probes use `/health`. The optional Ingress manifest is not applied by the default Kustomization; use it only after installing a compatible nginx Ingress controller and resolving `bookstore.local` appropriately. No cloud-provider resources are needed.

In separate terminals:

```bash
kubectl --kubeconfig .local/kubeconfig -n bookstore port-forward --address 127.0.0.1 svc/frontend 8080:80
kubectl --kubeconfig .local/kubeconfig -n bookstore port-forward --address 127.0.0.1 svc/backend 3001:3000
```

```bash
curl -fsS http://127.0.0.1:8080/api/books
curl -fsS -H 'Content-Type: application/json' \
  -d '{"bookIds":[1]}' http://127.0.0.1:8080/api/orders
python3 scripts/verify.py
```

The verifier lists books and submits an order **through frontend nginx**, inserts a unique verification book, replaces the PostgreSQL Pod, and asserts the book survives on the same PVC with a different Pod UID. It writes real responses/resource state to `evidence/q1-verification.json`. It is intentionally state-changing and should only run against this disposable lab.

Demo orders preserve the supplied application's behavior: they return HTTP 201 with an order ID but are **not stored**. No payment or real purchase is performed.

## Q2 monitoring

See [monitoring/README.md](monitoring/README.md) for Prometheus scraping, Grafana provisioning, the three required PromQL queries and their interpretations, dashboard import, and the alert demonstration.

Grafana remains authenticated. The `grafana-admin` Secret contains its generated admin password. Retrieve it locally when needed; never paste it into submission files or screenshots.

## Tests and evidence

Verified December 18, 2026: **19 application/evidence regression tests passed**, frontend production build passed, both Kubernetes Kustomizations passed server-side dry-run validation, and six PromQL expression tests passed. The cluster had six Ready Pods, three Bound PVCs, three UP Prometheus targets and five nonempty query results. The real alert test recorded 51 evaluated state samples, including Pending, Firing and recovery; 406 actual controlled HTTP 500 responses were generated. There are 11 browser screenshots. See [evidence/README.md](evidence/README.md) and `evidence/evidence-validation.json` for the recorded run and limitations.

```bash
python3 scripts/checks.py
python3 scripts/test-alert-evidence.py
(cd backend && npm ci && npm test)
(cd frontend && npm ci && npm test && npm run build)
```

The `evidence/` directory is reserved for actual command output, API responses, exports and screenshots. Empty, failed, or unavailable data must not be presented as a successful live run. See the final evidence index for observed results and limitations.

## Security and limitations

- This is a single-node educational deployment, not a production-grade HA setup.
- PostgreSQL and backend Services are ClusterIP; monitoring UIs are only port-forwarded to loopback.
- Working credentials are generated, not committed. Kubernetes Secrets are not encryption at rest by themselves.
- A controlled 500 endpoint is disabled by default and must be temporarily enabled only for the documented alert test, then disabled again.
- No cloud hosting, paid service, Moodle upload, or upstream PR publication occurs without the student's approval.
- Work is AI-assisted; the student should review the implementation and explain its deployment and monitoring before submission.

## Cleanup

Stop the port-forward processes you started. Deleting the dedicated Kind cluster destroys its PVC data:

```bash
kind delete cluster --name bookstore
```

Do not delete the cluster until you have saved evidence and finished your demonstration.
