. "$PSScriptRoot/context.ps1"
foreach($img in 'postgres:16-alpine','localhost:5000/seta-api:v1','localhost:5000/seta-web:v1','prom/prometheus:v2.55.1','grafana/grafana:11.6.0'){
 docker pull $img
 docker image save --platform linux/amd64 $img | docker exec -i seta-control-plane ctr -n k8s.io images import --platform linux/amd64 -
}
