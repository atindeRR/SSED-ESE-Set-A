# Dependencies and Environment Inventory

## 1. Host & CLI Tools Inspected

| Tool | Status | Observed Version / Details |
|---|---|---|
| OS | Installed | Windows (WSL2 default distro: `Ubuntu`, version `1`) |
| Git | Installed | `git version 2.54.0.windows.1` |
| GitHub CLI (`gh`) | Installed & Authenticated | `gh version 2.98.0`, logged in as `mukesh9555` |
| Node.js | Installed | `v24.15.0` |
| npm | Installed | `11.12.1` |
| Docker CLI / Desktop | Installed (Daemon Stopped) | Docker `29.9.3` (`C:\Users\Lenovo\AppData\Local\Programs\DockerDesktop\resources\bin\docker.exe`); `dockerDesktopLinuxEngine` pipe not running |
| `kubectl` | Installed (No Active Context) | Client `v1.36.1` (Kustomize `v5.8.1`), no cluster context currently configured |
| `helm` | Not Installed | Required or optional (can install via `choco`/`winget` or use raw K8s manifests) |
| `minikube` | Not Installed | — |
| `kind` | Not Installed | — |

## 2. Backend Application Dependencies (`backend/package.json`)

- **Package**: `bookstore-api` (`1.0.0`, ESM `"type": "module"`)
- **Lockfile**: Not present in starter repo (to be generated with `npm install --package-lock-only` / `npm install`)
- **Runtime Dependencies**:
  - `cors`: `^2.8.5`
  - `express`: `^4.21.2`
  - `pg`: `^8.13.1`
  - `prom-client`: `^15.1.3`

## 3. Frontend Application Dependencies (`frontend/package.json`)

- **Package**: `bookstore-frontend` (`1.0.0`, ESM `"type": "module"`)
- **Lockfile**: Not present in starter repo (to be generated with `npm install`)
- **Runtime Dependencies**:
  - `react`: `^18.3.1`
  - `react-dom`: `^18.3.1`
- **Dev Dependencies**:
  - `@vitejs/plugin-react`: `^4.3.4`
  - `vite`: `^5.4.11`

## 4. Environment Variables (`.env.example`)

- `POSTGRES_DB=bookstore`
- `POSTGRES_USER=bookstore`
- `POSTGRES_PASSWORD=change-me`
- `DATABASE_URL=postgresql://bookstore:change-me@db:5432/bookstore`
- `PORT=3000`
