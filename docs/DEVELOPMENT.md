# Guia de Desenvolvimento, Execução e Testes

Este guia descreve como executar o projeto via Docker Compose ou localmente, aplicar presets curriculares e rodar todas as suítes de verificação automatizadas.

---

## 1. Pré-requisitos

- **Docker** e **Docker Compose** (execução containerizada ou apenas PostgreSQL local)
- **Java 21+** e Maven Wrapper (`./mvnw`) para o backend
- **Node.js 20+** e **npm** para o frontend Next.js e testes Vitest
- **curl** para scripts de inicialização e verificação E2E

---

## 2. Inicialização Rápida com Scripts (`/scripts`)

### Linux / macOS
```bash
# Modo interativo (pergunta qual preset aplicar)
./scripts/start.sh

# Modo direto via CLI:
./scripts/start.sh --seed-oficial  # Preset oficial (12 turmas, 33 professores)
./scripts/start.sh --seed-simple   # Preset simplificado (2 turmas, 3 professores)
./scripts/start.sh --no-seed       # Apenas sobe os containers

# Parar os containers:
./scripts/stop.sh
```

### Windows (PowerShell)
```powershell
.\scripts\start.ps1 -Seed oficial
.\scripts\start.ps1 -Seed simples
.\scripts\stop.ps1
```

Os scripts aguardam o healthcheck do backend (`/api/health`) e disparam o seed diretamente via HTTP (`POST /api/seed/{presetId}?reset=true`), sem exigir Node.js instalado localmente.

### Variáveis de Ambiente do Docker Compose
- `DB_PORT` (padrão `5432`), `POSTGRES_DB` (`etec_horarios`), `POSTGRES_USER` (`user`), `POSTGRES_PASSWORD` (`password`)
- `BACKEND_PORT` (padrão `8080`), `FRONTEND_PORT` (padrão `3000`)
- `APP_CORS_ALLOWED_ORIGINS` (padrão derivado de `FRONTEND_PORT`)

---

## 3. Presets e Wrappers CLI (`scripts/seed*.js`)

Os dados curriculares são mantidos diretamente no backend (`SeedPresetService`) e também podem ser acionados pela interface web na aba **Visão Geral**:

| Preset ID | Endpoint | Conteúdo |
| :--- | :--- | :--- |
| `etec-oficial` | `POST /api/seed/etec-oficial?reset=true` | 12 turmas (`1MAD`–`3MAD`, `1MDS`–`3MDS`, `1MDI`–`2MDI`, `1JOD`–`3JOD`, `1GSI`), 33 professores, 70 horários padrão |
| `simples` | `POST /api/seed/simples?reset=true` | 2 turmas (`1MDS`, `1REG`), 3 professores, 70 horários padrão |

---

## 4. Execução em Desenvolvimento Local

```bash
# 1. Subir apenas PostgreSQL
docker compose up -d db

# 2. Backend Spring Boot (porta 8080)
cd TimetablingBackend
./mvnw spring-boot:run

# 3. Frontend Next.js em outro terminal (porta 3000)
cd TimetablingFrontend
npm install
npm run dev
```

---

## 5. Testes e Verificações

### Backend (`TimetablingBackend`)
Suíte JUnit 5 com `@SpringBootTest`, `MockMvc` e `EndToEndWorkflowTests` (servidor HTTP em porta aleatória com H2):
```bash
cd TimetablingBackend
./mvnw test
./mvnw package -DskipTests
```

### Frontend (`TimetablingFrontend`)
TypeScript estrito, Vitest, ESLint e build `standalone`:
```bash
cd TimetablingFrontend
npm run typecheck
npm test
npm run lint
npm run build
```

### Verificação End-to-End (Stack rodando)
```bash
./scripts/verify-e2e.sh http://localhost:8080
```
