# Arquitetura do Sistema — EtecFlow (ETEC Timetabling)

O **EtecFlow** é um sistema completo de geração e otimização automatizada de grades horárias escolares (*School Timetabling Problem*), projetado especificamente para turnos sobrepostos (**Ensino Regular** vs. **Ensino Técnico Integrado / M-Tec**), aulas geminadas, co-teaching, travamento manual e análise de qualidade.

---

## 1. Visão Geral dos Componentes

```mermaid
flowchart LR
    subgraph Cliente["Navegador Web"]
        UI["Painel Modular\n(React 19 + Tailwind v4)"]
    end

    subgraph Frontend["TimetablingFrontend (:3000 Standalone)"]
        NextSSR["Next.js 16 App Router\n(SSR, Server Actions, /api/export proxy)"]
    end

    subgraph Backend["TimetablingBackend (:8080)"]
        REST["Controllers REST\n(/api/*)"]
        Coord["SolverCoordinatorService\n(Executor dedicado + Snapshot/Commit TX)"]
        Solver["SolverService\n(MRV + Backtracking + Repair + Local Search)"]
        Export["ExportService & Analytics\n(OpenPDF + CSV + Auditoria)"]
        JPA["Spring Data JPA\n(Hibernate)"]
    end

    subgraph Database["Banco de Dados (:5432)"]
        PG[("PostgreSQL 15\netec_horarios")]
    end

    UI <-->|"Server Actions / /api/export"| NextSSR
    NextSSR <-->|"HTTP JSON & Streams (/api/*)"| REST
    REST --> Coord
    Coord --> Solver
    REST --> Export
    REST --> JPA
    Coord --> JPA
    Export --> JPA
    JPA <-->|"JDBC"| PG
```

---

## 2. Transações, Concorrência e Integridade

- **Coordenação do Solver (`SolverCoordinatorService`):**
  1. Abre uma transação **somente leitura** (`TransactionTemplate` read-only) para capturar o snapshot completo de turmas, horários, demandas, indisponibilidades, preferências e aulas travadas (`locked = true`).
  2. Executa o algoritmo de otimização (`SolverService.solveSnapshot`) fora de qualquer transação de banco, sem manter conexões JDBC presas enquanto itera tentativas e busca local.
  3. Ao término (ou cancelamento cooperativo), grava a melhor grade de forma **atômica** em uma única transação curta de escrita (`writeTx`).
  4. Operações concorrentes destrutivas ou mutações durante `RUNNING` são bloqueadas com `409 Conflict`.
- **Integridade no Banco:**
  - `ScheduleEntry` possui restrição única `uk_schedule_entry_class_timeslot (class_group_id, timeslot_id)`, impossibilitando dupla alocação para a mesma turma no nível relacional.
  - `Timeslot` possui índice e chave única `(day_of_week, start_time, end_time, shift_type)`.

---

## 3. Modelo de Dados (DER)

```mermaid
erDiagram
    PROFESSOR {
        bigint id PK
        string name UK
    }
    CLASS_GROUP {
        bigint id PK
        string name UK
        string shift_type "REGULAR | INTEGRAL"
    }
    SUBJECT {
        bigint id PK
        string name
        bigint class_group_id FK
    }
    DEMAND {
        bigint id PK
        bigint subject_id FK
        int quantity_per_week
        boolean allow_double_lesson
    }
    TIMESLOT {
        bigint id PK
        int day_of_week "1..7"
        time start_time
        time end_time
        string shift_type "REGULAR | INTEGRAL"
    }
    PROFESSOR_UNAVAILABILITY {
        bigint id PK
        bigint professor_id FK
        int day_of_week "0 (Todos) ou 1..7"
        time start_time
        time end_time
    }
    PROFESSOR_PREFERENCE {
        bigint id PK
        bigint professor_id FK
        bigint subject_id FK "Opcional (null = qualquer)"
        int day_of_week "0 (Qualquer) ou 1..7"
        time start_time "Opcional"
        time end_time "Opcional"
        int weight "1 a 10"
        string type "PREFERRED | AVOID"
    }
    SCHEDULE_ENTRY {
        bigint id PK
        bigint timeslot_id FK
        bigint class_group_id FK
        bigint subject_id FK
        boolean locked
    }

    CLASS_GROUP ||--o{ SUBJECT : "possui"
    SUBJECT ||--o| DEMAND : "gera"
    DEMAND }o--o{ PROFESSOR : "demand_professor"
    PROFESSOR ||--o{ PROFESSOR_UNAVAILABILITY : "bloqueia"
    PROFESSOR ||--o{ PROFESSOR_PREFERENCE : "prefere/evita"
    SUBJECT ||--o{ PROFESSOR_PREFERENCE : "referencia"
    TIMESLOT ||--o{ SCHEDULE_ENTRY : "aloca"
    CLASS_GROUP ||--o{ SCHEDULE_ENTRY : "pertence"
    SUBJECT ||--o{ SCHEDULE_ENTRY : "leciona"
    SCHEDULE_ENTRY }o--o{ PROFESSOR : "schedule_entry_professor"
```

---

## 4. Estrutura de Diretórios

```text
TimetablingProblem/
├── docker-compose.yaml          # PostgreSQL 15 + Backend + Frontend (healthchecks encadeados)
├── docs/                        # Documentação técnica (API, ARCHITECTURE, SOLVER, DEVELOPMENT)
├── scripts/
│   ├── start.sh / stop.sh       # Inicialização e parada no Linux/macOS (seed direto via curl)
│   ├── start.ps1 / stop.bat     # Scripts Windows
│   ├── seed*.js                 # Wrappers Node opcionais para presets da API
│   └── verify-e2e.sh            # Verificação HTTP end-to-end completa
├── TimetablingBackend/          # Java 21 + Spring Boot 4 + OpenPDF + JUnit 5/MockMvc
│   └── src/main/java/com/etec/timetabling/
│       ├── config/              # CORS configurável, SecurityHeadersFilter, GlobalExceptionHandler
│       ├── domain/              # Entidades JPA e Enums
│       ├── repository/          # Repositórios Spring Data JPA
│       ├── service/             # SolverService, SolverCoordinatorService, ExportService, Analytics, Audit, Backup
│       └── web/                 # Controllers REST (/api/*)
└── TimetablingFrontend/         # Next.js 16 Standalone + React 19 + TypeScript 5 + Vitest
    └── src/
        ├── app/                 # SSR, Server Actions, /api/export/[...slug] proxy
        ├── components/          # layout/, tabs/, modals/, ui/, Dashboard.tsx
        ├── hooks/               # useSolverPolling, useGradeData, useBackendExport
        ├── services/api.ts      # Cliente HTTP SSR
        ├── types/index.ts       # Contratos DTO
        └── utils/gradeColors.ts # Paleta cromática + testes unitários
```
