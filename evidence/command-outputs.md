# Online Bookstore — Live Command Evidence

Generated: 2026-12-18T05:51:07Z

## 1. Kubernetes Workloads (bookstore & monitoring)
```
NAME                            READY   STATUS    RESTARTS   AGE   IP            NODE       NOMINATED NODE   READINESS GATES
pod/backend-65589645f9-489ph    1/1     Running   0          28m   10.244.0.15   minikube   <none>           <none>
pod/frontend-55bc4b698b-88jlj   1/1     Running   0          46m   10.244.0.11   minikube   <none>           <none>
pod/postgres-844bff8ccf-wjtss   1/1     Running   0          34m   10.244.0.14   minikube   <none>           <none>

NAME                       READY   UP-TO-DATE   AVAILABLE   AGE   CONTAINERS   IMAGES                                 SELECTOR
deployment.apps/backend    1/1     1            1           46m   backend      shreyamittal28/bookstore-backend:v1    app=backend
deployment.apps/frontend   1/1     1            1           46m   frontend     shreyamittal28/bookstore-frontend:v1   app=frontend
deployment.apps/postgres   1/1     1            1           46m   postgres     postgres:16-alpine                     app=postgres

NAME               TYPE        CLUSTER-IP       EXTERNAL-IP   PORT(S)        AGE   SELECTOR
service/backend    ClusterIP   10.105.208.199   <none>        3000/TCP       46m   app=backend
service/frontend   NodePort    10.105.171.48    <none>        80:30085/TCP   45m   app=frontend
service/postgres   ClusterIP   10.106.119.43    <none>        5432/TCP       46m   app=postgres

NAME                                 STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS   VOLUMEATTRIBUTESCLASS   AGE   VOLUMEMODE
persistentvolumeclaim/postgres-pvc   Bound    pvc-59d90339-68de-4d21-b29b-418314a4bb38   1Gi        RWO            standard       <unset>                 50m   Filesystem

NAME                 ENDPOINTS          AGE
endpoints/backend    10.244.0.15:3000   46m
endpoints/frontend   10.244.0.11:8080   45m
endpoints/postgres   10.244.0.14:5432   46m
---
NAME                              READY   STATUS    RESTARTS   AGE   IP            NODE       NOMINATED NODE   READINESS GATES
pod/grafana-7df967789b-99vh5      1/1     Running   0          11m   10.244.0.20   minikube   <none>           <none>
pod/prometheus-7487ddf87f-lngr8   1/1     Running   0          23m   10.244.0.18   minikube   <none>           <none>

NAME                         READY   UP-TO-DATE   AVAILABLE   AGE   CONTAINERS   IMAGES                   SELECTOR
deployment.apps/grafana      1/1     1            1           18m   grafana      grafana/grafana:11.5.2   app=grafana
deployment.apps/prometheus   1/1     1            1           25m   prometheus   prom/prometheus:v3.2.1   app=prometheus

NAME                 TYPE       CLUSTER-IP      EXTERNAL-IP   PORT(S)          AGE   SELECTOR
service/grafana      NodePort   10.100.201.59   <none>        3000:30300/TCP   18m   app=grafana
service/prometheus   NodePort   10.99.211.219   <none>        9090:30090/TCP   25m   app=prometheus

NAME                   ENDPOINTS          AGE
endpoints/grafana      10.244.0.20:3000   18m
endpoints/prometheus   10.244.0.18:9090   25m
```

## 2. Resource Requests & Limits
```
NAME       CONTAINER   CPU_REQ   MEM_REQ   CPU_LIM   MEM_LIM
backend    backend     100m      128Mi     300m      256Mi
frontend   frontend    50m       64Mi      200m      128Mi
postgres   postgres    100m      128Mi     300m      384Mi
```

## 3. Frontend, Backend API & PostgreSQL Persistence
```
Frontend HTTP: 200
Health: {"status":"ok","database":"connected"}
Books: [{"id":1,"title":"The Kubernetes Book","author":"Nigel Poulton","price":"29.99","description":"A clear, practical guide to Kubernetes architecture, Pods, Deployments, Services, storage, and real-world cluster operations.","category":"Cloud & Kubernetes","isbn":"978-1916585003","stock":15,"created_at":"2026-12-18T05:04:56.755Z"},{"id":2,"title":"Designing Data-Intensive Applications","author":"Martin Kleppmann","price":"45.00","description":"Foundational principles behind reliable, scalable, and maintainable data systems, replication, partitioning, and consensus.","category":"Distributed Systems","isbn":"978-1449373320","stock":10,"created_at":"2026-12-18T05:04:56.760Z"},{"id":3,"title":"Site Reliability Engineering","author":"Betsy Beyer, Chris Jones, Jennifer Petoff, Niall Murphy","price":"39.50","description":"How Google runs production systems with SLIs, SLOs, monitoring, alerting, incident response, and automation.","category":"Observability & SRE","isbn":"978-1491929124","stock":12,"created_at":"2026-12-18T05:04:56.763Z"},{"id":4,"title":"Prometheus: Up & Running","author":"Julien Pivotto, Brian Brazil","price":"36.00","description":"Comprehensive guide to instrumentation, PromQL queries, exporters, Kubernetes service discovery, and alerting.","category":"Monitoring","isbn":"978-1098131142","stock":18,"created_at":"2026-12-18T05:04:56.767Z"}]
Orders: [{"id":2,"orderId":"ORD-1797570978585-631","customerName":"Campus Student","totalAmount":81,"status":"CONFIRMED","createdAt":"2026-12-18T05:16:18.530Z","items":[{"bookId":2,"title":"Designing Data-Intensive Applications","author":"Martin Kleppmann","quantity":1,"unitPrice":45},{"bookId":4,"title":"Prometheus: Up & Running","author":"Julien Pivotto, Brian Brazil","quantity":1,"unitPrice":36}]},{"id":1,"orderId":"ORD-1797570818352-458","customerName":"Campus Student","totalAmount":69.49,"status":"CONFIRMED","createdAt":"2026-12-18T05:13:38.349Z","items":[{"bookId":1,"title":"The Kubernetes Book","author":"Nigel Poulton","quantity":1,"unitPrice":29.99},{"bookId":3,"title":"Site Reliability Engineering","author":"Betsy Beyer, Chris Jones, Jennifer Petoff, Niall Murphy","quantity":1,"unitPrice":39.5}]}]
```

## 4. Prometheus Targets & Three PromQL Queries
```
bookstore-backend http://backend.bookstore.svc.cluster.local:3000/metrics up
kubernetes-cadvisor https://kubernetes.default.svc:443/api/v1/nodes/minikube/proxy/metrics/cadvisor up
prometheus http://localhost:9090/metrics up
---
PromQL: sum(rate(http_requests_total[5m]))
{"status":"success","data":{"resultType":"vector","result":[{"metric":{},"value":[1797573072.737,"1.1620972276654116"]}]}}
PromQL: sum by (status_code) (http_requests_total)
{"status":"success","data":{"resultType":"vector","result":[{"metric":{"status_code":"200"},"value":[1797573072.868,"2617"]},{"metric":{"status_code":"404"},"value":[1797573072.868,"5"]},{"metric":{"status_code":"400"},"value":[1797573072.868,"4"]},{"metric":{"status_code":"500"},"value":[1797573072.868,"110"]}]}}
PromQL: sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
{"status":"success","data":{"resultType":"vector","result":[{"metric":{},"value":[1797573073.007,"0.025620205405558767"]}]}}
```

## 5. Grafana Datasource, Dashboard Panels & Alert Rule
```
{"details":{"application":"Prometheus","features":{"rulerApiEnabled":false}},"message":"Successfully queried the Prometheus API.","status":"OK"}
Dashboard: Online Bookstore Monitoring | Panels: ['HTTP Request Rate', 'HTTP Requests by Status Code', 'Backend CPU Usage', 'Backend Pod Availability / Readiness']
Rule: Online Bookstore - High HTTP 5xx Error Rate | State: inactive | Health: ok
```

## 6. Docker Images
```
IMAGE                                  ID             DISK USAGE   CONTENT SIZE   EXTRA
shreyamittal28/bookstore-backend:v1    f3eaeb2ceb7a        268MB         66.2MB        
shreyamittal28/bookstore-frontend:v1   490f0b40fdb1       73.9MB           21MB        
```
