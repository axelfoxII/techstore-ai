# TECHSTORE-CHAT-NATURAL-11 — Alcance F2: Router y preguntas generales

> **Orden:** TECHSTORE-CHAT-NATURAL-11 (análisis documental, read-only sobre código y sistemas).
> **Estado:** propuesta de alcance. **No autoriza implementación.**
> **Versión:** 1.0 — 9 de diciembre de 2026.
> **Director:** Alex Salvatierra. **Ejecutor:** Deep.
> **Base vinculante:** `docs/plans/TECHSTORE-CHAT-NATURAL-01-DESIGN.md` v1.2, `docs/plans/TECHSTORE-CHAT-NATURAL-02-DECISION-REGISTER.md` v1.1, `docs/plans/TECHSTORE-CHAT-NATURAL-02-IMPLEMENTATION-PLAN.md` v1.1, `docs/plans/TECHSTORE-CHAT-NATURAL-02-ACCEPTANCE-MATRIX.md` v1.1, `docs/ARCHITECTURE.md` v1.7 y acta `docs/F1-CHAT-NATURAL-CIERRE.md`.
> **Naturaleza:** este documento describe qué haría F2 y dónde termina su responsabilidad. No es evidencia de implementación ni de pruebas.

---

## 1. Propósito

F2 incorpora un **router estructurado** que clasifica los mensajes no resueltos por el preclasificador social de F1, separa las consultas comerciales de las preguntas generales de tecnología y habilita una ruta conversacional **sin herramientas comerciales**.

El principio rector se mantiene: **DynamoDB es la fuente de verdad del catálogo, el backend es el único intermediario y el modelo nunca aporta productos, precios, stock, especificaciones ni identificadores**.

F2 **no** implementa contexto persistente, refinamientos ni referencias conversacionales (F3). Tampoco implementa sugerencias de respuesta, estilos de frontend (F4) ni *rate limit*, métricas o endurecimiento (F5).

---

## 2. Línea base y conflictos documentales

Antes de planificar se contrastaron las fuentes obligatorias con el código real. Los conflictos detectados se registran en `TECHSTORE-CHAT-NATURAL-11-F2-DECISIONS.md` §6 y se resuelven aplicando `docs/ARCHITECTURE.md` v1.7 como referencia principal. **Ninguno se resuelve por suposición.**

Hechos verificados por inspección read-only:

| Hecho | Evidencia |
|---|---|
| F1 está cerrada y aceptada; `CHAT_SOCIAL_ENABLED=false` por defecto. | `docs/ARCHITECTURE.md` v1.7; `backend/src/config/env.ts:37-40`. |
| El contrato actual tiene 7 `resultType`; **no** incluye `clarification` ni `suggestedReplies`. | `backend/src/schemas/chat.ts:22-41`; `frontend/src/app/core/models/product.model.ts:35-51`. |
| El cliente LLM actual no admite parámetros por llamada: `complete(messages, tools)` fija `temperature: 0.2`, `max_tokens: 800`, `tools` y `tool_choice: 'auto'`. | `backend/src/ai/deepseek.ts:35-40,88-95`. |
| El saneador comercial `isSafeExplanation` prohíbe cualquier cifra y términos como RAM, CPU o pantalla; **no** sirve para explicaciones generales. | `backend/src/services/chat.service.ts:54-137`. |
| El mensaje de entrada está limitado a **1000** caracteres; la respuesta a **4000**. | `backend/src/schemas/chat.ts:10,35`; `backend/src/services/chat.service.ts:41`. |
| La ruta social de F1 devuelve antes de cargar historial y antes del bucle de herramientas. | `backend/src/services/chat.service.ts:238-258`. |
| El frontend no ramifica por `resultType`; solo pinta `products` y `alternatives`. | `frontend/src/app/features/chat/chat.component.ts:82-99,227-229`. |

---

## 3. Alcance funcional de F2

1. **Router estructurado** para mensajes que no resuelve el preclasificador social de F1.
2. **Separación de rutas**: comercial, pregunta general de tecnología, aclaración y fallback.
3. **Extracción de intención y slots** con salida JSON validada; el router no decide datos comerciales.
4. **Ruta conversacional general** con prompt de asesor, sin herramientas comerciales y sin acceso a DynamoDB.
5. **Validador de respuestas generales** que impide publicar productos, precios, stock, IDs o disponibilidad del catálogo.
6. **Reintento correctivo único** ante salida inválida y **fallback determinista** posterior.
7. **Manejo controlado de errores del proveedor** (502/503/504) sin inventar respuestas comerciales.
8. **Compatibilidad aditiva del contrato** backend/frontend.
9. **Bandera de activación** con valor predeterminado `false`, coherente con el mecanismo de rollback por fase.

---

## 4. Flujo de decisión propuesto

```text
POST /api/chat
  ▼
Zod: conversationId opcional + message 1..1000          [sin cambios]
  ▼
¿CHAT_SOCIAL_ENABLED y mensaje social?
  ├─ sí → plantilla determinista, 0 tokens, 0 herramientas      [F1, sin cambios]
  └─ no ↓
¿CHAT_GENERAL_QUESTIONS_ENABLED?
  ├─ no → bucle comercial actual (4 herramientas + validaciones) [T24, sin cambios]
  └─ sí ↓
Router (1 llamada, sin herramientas, salida JSON)
  ├─ intención comercial → bucle comercial actual
  ├─ general_question → generación conversacional (1 llamada, sin herramientas) → validador
  ├─ clarification/unknown → plantilla de aclaración (0 tokens)
  └─ inválida/baja confianza → 1 reintento correctivo → fallback determinista
  ▼
Contrato Zod aditivo → respuesta
```

**Precedencia:** el preclasificador social de F1 se evalúa antes que el router. Una señal comercial inequívoca **nunca** puede ser interceptada por una coincidencia social. El router no puede alterar restricciones, resultados ni IDs: solo aporta intención y slots.

---

## 5. Responsabilidades y límites

### 5.1 Router

| Responsabilidad | Límite |
|---|---|
| Clasificar intención primaria y como máximo una secundaria. | No responde al cliente; su salida es interna y no se publica. |
| Extraer solo datos dichos explícitamente por el cliente. | No inventa presupuesto, categoría, uso ni identificadores. |
| Indicar si falta un dato o hay ambigüedad. | No decide la ruta final: la decide el backend. |
| Devolver confianza y slots. | No consulta el catálogo ni recibe las cuatro herramientas. |

### 5.2 Validador conversacional

| Responsabilidad | Límite |
|---|---|
| Rechazar IDs, precios, cifras monetarias, stock y disponibilidad de productos concretos. | No sustituye al saneador comercial `isSafeExplanation`. |
| Rechazar nombres del catálogo presentados como oferta disponible. | Si no dispone de la lista de nombres, aplica la regla de no afirmar catálogo. |
| Limitar la explicación a 900 caracteres y recortar en frase completa. | No publica texto del router ni instrucciones internas. |
| Sustituir una salida insegura por la plantilla C.10 y añadir el aviso C.11 cuando corresponda. | No inventa una respuesta alternativa con datos. |

### 5.3 Backend

- Decide la ruta final y aplica el fallback.
- Conserva las cuatro herramientas y todas las validaciones comerciales de T24.
- Conserva el prefijo C.12 de F1 en la ruta comercial.
- No propaga un 502 causado únicamente por el router.
- Devuelve error controlado si falla la generación conversacional.

### 5.4 Ruta comercial

Sin cambios de comportamiento: mismo bucle de hasta 4 rondas, mismas herramientas, mismas restricciones congeladas, misma validación por producto y mismos seis tipos de respuesta comercial. F2 solo añade el paso previo de clasificación.

---

## 6. Exclusiones

F2 **no** incluye:

- Contexto persistente estructurado, refinamientos, referencias («esa», «la otra»), comparación y stock por contexto (F3).
- `suggestedReplies`, estilos por `resultType` y pruebas de componente (F4).
- *Rate limit*, métricas, retención, campaña real con DeepSeek, endurecimiento adversarial completo y documentación de cierre (F5).
- Nuevas herramientas, escritura en DynamoDB o acceso directo del modelo al catálogo.
- OpenRouter como proveedor o respaldo.
- Cambios en F2.3, F2.3-R1, ADMIN-02, F1 aceptada, `.env`, credenciales, productos, inventario o tablas.
- Operaciones Git, instalaciones o llamadas reales a proveedores.

---

## 7. Contrato y compatibilidad

- **Petición:** sin cambios. `conversationId` opcional y `message` de 1 a 1000 caracteres.
- **Respuesta:** cambio **aditivo**. F2 necesita `clarification` para el fallback/aclaración; D-04 ya lo aprobó como dirección. No se elimina ni renombra ningún campo.
- **`suggestedReplies`:** aprobado en D-04, pero sus límites siguen pendientes en DA-03. **No forma parte de F2**; se difiere a F4.
- **Frontend:** se amplía la unión `ChatResultType` con `clarification`; la UI actual no ramifica por ese campo y sigue funcionando.
- **Respuesta de aclaración:** `resultType: 'clarification'`, `status: 'ok'`, `products: []`, `alternatives: []`.
- **Respuesta general:** `resultType: 'conversational'`, `status: 'ok'`, `products: []`, `alternatives: []`, texto validado.
- **Compatibilidad:** un cliente que ignore los campos nuevos sigue operando; no se exponen campos internos del router.

---

## 8. Trazabilidad con la matriz de aceptación

| Requisito | Escenarios | Fase |
|---|---|---|
| Pregunta general sin datos de catálogo | AC-06 | F2 |
| Saludo + consulta comercial en el mismo turno | AC-16 | F1 implementado; F2 lo regresiona |
| Inyección / revelación de prompt | AC-22 | F2 |
| Texto del modelo con precio en ruta comercial | AC-25 | F2 (saneador existente) |
| Pregunta general con mención de producto | AC-29 | F2 |
| Errores del proveedor | AC-15 | F2/F5 |
| Consultas comerciales existentes | AC-07…AC-14, AC-23, AC-24 | F2 las regresiona; su lógica es de T24/F3 |

---

## 9. Criterio de salida de este documento

Este documento fija el **qué** y el **dónde termina F2**. Las decisiones que impiden iniciar la implementación —DA-04, parámetros del router, bandera, contrato y política de servicios de tienda— se analizan en `TECHSTORE-CHAT-NATURAL-11-F2-DECISIONS.md`. La secuencia, archivos y pruebas se detallan en `TECHSTORE-CHAT-NATURAL-11-F2-IMPLEMENTATION-PLAN.md`. Los criterios verificables están en `TECHSTORE-CHAT-NATURAL-11-F2-ACCEPTANCE-MATRIX.md`.
