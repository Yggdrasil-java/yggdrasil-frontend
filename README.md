# Yggdrasil Frontend (Studio)

[![CI](https://github.com/Yggdrasil-Java/yggdrasil-frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/Yggdrasil-Java/yggdrasil-frontend/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Yggdrasil-Java/yggdrasil-frontend)](https://github.com/Yggdrasil-Java/yggdrasil-frontend/releases)
[![Angular 19](https://img.shields.io/badge/Angular-19-0B6E4F)](https://angular.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Modern 5-layer **DDD Angular 19** visual workbench for authoring, simulating, auditing, and governing **Yggdrasil** real-time decision models.

## Ecosystem

| Repository | Purpose |
| --- | --- |
| **[yggdrasil-core](https://github.com/Yggdrasil-Java/yggdrasil-core)** | Pure Java 25 rule engine, 47 operators, RAM profiling, Virtual Threads backtesting |
| **[yggdrasil-backend](https://github.com/Yggdrasil-Java/yggdrasil-backend)** | Spring Boot 4 DDD REST API, SQLite/MongoDB, L1/L2 cache, JWT RBAC, 4-Eyes, OTLP |
| **[yggdrasil-frontend](https://github.com/Yggdrasil-Java/yggdrasil-frontend)** | Angular 19 visual studio, Rule Chip Studio, BPMN 2.0 flow, 7-step Wizard, APM |
| **[yggdrasil-infra](https://github.com/Yggdrasil-Java/yggdrasil-infra)** | Docker Compose, Kubernetes Helm Chart, AWS Terraform (`sa-east-1`), LGTM alerts, k6 |

## Key Features

- **Root-Level JWT Authentication & RBAC Accounts Console** (`/`, `/accounts`): first-boot admin registration, password resets, and role management (`ADMIN`, `APPROVER`, `AUTHOR`, `VIEWER`).
- **7-Step Guided Setup Wizard** (`/wizard`): end-to-end journey from Mandator → O(1) Lists → Model & Attributes → RAM Profiling → Rules → Final Rules → Champion Go-Live.
- **Rule Chip Studio & Visual Condition Tree Builder** (`/models/:revisionId`, `/rule-builder`): scales cleanly to 30+ rules with slide-over drawer editing and semantic Pre-Go-Live Diff.
- **Live Simulator & Animated BPMN 2.0 Flow** (`/playground`): stateless Rule + JSON sandbox, 6-case fraud suite, step-by-step glowing BPMN token playback.
- **Parallel Backtesting & Historical Event Search** (`/simulations`, `/history`): Champion vs. Challenger Catch Rate, FPR, Precision, and transition matrices.
- **APM Observability Dashboard** (`/dashboard`): real-time throughput/latency SVG charts, JVM/ZGC/CPU telemetry, cache L1/L2 hit ratio, and Grafana LGTM deep links.
- **Light/Dark Theme & i18n** (`PT-BR`, `EN-US`, `ES-ES`) + Contextual Glossary popovers.

## Development

```bash
npm ci
npm run build
npx tsc -p tsconfig.app.json --noEmit
```

## Container Runtime

```bash
docker build -t yggdrasil-frontend .
docker run -p 8080:8080 -e BACKEND_URL=http://host.docker.internal:8080 yggdrasil-frontend
```
