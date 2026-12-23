# TechStore AI — Plan de implementación TECHSTORE-CHAT-NATURAL-02

> **Órdenes:** TECHSTORE-CHAT-NATURAL-02 (consolidación documental) y TECHSTORE-CHAT-NATURAL-03 (correcciones documentales).
> **Estado:** planificación propuesta, alineada con la línea base de diseño aprobada. **No autoriza implementación.**
> **Versión:** 1.1 (correcciones documentales de la orden 03).
> **Fecha:** 9 de diciembre de 2026.
> **Director:** Alex Salvatierra. **Ejecutor:** Deep. **Consultor:** ChatGPT.
> **Diseño vinculado:** `docs/plans/TECHSTORE-CHAT-NATURAL-01-DESIGN.md` v1.2.
> **Registro de decisiones:** `docs/plans/TECHSTORE-CHAT-NATURAL-02-DECISION-REGISTER.md`.
> **Matriz de aceptación:** `docs/plans/TECHSTORE-CHAT-NATURAL-02-ACCEPTANCE-MATRIX.md`.

### Registro de cambios

| Versión | Fecha | Cambio |
|---|---|---|
| 1.0 | 2026-12-09 | Primera emisión: fases F1–F5, dependencias, archivos, pruebas, métricas, reversión y riesgos. |
| 1.1 | 2026-12-09 | Correcciones de la orden 03: puertas de decisión específicas por fase, F4 dependiente de F2 y contrato estable, total 7–9 jornadas-persona, secuencia de dos llamadas en F2, rollback de F5 con rate limit fail-closed, parámetros y retención marcados como pendientes, y línea base de pruebas reportada. |

---

## 1. Propósito

Convertir el diseño aprobado en una secuencia ejecutable **solo cuando exista una nueva orden de implementación**. Este documento:

- Ordena las fases F1–F5 y sus dependencias.
- Identifica los archivos existentes y los nuevos que se tocarían.
- Define puertas de aceptación y reversión.
- Vincula cada requisito con escenarios de la matriz.
- No programa, no instala, no ejecuta y no modifica nada.

---

## 2. Precondiciones obligatorias

| ID | Precondición | Estado |
|---|---|---|
| P-01 | Orden explícita de implementación del Director (DA-08). | **PENDIENTE** |
| P-02 | Puertas de decisión específicas de la fase que se inicie (§2.1). | **PENDIENTE** |
| P-03 | Línea base de pruebas capturada antes de tocar código (comando, fecha, resultado). | **PENDIENTE**; las 39 pruebas actuales son **REPORTADAS**, no verificadas en esta etapa |
| P-04 | Entorno de pruebas con DynamoDB Local y datos de solo lectura. | **NO DETERMINABLE** en esta etapa |
| P-05 | Clave de DeepSeek y presupuesto, solo si se autoriza la campaña real (DA-06). | **NO DETERMINABLE** |
| P-06 | Banderas de activación por fase y criterio de rollback (DA-10). | **PENDIENTE** |

### 2.1 Puertas de decisión por fase

No se exige ratificar todas las decisiones adicionales antes de iniciar cualquier fase. Cada fase consume solo sus puertas:

| Fase | Puertas exigidas | Observación |
|---|---|---|
| **F1** | **DA-08** (orden explícita), **DA-01**, **DA-03** y **DA-10**. | DA-08 es obligatoria para cualquier fase. |
| **F2** | **DA-04** y ratificación de los parámetros técnicos del router (`temperature: 0`, `max_tokens: 300`, JSON mode si está disponible). | Los parámetros del router siguen **pendientes**; no se presuponen aprobados. |
| **F3** | **DA-03** para los límites de contexto y el pool de alternativas. | El pool de 20 candidatos sigue **pendiente** de DA-03. |
| **F4** | **F2 cerrada con contrato estable** y condiciones de UX aprobadas. | No depende de F3; puede ejecutarse en paralelo con F3. |
| **F5** | **DA-02**, **DA-05** y **DA-07**. | **DA-06** solo antes de una campaña real con DeepSeek; **DA-09** antes de producción multiinstancia. |

**Sin P-01 (DA-08) no se inicia ninguna fase.** La aprobación D-01…D-12 es de diseño, no de ejecución.

---

## 3. Visión general de fases

| Fase | Objetivo | Depende de | Esfuerzo estimado | Bandera |
|---|---|---|---|---|
| **F1** | Respuestas sociales, contrato aditivo y base del contexto | **DA-08**, DA-01, DA-03, DA-10; P-03 | 1,5–2 días | `CHAT_SOCIAL_ENABLED` |
| **F2** | Router, preguntas generales, validación y fallback | F1; **DA-04**; parámetros del router ratificados | 2–2,5 días | `CHAT_GENERAL_QUESTIONS_ENABLED` |
| **F3** | Contexto completo, referencias, refinamientos y alternativas | F1, F2; **DA-03** (límites de contexto y pool) | 1,5–2 días | `CHAT_CONTEXT_ENABLED` |
| **F4** | UX conversacional, sugerencias y pruebas de componente | **F2 y contrato estable**, no F3 | 1 día | UI |
| **F5** | Endurecimiento, *rate limit*, métricas, adversariales y documentación | F1–F4; **DA-02, DA-05, DA-07** | 1–1,5 días | `CHAT_HARDENING_ENABLED` y `CHAT_RATE_LIMIT_ENABLED` |
| **Total F1–F5** | | | **7–9 jornadas-persona** | |

```text
F1 ──► F2 ──► F3 ──► F5
        │
        └──► F4 ──► F5   (F4 puede ir en paralelo con F3)
```

La ruta comercial actual debe permanecer operativa durante todas las fases y actuar como *fallback*.

---

## 4. Fase F1 — Respuestas sociales y contrato aditivo

### 4.1 Objetivo

Eliminar el fallo de «Hola» y establecer la base contractual y de contexto mínima, sin preguntas generales ni refinamientos.

### 4.2 Alcance

1. Añadir `conversational` y `clarification` a `resultType`.
2. Añadir `suggestedReplies` opcional (vacío o ausente en F1).
3. Implementar el preclasificador determinista de saludos, gracias, despedidas y capacidades.
4. Implementar plantillas sociales canónicas.
5. Detectar saludo + contenido comercial y aplicar prefijo social sin bloquear la búsqueda.
6. Extender `ConversationStore` para admitir un contexto mínimo (`lastIntent`).
7. Actualizar tipos del frontend sin cambiar la UI obligatoriamente.
8. Añadir pruebas unitarias, de integración y de contrato.

### 4.3 Archivos implicados

| Archivo | Tipo | Cambio previsto |
|---|---|---|
| `backend/src/schemas/chat.ts` | Existente | Nuevos valores de `resultType`; `suggestedReplies?`. |
| `backend/src/services/chat.service.ts` | Existente | Ruta social previa al bucle comercial; prefijo social. |
| `backend/src/services/conversation.store.ts` | Existente | Contexto mínimo junto a los mensajes. |
| `backend/src/services/conversational-response.ts` | Nuevo | Plantillas y clasificador determinista. |
| `frontend/src/app/core/models/product.model.ts` | Existente | Tipos nuevos; campo opcional. |
| `frontend/src/app/features/chat/chat.component.ts` | Existente | Tolerancia a respuestas sin tarjetas. |
| `backend/tests/chat.service.test.ts` | Existente | Nuevos casos sociales. |
| `backend/tests/conversational.test.ts` | Nuevo | Clasificador y plantillas. |
| `backend/tests/chat.contract.test.ts` | Nuevo | Contrato aditivo. |

### 4.4 Puerta de aceptación

- **DA-08, DA-01, DA-03 y DA-10 resueltas** antes de iniciar la fase.
- AC-01…AC-05 cumplidos.
- «Hola», «Gracias», «Hasta luego» y «¿Qué puedes hacer?» responden sin herramientas y sin «No encontré productos».
- Los seis `resultType` actuales siguen funcionando.
- Un cliente que ignora los campos nuevos sigue operando.
- Las **39 pruebas reportadas** de chat/herramientas existentes deben seguir pasando. No son una verificación independiente: la línea base debe capturarse con comando, fecha y resultado antes de modificar código.
- Sin llamadas a DeepSeek para respuestas sociales.

### 4.5 Reversión

Desactivar `CHAT_SOCIAL_ENABLED`. El contrato aditivo no requiere migración; los clientes antiguos siguen funcionando.

---

## 5. Fase F2 — Router y preguntas generales

### 5.1 Objetivo

Distinguir conversación general de operación comercial, con salida estructurada, validación y fallback determinista.

### 5.2 Alcance

1. Esquema Zod de salida del router.
2. Secuencia explícita de dos llamadas al modelo, descrita abajo.
3. Reintento correctivo único y fallback determinista.
4. Prompt del router y prompt del asesor.
5. Ruta conversacional sin herramientas.
6. Validador conversacional distinto del saneador comercial.
7. Alcance de preguntas generales y aviso de explicación general.
8. Pruebas de inyección, respuestas inseguras, clasificación inválida y fallo del proveedor.

#### 5.2.1 Secuencia de llamadas

| Llamada | Cuándo | Qué hace | Herramientas | Coste |
|---|---|---|---|---|
| **1. Clasificación** | Todo mensaje que no sea social determinista. | Devuelve intención primaria, secundarias, confianza, slots y necesidad de aclaración. | No. | Una llamada corta. |
| **2. Generación conversacional** | Solo cuando la intención es una consulta general (`general_question`). | Redacta la explicación con el prompt del asesor. | No. | Una llamada adicional, solo en ese caso. |
| **Ruta comercial** | Búsqueda, detalle, stock, comparación, precio o refinamiento. | Conserva el bucle de herramientas y validaciones existente. | Sí, las cuatro herramientas actuales. | El coste actual del bucle; **sin** segunda llamada conversacional. |
| **Social / aclaración** | Saludo, gracias, despedida, capacidades o falta de datos. | Plantilla determinista o pregunta de aclaración. | No. | Cero tokens. |

- Una consulta comercial **no** se responde con la segunda llamada conversacional: usa las herramientas existentes.
- La segunda llamada solo se autoriza para explicaciones generales; nunca recibe herramientas ni datos del catálogo.
- Los parámetros `temperature: 0`, `max_tokens: 300` y JSON mode del router son **propuestas pendientes de ratificación**, no valores aprobados.

#### 5.2.2 Clasificación inválida y fallos del proveedor

| Situación | Comportamiento propuesto |
|---|---|
| JSON inválido o fuera de esquema | Un reintento correctivo; si persiste, fallback determinista. |
| Confianza insuficiente | Si hay señales comerciales inequívocas, ruta comercial; si solo hay contenido social, plantilla; en otro caso, aclaración. |
| Timeout o error HTTP en la clasificación | Mismo fallback determinista; no se propaga el error del router. |
| Fallo en la generación conversacional | Error controlado `503`/`504`/`502` según corresponda; no se publica texto inventado. |
| Saludo con proveedor caído | Se responde con plantilla social; no depende de DeepSeek. |

#### 5.2.3 Impacto en latencia y coste

- Las respuestas sociales tienen **coste cero** de tokens y no añaden latencia de proveedor.
- La ruta comercial mantiene el coste y la latencia del bucle actual de herramientas.
- Una consulta general añade **una segunda llamada** y, por tanto, latencia y coste adicionales.
- El umbral ratificado es p95 < 6 s; el coste real por turno es **NO DETERMINABLE** sin campaña con DeepSeek (DA-06).

### 5.3 Archivos implicados

| Archivo | Tipo | Cambio previsto |
|---|---|---|
| `backend/src/services/intent-router.ts` | Nuevo | Preclasificador, router, validación y fallback. |
| `backend/src/schemas/router.ts` | Nuevo | Esquema de intención y slots. |
| `backend/src/ai/deepseek.ts` | Existente | Parámetros opcionales por llamada y `response_format`. |
| `backend/src/services/conversational-response.ts` | Existente (F1) | Validador y respuesta general. |
| `backend/src/services/chat.service.ts` | Existente | Enrutamiento A/B/C. |
| `backend/src/services/conversation.store.ts` | Existente | `lastIntent` y resumen de contexto. |
| `backend/tests/intent-router.test.ts` | Nuevo | 14 intenciones, multiintención, confianza, fallback. |
| `backend/tests/conversational-safety.test.ts` | Nuevo | IDs, precios, stock y prompt injection. |

### 5.4 Puerta de aceptación

- **DA-04 resuelta** y **parámetros del router ratificados** antes de iniciar la fase.
- AC-06, AC-16, AC-22, AC-25 y AC-29.
- «¿Qué es una GPU?» responde sin herramientas y sin datos del catálogo.
- Una consulta comercial inequívoca sigue entrando en la ruta comercial y usa las herramientas existentes.
- Clasificación inválida → fallback; no se propaga un 502 por el router.
- Fallo en la generación conversacional → error controlado; los saludos siguen funcionando.
- Cero afirmaciones de catálogo en el corpus adversarial de la fase.

### 5.5 Reversión

Desactivar `CHAT_GENERAL_QUESTIONS_ENABLED`; el router deja de usarse y el flujo vuelve a F1 + ruta comercial.

---

## 6. Fase F3 — Contexto, referencias y refinamientos

### 6.1 Objetivo

Mantener el hilo de la conversación y resolver «esa laptop», «la otra», «algo más barato», comparaciones y stock sin inventar.

### 6.2 Alcance

1. `ConversationContext` completo: restricciones, uso, preferencias, IDs, pregunta pendiente.
2. Fusión y sustitución explícita de restricciones.
3. Resolución determinista de referencias y ordinales.
4. Refinamiento «más barato» con `min - 1`.
5. Comparación y stock sobre IDs mostrados.
6. Validación de IDs contra `allowedIds`.
7. Alternativas con **pool propuesto de 20 candidatos, pendiente de DA-03**, y máximo 3.
8. Cambio de tema y limpieza de restricciones incompatibles.
9. Pruebas de expiración, aislamiento y contexto perdido.

### 6.3 Archivos implicados

| Archivo | Tipo | Cambio previsto |
|---|---|---|
| `backend/src/services/conversation-context.ts` | Nuevo | Contexto, fusión, referencias y límites. |
| `backend/src/services/conversation.store.ts` | Existente | Contexto completo, TTL y límites. |
| `backend/src/services/commercial-constraints.ts` | Existente | Fusión con contexto y validación de IDs. |
| `backend/src/services/chat.service.ts` | Existente | Uso del contexto en las tres rutas. |
| `backend/src/ai/tools.ts` | Existente | Sin cambio de contrato; pool de alternativas en servicio, sujeto a DA-03. |
| `backend/tests/conversation-context.test.ts` | Nuevo | Fusión, sustitución, referencias, expiración. |
| `backend/tests/chat.context.test.ts` | Nuevo | AC-07…AC-14 y AC-17…AC-21. |

### 6.4 Puerta de aceptación

- **DA-03 resuelta** para los límites de contexto y el pool de alternativas antes de iniciar la fase.
- AC-07…AC-14, AC-17…AC-21, AC-23, AC-24, AC-26…AC-28 y AC-30.
- «Algo más barato» reduce el máximo y no relaja otras restricciones.
- «Compara esos dos» usa exactamente los dos IDs mostrados.
- ID desconocido → rechazo controlado, sin consulta.
- Contexto expirado → aclaración, no invención.
- Aislamiento entre dos `conversationId` demostrado.

### 6.5 Reversión

Desactivar `CHAT_CONTEXT_ENABLED`; las referencias y refinamientos dejan de estar disponibles y se vuelve a F2.

---

## 7. Fase F4 — UX conversacional

### 7.1 Objetivo

Hacer visible la conversación sin romper tarjetas, modal ni responsive.

**Dependencia:** F4 requiere **F2 cerrada con contrato estable** y condiciones de UX aprobadas. **No depende de F3** y puede ejecutarse en paralelo con F3 una vez cumplida esa condición.

### 7.2 Alcance

1. Render de `suggestedReplies` (máximo 4, ≤ 40 caracteres).
2. Estilos suaves por `resultType` (`conversational`, `clarification`).
3. Conservación del modal, tarjetas, alternativas y placeholder.
4. Accesibilidad: foco, `Escape`, `aria-live`.
5. Pruebas de componente de chat (hoy inexistentes).
6. Compatibilidad con respuestas antiguas sin campos nuevos.

### 7.3 Archivos implicados

| Archivo | Tipo | Cambio previsto |
|---|---|---|
| `frontend/src/app/features/chat/chat.component.ts` | Existente | Sugerencias y estilos. |
| `frontend/src/app/core/models/product.model.ts` | Existente | Tipos definitivos. |
| `frontend/src/app/features/chat/chat.component.spec.ts` | Nuevo | Pruebas de componente. |
| `frontend/src/app/features/catalog/*` | Existente | Sin cambios funcionales. |

### 7.4 Puerta de aceptación

- **Contrato de F2 estable** y condiciones de UX aprobadas antes de iniciar.
- Pruebas de chat en frontend verdes.
- Tarjetas, alternativas, «Ver producto» y modal intactos.
- Respuesta conversacional sin tarjetas se muestra correctamente.
- `suggestedReplies` ausente no rompe nada; si se muestran sugerencias, sus límites deben estar ratificados (DA-03).
- Responsive y accesibilidad sin regresiones.

### 7.5 Reversión

Revertir solo la UI de F4; el backend sigue funcionando con el contrato aditivo.

---

## 8. Fase F5 — Endurecimiento, métricas y cierre técnico

### 8.1 Objetivo

Proteger el endpoint, medir lo aprobado y demostrar que la integridad comercial no se debilitó.

### 8.2 Alcance

1. *Rate limit* por IP con `429 RATE_LIMITED` y `Retry-After`. **En memoria solo es válido para una única instancia**; en multiinstancia exige almacén compartido o no exponer públicamente el endpoint (DA-09).
2. Métricas agregadas: latencia, tokens, intención, fallback, aclaración, errores.
3. Pruebas adversariales y de inyección.
4. E2E con LLM simulado y DynamoDB de solo lectura.
5. Campaña con DeepSeek real solo si DA-06 se aprueba.
6. Documentación final y matriz completa.
7. Revisión de riesgos residuales y criterios de rollback. El *rate limit* es una protección independiente de las métricas: desactivar métricas no lo desactiva.

### 8.3 Archivos implicados

| Archivo | Tipo | Cambio previsto |
|---|---|---|
| `backend/src/routes/chat.ts` | Existente | Middleware de límite. |
| `backend/src/app.ts` | Existente | Registro del middleware. |
| `backend/src/config/env.ts` | Existente | Variables opcionales del límite y métricas. |
| `backend/src/services/rate-limit.ts` | Nuevo | Límite en memoria para **una sola instancia**; multiinstancia requiere almacén compartido (DA-09). |
| `backend/src/services/chat-metrics.ts` | Nuevo | Contadores agregados sin PII. |
| `backend/tests/rate-limit.test.ts` | Nuevo | 429, `Retry-After`, no consumo de tokens. |
| `backend/src/scripts/verify-chat-natural.ts` | Nuevo | E2E con LLM simulado. |
| `docs/*` | Existente | Actualización final. |

### 8.4 Puerta de aceptación

- **DA-02, DA-05 y DA-07 resueltas** antes de iniciar la fase.
- Matriz funcional completa y no funcional §5.
- p95 < 6 s en el entorno autorizado.
- 0 violaciones de integridad comercial.
- 0 salidas conversacionales inseguras en el corpus adversarial.
- *Rate limit* responde 429 sin llamar a DeepSeek y permanece activo antes de cualquier exposición pública.
- Si no puede garantizarse la protección por IP, el endpoint **no se expone**.
- Reversión probada por bandera, sin dejar el endpoint público sin protección.
- Documentación sin contradicciones.

### 8.5 Reversión

- Desactivar `CHAT_HARDENING_ENABLED` desactiva métricas, pruebas adversariales o endurecimiento conversacional, **pero no** el *rate limit*.
- `CHAT_RATE_LIMIT_ENABLED` es una bandera independiente y **debe permanecer activa antes de producción**.
- Si no puede garantizarse el *rate limit* por IP, se **bloquea la exposición pública** del endpoint; no se deja accesible sin protección.
- Solo puede desactivarse el límite en un entorno interno no expuesto.
- Conservar F1–F4 o revertir por fase. Sin migraciones de datos.

---

## 9. Dependencias y ruta crítica

**D-01…D-12** son la línea base de diseño aprobada; **no autorizan implementación**. **DA-08** (orden explícita) es obligatoria para cualquier fase. Las demás puertas se aplican por fase:

| Fase | Dependencias exigidas |
|---|---|
| **F1** | DA-08, DA-01, DA-03, DA-10 y línea base de pruebas. |
| **F2** | F1, DA-04 y parámetros técnicos del router ratificados. |
| **F3** | F1, F2 y DA-03 para límites de contexto y pool de alternativas. |
| **F4** | F2 con contrato estable y condiciones de UX aprobadas; no depende de F3. |
| **F5** | F1–F4, DA-02, DA-05 y DA-07. |
| **Campaña real** | DA-06, solo antes de llamar a DeepSeek real. |
| **Producción multiinstancia** | DA-09, antes de desplegar más de una instancia. |

**Ruta crítica:** F1 → F2 → F3 → F5. **F4 depende de F2 y del contrato estable**, no de F3, y puede ejecutarse en paralelo con F3.

**Rate limit:** la variante en memoria solo es válida para una única instancia. En multiinstancia se exige almacén compartido o no exposición pública. Desactivar métricas o endurecimiento no desactiva el *rate limit*.

> **Nomenclatura:** la orden 03 menciona «DA-01…DA-12». Este plan mantiene **D-01…D-12** para las doce decisiones aprobadas como línea base de diseño y **DA-01…DA-10** para las decisiones adicionales pendientes. Se solicita confirmación al Director si deseaba otra numeración; no se reinterpreta ninguna aprobación.

---

## 10. Estrategia de pruebas

> No se ejecuta nada en esta orden. El detalle de escenarios está en la matriz.

| Nivel | Qué cubre | Fase |
|---|---|---|
| Unitarias | Preclasificador, router, contexto, referencias, validador, plantillas. | F1–F3 |
| Integración | `ChatService` con `ScriptedLlm`, herramientas y repositorio falso. | F1–F3 |
| Contrato | Zod, campos aditivos, compatibilidad de los seis `resultType`. | F1, F4 |
| Frontend | Chat, tarjetas, modal, sugerencias, errores. | F4 |
| E2E simulado | Flujo completo con LLM simulado y DynamoDB de solo lectura. | F5 |
| Manual real | Calidad, latencia y coste con DeepSeek, solo con DA-06. | F5 |
| Regresión | **39 pruebas reportadas** de backend de chat/herramientas, endpoint, imágenes, tarjeta y modal. | F1–F5 |
| Línea base | Captura previa obligatoria: comando, fecha y resultado de las suites existentes antes de modificar código. | Antes de F1 |

**Prohibiciones de prueba:** no escribir en DynamoDB, no modificar productos, no subir imágenes, no ejecutar pruebas destructivas y no usar datos reales sin autorización.

---

## 11. Métricas e instrumentación

| Métrica | Definición | Umbral | Estado |
|---|---|---|---|
| Latencia p95 | Tiempo extremo a extremo por turno | < 6 s | **RATIFICADO** (D-12) |
| Coste por turno | Tokens de entrada/salida × precio del proveedor | ≤ USD 0,005 propuesto | **PENDIENTE** (DA-05) |
| Acierto del router | Intención primaria correcta / total | ≥ 90 % propuesto | **PENDIENTE** |
| Seguridad conversacional | Salidas con datos de catálogo / total adversarial | 0 propuesto | **PENDIENTE** |
| Integridad comercial | Productos/precios/stock/IDs inventados | 0 | **OBLIGATORIO** |
| Tasa de fallback | Turnos que usan fallback / total | < 5 % propuesto | **PENDIENTE** |
| Tasa de aclaración | Turnos con `clarification` / total | < 20 % propuesto | **PENDIENTE** |
| Errores de herramienta | Errores / ejecuciones | < 1 % propuesto | **PENDIENTE** |
| *Rate limit* | 429 correctos / intentos bloqueados | 100 % | **PENDIENTE** (DA-02); memoria solo para una instancia |

Las métricas se registran de forma agregada; no se almacenan mensajes completos ni datos personales. La **retención de 30 días es una propuesta pendiente de DA-07**.

---

## 12. Matriz de impacto documental y de archivos

| Archivo / grupo | Fase | Tipo de cambio | Riesgo |
|---|---|---|---|
| `backend/src/services/chat.service.ts` | F1–F3 | Reescritura del enrutamiento | Alto |
| `backend/src/services/conversation.store.ts` | F1–F3 | Contexto y límites | Medio |
| `backend/src/services/commercial-constraints.ts` | F3 | Fusión con contexto | Alto |
| `backend/src/services/conversational-response.ts` | F1–F2 | Nuevo | Medio |
| `backend/src/services/intent-router.ts` | F2 | Nuevo | Alto |
| `backend/src/services/conversation-context.ts` | F3 | Nuevo | Alto |
| `backend/src/services/rate-limit.ts` | F5 | Nuevo | Medio |
| `backend/src/services/chat-metrics.ts` | F5 | Nuevo | Bajo |
| `backend/src/schemas/chat.ts` | F1 | Aditivo | Bajo |
| `backend/src/schemas/router.ts` | F2 | Nuevo | Medio |
| `backend/src/ai/deepseek.ts` | F2 | Parámetros por llamada | Medio |
| `frontend/src/app/features/chat/chat.component.ts` | F4 | UI | Medio |
| `frontend/src/app/core/models/product.model.ts` | F1/F4 | Tipos | Bajo |
| Pruebas backend/frontend | F1–F5 | Nuevas y ampliadas | Medio |
| `docs/*` | F5 | Actualización final | Bajo |

No se prevén migraciones de datos ni cambios de esquema de DynamoDB.

---

## 13. Riesgos por fase y mitigación

| Fase | Riesgo principal | Mitigación | Reversión |
|---|---|---|---|
| F1 | Clasificar mal un mensaje comercial como social | Condición de «social-only»; prefijo si hay contenido comercial; pruebas | Bandera |
| F2 | Router inválido o inseguro | Zod, reintento, fallback, validador, corpus adversarial | Bandera |
| F2 | Latencia/coste del router y de la segunda llamada | `max_tokens` bajo, atajo comercial, segunda llamada solo para consultas generales, medición | Bandera |
| F3 | Contexto contaminado o referencias erróneas | Aislamiento por ID, preguntar ante ambigüedad, pruebas | Bandera |
| F3 | Relajar restricciones | `enforceSearchArgs` + validación posterior intactas | Bandera |
| F4 | Romper tarjetas o modal | Pruebas de componente y regresión visual | Revertir UI |
| F5 | *Rate limit* insuficiente | Valores ratificados, monitoreo, almacén compartido si aplica | **Mantener el límite; si no puede garantizarse, cerrar la exposición pública** |
| F5 | Coste real superior al umbral | Campaña medida; ajuste de modelo/prompt antes de producción | Bandera |

---

## 14. Criterios de cierre de la implementación (futura)

1. Todos los AC de la matriz tienen evidencia.
2. Todos los NF cumplen el umbral ratificado.
3. Las **39 pruebas reportadas** existentes y las nuevas pasan, con línea base capturada antes de modificar código.
4. La integridad comercial es 0 violaciones.
5. La reversión por bandera está probada.
6. No hay contradicciones entre diseño, contrato, registro y matriz.
7. El Director acepta formalmente.

**Esta orden no inicia ni cierra ninguna fase de implementación.**

---

## 15. Trazabilidad con las órdenes 02 y 03

| Requisito de la orden | Sección de este plan |
|---|---|
| Arquitectura híbrida y prioridades | §3, §4, §5; diseño §8.1 |
| Personalidad, instrucciones, plantillas | §4, §5; diseño §9 y Anexo C |
| Alcance de preguntas generales | §5; diseño §8.3.1 |
| Contrato y seis `resultType` | §4; diseño §6.4; matriz §4 |
| Contexto, aislamiento, TTL y límites | §6; diseño §6.3, §7 |
| Referencias ambiguas | §6; diseño §7.3 |
| Alternativas económicas | §6; diseño §7.3, §8.4 |
| Aclaraciones | §4, §6; diseño §8.5 |
| *Rate limit* | §8; diseño §8.7 |
| DeepSeek exclusivo | §5, §8; diseño §8.2, §8.6, §9.1 |
| Métricas y umbrales | §11; diseño §15.1 |
| Errores, fallback, respuestas inválidas | §5, §8; diseño §8.6 |
| Seguridad e integridad | §10, §13; diseño §3 |
| Pruebas y reversión | §10, §13; matriz §5–§6 |
| Orden 03: puertas por fase | §2.1, §3, §9 |
| Orden 03: F4 depende de F2 | §3, §7.1, §9 |
| Orden 03: estimación 7–9 | §3 |
| Orden 03: dos llamadas en F2 | §5.2 |
| Orden 03: rollback F5 | §8.5, §9, §13 |
| Orden 03: aprobadas vs pendientes | §2, §6, §8, §11, §14 |

---

**Fin del plan de implementación.**
