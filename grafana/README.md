# Online Bookstore Monitoring

[Dashboard](http://127.0.0.1:13000/d/bookstore/online-bookstore-monitoring) · Screenshots are submitted separately in the practical report. · [Results](../Q2-Part-B-verification.txt)

The existing bookstore-monitoring namespace hosts a dedicated Grafana with a 1 GiB PVC. The ClusterIP Service allows anonymous Viewer access inside the cluster. The local port-forward binds only to loopback. The administrator password is generated once in the grafana-admin Secret. No login is needed to view the dashboard.

## Reproduce in Ubuntu WSL

After Q2 Part A, run these commands from the project root on the existing Minikube cluster. The deployment script restarts only Bookstore Grafana. Skip deployment when simply viewing the running instance.

```bash
minikube image load grafana/grafana:12.3.1 --daemon
bash grafana/deploy.sh
# Start only if the forward has stopped.
kubectl -n bookstore-monitoring port-forward --address 127.0.0.1 svc/grafana 13000:3000
```

In another terminal run `python3 grafana/verify.py` to check the live dashboard through the Grafana Prometheus proxy. Add `--traffic` for five catalogue reads and a demo order through the Q1 forward. Add `--export` to overwrite dashboard.json from Grafana, excluding the instance-specific numeric ID.

The first two panels reuse Part A queries unchanged. CPU is restricted to container="backend" in bookstore. No kube-state-metrics workload or kube_pod_status_ready series was present. The UP stat uses the latest Prometheus scrape of the backend Service. A successful scrape can mask a failed replica or an unavailable database. It does not report Kubernetes Pod readiness.
