# Viva Preparation — SSED ESE Set-A

## Q1: Docker and Kubernetes

**Docker multi-stage build kya hai?**  Pehle Node stage React ka production bundle banata hai. Final Nginx stage mein sirf `dist` files aati hain, isliye image chhoti aur secure hoti hai.

**Backend image non-root kyun chalti hai?**  `USER node` container ko unnecessary root privilege se bachata hai.

**ConfigMap aur Secret mein difference?**  ConfigMap non-sensitive values rakhta hai, jaise host aur port. Secret username/password ke liye hai. Base64 encryption nahi hota, isliye RBAC aur external secret management production mein zaroori hain.

**Service DNS kaise use hua?**  Backend PostgreSQL ko hostname `postgres` se connect karta hai. Kubernetes DNS is Service name ko ClusterIP mein resolve karta hai.

**Readiness vs liveness probe?**  Readiness batati hai Pod traffic lene layak hai ya nahi. Liveness batati hai process stuck/dead hai aur restart chahiye.

**PVC ka role?**  PostgreSQL Pod replace hone par database files persistent volume par rehti hain.

**Ingress ka role?**  Host/path based HTTP traffic ko frontend Service tak route karta hai. Controller na ho to port-forward fallback hai.

**Requests aur limits?**  Request scheduler ko minimum resource need batati hai. Limit container ka maximum consumption control karti hai.

## Q2: Prometheus and Grafana

**`http_requests_total` kya hai?**  Prometheus Counter hai jo method, route aur status code labels ke saath completed HTTP requests count karta hai.

**Counter par `rate()` kyun?**  Counter cumulative hota hai. `rate(counter[5m])` five-minute window mein per-second change nikalta hai.

**Prometheus target UP ka matlab?**  Prometheus configured interval par `/metrics` successfully scrape kar pa raha hai.

**Dashboard ke four panels?**  Request rate, status-code counts, backend CPU, aur backend availability.

**5xx alert formula?**  5xx request rate ko total request rate se divide karke percentage milta hai. Result 5% se zyada do minute rahe to alert fire hota hai.

**No traffic false alert kaise avoid kiya?**  Alert mein total rate `> 0.01 req/s` condition hai aur denominator par `clamp_min` hai.

**Controlled error endpoint kyun?**  Sirf assessment configuration mein enabled endpoint predictable HTTP 500 deta hai, jisse genuine alert evaluation demonstrate hoti hai.

## Important commands

- `docker compose up --build -d`: images build karke complete local stack background mein start karta hai.
- `kubectl apply -f k8s/`: manifests desired state cluster mein apply karta hai.
- `kubectl get pods -n bookstore`: Pod readiness/status verify karta hai.
- `kubectl logs -n bookstore deployment/backend`: backend errors inspect karta hai.
- `kubectl port-forward -n bookstore service/frontend 8080:80`: local browser ko frontend Service se connect karta hai.
- `kubectl rollout status deployment/backend -n bookstore`: deployment complete hone ka wait/check karta hai.

## Common errors

- `ImagePullBackOff`: image name/tag/registry access check karo; local cluster mein image load karo.
- `CrashLoopBackOff` backend: `DATABASE_URL`, Secret aur PostgreSQL readiness check karo.
- PVC `Pending`: cluster ka default StorageClass/dynamic provisioner check karo.
- Prometheus target DOWN: Service name, port name `http`, endpoints aur `/metrics` test karo.
- Ingress open nahi: ingress controller enable karo ya port-forward use karo.
