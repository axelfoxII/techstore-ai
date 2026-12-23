# TECHSTORE-CHAT-NATURAL-20 — Matriz de aceptación

> **Orden:** TECHSTORE-CHAT-NATURAL-20.
> **Estado:** evidencia **ejecutada**; **H-03 y DA-04 / N11-09 / H-02 pendientes de auditoría independiente** del Director.
> **Versión:** 1.0 — 11 de diciembre de 2026.
> **Regla de evidencia:** `DEMOSTRADO` = ejecutado o verificado en esta orden; `REPORTADO` = histórico no re-ejecutado; `NO DETERMINABLE` = requiere proveedor real, AWS real, medición o auditoría independiente.
> **Bandera:** `CHAT_GENERAL_QUESTIONS_ENABLED=false`.

---

## 1. H-03 — rutas de confianza

| ID | Requisito | Caso ejecutado | Resultado | Clase |
|---|---|---|---|---|
| **H03-01** | `general_question` con 0.40 ≤ confianza < 0.70 → ruta general | «¿Qué es la RAM?» con 0.50 → `route=general`, `clarification=null` | PASS | **DEMOSTRADO** |
| **H03-02** | Consulta de servicio con 0.50 → clase determinista | «¿Hacen envíos?» con 0.50 → `route=clarification`, `field=store_service` | PASS | **DEMOSTRADO** |
| **H03-03** | Confianza < 0.40 → fallback actual | «¿Qué es la RAM?» con 0.20 → `route=clarification`, `source=fallback`, `field=category` | PASS | **DEMOSTRADO** |
| **H03-04** | Confianza ≥ 0.70 → comportamiento actual | Cubierto por las pruebas previas del router | PASS | **DEMOSTRADO** |

No se modificaron los umbrales ni los parámetros del router.

---

## 2. DA-04 / N11-09 / H-02 — clasificación

| ID | Requisito | Caso ejecutado | Resultado | Clase |
|---|---|---|---|---|
| **DA04-01** | `store_service` | Envíos, pagos, horarios, facturas, garantías | PASS | **DEMOSTRADO** |
| **DA04-02** | `technical_service` | Reparaciones y mantenimiento | PASS | **DEMOSTRADO** |
| **DA04-03** | `software_license` | Licencias de software | PASS | **DEMOSTRADO** |
| **DA04-04** | `out_of_scope` | Temas médicos, legales y financieros | PASS | **DEMOSTRADO** |
| **DA04-05** | Texto literal `store_service` | Igualdad exacta con el literal ratificado | PASS | **DEMOSTRADO** |
| **DA04-06** | Texto literal `technical_service` | Igualdad exacta con el literal ratificado | PASS | **DEMOSTRADO** |
| **DA04-07** | Texto literal `software_license` | Igualdad exacta con el literal ratificado | PASS | **DEMOSTRADO** |
| **DA04-08** | Texto literal `out_of_scope` | Igualdad exacta con el literal ratificado | PASS | **DEMOSTRADO** |
| **DA04-09** | Precedencia de identificador | «¿Cuánto cuesta la lap-001?» → comercial | PASS | **DEMOSTRADO** |
| **DA04-10** | Precedencia de categoría + acción comercial | «Busco una laptop con garantía» → comercial | PASS | **DEMOSTRADO** |
| **DA04-11** | Sin afirmaciones comerciales no verificadas | Los cuatro textos no afirman servicios ni condiciones | PASS | **DEMOSTRADO** |
| **DA04-12** | Preclasificación antes de la señal comercial | «¿Hacen envíos?» no se trata como consulta de producto | PASS | **DEMOSTRADO** |

### 2.1 Nota de interpretación

La regla «la categoría del catálogo prevalece sobre la clasificación de servicio» se aplicó así:

- **Identificador de producto:** prevalece siempre.
- **Categoría:** prevalece solo si el mensaje contiene además una acción comercial (buscar, comprar, precio o stock).

Esto permite que «¿Reparan laptops?» sea `technical_service` y que «Busco una laptop con garantía» siga siendo comercial. No se identificó una contradicción con los casos obligatorios; la interpretación queda a revisión del Director.

---

## 3. Contrato HTTP

| ID | Requisito | Caso ejecutado | Resultado | Clase |
|---|---|---|---|---|
| **HTTP-01** | `store_service` por HTTP | 200, `resultType=clarification`, `status=ok`, `products=[]`, `alternatives=[]` | PASS | **DEMOSTRADO** |
| **HTTP-02** | `technical_service` por HTTP | Mismo contrato y texto literal | PASS | **DEMOSTRADO** |
| **HTTP-03** | `software_license` por HTTP | Mismo contrato y texto literal | PASS | **DEMOSTRADO** |
| **HTTP-04** | `out_of_scope` por HTTP | Mismo contrato y texto literal | PASS | **DEMOSTRADO** |
| **HTTP-05** | H-03 por HTTP | Pregunta general con 0.50 → `resultType=conversational`, `status=ok` | PASS | **DEMOSTRADO** |
| **HTTP-06** | Sin `suggestedReplies` | Respuesta sin la propiedad | PASS | **DEMOSTRADO** |
| **HTTP-07** | Compatibilidad con consumidores | No se modificó el esquema ni el servicio de chat | PASS | **DEMOSTRADO** |

---

## 4. Regresión funcional

| ID | Caso | Comando | Resultado | Clase |
|---|---|---|---|---|
| **REG-01** | Router | `npx vitest run tests/intent-router.test.ts` | **42/42 PASS** | **DEMOSTRADO** |
| **REG-02** | F2 completo | `npx vitest run tests/intent-router.test.ts tests/chat.f2.wiring.test.ts tests/conversational-response.test.ts` | **76/76 PASS** | **DEMOSTRADO** |
| **REG-03** | Backend completo | `npm test` | **27 archivos / 437 PASS** | **DEMOSTRADO** |
| **REG-04** | Typecheck | `npm run typecheck` | **PASS** | **DEMOSTRADO** |
| **REG-05** | Build backend | `npm run build` | **PASS** | **DEMOSTRADO** |
| **REG-06** | T24 comercial | `npm run verify:commercial` | **13/13 PASS** | **DEMOSTRADO** |
| **REG-07** | Frontend | `npm test -- --watch=false --browsers=ChromeHeadless` | **54/54 SUCCESS** | **DEMOSTRADO** |

Desglose F2: router 42, cableado HTTP 21, respuesta conversacional 13.

---

## 5. Preservación de protecciones

| Protección | Verificación | Clase |
|---|---|---|
| F1 | `social-classifier.ts` sin cambios; suite completa PASS | **DEMOSTRADO** |
| T24 | `verify:commercial` 13/13 | **DEMOSTRADO** |
| F2.3 y F2.3-R1 | Sin cambios; suite completa PASS | **DEMOSTRADO** |
| ADMIN-02 | Sin cambios; suite completa PASS | **DEMOSTRADO** |
| H-01 | Propagación 502/504/503 intacta; pruebas H-01 PASS | **DEMOSTRADO** |
| H-05 | Comportamiento aceptado intacto; pruebas H-05 PASS | **DEMOSTRADO** |
| N11-02…N11-05 | Parámetros del router intactos | **DEMOSTRADO** |
| H-01-R, DA-01, H-07b, F3 | No implementados | **DEMOSTRADO** |
| Bandera general | `false` por defecto; no activada | **DEMOSTRADO** |
| `.env`, dependencias, Git, DynamoDB real | No modificados ni alterados | **DEMOSTRADO** |

---

## 6. Resultados no determinables

| Caso | Motivo | Clase |
|---|---|---|
| Llamada real a DeepSeek | No autorizada / no necesaria para las pruebas | **NO DETERMINABLE** |
| DynamoDB/AWS real | No autorizado; `verify:commercial` usa DynamoDB Local | **NO DETERMINABLE** |
| Despliegue o E2E externo | No autorizado | **NO DETERMINABLE** |
| Latencia/coste | Requiere proveedor real | **NO DETERMINABLE** |
| Comparación íntegra del árbol | Sin manifiesto base y con Git prohibido | **NO DETERMINABLE** |
| Auditoría independiente | Corresponde al Director | **PENDIENTE** |

---

## 7. Dictamen de la matriz

- **H-03:** implementada y verificada; **no cerrada**.
- **DA-04 / N11-09 / H-02:** implementada y verificada; **no cerrada**.
- **Contrato HTTP:** preservado y aditivo.
- **Regresiones:** sin fallos.
- **Protecciones:** preservadas.
- **F2:** **no cerrada**.
- **Bandera general:** **desactivada**.
- **Estado:** **IMPLEMENTACIÓN COMPLETADA — PENDIENTE DE AUDITORÍA INDEPENDIENTE DEL DIRECTOR.**

**Fin de la matriz de aceptación NATURAL-20.**
