# Verification Evidence (Live Kubernetes Deployment)

## 1. Q1 Kubernetes Resources (`bookstore` namespace)
```
NAME                           READY   STATUS    RESTARTS   AGE
pod/backend-7996dc4587-4d6rx   1/1     Running   0          10m
pod/backend-7996dc4587-9jgnf   1/1     Running   0          10m
pod/frontend-7c8d68bf7-s6fj5   1/1     Running   0          16m
pod/frontend-7c8d68bf7-smqcz   1/1     Running   0          16m
pod/postgres-676f99b64-lgk5z   1/1     Running   0          10m

NAME               TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)        AGE
service/backend    ClusterIP   10.96.117.242   <none>        3000/TCP       19m
service/frontend   NodePort    10.96.101.2     <none>        80:30080/TCP   19m
service/postgres   ClusterIP   10.96.253.62    <none>        5432/TCP       19m

NAME                       READY   UP-TO-DATE   AVAILABLE   AGE
deployment.apps/backend    2/2     2            2           19m
deployment.apps/frontend   2/2     2            2           19m
deployment.apps/postgres   1/1     1            1           19m

NAME                                 DESIRED   CURRENT   READY   AGE
replicaset.apps/backend-7996dc4587   2         2         2       19m
replicaset.apps/frontend-7c8d68bf7   2         2         2       19m
replicaset.apps/postgres-676f99b64   1         1         1       19m

NAME                                              REFERENCE            TARGETS              MINPODS   MAXPODS   REPLICAS   AGE
horizontalpodautoscaler.autoscaling/backend-hpa   Deployment/backend   cpu: <unknown>/70%   2         5         2          19m

NAME                                 STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS   VOLUMEATTRIBUTESCLASS   AGE
persistentvolumeclaim/postgres-pvc   Bound    pvc-6ddd7e6e-b34d-4bf7-bb64-0427df99713d   1Gi        RWO            standard       <unset>                 19m

NAME                         DATA   AGE
configmap/bookstore-config   4      19m
configmap/kube-root-ca.crt   1      19m

NAME                      TYPE     DATA   AGE
secret/bookstore-secret   Opaque   2      19m

NAME                                          CLASS   HOSTS             ADDRESS   PORTS   AGE
ingress.networking.k8s.io/bookstore-ingress   nginx   bookstore.local             80      19m
```

## 2. Q1 Endpoint Tests
```json
{"status":"ok","database":"connected"}
{"value":[{"id":1,"title":"The Kubernetes Book","author":"Nigel Poulton","price":"29.99","created_at":"2026-12-18T04:34:08.125Z"},{"id":2,"title":"Designing Data-Intensive Applications","author":"Martin Kleppmann","price":"45.00","created_at":"2026-12-18T04:34:08.125Z"}],"Count":2}
{"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-1797569075393"}
```

## 3. Q2 Monitoring Resources (monitoring namespace)
```
NAME                                     READY   STATUS    RESTARTS   AGE
pod/grafana-f445b876b-nzncx              1/1     Running   0          19m
pod/kube-state-metrics-dd59b4487-gt2kk   1/1     Running   0          19m
pod/prometheus-59d8464bf7-mn6js          1/1     Running   0          19m

NAME                         TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)          AGE
service/grafana              NodePort    10.96.175.138   <none>        3000:30300/TCP   19m
service/kube-state-metrics   ClusterIP   10.96.188.43    <none>        8080/TCP         19m
service/prometheus           NodePort    10.96.193.4     <none>        9090:30090/TCP   19m
```

## 4. Prometheus Scrape Targets
```
bookstore-backend | http://10.244.0.27:3000/metrics | up
bookstore-backend | http://10.244.0.28:3000/metrics | up
kube-state-metrics | http://kube-state-metrics.monitoring.svc.cluster.local:8080/metrics | up
kubernetes-cadvisor | https://kubernetes.default.svc:443/api/v1/nodes/bookstore-control-plane/proxy/metrics/cadvisor | up
prometheus | http://localhost:9090/metrics | up
```

## 5. PromQL Query Outputs
```
Query: sum(rate(http_requests_total[5m]))
{"metric":{},"value":[1797569075.700,"1.1254892604695486"]}

Query: sum by (status_code) (http_requests_total)
[{"metric":{"status_code":"200"},"value":[1797569075.707,"513"]},{"metric":{"status_code":"201"},"value":[1797569075.707,"2"]},{"metric":{"status_code":"500"},"value":[1797569075.707,"86"]}]

Query: sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
{"metric":{},"value":[1797569075.709,"0.02075519558385083"]}

Query: sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})
{"metric":{},"value":[1797569075.712,"2"]}

```
