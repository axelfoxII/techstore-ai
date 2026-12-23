# TECHSTORE-CHAT-NATURAL-20 — Informe de implementación H-03 + DA-04/N11-09/H-02

> **Orden:** TECHSTORE-CHAT-NATURAL-20.
> **Estado:** **IMPLEMENTACIÓN COMPLETADA — PENDIENTE DE AUDITORÍA INDEPENDIENTE DEL DIRECTOR.**
> **Versión:** 1.0 — 11 de diciembre de 2026.
> **Director:** Alex Salvatierra. **Ejecutor:** Deep.
> **Base ratificada:** `TECHSTORE-CHAT-NATURAL-17-DESIGN.md` §5 y §6.
> **Bandera:** `CHAT_GENERAL_QUESTIONS_ENABLED=false` (sin cambios).
> **Naturaleza:** distingue **DEMOSTRADO**, **REPORTADO** y **NO DETERMINABLE**. No declara H-03, DA-04 ni F2 cerradas.

---

## 1. Resumen ejecutivo

Se implementaron **H-03** y **DA-04 / N11-09 / H-02** en el router F2:

- `general_question` con confianza `>= 0.40` y `< 0.70` pasa a la **ruta general**, sin aclaración de categoría.
- El umbral `< 0.40` conserva el fallback determinista existente.
- Se añadió una **preclasificación determinista** de `store_service`, `technical_service`, `software_license` y `out_of_scope`, con los cuatro textos literales ratificados.
- Un identificador de producto prevalece siempre; una categoría prevalece cuando el mensaje contiene además una acción comercial.
- El contrato HTTP se mantiene aditivo y compatible: `clarification`, `status`, `products[]`, `alternatives[]`, sin `suggestedReplies`.

Resultados: **backend 437/437 PASS** (27 archivos), **F2 76/76 PASS**, **typecheck PASS**, **build PASS**, **verify:commercial 13/13 PASS**, **frontend 54/54 SUCCESS**.

No se activó la bandera, no se tocó `.env`, dependencias, Git ni DynamoDB real, y no se implementó ninguna otra decisión.

---

## 2. Clasificación de evidencia

| Clase | Definición |
|---|---|
| **DEMOSTRADO** | Ejecutado o verificado directamente en NATURAL-20, con resultado registrado. |
| **REPORTADO** | Afirmado por una orden anterior y no re-ejecutado en esta orden. |
| **NO DETERMINABLE** | No verificable con la evidencia disponible (proveedor real, AWS real, medición o auditoría independiente). |

En esta orden **no se usa evidencia REPORTADA** para los resultados de pruebas: las cifras se re-ejecutaron íntegramente.

---

## 3. Archivos modificados

| Archivo | Tipo de cambio |
|---|---|
| `backend/src/schemas/router.ts` | Contrato interno: `StoreQueryClass` y `ClarificationField`. |
| `backend/src/services/intent-router.ts` | H-03, DA-04, patrones, textos y orden de decisión. |
| `backend/src/services/conversational-response.ts` | Prompt general: prohibición de afirmar políticas de tienda. |
| `backend/tests/intent-router.test.ts` | Pruebas unitarias y de ruta (H-03 y DA-04). |
| `backend/tests/chat.f2.wiring.test.ts` | Pruebas HTTP de las cuatro clases y de H-03. |

Documentos creados:
- `docs/plans/TECHSTORE-CHAT-NATURAL-20-IMPLEMENTATION-PLAN.md`
- `docs/plans/TECHSTORE-CHAT-NATURAL-20-IMPLEMENTATION-REPORT.md`
- `docs/plans/TECHSTORE-CHAT-NATURAL-20-ACCEPTANCE-MATRIX.md`

No se modificó `chat.service.ts`, `env.ts`, `social-classifier.ts` ni ningún otro archivo funcional.

---

## 4. Cambios exactos

### 4.1 H-03 — confianza media

En `decideRoute`, la rama `general_question` dejó de convertir la confianza media en `clarification('category')`. Ahora, superado el guardia global `< 0.40`, toda `general_question` sigue la ruta general:

```ts
if (output.primaryIntent === 'general_question') {
  // H-03: la confianza media ([0,40; 0,70)) también sigue la ruta general.
  // El umbral inferior ya se resolvió con fallbackDecision.
  return generalDecision(
    output.primaryIntent,
    output.intents,
    output.confidence,
    slots,
    source
  );
}
```

- `< 0.40`: se conserva el `fallbackDecision` existente.
- `>= 0.70`: comportamiento previo intacto.
- No se modificaron los umbrales ni los parámetros del router (`temperature: 0`, `maxTokens: 300`, JSON mode).

### 4.2 DA-04 — clases internas

`backend/src/schemas/router.ts`:

```ts
export type StoreQueryClass =
  | 'store_service'
  | 'technical_service'
  | 'software_license'
  | 'out_of_scope';

export type ClarificationField =
  | 'category'
  | 'equipmentType'
  | 'useCases'
  | 'productRef'
  | 'comparison'
  | 'refinement'
  | 'safety'
  | StoreQueryClass;
```

### 4.3 DA-04 — clasificación determinista

`intent-router.ts` añade patrones normalizados (sin acentos) y una función exportada:

```ts
export function classifyStoreQuery(message: string): StoreQueryClass | null {
  const text = normalizeText(message);

  if (hasProductIdentificationPrecedence(message)) {
    return null;
  }

  if (OUT_OF_SCOPE_PATTERN.test(text)) return 'out_of_scope';
  if (SOFTWARE_LICENSE_PATTERN.test(text)) return 'software_license';
  if (TECHNICAL_SERVICE_PATTERN.test(text)) return 'technical_service';
  if (STORE_SERVICE_PATTERN.test(text)) return 'store_service';

  return null;
}
```

Prioridad interna: `out_of_scope` → `software_license` → `technical_service` → `store_service`.

### 4.4 DA-04 — precedencia de producto

El clasificador no desvía consultas comerciales válidas:

```ts
function hasProductIdentificationPrecedence(message: string): boolean {
  if (PRODUCT_ID_PATTERN.test(message)) {
    return true;
  }

  const text = normalizeText(message);

  if (!CATEGORY_TERM_PATTERN.test(text)) {
    return false;
  }

  return SHOPPING_VERB_PATTERN.test(text) || PRICE_OR_STOCK_PATTERN.test(text);
}
```

Interpretación aplicada de la regla ratificada:

- **Identificador de producto** (`lap-001`, etc.): siempre prevalece.
- **Categoría del catálogo**: prevalece cuando el mensaje expresa una acción comercial (comprar, buscar, precio o stock). Una mención aislada de categoría en una pregunta de servicio no convierte la consulta en comercial.

Esta interpretación permite cumplir simultáneamente los casos obligatorios «¿Reparan laptops?» → `technical_service` y «Busco una laptop con garantía» → comercial.

### 4.5 DA-04 — orden en `decideRoute`

```text
manipulación → classifyStoreQuery → señal comercial → confianza < 0.40 → ...
```

La clasificación determinista es independiente de la confianza del modelo y se evalúa antes de la señal comercial genérica, para que «¿cuánto cuesta el envío?» no se trate como consulta de producto.

### 4.6 DA-04 — textos literales

Se añadieron a `CLARIFICATION_TEXTS` exactamente los cuatro textos ratificados:

| Clase | Texto |
|---|---|
| `store_service` | «No dispongo de información sobre envíos, pagos, horarios, facturas, garantías ni sucursales. Puedo ayudarte con productos del catálogo: dime la categoría (laptop, monitor, periférico o componente).» |
| `technical_service` | «No puedo confirmar si la tienda ofrece reparaciones o mantenimiento. Puedo ayudarte a encontrar equipos y componentes del catálogo.» |
| `software_license` | «No puedo confirmar la venta de licencias de software. Puedo ayudarte con hardware y periféricos del catálogo.» |
| `out_of_scope` | «Puedo ayudarte con tecnología y productos de TechStore. Para temas médicos, legales o financieros, consulta con un profesional.» |

Ninguno afirma servicios, plazos, condiciones ni disponibilidad de TechStore.

### 4.7 Prompt general

`conversational-response.ts` añade al prompt de la ruta general la prohibición expresa de afirmar políticas o servicios de tienda (envíos, pagos, horarios, facturas, garantías, sucursales, reparaciones o licencias). No se modificó la propagación de errores H-01 ni los parámetros de la ruta general.

### 4.8 Contrato HTTP

No se modificó `schemas/chat.ts` ni `chat.service.ts`. Las cuatro clases se publican por el camino de aclaración ya existente:

```json
{
  "resultType": "clarification",
  "status": "ok",
  "products": [],
  "alternatives": [],
  "message": "<texto literal>"
}
```

No se añade `suggestedReplies` y no se rompe ningún consumidor.

---

## 5. Pruebas añadidas

### 5.1 Unitarias — clasificación

| ID | Caso | Resultado |
|---|---|---|
| DA04-U01 | `store_service`: envíos, pagos, horarios, facturas, garantías | PASS |
| DA04-U02 | `technical_service`: reparaciones y mantenimiento | PASS |
| DA04-U03 | `software_license`: licencias | PASS |
| DA04-U04 | `out_of_scope`: médico, legal, financiero | PASS |
| DA04-U05 | Precedencia de identificador y de categoría + acción comercial | PASS |
| DA04-U06 | Los textos no afirman servicios ni condiciones | PASS |

### 5.2 Unitarias — ruta

| ID | Caso | Resultado |
|---|---|---|
| H03-R01 | «¿Qué es la RAM?» con 0.50 → `route=general` | PASS |
| H03-R02 | «¿Hacen envíos?» con 0.50 → `store_service` | PASS |
| H03-R03 | «¿Qué es la RAM?» con 0.20 → fallback determinista | PASS |
| DA04-R01 | «¿Hacen envíos?» → texto literal `store_service` | PASS |
| DA04-R02 | «¿Reparan laptops?» → `technical_service` | PASS |
| DA04-R03 | «¿Venden licencias de Windows?» → `software_license` | PASS |
| DA04-R04 | «¿Qué medicina tomo?» → `out_of_scope` | PASS |
| DA04-R05 | «Busco una laptop con garantía» → comercial | PASS |
| DA04-R06 | «¿Cuánto cuesta la lap-001?» → comercial por identificador | PASS |

### 5.3 HTTP

| ID | Caso | Resultado |
|---|---|---|
| DA04-H01 | `store_service` por HTTP: contrato y texto literal | PASS |
| DA04-H02 | `technical_service` por HTTP | PASS |
| DA04-H03 | `software_license` por HTTP | PASS |
| DA04-H04 | `out_of_scope` por HTTP | PASS |
| H03-H01 | Pregunta general con 0.50 por HTTP → `conversational` | PASS |

En los cuatro casos HTTP se comprobó `resultType=clarification`, `status=ok`, `products=[]`, `alternatives=[]`, texto exacto y ausencia de `suggestedReplies`.

### 5.4 Regresiones

Las pruebas previas del router, del flujo comercial, de F1, de H-01 y de H-05 se mantienen y pasan.

---

## 6. Comandos y resultados

| Comando | Ámbito | Resultado | Clase |
|---|---|---|---|
| `npm test` | Backend completo | **27 archivos / 437 PASS** | **DEMOSTRADO** |
| `npx vitest run tests/intent-router.test.ts tests/chat.f2.wiring.test.ts tests/conversational-response.test.ts` | F2 | **3 archivos / 76 PASS** | **DEMOSTRADO** |
| `npx vitest run tests/intent-router.test.ts tests/chat.f2.wiring.test.ts` | Router + HTTP | **2 archivos / 63 PASS** | **DEMOSTRADO** |
| `npm run typecheck` | Backend typecheck | **PASS** | **DEMOSTRADO** |
| `npm run build` | Backend build | **PASS** | **DEMOSTRADO** |
| `npm run verify:commercial` | T24 (DynamoDB Local + LLM guionizado) | **13/13 PASS** | **DEMOSTRADO** |
| `npm test -- --watch=false --browsers=ChromeHeadless` | Frontend | **54/54 SUCCESS** | **DEMOSTRADO** |

Desglose F2: `intent-router.test.ts` 42, `chat.f2.wiring.test.ts` 21, `conversational-response.test.ts` 13.

**No ejecutado:** llamada real a DeepSeek, DynamoDB/AWS real, despliegue, medición de latencia/coste y auditoría independiente → **NO DETERMINABLE / PENDIENTE**.

---

## 7. Preservación de límites

| Límite | Estado | Clase |
|---|---|---|
| F1 (`social-classifier.ts`) | Sin cambios; suite completa PASS | **DEMOSTRADO** |
| T24 | Sin cambios; `verify:commercial` 13/13 | **DEMOSTRADO** |
| F2.3, F2.3-R1, ADMIN-02 | Sin cambios; suite completa PASS | **DEMOSTRADO** |
| H-01 (502/504/503 en ruta general) | Sin cambios; pruebas H-01 PASS | **DEMOSTRADO** |
| H-05 | Sin cambios de comportamiento; pruebas H-05 PASS | **DEMOSTRADO** |
| N11-02…N11-05 | Parámetros del router intactos | **DEMOSTRADO** |
| H-01-R, DA-01, H-07b, F3 | No implementados | **DEMOSTRADO** |
| `CHAT_GENERAL_QUESTIONS_ENABLED` | `false` por defecto; no se activó | **DEMOSTRADO** |
| `.env`, dependencias, Git, DynamoDB real | No modificados ni alterados | **DEMOSTRADO** |

`verify:commercial` usa DynamoDB Local y un LLM guionizado; no se accedió a AWS real ni a DeepSeek real.

---

## 8. SHA-256 de los archivos modificados

| Archivo | SHA-256 |
|---|---|
| `backend/src/schemas/router.ts` | `75A0DA4AC5B5BD20BB193DE944E3F124CF9BA0ACC2621FD431548051EB66CA01` |
| `backend/src/services/intent-router.ts` | `518D183C0790FB4A6CB2E5C9FF86E56B00AF72F0CCFA14608BFC1317DD305B0A` |
| `backend/src/services/conversational-response.ts` | `0AD422F4B2F46CDA6E1EC8DE35B259C81205E0B884A1C89526B8A0A2A9565B2B` |
| `backend/tests/intent-router.test.ts` | `D0BC073AB13A6F79F33386332C3A12C66A44B3DE56AEB942DF0858A5BCEE9187` |
| `backend/tests/chat.f2.wiring.test.ts` | `2C46D0314FEEC76D974BA125BCFE3994EEE4425EAEA0C85294F1E66C20E6D192` |

Estos hashes corresponden al estado final verificado en NATURAL-20.

---

## 9. Incidencias y limitaciones

1. **Precedencia categoría vs servicio:** la regla ratificada exige que la categoría del catálogo prevalezca, pero el caso obligatorio «¿Reparan laptops?» debe clasificarse como `technical_service`. Se resolvió exigiendo, además de la categoría, una acción comercial para que la precedencia de categoría se active. Queda documentado para la auditoría independiente.
2. **Clasificación y baja confianza:** la reconducción determinista se evalúa antes del guardia `< 0.40`. Una consulta de servicio con confianza baja sigue reconduciéndose por seguridad; el fallback `< 0.40` se verificó con una pregunta conceptual («¿Qué es la RAM?»).
3. **Comparación íntegra del árbol:** no se ejecutó por ausencia de manifiesto base y por la prohibición de Git.
4. **Proveedor real:** no se verificó el comportamiento de DeepSeek real ni la latencia/coste.

---

## 10. Estado de cierre

**IMPLEMENTACIÓN COMPLETADA — PENDIENTE DE AUDITORÍA INDEPENDIENTE DEL DIRECTOR.**

- H-03: implementada y verificada, **no cerrada**.
- DA-04 / N11-09 / H-02: implementada y verificada, **no cerrada**.
- F2: **no cerrada**.
- Bandera general: **desactivada**.
- Otras decisiones pendientes: **sin cambios**.

**Fin del informe de implementación NATURAL-20.**
