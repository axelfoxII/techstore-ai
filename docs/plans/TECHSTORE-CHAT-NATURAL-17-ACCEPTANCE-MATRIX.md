# TECHSTORE-CHAT-NATURAL-17 — Matriz de aceptación (parcial)

> **Orden:** TECHSTORE-CHAT-NATURAL-17.
> **Estado:** evidencia **ejecutada** para H-01; H-05 y el resto de decisiones funcionales quedan **pendientes de ratificación** y no se ejecutaron. No declara aceptación del Director ni cierre de F2.
> **Versión:** 1.1 — 10 de diciembre de 2026.
> **Regla de evidencia:** `DEMOSTRADO` = ejecutado o verificado por inspección en NATURAL-17; `REPORTADO` = histórico no re-ejecutado; `NO DETERMINABLE` = requiere proveedor real o medición; `PENDIENTE` = requiere decisión del Director.
> **Bandera:** `CHAT_GENERAL_QUESTIONS_ENABLED=false`.

---

## 1. Casos H-01 (errores del proveedor)

| ID | Caso | Resultado esperado | Evidencia | Resultado | Clase |
|---|---|---|---|---|---|
| **H01-01** | La ruta general propaga 502 | `rejects` con `statusCode: 502`, `code: UPSTREAM_ERROR` | `conversational-response.test.ts` | PASS | **DEMOSTRADO** |
| **H01-02** | La ruta general propaga 504 | `rejects` con `statusCode: 504`, `code: UPSTREAM_TIMEOUT` | `conversational-response.test.ts` | PASS | **DEMOSTRADO** |
| **H01-03** | `ChatService.chat` propaga 502 | `rejects` con 502 | `chat.f2.wiring.test.ts` | PASS | **DEMOSTRADO** |
| **H01-04** | `ChatService.chat` propaga 504 | `rejects` con 504 | `chat.f2.wiring.test.ts` | PASS | **DEMOSTRADO** |
| **H01-05** | Endpoint HTTP devuelve 502 | HTTP 502 + `status: error`, `code: UPSTREAM_ERROR` | `chat.f2.wiring.test.ts` | PASS | **DEMOSTRADO** |
| **H01-06** | Respuesta inválida del modelo mantiene fallback | `source: fallback`, sin datos comerciales | `conversational-response.test.ts` | PASS | **DEMOSTRADO** |
| **H01-R** | Fallo del proveedor en el router | No modificado; puede devolver 200 con aclaración | Diseño §3.3 | **PENDIENTE de decisión** | **NO DETERMINADO** |

---

## 2. Casos H-05 (campos faltantes) — propuestos, no ejecutados

| ID | Caso | Resultado esperado si se ratifica | Evidencia actual | Estado |
|---|---|---|---|---|
| **H05-01** | «No sé qué necesito, quiero algo para programar» | Pide categoría; no repite uso; conserva `useCases=["programming"]` | No implementado | **PENDIENTE** |
| **H05-02** | Intención `unknown` con `category` conocida | Ruta general, sin aclaración | No implementado | **PENDIENTE** |
| **H05-03** | «No sé qué necesito» sin uso detectado | Pide uso | No implementado | **PENDIENTE** |
| **H05-04** | Patrón «no sé» con acento | Se corrige el límite del patrón | No implementado | **PENDIENTE** |

`intent-router.ts` y `intent-router.test.ts` conservan sus hashes previos: no hubo cambio de comportamiento.

---

## 3. Regresión y calidad

| ID | Caso | Comando | Resultado | Clase |
|---|---|---|---|---|
| **REG-01** | F2 específico | `npx vitest run tests/intent-router.test.ts tests/conversational-response.test.ts tests/chat.f2.wiring.test.ts` | **52 PASS** | **DEMOSTRADO** |
| **REG-02** | Backend completo | `npm test` | **27 archivos / 413 PASS** | **DEMOSTRADO** |
| **REG-03** | Backend typecheck | `npm run typecheck` | **PASS** | **DEMOSTRADO** |
| **REG-04** | Backend build | `npm run build` | **PASS** | **DEMOSTRADO** |
| **REG-05** | Frontend | `npm test -- --watch=false --browsers=ChromeHeadless` | **54/54 SUCCESS** | **DEMOSTRADO** |
| **REG-06** | Frontend build | `npm run build` | **PASS** | **DEMOSTRADO** |
| **REG-07** | T24 comercial | `npm run verify:commercial` | **13/13 PASS** | **DEMOSTRADO** |
| **REG-08** | F1 preservada | Cambios backend sin tocar `social-classifier.ts`; suite PASS | **PASS** | **DEMOSTRADO** |
| **REG-09** | Bandera en `false` | `env.ts` `.default('false')` | **CONFIRMADO** | **DEMOSTRADO** |
| **REG-10** | Router sin cambios de H-05 | SHA-256 de `intent-router.ts` idéntico al previo | **CONFIRMADO** | **DEMOSTRADO** |

---

## 4. Decisiones pendientes de ratificación (no ejecutadas)

| ID | Decisión | Estado | Propuesta |
|---|---|---|---|
| **DEC-01** | H-05 campos faltantes | **PENDIENTE** | Reglas de campos conocidos + patrón «no sé» (diseño §4) |
| **DEC-02** | H-03 confianza media | **PENDIENTE** | Opción A tras DA-04 (diseño §5) |
| **DEC-03** | DA-04 servicios de tienda | **PENDIENTE** | 4 clases + 4 textos (diseño §6) |
| **DEC-04** | H-07b validador contextual | **PENDIENTE** | Patrones + pruebas de seguridad (diseño §7) |
| **DEC-05** | DA-01 textos canónicos | **PENDIENTE** | Ratificar literales o diferir (diseño §8) |
| **DEC-06** | N11-02 `temperature: 0` | **PENDIENTE** | Sin cambios (diseño §9) |
| **DEC-07** | N11-03 `max_tokens: 300` | **PENDIENTE** | Sin cambios (diseño §9) |
| **DEC-08** | N11-04 JSON mode | **PENDIENTE** | Sin cambios (diseño §9) |
| **DEC-09** | N11-05 umbrales y máximo 2 | **PENDIENTE** | Sin cambios (diseño §9) |
| **DEC-10** | H-01-R (router 502/504) | **PENDIENTE** | Decisión separada (diseño §3.3) |

---

## 5. Resultados no ejecutados

| Caso | Motivo | Clase |
|---|---|---|
| Llamada real a DeepSeek | Prohibida por NATURAL-17 | **NO DETERMINABLE** |
| DynamoDB real/AWS | Prohibido | **NO DETERMINABLE** |
| Despliegue o E2E externo | Prohibido | **NO DETERMINABLE** |
| Latencia/coste | Requiere proveedor real | **NO DETERMINABLE** |

---

## 6. Dictamen de la matriz

- H-01: **implementada y demostrada**.
- H-05, H-03, DA-04, H-07b y DA-01: **pendientes de ratificación**, sin implementar.
- F1, T24 y la bandera `false`: **preservados**.
- F2 **no se declara cerrada**; la aceptación corresponde al Director.

**Fin de la matriz de aceptación NATURAL-17 (parcial).**
