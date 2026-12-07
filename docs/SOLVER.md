# Motor de Otimização (Solver) — Funcionamento Técnico

O motor de geração de grade horária combina alocação construtiva heurística (**MRV — Minimum Remaining Values**), **backtracking**, **fase de reparo**, **múltiplas tentativas configuráveis (Multi-Start)** com *seed* determinística e **busca local em 2 passadas** para minimização de janelas. A execução é coordenada por `SolverCoordinatorService` sobre um snapshot transacional imutável em memória.

---

## 1. Regras de Negócio e Restrições

### Restrições Rígidas (Hard Constraints)
1. **Conflito de Turma:** Uma turma não pode possuir duas aulas sobrepostas no mesmo dia.
2. **Conflito de Professor (e Co-Teaching):** Nenhum docente da demanda pode lecionar em outra turma em intervalo de tempo com interseção (`startTime < otherEnd && endTime > otherStart`).
3. **Sobreposição de Turnos (`REGULAR` vs. `INTEGRAL`):**
   - Manhã (`08:00`–`12:30`): horários sobrepostos bloqueiam professores em ambos os turnos.
   - Almoço (`12:30`–`13:20`/`13:30`): faixa da 6ª aula do `REGULAR` e intervalo do `INTEGRAL`.
   - Tarde (`13:30`–`16:00`): exclusiva do turno `INTEGRAL`.
4. **Indisponibilidade (`ProfessorUnavailability`):** Bloqueia o dia específico (`1..7`) ou expande `dayOfWeek = 0` para todos os dias `1..7`.
5. **Aulas Travadas (`preserveLocked = true`):** Entradas com `locked = true` são pré-alocadas no início de cada tentativa e abatidas da demanda restante.

### Restrições Leves e Pontuação
- **Aulas Duplas Geminadas (`allowDoubleLesson = true`):** Pares consecutivos no mesmo dia sem intervalo não-almoço no meio.
- **Intervalo de Almoço (`12:30`–`13:30`):** A transição manhã -> almoço -> tarde (quando não há aulas omitidas no intervalo) não é contada como janela ociosa nem na pontuação nem na auditoria (`countGapWindows`).
- **Preferências (`ProfessorPreference`):** Ponderação por `weight` (`1..10`), suporte a disciplina opcional (`subjectId`) e checagem por sobreposição horária, diferenciando `PREFERRED` e `AVOID`.
- **Jitter Determinístico:** Pré-computado em `IdentityHashMap` antes da ordenação MRV para evitar violações do contrato estrito de ordenação do `TimSort`.

---

## 2. Fluxo de Execução e Busca Local

```mermaid
flowchart TD
    Start(["POST /api/solver/iniciar"]) --> Snapshot["Read-Only TX:\nCapturar Snapshot (turmas, slots,\ndemandas, bloqueios, travas)"]
    Snapshot --> Prep["Pré-alocar aulas locked\n(se preserveLocked=true)"]
    Prep --> Loop{"Tentativa 1 .. maxAttempts\n(ou cancelamento)"}
    Loop --> Order["Ordenar unidades pendentes\n(Duplas -> MRV + Jitter -> Carga Docente)"]
    Order --> Construct["Construção Round-Robin\n+ Backtracking + Repair Phase"]
    Construct --> Local{"optimizeWindows=true?"}
    Local -- Sim --> TwoPass["Busca Local (até 2 passadas):\nMove aulas não-travadas para reduzir\njanelas e melhorar preferências"]
    Local -- Não --> Eval
    TwoPass --> Eval["Comparar melhor solução\n(unscheduled, janelas, score)"]
    Eval --> Loop
    Loop --> Commit["Write TX Atômica:\nSubstitui grade preservando locked\ne publica Auditoria Final"]
```
