# Verification Command Outputs

## 1. Docker Images
```
IMAGE                               ID             DISK USAGE   CONTENT SIZE   EXTRA
achin55/bookstore-backend:latest    e325c9a57df8        235MB         56.1MB        
achin55/bookstore-frontend:latest   5ab458b816b0       73.8MB           21MB
```

## 2. Kubernetes Resources (bookstore)
```
NAME                            READY   STATUS    RESTARTS      AGE
pod/backend-576bdcb98b-wfg8v    1/1     Running   1 (49m ago)   52m
pod/frontend-749bf54664-nq5lf   1/1     Running   0             54m
pod/postgres-d5b8b4d88-dp7wj    1/1     Running   0             49m

NAME                       TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)        AGE
service/backend-service    ClusterIP   10.96.160.250   <none>        3000/TCP       54m
service/frontend-service   NodePort    10.96.200.165   <none>        80:30080/TCP   54m
service/postgres-service   ClusterIP   10.96.97.122    <none>        5432/TCP       54m

NAME                       READY   UP-TO-DATE   AVAILABLE   AGE
deployment.apps/backend    1/1     1            1           54m
deployment.apps/frontend   1/1     1            1           54m
deployment.apps/postgres   1/1     1            1           54m

NAME                                  DESIRED   CURRENT   READY   AGE
replicaset.apps/backend-576bdcb98b    1         1         1       52m
replicaset.apps/backend-6764884f9f    0         0         0       54m
replicaset.apps/frontend-749bf54664   1         1         1       54m
replicaset.apps/postgres-d5b8b4d88    1         1         1       54m

NAME                                              REFERENCE            TARGETS              MINPODS   MAXPODS   REPLICAS   AGE
horizontalpodautoscaler.autoscaling/backend-hpa   Deployment/backend   cpu: <unknown>/70%   1         3         1          54m

NAME                                 STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS   VOLUMEATTRIBUTESCLASS   AGE
persistentvolumeclaim/postgres-pvc   Bound    pvc-813e5b7a-4db9-4b14-b256-74a71f5d5787   1Gi        RWO            standard       <unset>                 54m

NAME                         DATA   AGE
configmap/bookstore-config   5      54m
configmap/kube-root-ca.crt   1      54m

NAME                      TYPE     DATA   AGE
secret/bookstore-secret   Opaque   2      54m
```

## 3. Kubernetes Resources (monitoring)
```
NAME                                      READY   STATUS    RESTARTS   AGE
pod/grafana-54c56c7857-rfpfn              1/1     Running   0          48m
pod/kube-state-metrics-7f48dc95fd-hs28m   1/1     Running   0          48m
pod/prometheus-668fc7f4fb-6vl8f           1/1     Running   0          41m

NAME                         TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)          AGE
service/grafana-service      NodePort    10.96.70.239    <none>        3000:30300/TCP   48m
service/kube-state-metrics   ClusterIP   10.96.255.254   <none>        8080/TCP         48m
service/prometheus-service   NodePort    10.96.31.244    <none>        9090:30090/TCP   48m

NAME                                 READY   UP-TO-DATE   AVAILABLE   AGE
deployment.apps/grafana              1/1     1            1           48m
deployment.apps/kube-state-metrics   1/1     1            1           48m
deployment.apps/prometheus           1/1     1            1           48m

NAME                                            DESIRED   CURRENT   READY   AGE
replicaset.apps/grafana-54c56c7857              1         1         1       48m
replicaset.apps/kube-state-metrics-7f48dc95fd   1         1         1       48m
replicaset.apps/prometheus-668fc7f4fb           1         1         1       48m
```

## 4. Application API & Metrics
```json
HEALTH: {"status":"ok","database":"connected"}
BOOKS: [{"id":1,"title":"The Kubernetes Book","author":"Nigel Poulton","price":"29.99","created_at":"2026-12-18T04:31:10.409Z"},{"id":2,"title":"Designing Data-Intensive Applications","author":"Martin Kleppmann","price":"45.00","created_at":"2026-12-18T04:31:10.409Z"}]
ORDERS: [{"id":5,"order_code":"ORD-1797569933028","book_ids":[2],"created_at":"2026-12-18T04:58:53.029Z"},{"id":4,"order_code":"ORD-1797569927652","book_ids":[1],"created_at":"2026-12-18T04:58:47.655Z"},{"id":3,"order_code":"ORD-1797568940160","book_ids":[1],"created_at":"2026-12-18T04:42:20.163Z"},{"id":2,"order_code":"ORD-1797568424473","book_ids":[1,2],"created_at":"2026-12-18T04:33:44.473Z"},{"id":1,"order_code":"ORD-1797568400899","book_ids":[1],"created_at":"2026-12-18T04:33:20.900Z"}]
```

## 5. Prometheus Targets & PromQL Queries
```
bookstore-backend | up | http://10.244.0.9:3000/metrics
kube-state-metrics | up | http://kube-state-metrics.monitoring.svc.cluster.local:8080/metrics
kubernetes-cadvisor | up | https://kubernetes.default.svc:443/api/v1/nodes/desktop-control-plane/proxy/metrics/cadvisor
prometheus | up | http://localhost:9090/metrics
Q1 sum(rate(http_requests_total[5m])): {"metric":{},"value":[1797571388.230,"0.3017787400386697"]}
Q2 sum by (status_code) (http_requests_total): [{"metric":{"status_code":"200"},"value":[1797571388.241,"4362"]},{"metric":{"status_code":"201"},"value":[1797571388.241,"3"]},{"metric":{"status_code":"404"},"value":[1797571388.241,"1"]},{"metric":{"status_code":"500"},"value":[1797571388.241,"120"]}]
Q3 namespace CPU: {"metric":{},"value":[1797571388.268,"0.021881570453027178"]}
```
