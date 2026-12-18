# Q2 Part A on Minikube

Screenshots are submitted separately in the practical report. · [Verification](../Q2-Part-A-verification.txt)

The Q1 backend already uses prom-client. The frontend proxies [metrics](http://127.0.0.1:18081/metrics), while Prometheus scrapes the backend Service directly. The second job collects cAdvisor CPU counters for the bookstore namespace from the single Minikube node. The service account can read nodes/metrics on minikube. No private key or bearer token is stored in the repository.

## Reproduction

From the project root in Ubuntu WSL on the original cluster, use the locally cached Prometheus image. The deployment uses a separate namespace and a 2 GiB persistent claim. If the node IP changes, update the kubelet address in prometheus.yml and the IP check in deploy.sh first.

```bash
minikube image load prom/prometheus:v3.5.0 --daemon
bash prometheus/deploy.sh
```

For subsequent configuration changes, rerun the deployment script and restart only the monitoring deployment with `kubectl -n bookstore-monitoring rollout restart deployment/prometheus`. Restart its forward after the rollout.

## Local access

Only if a forward stops, run its command in a separate WSL terminal and leave it open.

```bash
kubectl -n bookstore port-forward --address 127.0.0.1 svc/frontend 18081:80
kubectl -n bookstore-monitoring port-forward --address 127.0.0.1 svc/prometheus 19090:9090
```

[Targets](http://127.0.0.1:19090/targets) · [Query](http://127.0.0.1:19090/query) · [Configuration](http://127.0.0.1:19090/config)

Run `python3 prometheus/verify.py` to read the current results. Add `--traffic` for four catalogue reads and one demo order before verification. Allow five minutes after initial startup for a full rate window.
