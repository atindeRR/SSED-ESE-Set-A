# Q1 Deployment & Verification Evidence

## 1. Pods (`kubectl get pods -n bookstore -o wide`)

```text
NAME                        READY   STATUS    RESTARTS      AGE   IP            NODE       NOMINATED NODE   READINESS GATES
backend-6b4b799bb4-f7lvq    1/1     Running   3 (59s ago)   83s   10.244.0.8    minikube   <none>           <none>
frontend-85586964fc-4sh2r   1/1     Running   0             83s   10.244.0.10   minikube   <none>           <none>
postgres-6649868776-ljvv2   1/1     Running   0             83s   10.244.0.9    minikube   <none>           <none>
```

## 2. Services (`kubectl get svc -n bookstore`)

```text
NAME       TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)        AGE
backend    ClusterIP   10.104.109.35   <none>        3000/TCP       83s
frontend   NodePort    10.96.248.171   <none>        80:30080/TCP   83s
postgres   ClusterIP   10.105.2.241    <none>        5432/TCP       83s
```

## 3. PersistentVolumeClaim (`kubectl get pvc -n bookstore`)

```text
NAME           STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS   VOLUMEATTRIBUTESCLASS   AGE
postgres-pvc   Bound    pvc-20d2a421-5acf-4d6e-8f20-c744a72ff305   1Gi        RWO            standard       <unset>                 83s
```

## 4. Ingress (`kubectl get ingress -n bookstore`)

```text
NAME                CLASS   HOSTS   ADDRESS        PORTS   AGE
bookstore-ingress   nginx   *       192.168.49.2   80      83s
```

## 5. API Verification (via `kubectl port-forward -n bookstore svc/frontend 18080:80`)

### `GET /api/books`

```json
[{"id":1,"title":"The Kubernetes Book","author":"Nigel Poulton","price":"29.99","created_at":"2026-12-18T05:03:19.802Z"},{"id":2,"title":"Designing Data-Intensive Applications","author":"Martin Kleppmann","price":"45.00","created_at":"2026-12-18T05:03:19.802Z"}]
```

### `POST /api/orders` (body: `{"bookIds":[1]}`)

```json
{"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-1797570243423"}
```
