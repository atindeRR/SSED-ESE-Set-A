#!/usr/bin/env bash
# Step 1: install kubectl, minikube, helm (if missing) and start a Minikube cluster.
# Works inside GitHub Codespaces or any Linux machine that has Docker.
set -euo pipefail

if ! command -v kubectl >/dev/null 2>&1; then
  echo ">> Installing kubectl"
  curl -fsSLo /tmp/kubectl "https://dl.k8s.io/release/$(curl -fsSL https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl"
  sudo install -m 0755 /tmp/kubectl /usr/local/bin/kubectl
fi
if ! command -v minikube >/dev/null 2>&1; then
  echo ">> Installing minikube"
  curl -fsSLo /tmp/minikube https://storage.googleapis.com/minikube/releases/latest/minikube-linux-amd64
  sudo install -m 0755 /tmp/minikube /usr/local/bin/minikube
fi
if ! command -v helm >/dev/null 2>&1; then
  echo ">> Installing helm"
  curl -fsSL https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-3 | bash
fi

# Give Minikube most of the machine (leave 1 CPU and ~40% RAM for Docker builds / VS Code)
CPUS=$(nproc)
MK_CPUS=$(( CPUS > 2 ? CPUS - 1 : 2 ))
MEM_MB=$(( $(awk '/MemTotal/ {print $2}' /proc/meminfo) / 1024 ))
MK_MEM=$(( MEM_MB * 6 / 10 ))
[ "$MK_MEM" -gt 10240 ] && MK_MEM=10240

echo ">> Starting minikube with ${MK_CPUS} CPUs and ${MK_MEM}MB RAM"
minikube start --driver=docker --cpus="${MK_CPUS}" --memory="${MK_MEM}mb"
minikube addons enable ingress
minikube addons enable metrics-server

kubectl version
kubectl get nodes -o wide
kubectl get storageclass
