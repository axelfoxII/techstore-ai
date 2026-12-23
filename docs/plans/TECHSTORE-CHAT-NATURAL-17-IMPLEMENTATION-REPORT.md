# TECHSTORE-CHAT-NATURAL-17 — Informe de implementación (parcial)

> **Orden:** TECHSTORE-CHAT-NATURAL-17 (cierre funcional del lenguaje natural F2).
> **Estado:** implementación **parcial**: solo **H-01** está ratificada y se implementó. H-03, H-05, DA-04/N11-09/H-02, H-07b y DA-01 quedan **pendientes de ratificación** y **no se implementaron**.
> **Versión:** 1.1 — 10 de diciembre de 2026.
> **Director:** Alex Salvatierra. **Ejecutor:** Deep.
> **Bandera:** `CHAT_GENERAL_QUESTIONS_ENABLED=false` (sin cambios).
> **Naturaleza:** distingue **DEMOSTRADO**, **REPORTADO** y **NO DETERMINABLE**. No declara F2 cerrada ni ratifica decisiones.

---

## 1. Resumen ejecutivo

NATURAL-17 se ejecutó en dos etapas, tal como exige la orden:

1. **Inspección y diseño.** Se revisó el código F2 existente y se identificaron las dependencias entre H-03, H-05, DA-04 y H-07b. El resultado está en `TECHSTORE-CHAT-NATURAL-17-DESIGN.md`, con los textos y políticas exactos que requieren ratificación.
2. **Implementación de lo ya autorizado.** Se implementó **H-01** (ratificada por la orden, opción A: 502/504/503 en la ruta general). **No se implementó ninguna otra decisión**: H-05, H-03, DA-04, H-07b y DA-01 quedan como propuestas en el diseño.

Las suites ejecutadas al cierre del trabajo: **backend 413 PASS**, **frontend 54 PASS**, **T24 13/13 PASS**, typecheck y builds correctos.

No se activó la bandera, no se llamó a DeepSeek, no se modificó `.env`, no se instalaron dependencias, no se ejecutó Git y no se tocó DynamoDB real. F2 **no se declara cerrada**.

---

## 2. Clasificación de evidencia

| Clase | Definición |
|---|---|
| **DEMOSTRADO** | Verificado en esta orden por inspección del archivo o por comando ejecutado con resultado registrado. |
| **REPORTADO** | Afirmado por una orden anterior y no re-ejecutado. |
| **NO DETERMINABLE** | No verificable con la evidencia disponible (proveedor real, medición o autorización separada). |

---

## 3. H-01 — Errores del proveedor en la ruta general (DEMOSTRADO)

### 3.1 Cambio aplicado

`backend/src/services/conversational-response.ts`:

- `completeGeneral` dejó de capturar las excepciones: cualquier error de `llm.complete` se propaga.
- Se retiró el estado `providerFailed` y la función `isMissingConfiguration`.
- El fallback determinista se conserva **solo** para respuestas inválidas del modelo (vacío, excesiva longitud, fuga, datos comerciales).
- Resultado HTTP: 502 `UPSTREAM_ERROR`, 504 `UPSTREAM_TIMEOUT`, 503 `AI_NOT_CONFIGURED`.

### 3.2 Pruebas

| Archivo | Caso | Resultado |
|---|---|---|
| `tests/conversational-response.test.ts` | propaga 502 UPSTREAM_ERROR | PASS |
| `tests/conversational-response.test.ts` | propaga 504 UPSTREAM_TIMEOUT | PASS |
| `tests/chat.f2.wiring.test.ts` | `ChatService.chat` propaga 502 | PASS |
| `tests/chat.f2.wiring.test.ts` | `ChatService.chat` propaga 504 | PASS |
| `tests/chat.f2.wiring.test.ts` | endpoint devuelve HTTP 502 `UPSTREAM_ERROR` | PASS |

### 3.3 Observación H-01-R (residual)

El **router** mantiene su fallback determinista aprobado en F2. Si el proveedor falla en la clasificación, la respuesta puede ser un 200 con aclaración determinista. No se cambió porque afecta a la clasificación y no solo al transporte. Se documenta en el diseño §3.3 para decisión separada.

---

## 4. H-05 — Selección de campos faltantes (PENDIENTE, no implementada)

H-05 **no estaba ratificada** y no se implementó. `backend/src/services/intent-router.ts` y `backend/tests/intent-router.test.ts` conservan exactamente su contenido previo (verificado por SHA-256).

La propuesta completa está en el diseño §4: no preguntar categoría si ya se conoce, no preguntar uso si ya se detectó, devolver `null` cuando no falta nada y corregir el límite de `NO_IDEA_PATTERN` tras «sé». Incluye tres pruebas unitarias que se añadirán solo si el Director la ratifica.

---

## 5. Decisiones NO implementadas (pendientes de ratificación)

| ID | Tema | Estado | Referencia |
|---|---|---|---|
| **H-05** | Selección de campos faltantes | **PENDIENTE** (reglas y patrón «no sé») | Diseño §4 |
| **H-03** | Preguntas generales de confianza media | **PENDIENTE** (opciones A/B/C) | Diseño §5 |
| **DA-04 / N11-09 / H-02** | Servicios de tienda y consultas fuera de alcance | **PENDIENTE** (clases, patrones y textos) | Diseño §6 |
| **H-07b** | Política contextual del validador | **PENDIENTE** (patrones y pruebas de seguridad) | Diseño §7 |
| **DA-01** | Textos conversacionales | **PENDIENTE** (ratificación literal o diferimiento) | Diseño §8 |
| **N11-02** | `temperature: 0` | **PENDIENTE**; sin cambios | Diseño §9 |
| **N11-03** | `max_tokens: 300` y truncamiento | **PENDIENTE**; sin cambios | Diseño §9 |
| **N11-04** | JSON mode opcional | **PENDIENTE**; sin cambios | Diseño §9 |
| **N11-05** | Umbrales 0,70/0,40 y máximo 2 | **PENDIENTE**; sin cambios | Diseño §9 |

Ninguna de estas decisiones se considera ratificada por la ejecución de NATURAL-17.

---

## 6. Archivos creados y modificados

### 6.1 Creados

| Archivo |
|---|
| `docs/plans/TECHSTORE-CHAT-NATURAL-17-DESIGN.md` |
| `docs/plans/TECHSTORE-CHAT-NATURAL-17-IMPLEMENTATION-REPORT.md` |
| `docs/plans/TECHSTORE-CHAT-NATURAL-17-ACCEPTANCE-MATRIX.md` |

### 6.2 Modificados (funcional, dentro de lo autorizado)

| Archivo | Cambio | ¿Funcional? |
|---|---|---|
| `backend/src/services/conversational-response.ts` | H-01: propagación de errores del proveedor; sin `providerFailed` | Sí (autorizado) |
| `backend/tests/conversational-response.test.ts` | 502/504 en lugar del fallback ante caída | Solo pruebas |
| `backend/tests/chat.f2.wiring.test.ts` | 502/504 en servicio y endpoint; helper `FailingLlm` | Solo pruebas |

**No modificados:** `intent-router.ts` (H-05 pendiente; hash idéntico al previo), `intent-router.test.ts`, F1 (`social-classifier.ts`), T24 (`chat.service.ts` funcional), `schemas/*`, `deepseek.ts`, `env.ts`, `.env`, DynamoDB, productos, imágenes, Cloudinary, F2.3, F2.3-R1, ADMIN-02.

---

## 7. Pruebas ejecutadas

| Comando | Ámbito | Resultado | Clase |
|---|---|---|---|
| `npx vitest run tests/intent-router.test.ts tests/conversational-response.test.ts tests/chat.f2.wiring.test.ts` | F2 específico | **52 PASS** | **DEMOSTRADO** |
| `npm test` | Backend completo | **27 archivos / 413 PASS** | **DEMOSTRADO** |
| `npm run typecheck` | Backend typecheck | **PASS** | **DEMOSTRADO** |
| `npm run build` | Backend build | **PASS** | **DEMOSTRADO** |
| `npm test -- --watch=false --browsers=ChromeHeadless` | Frontend | **54/54 SUCCESS** | **DEMOSTRADO** |
| `npm run build` (frontend) | Frontend build | **PASS** | **DEMOSTRADO** |
| `npm run verify:commercial` | Regresión T24 | **13/13 PASS** | **DEMOSTRADO** |

**No ejecutado:** DeepSeek real, DynamoDB/AWS real, despliegue, medición de latencia/coste → **NO DETERMINABLE**.
**Línea base de NATURAL-16 (409 pruebas):** **REPORTADO**.

---

## 8. Riesgos residuales

| Riesgo | Estado | Mitigación |
|---|---|---|
| Reglas de tienda inventadas en preguntas generales (H-03/DA-04) | Abierto | No implementar H-03 sin DA-04. |
| Router devuelve 200 ante caída del proveedor (H-01-R) | Documentado | Decisión separada; no cambia la ruta general. |
| Validador con falsos positivos (H-07b) | Abierto | C-03 fijó regresiones; política pendiente. |
| Textos DA-01 provisionales | Abierto | Aislados y sustituibles. |
| Latencia/coste reales | **NO DETERMINABLE** | Medir con proveedor real antes de activar. |
| H-03 y H-05 sin resolver | Abierto | Mantener el comportamiento actual hasta ratificación. |

---

## 9. Confirmaciones

1. **Bandera en `false`:** `env.ts` mantiene `.default('false')`; no se activó en ningún entorno. **DEMOSTRADO**.
2. **F1 preservada:** `social-classifier.ts` intacto; suite completa PASS. **DEMOSTRADO**.
3. **T24 preservado:** sin cambios en el bucle, herramientas ni validaciones; `verify:commercial` 13/13. **DEMOSTRADO**.
4. **Sin F3:** no hay `ConversationContext`, persistencia, `pendingQuestion`, referencias ni refinamientos multi-turno. **DEMOSTRADO**.
5. **Sin `suggestedReplies`:** no se añadió al contrato. **DEMOSTRADO**.
6. **Sin proveedor real, `.env`, dependencias, Git ni DynamoDB real.** **DEMOSTRADO** por el registro de comandos; el contenido de `.env` no se inspeccionó (**NO DETERMINABLE** por diseño).

---

## 10. SHA-256 de los artefactos

| Archivo | SHA-256 |
|---|---|
| `docs/plans/TECHSTORE-CHAT-NATURAL-17-DESIGN.md` | `92706CD7D9E08201904697EBCA9317ED4821D6FBDA428D51DFCE0059B17AA50E` |
| `backend/src/services/conversational-response.ts` | `B9A04204FD21B6BDCD57DD2FBA7D7719D2C3F7D01E2CCAFF78C99C46D2699284` |
| `backend/src/services/intent-router.ts` | `57F6DFC0FEE71D83DF436834E3D5CDE4A692FF6D7C0A4B287A8BF795FC030CBC` |
| `backend/src/services/social-classifier.ts` | Sin cambios en NATURAL-17 (F1 preservada). |
| `backend/tests/conversational-response.test.ts` | `FAE765297A6D33DE1CFBE37DFD2502FA868D353CE12A505997D8D06ABA6A4024` |
| `backend/tests/chat.f2.wiring.test.ts` | `CBDC904589569751CDF7878778170B4CF7C7B5EB4C5BC2C8C456F4056A6847B8` |
| `backend/tests/intent-router.test.ts` | `A15510D02395C74B0196F1A52302E9E9DA13BD635761B687C4A83D7B2D72B572` |

> Hashes calculados sobre el estado final de los archivos tras la última modificación funcional y la última ejecución de pruebas. El informe y la matriz no se incluyen porque se cierran con la redacción.

---

## 11. Estado de cierre

**NATURAL-17 técnicamente parcial, no cerrada.** Solo H-01 está implementada y demostrada. H-05, H-03, DA-04, H-07b y DA-01 requieren ratificación del Director antes de implementarse. La aceptación de F2 y el inicio de F3 quedan fuera de esta orden.

**Fin del informe de implementación NATURAL-17 (parcial).**
