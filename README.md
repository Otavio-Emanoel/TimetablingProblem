# EtecFlow — Sistema de Alocação e Otimização de Grade Horária (ETEC)

Sistema *full-stack* completo para gestão curricular, modelagem de restrições e geração automatizada de grades horárias escolares (*School Timetabling Problem*), adaptado à realidade da ETEC com turnos sobrepostos (**Ensino Regular** e **Ensino Técnico Integrado / M-Tec**), aulas geminadas, co-teaching (múltiplos professores na mesma disciplina), travamento manual de aulas e otimização de janelas.

---

## Principais Funcionalidades

- **Motor de Otimização Assíncrono (Multi-Start + MRV + Local Search):**
  - Execução em *thread* dedicada (`SolverCoordinatorService`) com leitura via snapshot transacional e persistência atômica final, mantendo o estado observável em tempo real (`/api/solver/status`) com suporte a cancelamento (`/api/solver/cancelar`).
  - Parâmetros configuráveis: `maxAttempts`, `seed` determinística, `preserveLocked` (preserva aulas travadas com cadeado) e `optimizeWindows` (busca local pós-construção em 2 passadas).
  - Previne choques de turma, choques de professores (incluindo co-teaching), sobreposições entre turnos `REGULAR` e `INTEGRAL`, e indisponibilidades (`dayOfWeek = 0` ou dia específico).
  - Contabiliza intervalo de almoço (`12:30`–`13:30`) sem penalizar transição natural como janela ociosa.
- **Gestão e Edição Manual de Grades:**
  - Drag & click (`move/swap`) com pré-validação de conflitos (`/api/grade/validar-movimento`), criação manual de entrada (`/api/grade/entry`), travamento/destravamento individual (`PATCH /api/grade/entry/{id}/lock`) e limpeza por turma ou global.
- **Auditoria, Diagnóstico e Analytics:**
  - Diagnóstico pré-solver (`/api/solver/diagnostico`), auditoria pós-solver com score `0–100` (`/api/grade/auditoria`), carga docente, distribuição de áreas e matriz semanal (`/api/analytics/*`).
- **Exportação Backend Nativa (PDF & CSV):**
  - PDFs gerados no backend Java com **OpenPDF** (turma individual, todas as turmas, professor individual e todos os professores) e arquivos **CSV** UTF-8 com BOM, servidos em streaming via proxy `/api/export/[...slug]` do Next.js.
- **Presets Oficiais, Backup e Portabilidade:**
  - Presets nativos no backend (`etec-oficial` com 12 turmas e 33 professores; `simples` com 2 turmas) e exportação/restauração completa em JSON (`/api/backup`).

---

## Stack Tecnológica

- **Backend:** Java 21, Spring Boot 4.0.2, Spring Data JPA / Hibernate, OpenPDF 2.0.3, Bean Validation.
- **Banco de Dados:** PostgreSQL 15 (produção/Docker) e H2 em memória (suíte de testes).
- **Frontend:** Next.js 16 (App Router + `output: "standalone"`), React 19, TypeScript 5, Tailwind CSS v4, Lucide Icons, Vitest.
- **Infraestrutura:** Docker & Docker Compose com healthchecks encadeados (`db` -> `backend` -> `frontend`).

---

## Guia Rápido (Quick Start)

### 1. Subir via Script Automatizado

```bash
# Linux / macOS (sobe Docker Compose e aplica preset opcional via REST)
./scripts/start.sh --seed-oficial

# Outras opções:
./scripts/start.sh --seed-simple
./scripts/start.sh --no-seed

# Para parar os containers:
./scripts/stop.sh
```

No Windows (PowerShell):
```powershell
.\scripts\start.ps1 -Seed oficial
```

### 2. Acessar a Aplicação

- **Painel Web (Frontend):** `http://localhost:3000`
- **API REST (Backend):** `http://localhost:8080/api/health`

### 3. Verificação End-to-End e Testes

```bash
# Backend (JUnit 5 + MockMvc + HTTP E2E)
cd TimetablingBackend && ./mvnw test

# Frontend (TypeScript + Vitest + ESLint + Next build)
cd TimetablingFrontend && npm run typecheck && npm test && npm run lint && npm run build

# Smoke/E2E com backend em execução
./scripts/verify-e2e.sh http://localhost:8080
```

---

## Documentação Técnica

- **[Arquitetura do Sistema](docs/ARCHITECTURE.md)**
- **[Referência da API REST](docs/API.md)**
- **[Funcionamento do Solver](docs/SOLVER.md)**
- **[Guia de Desenvolvimento e Testes](docs/DEVELOPMENT.md)**
- **[Frontend README](TimetablingFrontend/README.md)**
