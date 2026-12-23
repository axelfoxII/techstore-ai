# TECHSTORE-CHAT-NATURAL-16 — Informe de implementación

> **Orden:** TECHSTORE-CHAT-NATURAL-16 (regularización documental, resolución de decisiones y correcciones controladas de F2).
> **Estado:** trabajo técnico completado; **no equivale a aceptación del Director**.
> **Versión:** 1.0 — 10 de diciembre de 2026.
> **Director:** Alex Salvatierra. **Ejecutor:** Deep.
> **Bandera:** `CHAT_GENERAL_QUESTIONS_ENABLED=false` (sin cambios).
> **Naturaleza:** este informe clasifica cada afirmación como **DEMOSTRADO**, **REPORTADO** o **NO DETERMINABLE**, según la regla de evidencia de §0. No declara F2 cerrada ni ratifica decisiones pendientes.

---

## 0. Clasificación de evidencia

| Clase | Definición | Uso en este informe |
|---|---|---|
| **DEMOSTRADO** | Verificado en NATURAL-16 por inspección directa del archivo o por un comando ejecutado con resultado registrado. | Correcciones C-01/C-02/C-03, resultados de pruebas, estado de la bandera, preservación de F1/T24. |
| **REPORTADO** | Afirmado por el ejecutor de NATURAL-14 y no re-ejecutado como tal; se conserva solo como referencia histórica. | Línea base de 405 pruebas backend y resultados de la entrega N14. |
| **NO DETERMINABLE** | No verificable con la evidencia disponible, normalmente por requerir proveedor real o medición. | Soporte real de JSON mode, calidad de clasificación, latencia y coste reales. |

---

## 1. Resumen ejecutivo

NATURAL-16 se ejecutó en tres pasos:

1. **Regularización de decisiones.** Se creó `docs/plans/TECHSTORE-CHAT-NATURAL-16-DECISION-RESOLUTION.md` con las 12 decisiones/observaciones requeridas, su estado documental anterior, la situación real del código, la recomendación, el impacto y el estado final.
2. **Correcciones autorizadas sin cambio funcional.** Se implementaron C-01 (trazabilidad documental), C-02 (prueba de recomendación autocontenida) y C-03 (regresiones del validador).
3. **Verificación.** Se ejecutaron las pruebas específicas de F2, la suite backend completa, la suite frontend, typecheck, builds y la regresión comercial T24. Todos los resultados ejecutados fueron correctos.

No se implementó ninguna decisión funcional pendiente de aprobación (H-01, H-02, H-03, H-05, H-07b, N11-02…N11-05, DA-01, DA-04/N11-09). No se activó la bandera, no se llamó a DeepSeek, no se tocó DynamoDB real, no se modificó `.env`, no se instalaron dependencias y no se realizaron operaciones Git.

---

## 2. Decisiones: aprobadas, diferidas y pendientes

### 2.1 Autorizadas e implementadas en NATURAL-16

| ID | Trabajo | Evidencia | Clase |
|---|---|---|---|
| **C-01 / H-04** | Trazabilidad documental: addendum al registro NATURAL-02, actualización de `ARCHITECTURE.md` v1.9, registro de NATURAL-14 como orden de implementación y corrección de los comentarios de ratificación en `router.ts` e `intent-router.ts`. | Documentos y comentarios modificados, verificados por inspección; sin cambio funcional. | **DEMOSTRADO** |
| **C-02 / H-06** | Prueba unitaria y de integración de «¿Me recomiendas una laptop para programar?». | 2 pruebas nuevas; incluidas en las 48 pruebas F2 y en las 409 backend, ejecutadas. | **DEMOSTRADO** |
| **C-03 / H-07 (parte de pruebas)** | Regresiones para explicaciones generales legítimas que ya pasan el validador; documentación del comportamiento conservador pendiente (H-07b). | 2 pruebas nuevas en `conversational-response.test.ts`, ejecutadas. | **DEMOSTRADO** |

### 2.2 Pendientes de aprobación del Director (no implementadas)

| ID | Tema | Recomendación | Estado |
|---|---|---|---|
| **N11-02** | Temperatura del router | Ratificar `temperature: 0`. | **PENDIENTE** |
| **N11-03** | `max_tokens` y truncamiento | Ratificar `300` y el tratamiento de JSON truncado como inválido. | **PENDIENTE** |
| **N11-04** | JSON mode | Autorizar JSON mode opcional con reintento sin JSON mode. | **PENDIENTE** |
| **N11-05** | Umbrales y máximo de intenciones | Ratificar `0,70/0,40` y máximo 2. | **PENDIENTE** |
| **DA-01** | Textos canónicos de aclaración | Ratificar los literales actuales de F2 o mantenerlos sustituibles. | **PENDIENTE** |
| **DA-04 / N11-09 / H-02** | Servicios de tienda y consultas fuera del catálogo | Política de reconducción determinista en tres categorías, sin afirmar políticas comerciales. | **PENDIENTE** |
| **H-01** | Errores HTTP del proveedor | Opción A: propagar 502/504 en la ruta general (recomendada); Opción B: fallback 200 documentado. | **PENDIENTE** |
| **H-03** | Pregunta general con confianza media | Reconducción general (C.10/fallback) en lugar de aclaración de categoría. | **PENDIENTE** |
| **H-05** | Campos faltantes ya conocidos | No preguntar categoría/uso si ya están disponibles. | **PENDIENTE** |
| **H-07b** | Falsos positivos «unidades/disponible/existencias» | Política contextual que distinga concepto de dato comercial. | **PENDIENTE** |

> Ninguna decisión de esta tabla se implementó en NATURAL-16. Su clase de evidencia es **NO EJECUTADO**; las recomendaciones son propuestas, no hechos demostrados.

### 2.3 Diferidas

| ID | Tema | Motivo |
|---|---|---|
| **DA-03** | Límites y `suggestedReplies` | Correctamente excluida de F2; pertenece a F4/F5. |
| **N13-06** | *Single-hop* de F2 | No implementado; F2 es turn-level y la continuidad es F3. |
| **N13-08** | Propiedad de casos de aceptación | Documental; no hay código asociado. |
| **N13-01…N13-12** (F3/F4) | Contexto, referencias, refinamientos multi-turno | F3 no autorizada. |

---

## 3. Observaciones de NATURAL-15: atendidas y no atendidas

| Observación | Disposición en NATURAL-16 | Evidencia |
|---|---|---|
| **H-01** errores del proveedor | **No atendida** (requiere decisión). Se documentan opciones A/B. | §3.7 del documento de resolución. |
| **H-02** servicios de tienda | **No atendida** (requiere decisión y textos). Se propone política. | §3.6 del documento de resolución. |
| **H-03** confianza media | **No atendida** (requiere decisión). Se propone reconducción general. | §3.8 del documento de resolución. |
| **H-04** trazabilidad documental | **Atendida** con C-01. | Registro v1.2, ARCHITECTURE v1.9, comentario de `router.ts`. |
| **H-05** campos faltantes | **No atendida** (requiere decisión). Se propone guardar campos conocidos. | §3.9 del documento de resolución. |
| **H-06** recomendación autocontenida | **Atendida** con C-02. | Pruebas unitaria e integración; 48/409 PASS. |
| **H-07** falsos positivos | **Parcialmente atendida**: C-03 añade regresiones y documenta H-07b; el cambio de política queda pendiente. | `conversational-response.test.ts`; §3.10 del documento de resolución. |

Las observaciones BAJAS H-08…H-12 de NATURAL-15 no formaban parte de la lista de NATURAL-16; se conservan documentadas como riesgos residuales y no se modificaron. Su estado es **NO EJECUTADO** en esta orden.

> Las disposiciones «Atendida» de esta tabla se sustentan en evidencia **DEMOSTRADO** (C-01/C-02/C-03). Las disposiciones «No atendida» o «Parcialmente atendida» corresponden a decisiones **PENDIENTES** y no se consideran demostradas ni implementadas.

---

## 4. Archivos creados y modificados

### 4.1 Creados

| Archivo | Contenido |
|---|---|
| `docs/plans/TECHSTORE-CHAT-NATURAL-16-DECISION-RESOLUTION.md` | Tabla de las 12 decisiones/observaciones, recomendaciones y estados. |
| `docs/plans/TECHSTORE-CHAT-NATURAL-16-IMPLEMENTATION-REPORT.md` | Este informe. |
| `docs/plans/TECHSTORE-CHAT-NATURAL-16-ACCEPTANCE-MATRIX.md` | Matriz de aceptación con evidencia ejecutada. |

### 4.2 Modificados

| Archivo | Cambio | ¿Funcional? |
|---|---|---|
| `backend/src/schemas/router.ts` | Comentario: se elimina la afirmación de ratificación y se remite a NATURAL-16. | No |
| `backend/src/services/intent-router.ts` | Comentario de `CLARIFICATION_TEXTS`: «ajustes aprobados» pasa a «ajustes aplicados», con DA-01 pendiente de ratificación. | No |
| `backend/tests/intent-router.test.ts` | +1 prueba de recomendación autocontenida. | No (solo prueba) |
| `backend/tests/chat.f2.wiring.test.ts` | +1 prueba de integración de recomendación completa. | No (solo prueba) |
| `backend/tests/conversational-response.test.ts` | +2 pruebas de regresión del validador (C-03). | No (solo prueba) |
| `docs/plans/TECHSTORE-CHAT-NATURAL-02-DECISION-REGISTER.md` | Versión 1.2 y addendum NATURAL-14/NATURAL-16. | No |
| `docs/ARCHITECTURE.md` | Versión 1.9, changelog y nota de estado en §6.9. | No |

**No se modificaron funcionalmente:** F1 (`social-classifier.ts`), el bucle T24 (`chat.service.ts` funcional), `conversational-response.ts` funcional, `intent-router.ts` (solo un comentario; lógica intacta), `env.ts`, `.env`, DynamoDB, productos, imágenes, Cloudinary, F2.3, F2.3-R1 ni ADMIN-02.

---

## 5. Pruebas ejecutadas y resultados

### 5.1 Ejecutadas en NATURAL-16

| Comando | Ámbito | Resultado | Clase |
|---|---|---|---|
| `npx vitest run tests/intent-router.test.ts tests/conversational-response.test.ts tests/chat.f2.wiring.test.ts` | F2 específico | **3 archivos, 48 pruebas PASS** | **DEMOSTRADO** |
| `npm test` | Suite backend completa | **27 archivos, 409 pruebas PASS** | **DEMOSTRADO** |
| `npm run typecheck` | Backend typecheck | **PASS** (sin errores) | **DEMOSTRADO** |
| `npm run build` | Backend build | **PASS** | **DEMOSTRADO** |
| `npm test -- --watch=false --browsers=ChromeHeadless` | Suite frontend | **54/54 SUCCESS** | **DEMOSTRADO** |
| `npm run build` | Frontend build | **PASS** (bundle generado) | **DEMOSTRADO** |
| `npm run verify:commercial` | Regresión comercial T24 (DynamoDB Local + LLM guionizado) | **13/13 PASS** | **DEMOSTRADO** |

### 5.2 Comparación con la línea base reportada

| Métrica | NATURAL-14 (**REPORTADO**) | NATURAL-16 (**DEMOSTRADO**) | Diferencia |
|---|---|---|---|
| Archivos backend | 27 | **27** | 0 |
| Pruebas backend | 405 | **409** | +4 (C-02: 2; C-03: 2) |
| Frontend | 54/54 | **54/54** | 0 |
| T24 `verify:commercial` | 13/13 | **13/13** | 0 |

### 5.3 Pruebas no ejecutadas (y motivo)

| Prueba | Motivo | Clase |
|---|---|---|
| Llamada real a DeepSeek | Prohibida por NATURAL-16 §5 y §6. Requiere autorización separada. | **NO DETERMINABLE** |
| Pruebas contra DynamoDB real/AWS | Prohibidas. `verify:commercial` usa DynamoDB Local y LLM guionizado. | **NO DETERMINABLE** |
| Despliegue o E2E con servicios externos | Prohibidos. | **NO DETERMINABLE** |
| Campaña de latencia/coste real | Requiere DA-06 y proveedor real. | **NO DETERMINABLE** |

---

## 6. Riesgos residuales

| Riesgo | Estado | Mitigación |
|---|---|---|
| Decisiones funcionales pendientes (H-01, H-02, H-03, H-05, H-07b, N11-02…05, DA-01, DA-04) | Abierto | Documentadas con recomendación; no implementadas sin aprobación. |
| JSON mode y calidad real de DeepSeek | **NO DETERMINABLE** | Smoke test autorizado antes de activar. |
| Validador por patrones (falsos positivos) | Documentado | C-03 fija regresiones; H-07b requiere política. |
| Latencia/coste del router + ruta general | **NO DETERMINABLE** | Medir con proveedor real antes de activar. |
| Sin continuidad multi-turno | Conocido | F3 no autorizada; F2 es turn-level. |
| Textos DA-01 provisionales | Abierto | Aislados y sustituibles sin tocar lógica. |
| Trazabilidad de decisiones | Regularizada | Registro v1.2 + resolución NATURAL-16. |

---

## 7. Confirmaciones obligatorias

1. **F1 preservada:** no se modificó `social-classifier.ts` ni su precedencia; las pruebas F1 y F2 pasan (409 backend, 54 frontend). **DEMOSTRADO** (inspección + ejecución).
2. **T24 preservado:** no se modificó el bucle comercial, las cuatro herramientas ni las validaciones; `verify:commercial` 13/13 PASS. **DEMOSTRADO**.
3. **Bandera en `false`:** `backend/src/config/env.ts` mantiene `CHAT_GENERAL_QUESTIONS_ENABLED` con `.default('false')`; `.env.example` documenta `false`; no se activó en ningún entorno. **DEMOSTRADO** (inspección).
4. **Sin cambios de alcance:** no se implementó F3, `ConversationContext`, persistencia, `pendingQuestion`, `suggestedReplies`, referencias ni refinamientos multi-turno. **DEMOSTRADO** (inspección del diff conceptual: solo comentarios, pruebas y documentación).
5. **Sin operaciones prohibidas:** no se llamó a DeepSeek, no se accedió a DynamoDB real, no se modificó `.env`, no se instalaron dependencias y no se ejecutó Git. **DEMOSTRADO** por registro de comandos ejecutados; el contenido de `.env` no se inspeccionó (**NO DETERMINABLE** por diseño).

---

## 8. SHA-256 de los archivos relevantes

Calculados con `Get-FileHash -Algorithm SHA256` tras finalizar las modificaciones.

| Archivo | SHA-256 |
|---|---|
| `docs/plans/TECHSTORE-CHAT-NATURAL-16-DECISION-RESOLUTION.md` | `B93F7939DDE624B59F9B91EE888EC77955E9B07982CC8F1A8048C3F4B4DCA681` |
| `backend/src/schemas/router.ts` | `B11C1F848DD386E64ECF3DAA34FFFBEC2B308035E648B765B3100397CE70079D` |
| `backend/src/services/intent-router.ts` | `57F6DFC0FEE71D83DF436834E3D5CDE4A692FF6D7C0A4B287A8BF795FC030CBC` |
| `docs/plans/TECHSTORE-CHAT-NATURAL-02-DECISION-REGISTER.md` | `0375A962AAA9840AEABB25C09E5DAA0664627BCCEA3D1B20A888292262D6C489` |
| `docs/ARCHITECTURE.md` | `ED0ECF506141C4A819B4D909201A194FA61654BF33587598351111BEEF7B6B52` |
| `backend/tests/intent-router.test.ts` | `A15510D02395C74B0196F1A52302E9E9DA13BD635761B687C4A83D7B2D72B572` |
| `backend/tests/chat.f2.wiring.test.ts` | `5CD5B687298A4A36CD063F128BF5491EF8438CC01DE0C282178FAEEC64652698` |
| `backend/tests/conversational-response.test.ts` | `02BE1B38B360CA45224DACDF064093DACE1830A872B04D83F62CC2E40B846375` |

Los hashes de este informe y de la matriz de aceptación se entregan en la respuesta final, una vez creados.

---

## 9. Criterio de finalización

| Condición | Estado |
|---|---|
| Decisiones documentadas sin contradicciones | **CUMPLIDO** (documento de resolución + registro v1.2). |
| Correcciones autorizadas implementadas | **CUMPLIDO** (C-01, C-02, C-03). |
| Pruebas ejecutadas y documentadas | **CUMPLIDO** (409 backend, 54 frontend, typecheck, build, 13/13 T24). |
| Decisiones que requieren aprobación resueltas o diferidas | **CUMPLIDO** (PENDIENTES/DIFERIDAS explícitas). |
| Sin cambios fuera de alcance | **CUMPLIDO** (solo comentario, pruebas y documentación). |

**NATURAL-16 queda técnicamente completada, no aceptada.** La aceptación corresponde al Director. No se inicia F3, no se activa la bandera y no se continúa con otra fase sin orden expresa.

---

## 10. Declaración final

Se ejecutó únicamente lo autorizado (C-01, C-02 y C-03). Las decisiones funcionales pendientes (N11-02…N11-05, DA-01, DA-04/N11-09, H-01, H-03, H-05 y H-07b) se presentan con recomendación y **no se implementaron ni se consideran ratificadas**. El sistema conserva F1 y T24, la bandera sigue en `false` y **F2 no se declara cerrada**: permanece pendiente de aceptación del Director.

Clases de evidencia usadas: **DEMOSTRADO** para todo lo verificado en esta orden (correcciones, pruebas ejecutadas, bandera, F1/T24); **REPORTADO** para la línea base de NATURAL-14; **NO DETERMINABLE** para el comportamiento real del proveedor y las mediciones de latencia/coste.

**Fin del informe de implementación NATURAL-16.**
