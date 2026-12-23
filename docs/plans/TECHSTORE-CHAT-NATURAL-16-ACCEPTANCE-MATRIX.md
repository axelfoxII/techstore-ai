# TECHSTORE-CHAT-NATURAL-16 — Matriz de aceptación

> **Orden:** TECHSTORE-CHAT-NATURAL-16.
> **Estado:** matriz con evidencia **ejecutada** en esta orden. No declara aceptación del Director.
> **Versión:** 1.0 — 10 de diciembre de 2026.
> **Regla de evidencia:** `DEMOSTRADO` = ejecutado o verificado por inspección en NATURAL-16 con resultado registrado (los valores `EJECUTADO` de las tablas equivalen a `DEMOSTRADO`); `REPORTADO` = resultado histórico de NATURAL-14 no re-ejecutado; `NO DETERMINABLE` = no verificable con la evidencia disponible (proveedor real, medición o autorización separada); `PENDIENTE` = requiere decisión del Director y no se ejecutó.
> **Bandera:** `CHAT_GENERAL_QUESTIONS_ENABLED=false`.

---

## 1. Cómo leer esta matriz

- **F2-xx:** casos funcionales y de contrato de F2.
- **REG-xx:** regresión F1/T24, suites, typecheck y build.
- **DEC-xx:** decisiones y observaciones pendientes de aprobación.
- **EV-xx:** evidencia de las correcciones autorizadas C-01/C-02/C-03.

**Mapeo de clases:** todo caso `EJECUTADO` de esta matriz es evidencia **DEMOSTRADO**; ningún resultado de NATURAL-14 se reutiliza como demostración (**REPORTADO**); las llamadas reales a proveedor y las mediciones quedan **NO DETERMINABLE**.

---

## 2. Casos ejecutados

| ID | Caso | Resultado esperado | Evidencia | Resultado | Clase |
|---|---|---|---|---|---|
| **F2-01** | Bandera por defecto y parseo | `CHAT_GENERAL_QUESTIONS_ENABLED` es `false` por defecto y `true` si se define. | `chat.f2.wiring.test.ts` — «parsea la bandera y usa false por defecto». | PASS | **EJECUTADO** |
| **F2-02** | Rollback con bandera apagada | No se invoca el router; se conserva F1 + T24; una sola llamada comercial. | `chat.f2.wiring.test.ts` — «con la bandera apagada no invoca al router…». | PASS | **EJECUTADO** |
| **F2-03** | Ruta general sin herramientas | Pregunta general válida → `conversational`, sin tools, sin catálogo. | `chat.f2.wiring.test.ts` — «con la bandera activa responde una pregunta general sin herramientas». | PASS | **EJECUTADO** |
| **F2-04** | Router sin historial | El router recibe solo sistema + mensaje actual. | `chat.f2.wiring.test.ts` — «el router no recibe el historial textual». | PASS | **EJECUTADO** |
| **F2-05** | Ruta general sin catálogo | El repositorio guardado lanza si se consulta; no se consulta. | `chat.f2.wiring.test.ts` — «la ruta general no consulta el catálogo ni usa herramientas». | PASS | **EJECUTADO** |
| **F2-06** | Aclaración determinista | `computadora` → `clarification`, `equipmentType`, sin catálogo. | `chat.f2.wiring.test.ts` — «pide una aclaración determinista…»; `intent-router.test.ts` — «computadora no se mapea a laptop». | PASS | **EJECUTADO** |
| **F2-07** | Herramientas comerciales | Ruta comercial conserva las 4 herramientas y valida resultados. | `chat.f2.wiring.test.ts` — «conserva las herramientas en la ruta comercial». | PASS | **EJECUTADO** |
| **F2-08** | Recomendación autocontenida (C-02) | «¿Me recomiendas una laptop para programar?» → comercial, sin aclaración, `useCases=["programming"]`, herramientas. | `intent-router.test.ts` — prueba nueva; `chat.f2.wiring.test.ts` — «una recomendación completa no pide aclaración…». | PASS | **EJECUTADO** |
| **F2-09** | Saludo determinista | Saludo de alta confianza → `conversational` con texto social, una llamada. | `chat.f2.wiring.test.ts` — «resuelve un saludo con texto determinista…». | PASS | **EJECUTADO** |
| **F2-10** | Fallback comercial del router | Router inválido + señal comercial → ruta comercial con herramientas. | `chat.f2.wiring.test.ts` — «si el router falla pero hay señal comercial…». | PASS | **EJECUTADO** |
| **F2-11** | 503 sin clave | Pregunta general explícita sin clave → 503 `AI_NOT_CONFIGURED`. | `chat.f2.wiring.test.ts` — «propaga 503 si falta la clave…». | PASS | **EJECUTADO** |
| **F2-12** | Precedencia F1 | Con ambas banderas activas, F1 resuelve el saludo sin router. | `chat.f2.wiring.test.ts` — «F1 conserva la precedencia…». | PASS | **EJECUTADO** |
| **F2-13** | Contrato HTTP de aclaración | Endpoint devuelve `resultType: clarification`, `status: ok`, productos vacíos. | `chat.f2.wiring.test.ts` — «publica la aclaración con el contrato aditivo por HTTP». | PASS | **EJECUTADO** |
| **F2-14** | Regresiones del validador (C-03) | Explicaciones generales legítimas se aceptan. | `conversational-response.test.ts` — «acepta explicaciones generales…». | PASS | **EJECUTADO** |
| **F2-15** | Comportamiento conservador (H-07b) | «unidades»/«disponible» se rechazan como comerciales; queda documentado. | `conversational-response.test.ts` — «documenta el comportamiento conservador…». | PASS | **EJECUTADO** |

---

## 3. Regresión y calidad

| ID | Caso | Comando | Resultado | Clase |
|---|---|---|---|---|
| **REG-01** | Pruebas F2 específicas | `npx vitest run tests/intent-router.test.ts tests/conversational-response.test.ts tests/chat.f2.wiring.test.ts` | **3 archivos / 48 pruebas PASS** | **EJECUTADO** |
| **REG-02** | Suite backend completa | `npm test` | **27 archivos / 409 pruebas PASS** | **EJECUTADO** |
| **REG-03** | Backend typecheck | `npm run typecheck` | **PASS** | **EJECUTADO** |
| **REG-04** | Backend build | `npm run build` | **PASS** | **EJECUTADO** |
| **REG-05** | Frontend tests | `npm test -- --watch=false --browsers=ChromeHeadless` | **54/54 SUCCESS** | **EJECUTADO** |
| **REG-06** | Frontend build | `npm run build` | **PASS** | **EJECUTADO** |
| **REG-07** | T24 comercial | `npm run verify:commercial` | **13/13 PASS** | **EJECUTADO** |
| **REG-08** | F1 preservada | Cambios solo en pruebas/comentario/documentación; suite completa PASS. | **PASS** | **EJECUTADO** (estático + suite) |
| **REG-09** | Bandera en `false` | `env.ts` `.default('false')`; `.env.example` `false`; sin cambios. | **CONFIRMADO** | **EJECUTADO** (inspección) |

---

## 4. Correcciones autorizadas

| ID | Corrección | Evidencia | Estado |
|---|---|---|---|
| **EV-01** | C-01 / H-04: registro v1.2, ARCHITECTURE v1.9, comentarios de `router.ts` e `intent-router.ts`, NATURAL-14 registrada. | Documentos y comentarios. | **COMPLETADA** |
| **EV-02** | C-02 / H-06: prueba unitaria + integración de recomendación. | F2-08; 2 pruebas. | **COMPLETADA** |
| **EV-03** | C-03 / H-07: regresiones del validador. | F2-14, F2-15; 2 pruebas. | **COMPLETADA (pruebas); H-07b pendiente** |

---

## 5. Decisiones pendientes de aprobación (no ejecutadas)

| ID | Decisión | Estado | Evidencia de recomendación |
|---|---|---|---|
| **DEC-01** | N11-02 temperatura 0 | **PENDIENTE** | Resolución §3.1. |
| **DEC-02** | N11-03 `max_tokens` 300 y truncamiento | **PENDIENTE** | Resolución §3.2. |
| **DEC-03** | N11-04 JSON mode opcional | **PENDIENTE** | Resolución §3.3. |
| **DEC-04** | N11-05 umbrales y máximo 2 | **PENDIENTE** | Resolución §3.4. |
| **DEC-05** | DA-01 textos canónicos | **PENDIENTE** | Resolución §3.5. |
| **DEC-06** | DA-04/N11-09/H-02 servicios de tienda | **PENDIENTE** | Resolución §3.6. |
| **DEC-07** | H-01 errores HTTP del proveedor | **PENDIENTE** | Resolución §3.7. |
| **DEC-08** | H-03 confianza media | **PENDIENTE** | Resolución §3.8. |
| **DEC-09** | H-05 campos faltantes | **PENDIENTE** | Resolución §3.9. |
| **DEC-10** | H-07b política del validador | **PENDIENTE** | Resolución §3.10. |

---

## 6. Resultados no ejecutados

| Caso | Motivo | Clase |
|---|---|---|
| Llamada real a DeepSeek (JSON mode, calidad, latencia) | Prohibida por NATURAL-16. | **NO DETERMINABLE** |
| Pruebas contra DynamoDB real/AWS | Prohibidas. | **NO DETERMINABLE** |
| Despliegue o E2E con servicios externos | Prohibido. | **NO DETERMINABLE** |
| Campaña de coste/latencia | Requiere DA-06 y proveedor real. | **NO DETERMINABLE** |

---

## 7. Dictamen de la matriz

- Todos los casos ejecutados en NATURAL-16 resultaron **PASS** (evidencia **DEMOSTRADO**).
- Las correcciones autorizadas C-01, C-02 y C-03 están **completadas** (**DEMOSTRADO**).
- Las decisiones funcionales pendientes están **documentadas y no implementadas** (**NO EJECUTADO / PENDIENTE**).
- F1, T24 y la bandera `false` están **preservados** (**DEMOSTRADO**).
- El comportamiento real del proveedor (JSON mode, calidad, latencia, coste) es **NO DETERMINABLE** en esta orden.
- **NATURAL-16 técnicamente completada; F2 no se declara cerrada; aceptación del Director pendiente.**

**Fin de la matriz de aceptación NATURAL-16.**
