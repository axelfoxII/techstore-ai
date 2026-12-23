# TECHSTORE-CHAT-NATURAL-18 — Matriz de aceptación H-05

> **Orden:** TECHSTORE-CHAT-NATURAL-18.
> **Estado:** **H-05 ACEPTADA EN REVISIÓN INDEPENDIENTE — CUMPLIMIENTO TÉCNICO FAVORABLE.** NATURAL-18 **cerrada documentalmente**. F2 **no cerrada**.
> **Versión:** 1.1 — 11 de diciembre de 2026 (v1.0: evidencia; v1.1: aceptación y cierre documental).
> **Regla de evidencia:** `DEMOSTRADO` = ejecutado o verificado directamente; `REPORTADO` = histórico no re-ejecutado; `NO DETERMINABLE` = requiere proveedor real, medición o comparación no disponible.
> **Revisión independiente:** auditoría READ-ONLY `TECHSTORE-CHAT-NATURAL-18-AUDIT`, resultado **favorable**.
> **Bandera:** `CHAT_GENERAL_QUESTIONS_ENABLED=false`.

**Resultado registrado:** H-05 satisface las reglas ratificadas en §4 de `TECHSTORE-CHAT-NATURAL-17-DESIGN.md`, según la evidencia examinada por la revisión independiente. La aceptación cubre solo H-05 y no implica aceptación global de F2.

---

## 1. Casos obligatorios de H-05

| ID | Requisito de la orden | Caso ejecutado | Resultado | Clase |
|---|---|---|---|---|
| **H05-01** | Categoría conocida: no vuelve a solicitar categoría | `unknown` + `category="laptop"` + «Ayúdame a elegir» → `route=general`, `clarification=null` | PASS | **DEMOSTRADO** |
| **H05-02** | Uso conocido (mensaje): no vuelve a solicitar uso | «No sé qué necesito, quiero algo para programar» → `field=category`, `useCases=["programming"]` | PASS | **DEMOSTRADO** |
| **H05-03** | Uso conocido (modelo): no vuelve a solicitar uso | `useCases=["gaming"]` + «Ayúdame a elegir» → `field=category`, slot conservado | PASS | **DEMOSTRADO** |
| **H05-04** | «No sé qué necesito» solicita uso | `unknown` + mensaje sin uso → `field=useCases` | PASS | **DEMOSTRADO** |
| **H05-05** | Referencia conocida: no vuelve a solicitar referencia | `product_details` + `productRefs=["lap-001"]` → `route=commercial`, `clarification=null` | PASS | **DEMOSTRADO** |
| **H05-06** | `null` no pierde slots ni interrumpe flujo comercial | `product_search` + `category="laptop"` + `useCases=["programming"]` → `route=commercial`, slots intactos | PASS | **DEMOSTRADO** |
| **H05-07** | Intención `unknown` con categoría conocida y sin datos faltantes | Cubierto por **H05-01** → ruta general, sin aclaración | PASS | **DEMOSTRADO** |

---

## 2. Regresión funcional

| ID | Caso | Comando | Resultado | Clase |
|---|---|---|---|---|
| **REG-01** | Archivo del router (incluye regresiones previas) | `npx vitest run tests/intent-router.test.ts` | **29/29 PASS** | **DEMOSTRADO** |
| **REG-02** | F2 completo | `npx vitest run tests/intent-router.test.ts tests/conversational-response.test.ts tests/chat.f2.wiring.test.ts` | **58/58 PASS** | **DEMOSTRADO** |
| **REG-03** | Backend completo | `npm test` | **27 archivos / 419 PASS** | **DEMOSTRADO** |
| **REG-04** | Typecheck | `npm run typecheck` | **PASS** | **DEMOSTRADO** |
| **REG-05** | Build backend | `npm run build` | **PASS** | **DEMOSTRADO** en NATURAL-18; **REPORTADO** en auditoría |
| **REG-06** | T24 comercial | `npm run verify:commercial` | **13/13 PASS** | **DEMOSTRADO** |
| **REG-07** | Frontend | `npm test -- --watch=false --browsers=ChromeHeadless` | **54/54 SUCCESS** | **DEMOSTRADO** en NATURAL-18; **REPORTADO** en auditoría |
| **REG-08** | Frontend build | No re-ejecutado (cambio solo backend) | Última ejecución conocida: PASS (NATURAL-17) | **REPORTADO** |

> La auditoría READ-ONLY no re-ejecutó el build backend ni el frontend. Se registran como **REPORTADOS**: build backend PASS y frontend 54/54, ambos de NATURAL-18.

### 2.1 Hashes del estado aceptado

| Archivo | SHA-256 |
|---|---|
| `backend/src/services/intent-router.ts` (previo, reconstruido) | `57F6DFC0FEE71D83DF436834E3D5CDE4A692FF6D7C0A4B287A8BF795FC030CBC` |
| `backend/src/services/intent-router.ts` (aceptado) | `F533C6E2BBB44B9328DAF2142541F2D06C65DDB5B0F848810B64ECE408CA0BC6` |
| `backend/tests/intent-router.test.ts` (previo, reconstruido) | `A15510D02395C74B0196F1A52302E9E9DA13BD635761B687C4A83D7B2D72B572` |
| `backend/tests/intent-router.test.ts` (aceptado) | `258E08BD89533958CAB31EB6A847F8FE774A9897CFFE9ED69E4A268AB499A3FE` |

---

## 3. Preservación de límites

| Límite | Verificación | Clase |
|---|---|---|
| Solo H-05 | Únicos archivos modificados: `intent-router.ts` y `intent-router.test.ts` | **DEMOSTRADO** |
| H-03, DA-04/N11-09/H-02, H-07b, DA-01 | Sin cambios | **DEMOSTRADO** |
| N11-02…N11-05 | Sin cambios | **DEMOSTRADO** |
| F1, T24, F2.3, F2.3-R1, ADMIN-02 | Sin cambios; suites PASS y T24 13/13 | **DEMOSTRADO** |
| Bandera general | `false`; no activada | **DEMOSTRADO** |
| `.env`, dependencias, Git, DynamoDB | No modificados/ejecutados | **DEMOSTRADO** (contenido de `.env` no inspeccionado: **NO DETERMINABLE** por diseño) |
| Mejoras adicionales o decisiones pendientes | No implementadas | **DEMOSTRADO** |

---

## 4. Resultados no ejecutados

| Caso | Motivo | Clase |
|---|---|---|
| Llamada real a DeepSeek | No autorizada / no necesaria para H-05 | **NO DETERMINABLE** |
| DynamoDB/AWS real | No autorizado | **NO DETERMINABLE** |
| Despliegue o E2E externo | No autorizado | **NO DETERMINABLE** |
| Latencia/coste | Requiere proveedor real | **NO DETERMINABLE** |
| Revisión independiente | Realizada por el Director mediante NATURAL-18-AUDIT | **REPORTADO** (resultado favorable); acto registrado en NATURAL-19 |
| Comparación íntegra del árbol | Sin manifiesto base y con Git prohibido | **NO DETERMINABLE** |

---

## 5. Observación técnica conservada

`chooseMissingField` prioriza no repetir una categoría ya conocida:

- cuando `slots.category !== null`, devuelve `null` **antes** de evaluar `NO_IDEA_PATTERN`;
- por tanto, si existe categoría pero falta uso, **no se solicita automáticamente el uso** mediante esa rama;
- esta consecuencia de las reglas ratificadas **no invalida H-05**;
- cualquier cambio futuro de esta prioridad requiere **decisión expresa del Director**.

---

## 6. Dictamen de la matriz

- **H-05: ACEPTADA EN REVISIÓN INDEPENDIENTE — CUMPLIMIENTO TÉCNICO FAVORABLE.**
- **NATURAL-18: CERRADA DOCUMENTALMENTE.**
- Regresiones: **sin fallos**.
- Límites: **preservados**.
- **F2: NO CERRADA.**
- **Bandera general: DESACTIVADA.**
- Otras decisiones pendientes: **sin cambios**.
- En NATURAL-19 no se modificó código ni pruebas.

**Fin de la matriz de aceptación NATURAL-18 (v1.1, cerrada documentalmente).**
