# TimetablingFrontend (EtecFlow Web)

Interface administrativa em **Next.js 16 (App Router)**, **React 19**, **TypeScript 5** e **Tailwind CSS v4** para operação completa do sistema EtecFlow.

---

## Estrutura do Projeto (`src/`)

```text
src/
├── app/
│   ├── api/export/[...slug]/   # Proxy streaming seguro para PDF/CSV do backend + teste Vitest
│   ├── globals.css            # Estilos globais Tailwind v4 e regras @media print
│   ├── layout.tsx             # RootLayout
│   ├── page.tsx               # SSR loader com query params (?tab=, ?classId=) e estado online
│   └── server-actions.ts      # Server Actions tipadas com tratamento de erro explícito
├── components/
│   ├── layout/                # navItems.ts, Sidebar.tsx, MobileNav.tsx
│   ├── modals/                # EntityModals.tsx, ManualEntryModal.tsx, SeedPresetModal.tsx, SolverProgressModal.tsx
│   ├── tabs/                  # 12 abas modulares (OverviewTab, ClassGradeTab, ProfessorGradeTab, AllGradesTab, AuditAndAnalyticsTab e cadastros/regras)
│   ├── ui/                    # Primitivos acessíveis (Modal <dialog>, ConfirmDialog, Toast, StatCard, ActionButton, EmptyState, TableHeader)
│   └── Dashboard.tsx          # Orquestrador modular principal
├── hooks/
│   ├── useBackendExport.ts    # Download binário via /api/export/[...slug]
│   ├── useGradeData.ts        # Cache e recarregamento de grades, auditoria, diagnóstico e analytics
│   └── useSolverPolling.ts    # Ciclo validação -> início -> polling -> cancelamento do solver
├── services/api.ts            # Cliente HTTP SSR e helpers tipados
├── types/index.ts             # Contratos TypeScript espelhando DTOs do backend
└── utils/gradeColors.ts       # Paleta por área de conhecimento (+ gradeColors.test.ts)
```

---

## Variáveis de Ambiente

- `API_BASE_URL`: URL interna usada pelo servidor Next.js (SSR, Server Actions e Route Handler `/api/export`), ex.: `http://backend:8080` no Docker ou `http://localhost:8080` local.
- `NEXT_PUBLIC_API_URL`: fallback opcional público para ambiente local.

---

## Comandos

```bash
npm install
npm run dev         # Servidor de desenvolvimento (http://localhost:3000)
npm run typecheck   # Verificação estrita TypeScript (tsc --noEmit)
npm test            # Testes unitários com Vitest
npm run lint        # ESLint (incluindo regras React 19)
npm run build       # Build de produção standalone (.next/standalone/server.js)
```
