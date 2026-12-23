# TECHSTORE-CHAT-NATURAL-18 — Informe de implementación H-05

> **Orden:** TECHSTORE-CHAT-NATURAL-18 (implementación exclusiva de H-05).
> **Estado:** **H-05 ACEPTADA EN REVISIÓN INDEPENDIENTE — CUMPLIMIENTO TÉCNICO FAVORABLE.** NATURAL-18 **cerrada documentalmente**. F2 **no cerrada**.
> **Versión:** 1.1 — 11 de diciembre de 2026 (v1.0: implementación; v1.1: aceptación y cierre documental).
> **Director:** Alex Salvatierra. **Ejecutor:** Deep.
> **Base ratificada:** `TECHSTORE-CHAT-NATURAL-17-DESIGN.md` §4, reglas 1–4 y corrección de `NO_IDEA_PATTERN`.
> **Revisión independiente:** auditoría READ-ONLY `TECHSTORE-CHAT-NATURAL-18-AUDIT`, resultado **favorable**.
> **Bandera:** `CHAT_GENERAL_QUESTIONS_ENABLED=false` (sin cambios).
> **Naturaleza:** distingue **DEMOSTRADO**, **REPORTADO** y **NO DETERMINABLE**. La aceptación de H-05 no implica aceptación global de F2 ni autoriza otras decisiones.

---

## 1. Resumen ejecutivo

Se implementó **únicamente H-05** en `backend/src/services/intent-router.ts` y sus pruebas en `backend/tests/intent-router.test.ts`:

- No se pregunta categoría, uso ni referencia cuando el dato ya está presente.
- `chooseMissingField` devuelve `null` cuando no falta ningún dato.
- `null` continúa por el flujo comercial si la intención es comercial y hay información suficiente; en caso contrario, por la ruta general.
- Se corrigió `NO_IDEA_PATTERN` para reconocer «No sé qué necesito» sin depender de `\b` tras «sé».
- Los slots se preservan intactos en todas las decisiones.

Resultados: **F2 58/58 PASS**, **backend 419/419 PASS** (27 archivos), **typecheck PASS**, **build PASS**, **T24 13/13 PASS**, **frontend 54/54 SUCCESS**.

No se tocó ninguna otra decisión funcional, la bandera sigue en `false`, y no se usó DeepSeek real, `.env`, dependencias, Git ni DynamoDB.

**Cierre documental (v1.1):** la revisión independiente READ-ONLY determinó **H-05 ACEPTADA EN REVISIÓN INDEPENDIENTE — CUMPLIMIENTO TÉCNICO FAVORABLE**. NATURAL-18 queda **cerrada documentalmente**. F2 no se declara cerrada.

---

## 2. Clasificación de evidencia

| Clase | Definición |
|---|---|
| **DEMOSTRADO** | Ejecutado o verificado directamente en esta orden, con resultado registrado. |
| **REPORTADO** | Afirmado por una orden anterior y no re-ejecutado. |
| **NO DETERMINABLE** | No verificable con la evidencia disponible (proveedor real, medición o revisión independiente). |

---

## 3. Archivos modificados

| Archivo | Tipo de cambio |
|---|---|
| `backend/src/services/intent-router.ts` | Funcional (H-05) |
| `backend/tests/intent-router.test.ts` | Solo pruebas (6 casos nuevos) |

No se modificó ningún otro archivo.

---

## 4. Descripción exacta de los cambios

### 4.1 `chooseMissingField` (`intent-router.ts`)

- La firma pasa de `ClarificationField` a **`ClarificationField | null`**.
- Tras las ramas existentes de seguridad, comparación, referencia, refinamiento, referencia ambigua y tipo de equipo:
  - **Regla 1:** si `slots.category !== null`, devuelve `null` (no pregunta categoría).
  - **Regla 2:** `NO_IDEA_PATTERN` solo devuelve `'useCases'` si `slots.useCases.length === 0`.
  - **Regla 3:** las ramas de `product_details`/`stock_check`/`price_check` ya pedían `productRef` solo con `slots.productRefs.length === 0`; la comparación exige al menos 2 referencias. Sin cambios adicionales.
  - **Regla 4:** si no falta ningún dato, el flujo llega a `null`.

### 4.2 Corrección de `NO_IDEA_PATTERN`

- Antes: `...elegir)\b` — el `\b` final no coincide tras «sé» porque «é» no es carácter de palabra sin flag `u`.
- Ahora: `...elegir)(?![a-záéíóúñ])` — mantiene el límite lógico sin depender de `\b` tras vocal acentuada.
- Efecto: «No sé qué necesito» vuelve a activar la rama de uso.

### 4.3 Llamadores adaptados a `null`

1. **`decideRoute`, rama comercial `product_search`/`product_recommendation`** (categoría ausente): usa `chooseMissingField(...) ?? 'category'`. En esa rama la categoría es `null`, por lo que el fallback es defensivo y no altera el comportamiento.
2. **`fallbackDecision`:** si `chooseMissingField` devuelve `null`:
   - intención comercial → `commercialDecision` (flujo comercial);
   - intención no comercial → `generalDecision` (ruta general).
   - Los slots (`slots`), la confianza y las intenciones se pasan sin modificarlos.
3. **Rama final de `decideRoute`** (solo intenciones `unknown`/`clarification`): si devuelve `null`, continúa por `generalDecision`, sin aclaración y conservando los slots.

No se alteró el orden de precedencia comercial, las ramas de seguridad, comparación, detalle/stock/precio, refinamiento ni la clasificación del router.

---

## 5. Pruebas añadidas

| ID | Caso | Archivo | Resultado |
|---|---|---|---|
| **H05-01** | Categoría conocida (`laptop`) + «Ayúdame a elegir» → ruta general, sin aclaración, slots intactos | `intent-router.test.ts` | PASS |
| **H05-02** | Uso detectado en el mensaje («…para programar») → pide categoría, no uso; conserva `useCases=["programming"]` | `intent-router.test.ts` | PASS |
| **H05-03** | Uso aportado por el modelo (`gaming`) → pide categoría, no uso; conserva el slot | `intent-router.test.ts` | PASS |
| **H05-04** | «No sé qué necesito» sin uso → pide uso | `intent-router.test.ts` | PASS |
| **H05-05** | Referencia conocida (`lap-001`) + intención `product_details` → comercial, sin pedir referencia | `intent-router.test.ts` | PASS |
| **H05-06** | Intención `product_search` con categoría y uso conocidos → comercial, sin aclaración; slots intactos | `intent-router.test.ts` | PASS |

Las pruebas anteriores del router se mantienen sin cambios y siguen pasando (**29/29** en el archivo).

---

## 6. Pruebas ejecutadas

| Comando | Ámbito | Resultado | Clase |
|---|---|---|---|
| `npx vitest run tests/intent-router.test.ts` | H-05 específico | **29/29 PASS** | **DEMOSTRADO** |
| `npx vitest run tests/intent-router.test.ts tests/conversational-response.test.ts tests/chat.f2.wiring.test.ts` | F2 completo | **58/58 PASS** | **DEMOSTRADO** |
| `npm test` | Backend completo | **27 archivos / 419 PASS** | **DEMOSTRADO** |
| `npm run typecheck` | Backend typecheck | **PASS** | **DEMOSTRADO** |
| `npm run build` | Backend build | **PASS** | **DEMOSTRADO** |
| `npm run verify:commercial` | Regresión T24 | **13/13 PASS** | **DEMOSTRADO** |
| `npm test -- --watch=false --browsers=ChromeHeadless` | Frontend | **54/54 SUCCESS** | **DEMOSTRADO** |

**No ejecutado:** DeepSeek real, DynamoDB/AWS real, despliegue, medición de latencia/coste → **NO DETERMINABLE**.
**Frontend build:** no re-ejecutado en esta orden (cambio exclusivamente backend); la última ejecución conocida fue **PASS** en NATURAL-17 → **REPORTADO**.

---

## 7. Preservación de límites

| Límite | Estado | Clase |
|---|---|---|
| H-03, DA-04/N11-09/H-02, H-07b, DA-01 | Sin cambios | **DEMOSTRADO** (solo se tocaron los dos archivos listados) |
| N11-02…N11-05 | Sin cambios (`temperature: 0`, `maxTokens: 300`, JSON mode y umbrales intactos) | **DEMOSTRADO** |
| F1 (`social-classifier.ts`) | Sin cambios; suite completa PASS | **DEMOSTRADO** |
| T24 | Sin cambios; `verify:commercial` 13/13 | **DEMOSTRADO** |
| F2.3, F2.3-R1, ADMIN-02 | Sin cambios | **DEMOSTRADO** |
| `CHAT_GENERAL_QUESTIONS_ENABLED` | `false` por defecto; no se activó | **DEMOSTRADO** |
| `.env`, dependencias, Git, DynamoDB | No modificados ni ejecutados | **DEMOSTRADO** por registro de comandos; contenido de `.env` no inspeccionado (**NO DETERMINABLE** por diseño) |
| Otras mejoras o decisiones pendientes | No implementadas | **DEMOSTRADO** |

---

## 8. SHA-256 de los artefactos

| Archivo | SHA-256 |
|---|---|
| `backend/src/services/intent-router.ts` (previo a NATURAL-18, reconstruido) | `57F6DFC0FEE71D83DF436834E3D5CDE4A692FF6D7C0A4B287A8BF795FC030CBC` |
| `backend/src/services/intent-router.ts` (estado aceptado) | `F533C6E2BBB44B9328DAF2142541F2D06C65DDB5B0F848810B64ECE408CA0BC6` |
| `backend/tests/intent-router.test.ts` (previo a NATURAL-18, reconstruido) | `A15510D02395C74B0196F1A52302E9E9DA13BD635761B687C4A83D7B2D72B572` |
| `backend/tests/intent-router.test.ts` (estado aceptado) | `258E08BD89533958CAB31EB6A847F8FE774A9897CFFE9ED69E4A268AB499A3FE` |

> La reconstrucción inversa aplicando solo los hunks de H-05 coincidió exactamente con los hashes previos; por tanto el diff de NATURAL-18 es el delta completo y no hay cambios ocultos en esos dos archivos.

---

## 9. Aceptación en revisión independiente (v1.1)

### 9.1 Cadena de decisión

| Etapa | Acto | Resultado |
|---|---|---|
| **NATURAL-17 §4** | Propuesta de H-05 (reglas 1–4 y corrección de `NO_IDEA_PATTERN`) | Pendiente de ratificación |
| **NATURAL-18 (orden del Director)** | Ratificación íntegra de §4 y autorización exclusiva de H-05 | Autorizado |
| **NATURAL-18 (implementación)** | Cambios en `intent-router.ts` y 6 pruebas | Implementado y verificado |
| **NATURAL-18-AUDIT** | Auditoría READ-ONLY: diffs, código, pruebas y hashes | **Cumplimiento técnico favorable** |
| **NATURAL-19 (esta actualización)** | Registro de la aceptación y cierre documental | **H-05 aceptada; NATURAL-18 cerrada documentalmente** |

### 9.2 Resultado registrado

**H-05: ACEPTADA EN REVISIÓN INDEPENDIENTE — CUMPLIMIENTO TÉCNICO FAVORABLE.**

La revisión determinó que la implementación satisface las reglas ratificadas en §4 de `TECHSTORE-CHAT-NATURAL-17-DESIGN.md`, según la evidencia examinada.

### 9.3 Evidencias consideradas

| Evidencia | Resultado | Clase |
|---|---|---|
| Diff completo de ambos archivos, reconstruido contra la base previa | Coincide exactamente | **DEMOSTRADO** |
| SHA-256 previos y posteriores | Coinciden con la base y el estado aceptado | **DEMOSTRADO** |
| 6 pruebas H-05 | PASS | **DEMOSTRADO** |
| `intent-router.test.ts` | 29/29 PASS (re-ejecutado en auditoría) | **DEMOSTRADO** |
| F2 (3 archivos) | 58/58 PASS (re-ejecutado en auditoría) | **DEMOSTRADO** |
| Backend completo | 27 archivos / 419 PASS (re-ejecutado en auditoría) | **DEMOSTRADO** |
| Typecheck backend | PASS (re-ejecutado en auditoría) | **DEMOSTRADO** |
| Build backend | PASS (NATURAL-18; **no re-ejecutado** en auditoría) | **REPORTADO** |
| Frontend | 54/54 SUCCESS (NATURAL-18; **no re-ejecutado** en auditoría) | **REPORTADO** |
| Comparación íntegra del árbol | Sin manifiesto base y con Git prohibido | **NO DETERMINABLE** |

### 9.4 Alcance de la aceptación

- La aceptación cubre **exclusivamente H-05**.
- **No** implica aceptación global de F2.
- **No** ratifica DA-01, N11-02…N11-05, H-03, DA-04/N11-09/H-02, H-07b ni H-01-R.
- **No** autoriza implementar ninguna otra decisión.

---

## 10. Observación técnica conservada

`chooseMissingField` prioriza **no repetir una categoría ya conocida**:

- cuando `slots.category !== null`, devuelve `null` **antes** de evaluar `NO_IDEA_PATTERN`;
- por tanto, si existe categoría pero falta uso, **no se solicita automáticamente el uso** mediante esa rama;
- esta es la consecuencia directa de las reglas 1–4 ratificadas y **no invalida H-05**;
- cualquier modificación futura de esta prioridad requiere **decisión expresa del Director**.

---

## 11. Estado de cierre

| Elemento | Estado |
|---|---|
| **H-05** | **ACEPTADA EN REVISIÓN INDEPENDIENTE** |
| **NATURAL-18** | **CERRADA DOCUMENTALMENTE** |
| **F2** | **NO CERRADA** |
| **Bandera general** | **DESACTIVADA** (`CHAT_GENERAL_QUESTIONS_ENABLED=false`) |
| **Otras decisiones pendientes** | Sin cambios |

La aceptación de H-05 no implica aceptación global de F2 ni autorización para implementar otras decisiones. En NATURAL-19 no se modificó código ni pruebas.

**Fin del informe de implementación NATURAL-18 (v1.1, cerrado documentalmente).**
