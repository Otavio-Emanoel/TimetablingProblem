# Referência da API REST — TimetablingBackend

O backend expõe uma API RESTful sob o prefixo `/api` (porta padrão `8080`). Operações de escrita estruturais ou destrutivas retornam `409 Conflict` enquanto o solver estiver em execução (`RUNNING`).

---

## 1. Saúde, Resumo, Backup e Reset (`/api`)

| Método | Endpoint | Status | Descrição |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | `200 / 503` | Verifica conectividade com o banco (`{"status":"UP","database":"UP","timestamp":"..."}`). |
| `GET` | `/api/summary` | `200` | Retorna contadores gerais (`timeslots`, `professors`, `classGroups`, `subjects`, `lessons`, `demands`, `scheduleEntries`, `unavailabilities`, `preferences`). |
| `GET` | `/api/backup` | `200` | Exporta snapshot JSON completo incluindo estado `locked` das aulas. |
| `POST` | `/api/backup` | `200 / 400 / 409` | Restaura snapshot JSON validando referências e unicidade transacionalmente. |
| `DELETE` | `/api/reset` | `204 / 409` | Limpa todos os registros do banco em ordem referencial segura. |

---

## 2. Professores (`/api/professors`)

| Método | Endpoint | Status | Descrição |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/professors` | `200` | Lista professores em ordem alfabética. |
| `GET` | `/api/professors/{id}` | `200 / 404` | Busca um professor pelo ID. |
| `POST` | `/api/professors` | `201 / 400 / 409` | Cadastra professor (`name` único). |
| `PUT` | `/api/professors/{id}` | `200 / 404 / 409` | Atualiza nome do professor. |
| `DELETE` | `/api/professors/{id}` | `204 / 404 / 409` | Remove professor e limpa vínculos em demandas, grades, indisponibilidades e preferências. |

---

## 3. Turmas (`/api/class-groups`)

| Método | Endpoint | Status | Descrição |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/class-groups` | `200` | Lista turmas ordenadas por nome. |
| `GET` | `/api/class-groups/{id}` | `200 / 404` | Busca turma pelo ID. |
| `POST` | `/api/class-groups` | `201 / 400 / 409` | Cria turma (`shiftType`: `"REGULAR"` ou `"INTEGRAL"`). |
| `PUT` | `/api/class-groups/{id}` | `200 / 404 / 409` | Atualiza turma e limpa entradas de grade incompatíveis se o turno mudar. |
| `DELETE` | `/api/class-groups/{id}` | `204 / 404 / 409` | Remove turma e entidades dependentes em cascata. |

---

## 4. Matérias (`/api/subjects`)

| Método | Endpoint | Status | Descrição |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/subjects?classGroupId={id}` | `200` | Lista matérias (todas ou filtradas por turma). |
| `GET` | `/api/subjects/{id}` | `200 / 404` | Busca matéria por ID. |
| `POST` | `/api/subjects` | `201 / 400 / 409` | Cria matéria vinculada a `classGroupId`. |
| `PUT` | `/api/subjects/{id}` | `200 / 404 / 409` | Atualiza nome ou turma da matéria. |
| `DELETE` | `/api/subjects/{id}` | `204 / 404 / 409` | Remove matéria, demandas e alocações associadas. |

---

## 5. Demandas (`/api/demands`)

| Método | Endpoint | Status | Descrição |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/demands?classGroupId={id}&professorId={id}` | `200` | Lista demandas com filtro opcional por turma ou professor. |
| `GET` | `/api/demands/{id}` | `200 / 404` | Busca demanda específica por ID. |
| `POST` | `/api/demands` | `201 / 400 / 409` | Cria demanda semanal (`subjectId`, `professorIds`, `quantityPerWeek`, `allowDoubleLesson`). |
| `PUT` | `/api/demands/{id}` | `200 / 400 / 404` | Atualiza carga semanal, geminação e professores. |
| `DELETE` | `/api/demands/{id}` | `204 / 404 / 409` | Remove demanda. |

---

## 6. Horários / Timeslots (`/api/timeslots`)

| Método | Endpoint | Status | Descrição |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/timeslots?shiftType={tipo}` | `200` | Lista horários ordenados por turno, dia (`1..7`) e hora inicial. |
| `GET` | `/api/timeslots/{id}` | `200 / 404` | Busca horário por ID. |
| `POST` | `/api/timeslots` | `201 / 400 / 409` | Cria horário (`dayOfWeek` `1..7` ou nome do dia, `startTime`, `endTime`, `shiftType`). |
| `PUT` | `/api/timeslots/{id}` | `200 / 400 / 404 / 409` | Atualiza faixa de horário validando unicidade e intervalo (`startTime < endTime`). |
| `POST` | `/api/timeslots/padrao` | `200 / 409` | Gera de forma idempotente os **70 horários padrão da ETEC** (`REGULAR` + `INTEGRAL`, Seg–Sex). |
| `DELETE` | `/api/timeslots/{id}` | `204 / 404 / 409` | Remove horário e entradas alocadas nele. |
| `DELETE` | `/api/timeslots/turno/{shiftType}` | `204 / 409` | Remove todos os horários e alocações de um turno (`REGULAR` ou `INTEGRAL`). |

---

## 7. Indisponibilidades (`/api/unavailability`)

| Método | Endpoint | Status | Descrição |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/unavailability?professorId={id}` | `200` | Lista bloqueios (todos ou de um professor). |
| `GET` | `/api/unavailability/{id}` | `200 / 404` | Busca bloqueio por ID. |
| `POST` | `/api/unavailability` | `201 / 400 / 409` | Cria bloqueio (`dayOfWeek = 0` aplica a todos os dias `1..7`). |
| `PUT` | `/api/unavailability/{id}` | `200 / 400 / 404 / 409` | Atualiza dia, intervalo ou professor de uma indisponibilidade. |
| `DELETE` | `/api/unavailability/{id}` | `204 / 404 / 409` | Remove bloqueio. |

---

## 8. Preferências (`/api/preferences`)

| Método | Endpoint | Status | Descrição |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/preferences` | `200` | Lista todas as preferências. |
| `GET` | `/api/preferences/{id}` | `200 / 404` | Busca preferência por ID. |
| `GET` | `/api/preferences/professor/{id}` | `200 / 404` | Lista preferências de um professor. |
| `POST` | `/api/preferences` | `200 / 400` | Cria preferência (`type`: `PREFERRED` ou `AVOID`, `weight`: `1..10`, `subjectId` opcional). |
| `PUT` | `/api/preferences/{id}` | `200 / 400 / 404` | Atualiza preferência validando duplicidade (incluindo `subjectId`). |
| `DELETE` | `/api/preferences/{id}` | `204 / 404` | Remove preferência. |

---

## 9. Seeds Curriculares (`/api/seed`)

| Método | Endpoint | Status | Descrição |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/seed/presets` | `200` | Lista presets disponíveis (`etec-oficial` e `simples`). |
| `POST` | `/api/seed/{presetId}?reset={bool}` | `200 / 404 / 409` | Popula o banco com o preset escolhido (`etec-oficial`: 12 turmas / 33 professores; `simples`: 2 turmas / 3 professores). |

---

## 10. Motor Solver (`/api/solver`)

| Método | Endpoint | Status | Descrição |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/solver/validar` | `200` | Validação rápida pré-solver de demandas vs. slots disponíveis. |
| `GET` | `/api/solver/diagnostico` | `200` | Relatório estruturado (`ERROR`, `WARNING`, `INFO`) detectando demandas sem professor, gargalos de capacidade e excesso de carga. |
| `POST` | `/api/solver/iniciar` | `202 / 400 / 409` | Inicia execução em background com opções opcionais: `{"maxAttempts":25,"seed":42,"preserveLocked":true,"optimizeWindows":true}`. |
| `POST` | `/api/solver/cancelar` | `200` | Solicita interrupção cooperativa da execução em andamento. |
| `GET` | `/api/solver/status` | `200` | Retorna estado (`IDLE`, `RUNNING`, `COMPLETED`, `CANCELLED`, `ERROR`), `attempt`, `maxAttempts`, `elapsedMs`, `scheduled`, `unscheduled` e `details`. |

---

## 11. Grade Horária & Auditoria (`/api/grade`)

| Método | Endpoint | Status | Descrição |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/grade/{classGroupId}` | `200 / 404` | Lista aulas alocadas da turma (`id`, `subjectId`, `timeslotId`, `dayOfWeek`, `startTime`, `endTime`, `subject`, `professors`, `locked`). |
| `GET` | `/api/grade/todas` | `200` | Retorna mapa completo de todas as turmas cadastradas. |
| `GET` | `/api/grade/turmas/resumo` | `200` | Resumo de ocupação por turma. |
| `GET` | `/api/grade/professor/{professorId}` | `200 / 404` | Agenda semanal completa do professor. |
| `GET` | `/api/grade/professores` | `200` | Agendas de todos os professores. |
| `GET` | `/api/grade/auditoria` | `200` | Auditoria completa (`qualityScore` `0–100`, `totalWindows` almoço-aware, conflitos de turma/professor, violações de indisponibilidade, demandas faltantes e estatísticas por docente). |
| `POST` | `/api/grade/validar-movimento` | `200 / 400` | Simula movimentação ou troca (`swap`) sem alterar o banco. |
| `POST` | `/api/grade/mover` | `200 / 400 / 409` | Move ou realiza *swap* seguro entre dois slots da turma (`force` opcional). |
| `POST` | `/api/grade/entry` | `201 / 400 / 409` | Insere manualmente uma aula em `(classGroupId, subjectId, timeslotId)` validando turno e conflitos (`locked` opcional). |
| `PATCH` | `/api/grade/entry/{id}/lock` | `200 / 404` | Alterna trava manual (`{"locked": true | false}`). |
| `DELETE` | `/api/grade/entry/{id}` | `204 / 404 / 409` | Remove entrada individual da grade. |
| `DELETE` | `/api/grade/turma/{classGroupId}` | `204 / 404 / 409` | Limpa a grade de uma turma específica. |
| `DELETE` | `/api/grade` | `204 / 409` | Limpa todas as grades alocadas. |

---

## 12. Analytics e Exportação (`/api/analytics` e `/api/export`)

| Método | Endpoint | Status | Descrição |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/analytics/overview` | `200` | Indicadores globais da escola e taxa de ocupação. |
| `GET` | `/api/analytics/professors/workload` | `200` | Carga horária semanal, dias ativos e janelas por professor. |
| `GET` | `/api/analytics/subjects/themes` | `200` | Distribuição de aulas por área de conhecimento. |
| `GET` | `/api/analytics/availability-matrix` | `200` | Matriz dia × faixa horária de ocupação docente. |
| `GET` | `/api/export/pdf/turma/{id}` | `200 / 404` | PDF OpenPDF da grade de uma turma. |
| `GET` | `/api/export/pdf/todas` | `200` | PDF consolidado de todas as turmas. |
| `GET` | `/api/export/pdf/professor/{id}` | `200 / 404` | PDF individual da agenda de um professor. |
| `GET` | `/api/export/pdf/professores` | `200` | PDF consolidado de todos os professores. |
| `GET` | `/api/export/csv/turma/{id}` | `200 / 404` | CSV UTF-8 da grade da turma. |
| `GET` | `/api/export/csv/professor/{id}` | `200 / 404` | CSV UTF-8 da agenda do professor. |
| `GET` | `/api/export/csv/todas` | `200` | CSV consolidado de todas as turmas. |
