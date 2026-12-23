# TECHSTORE-CHAT-NATURAL-20 — Plan de implementación

> **Orden:** TECHSTORE-CHAT-NATURAL-20.
> **Estado:** implementación completada; **pendiente de auditoría independiente del Director**.
> **Versión:** 1.0 — 11 de diciembre de 2026.
> **Director:** Alex Salvatierra. **Ejecutor:** Deep.
> **Base ratificada:** `TECHSTORE-CHAT-NATURAL-17-DESIGN.md` §5 (H-03) y §6 (DA-04 / N11-09 / H-02).
> **Bandera:** `CHAT_GENERAL_QUESTIONS_ENABLED=false` (sin cambios).

---

## 1. Alcance autorizado

Implementar conjuntamente:

1. **H-03** — `general_question` con confianza media sigue la ruta general.
2. **DA-04 / N11-09 / H-02** — preclasificación determinista de `store_service`, `technical_service`, `software_license` y `out_of_scope`, con respuestas literales y precedencia de producto.

No se autoriza F3, H-01-R, DA-01, N11-02…N11-05, H-07b ni ninguna otra decisión.

## 2. Reglas de implementación

### 2.1 H-03

| Confianza | Comportamiento |
|---|---|
| `< 0.40` | Fallback determinista actual (el guardia global ya existente). |
| `>= 0.40` y `< 0.70` | `generalDecision` (ruta general: modelo + validador + fallback). |
| `>= 0.70` | `generalDecision`, comportamiento actual. |

No se modifican los umbrales `0.40` ni `0.70` ni los parámetros del router.

### 2.2 DA-04

Preclasificación determinista en `decideRoute`, **después** de la comprobación de manipulación y **antes** de la señal comercial genérica.

| Clase | Reconducción |
|---|---|
| `store_service` | Envíos, pagos, horarios, facturas, garantías y sucursales. |
| `technical_service` | Reparaciones y mantenimiento. |
| `software_license` | Licencias de software. |
| `out_of_scope` | Temas médicos, legales y financieros. |

**Precedencia:** un identificador de producto siempre prevalece. Un término de categoría prevalece cuando el mensaje expresa además una acción comercial (compra, búsqueda, precio o stock), de modo que una consulta de servicio que solo menciona la categoría («¿Reparan laptops?») no se desvía.

**Contrato HTTP:** se conserva. La respuesta usa `resultType: "clarification"`, `status: "ok"`, `products: []`, `alternatives: []`, el texto literal y **no** incorpora `suggestedReplies`.

## 3. Archivos previstos

| Archivo | Cambio |
|---|---|
| `backend/src/schemas/router.ts` | Tipo `StoreQueryClass` y ampliación de `ClarificationField`. |
| `backend/src/services/intent-router.ts` | Patrones, `classifyStoreQuery`, textos literales, H-03 y orden de `decideRoute`. |
| `backend/src/services/conversational-response.ts` | Prohibición de afirmar políticas de tienda en el prompt general. |
| `backend/tests/intent-router.test.ts` | Pruebas unitarias y de ruta. |
| `backend/tests/chat.f2.wiring.test.ts` | Pruebas HTTP de las cuatro clases y de H-03. |

## 4. Verificación prevista

`npm test`, `npm run typecheck`, `npm run build`, `npm run verify:commercial` y pruebas del frontend con objetivo 54/54.

## 5. Condición de cierre

**IMPLEMENTACIÓN COMPLETADA — PENDIENTE DE AUDITORÍA INDEPENDIENTE DEL DIRECTOR.** No se declara H-03, DA-04 ni F2 cerradas.

**Fin del plan NATURAL-20.**
