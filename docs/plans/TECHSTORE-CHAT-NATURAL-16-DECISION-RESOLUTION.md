# TECHSTORE-CHAT-NATURAL-16 — Regularización y resolución de decisiones de F2

> **Orden:** TECHSTORE-CHAT-NATURAL-16 (regularización documental, resolución de decisiones y correcciones controladas de F2).
> **Estado:** documento de trabajo autorizado. **No ratifica por sí mismo ninguna decisión funcional.**
> **Versión:** 1.0 — 10 de diciembre de 2026.
> **Director:** Alex Salvatierra. **Ejecutor:** Deep.
> **Base revisada:** `TECHSTORE-CHAT-NATURAL-11-F2-DECISIONS.md`, `TECHSTORE-CHAT-NATURAL-13-DECISIONS.md`, la orden NATURAL-14, el informe de auditoría NATURAL-15, `TECHSTORE-CHAT-NATURAL-02-DECISION-REGISTER.md` y `docs/ARCHITECTURE.md` v1.8.
> **Regla de evidencia:** `DEMOSTRADO` = verificado por inspección; `REPORTADO` = afirmado por el ejecutor y no re-ejecutado; `NO DETERMINABLE` = no verificable con la evidencia disponible.
> **Regla de autorización:** ninguna decisión se considera ratificada por el hecho de que NATURAL-14 autorizara implementar F2. La autorización de implementar no equivale a la ratificación formal de cada parámetro, texto o política.

---

## 1. Objeto y método

Esta orden resuelve las observaciones de NATURAL-15 y deja F2 documentada y preparada para aceptación. Se distinguen tres planos:

1. **Lo ya implementado por NATURAL-14.** El código aplica el router, la ruta general, la aclaración y la bandera. Eso es un hecho técnico, no una ratificación documental.
2. **Lo autorizado en NATURAL-16 sin cambio funcional.** C-01 (trazabilidad documental), C-02 (prueba de recomendación autocontenida) y C-03 (pruebas de regresión del validador).
3. **Lo que requiere decisión del Director.** N11-02…N11-05, DA-01, DA-04/N11-09, H-01, H-03, H-05 y la parte de política de H-07. Estas decisiones **no se implementan** en esta orden; se presentan con recomendación y quedan **PENDIENTES**.

NATURAL-14 y NATURAL-15 no existen como archivos independientes en `docs/`: se conservan como órdenes e informe en el historial de la conversación. Se registran aquí como antecedentes formales.

---

## 2. Tabla de regularización

| ID | Estado documental anterior | Situación encontrada en el código | Decisión propuesta | Justificación técnica y funcional | Impacto en el comportamiento | ¿Requiere autorización? | Estado final |
|---|---|---|---|---|---|---|---|
| **N11-02** | Propuesta; no ratificada. | `attemptRouter` usa `temperature: 0`. | Ratificar `temperature: 0` para el router. | Reduce la variabilidad de la clasificación; es el valor aplicado y probado. | Sin cambio de código; formaliza el comportamiento actual. | **Sí** (parámetro funcional). | **PENDIENTE** |
| **N11-03** | Propuesta; no ratificada. | `attemptRouter` usa `maxTokens: 300`; `extractJsonObject` rechaza JSON truncado y se reintenta. | Ratificar `max_tokens: 300` y el tratamiento de truncamiento como clasificación inválida. | 300 tokens cubren el objeto del router; el truncamiento no se completa por inferencia. | Sin cambio de código; formaliza el comportamiento actual. | **Sí**. | **PENDIENTE** |
| **N11-04** | Propuesta; JSON mode **NO DETERMINABLE** sin proveedor real. | Primer intento con `responseFormat: 'json_object'`; segundo sin él; extracción tolerante del primer objeto JSON. | Autorizar JSON mode como capacidad opcional, con reintento sin JSON mode y fallback. | El diseño ya preveía el tratamiento opcional; el código lo implementa. El soporte real de DeepSeek sigue sin verificar. | Sin cambio de código; el efecto real es **NO DETERMINABLE** hasta una prueba de proveedor. | **Sí**. | **PENDIENTE** |
| **N11-05** | Propuesta; no ratificada. | `confidence >= 0.7` confiable; `< 0.4` fallback; `intents.max(2)` y rechazo previo de >2. | Ratificar umbrales 0,70/0,40 y máximo 2 intenciones. | Es el comportamiento aplicado; deja margen para aclaración en confianza media. | Sin cambio de código; formaliza el comportamiento actual. La observación H-03 matiza el caso general de confianza media. | **Sí**. | **PENDIENTE** |
| **DA-01** | Textos del Anexo C **no ratificados**; propuestas sustituibles. | `SOCIAL_REPLIES` usa C.1–C.4; `CLARIFICATION_TEXTS` usa C.5/C.6/C.8/C.15 con dos ajustes: sin «desktop» (la taxonomía no lo incluye) y referencia por nombre/ID en lugar de ordinales (F3). | Ratificar como textos canónicos de F2 los literales de `SOCIAL_REPLIES` y `CLARIFICATION_TEXTS`, o mantenerlos expresamente sustituibles. | Los textos están aislados y son sustituibles sin tocar la lógica; la personalidad (D-02) ya está aprobada, pero la redacción literal no. | Sin cambio de lógica; un cambio de texto solo altera la redacción publicada. | **Sí** (texto y política de estilo). | **PENDIENTE** |
| **DA-04 / N11-09** | DA-04 **PENDIENTE**; N11-09 **PENDIENTE**. | No hay patrón ni plantilla para servicios de tienda ni para materias fuera de alcance. «¿Hacen envíos?», «¿Reparan laptops?», «¿Venden licencias?» caen en `clarification('category')` o en la ruta comercial. | Crear una reconducción determinista específica: servicios reales de tienda (envíos, pagos, horario, factura) → «no dispongo de esa información; puedo ayudar con el catálogo»; reparaciones/licencias → reconducir al catálogo de hardware; materias fuera de alcance (médica/legal/financiera) → C.9. Sin afirmar políticas ni disponibilidad. | La frontera de DA-04 no es «tecnología sí/no», sino «¿requiere un dato o una condición de la tienda?». Sin texto autorizado no se puede afirmar nada. | Añade una rama de reconducción y posibles textos nuevos; cambia respuestas para consultas hoy mal encuadradas. | **Sí** (política funcional y textos). | **PENDIENTE** |
| **H-01** | NATURAL-11 §4.2 proponía 504/502; el código devuelve 200 con fallback en la ruta general. | `completeGeneral` captura cualquier error salvo `AI_NOT_CONFIGURED` y devuelve `GENERAL_FALLBACK_MESSAGE`; el 503 sí se propaga. | **Opción A (recomendada):** propagar 502/504 en la ruta general, como el diseño anterior y como la ruta comercial. **Opción B:** mantener fallback 200 y documentarlo como decisión. | La opción A es coherente con el contrato de errores existente y con el frontend, que ya muestra `error.message` para 502/504. La opción B prioriza la experiencia, pero oculta fallos y difiere del diseño. | A cambia el HTTP de la ruta general ante fallo del proveedor; B no cambia código. | **Sí** (contrato API y UX). | **PENDIENTE** |
| **H-03** | Pregunta general de confianza media (0,40–0,69) → aclaración de **categoría**. | `decideRoute` fuerza `clarificationDecision('category', ...)` para `general_question` con `confidence < 0.7`. | Para `general_question` en confianza media y sin señal comercial, usar una reconducción general (C.10) o el fallback general, no una pregunta de categoría de equipo. | Una pregunta conceptual no debe convertirse en «¿qué tipo de equipo buscas?». Se respeta la separación general/comercial. | Cambia el texto/ruta de un caso de confianza media; no afecta a comercio con señal inequívoca. | **Sí** (clasificación y respuestas). | **PENDIENTE** |
| **H-04** | Registro NATURAL-02 v1.1 sigue marcando DA-01/DA-04/DA-08/DA-10 como PENDIENTE; ARCHITECTURE v1.8 omite DA-04; no hay acta NATURAL-14 standalone. | Documentación desalineada con la orden NATURAL-14 y con el estado real. | Corregir la trazabilidad: addendum al registro, actualización de ARCHITECTURE, registro formal de NATURAL-14 y eliminación de afirmaciones de ratificación no respaldadas. | Sin esta corrección, la auditoría no puede distinguir implementación de ratificación. | Sin cambio de comportamiento; solo documentación. | **No** (C-01 autorizada). | **AUTORIZADA** |
| **H-05** | `chooseMissingField` puede devolver `category` o `useCases` aunque el dato ya esté presente. | El default devuelve `'category'` sin comprobar `slots.category`; `NO_IDEA_PATTERN` devuelve `'useCases'` sin comprobar si ya hay uso. | Guardar los campos ya conocidos: no preguntar categoría si `slots.category !== null`; no preguntar uso si `slots.useCases.length > 0`; si no falta nada, reconducir o continuar por la ruta adecuada. | Evita preguntas redundantes y cumple G-06 («no interrogar por datos ya conocidos»). | Cambia la selección de campo en rutas `unknown`/aclaración; no cambia el contrato. | **Sí** (comportamiento). | **PENDIENTE** |
| **H-06** | No hay prueba explícita de `product_recommendation` autocontenida. | Las pruebas usan `product_search`; la rama `product_recommendation` no está cubierta de forma directa. | Añadir pruebas unitarias y de integración con «¿Me recomiendas una laptop para programar?». | Verifica que una solicitud completa inicia la búsqueda comercial sin aclaración innecesaria. | Sin cambio de código; solo pruebas. | **No** (C-02 autorizada). | **AUTORIZADA** |
| **H-07** | El validador rechaza expresiones legítimas como «unidades» o «disponible» en sentido técnico. | `COMMERCIAL_CLAIM_PATTERNS` incluye `unidades`, `disponible`, `disponibles`, `existencias`. | **C-03 (autorizado):** añadir regresiones para explicaciones legítimas que ya pasan el validador. **H-07b (pendiente):** proponer una política contextual para «unidades/disponible/existencias» sin debilitar la prohibición de precios, stock e IDs. | No se debe debilitar la seguridad; el cambio de política requiere decisión. Las pruebas fijan el comportamiento seguro actual. | C-03 no cambia código de producción; H-07b cambiaría el validador. | **H-07b: Sí**. C-03: **No**. | **AUTORIZADA (pruebas C-03); H-07b PENDIENTE** |

---

## 3. Recomendaciones detalladas para las decisiones pendientes

> Estas recomendaciones **no se implementan** en NATURAL-16. Se presentan al Director para aprobación expresa. El código actual se conserva sin cambios en estos puntos.

### 3.1 N11-02 — Temperatura del router

- **Recomendación:** ratificar `temperature: 0`.
- **Motivo:** es el valor aplicado, probado de forma estática y el que reduce la variabilidad de la clasificación. No hay evidencia de que otro valor mejore la calidad.
- **Efecto:** ninguno en código; formaliza el parámetro.
- **Riesgo residual:** la temperatura 0 no garantiza determinismo absoluto del proveedor.

### 3.2 N11-03 — Límite de tokens y truncamiento

- **Recomendación:** ratificar `max_tokens: 300` y tratar el JSON truncado o incompleto como clasificación inválida, con un único reintento correctivo y fallback.
- **Motivo:** el objeto del router es pequeño; el truncamiento nunca debe completarse por inferencia.
- **Efecto:** ninguno en código; formaliza el comportamiento.
- **Riesgo residual:** 300 tokens no están medidos con el proveedor real; el reintento cubre el caso.

### 3.3 N11-04 — JSON mode

- **Recomendación:** autorizar JSON mode como capacidad **opcional**: primer intento con `response_format: { type: 'json_object' }`; si el proveedor lo rechaza o devuelve algo inválido, un único reintento sin JSON mode; después, fallback.
- **Motivo:** evita asumir una capacidad no verificada de DeepSeek y mantiene el parseo robusto.
- **Efecto:** ninguno en código; formaliza el comportamiento.
- **Riesgo residual:** el soporte real y la calidad siguen **NO DETERMINABLES** sin una prueba de proveedor autorizada.

### 3.4 N11-05 — Umbrales y máximo de intenciones

- **Recomendación:** ratificar `≥ 0,70` como confianza suficiente, `< 0,40` como fallback y `0,40–0,69` como zona que no debe aceptar una pregunta general sin reconducción; máximo 2 intenciones sin duplicados.
- **Motivo:** es el comportamiento aplicado; la zona media queda protegida por aclaración/fallback.
- **Efecto:** ninguno en código; la observación H-03 se resuelve por separado.
- **Riesgo residual:** los umbrales son heurísticos y no están calibrados con corpus real.

### 3.5 DA-01 — Textos canónicos

- **Recomendación:** ratificar como textos canónicos **de F2** los literales actuales de `SOCIAL_REPLIES` (C.1–C.4) y `CLARIFICATION_TEXTS` (C.5, C.6, C.8, C.15 y el texto de seguridad C.9), con las dos desviaciones documentadas: no se ofrece «desktop» y la referencia ambigua se resuelve por nombre/ID, no por ordinales.
- **Motivo:** los textos están aislados y son sustituibles; la personalidad ya está aprobada, pero la redacción literal no.
- **Efecto:** ninguno en lógica; solo fija la redacción publicada.
- **Alternativa:** mantenerlos como propuestas sustituibles y diferir DA-01 a F4/F5.

### 3.6 DA-04 / N11-09 — Servicios de tienda y consultas fuera del catálogo

- **Recomendación:** aprobar una política de reconducción determinista con tres categorías:
  1. **Servicio real de tienda** (envíos, pagos, horario, sucursal, factura): «No dispongo de esa información; puedo ayudarte con productos del catálogo». Sin afirmar plazos, condiciones ni disponibilidad.
  2. **Servicio técnico o licencias** (reparaciones, mantenimiento, licencias de software): reconducir al catálogo de hardware; no afirmar que la tienda lo ofrece.
  3. **Materia fuera de alcance** (médica, legal, financiera): plantilla C.9 de reconducción; no responder como asesoramiento profesional.
- **Motivo:** la frontera de DA-04 exige distinguir «dato de catálogo/condición de tienda» de «concepto general». Sin una fuente de verdad autorizada no se puede afirmar una política comercial.
- **Efecto:** nueva rama de aclaración/reconducción y textos nuevos; cambia respuestas hoy encuadradas como categoría.
- **Decisión requerida:** aprobar la política y los textos, o diferir N11-09/DA-04 expresamente.

### 3.7 H-01 — Errores del proveedor de IA

- **Recomendación:** **Opción A**: propagar `502 UPSTREAM_ERROR` y `504 UPSTREAM_TIMEOUT` en la ruta general, como ya hace la ruta comercial. Mantener el fallback solo para el router (clasificación interna) y para respuestas inválidas del modelo, no para fallos de transporte.
- **Motivo:** coherencia con el contrato de errores existente, con `error-handler.ts` y con el frontend, que ya muestra `error.message` para 502/504. Facilita observabilidad y reintentos.
- **Opción B:** mantener el fallback 200 y documentarlo como decisión de UX; oculta fallos y difiere del diseño anterior.
- **Efecto:** A cambia el HTTP de la ruta general ante fallo del proveedor; B no cambia código.
- **Decisión requerida:** elegir A o B.

### 3.8 H-03 — Preguntas generales con confianza media

- **Recomendación:** para `general_question` con `confidence` en `[0,40; 0,70)` y sin señal comercial, responder con una reconducción general (C.10) o con el fallback general, **no** con una aclaración de categoría de equipo.
- **Motivo:** una pregunta conceptual («¿Qué es la RAM?») no debe convertirse en «¿qué tipo de equipo buscas?». Se respeta la separación general/comercial.
- **Efecto:** cambia la ruta/texto de un caso de confianza media; no afecta a una señal comercial inequívoca.
- **Decisión requerida:** aprobar el texto/ruta.

### 3.9 H-05 — Selección de campos faltantes

- **Recomendación:** en `chooseMissingField`, comprobar primero si el campo ya está disponible:
  - no preguntar categoría si `slots.category !== null`;
  - no preguntar uso si `slots.useCases.length > 0`;
  - no preguntar referencia si `slots.productRefs.length > 0`;
  - si no falta ningún campo, reconducir o continuar por la ruta adecuada en lugar de preguntar.
- **Motivo:** cumple G-06 y evita preguntas redundantes.
- **Efecto:** cambia la selección de campo en rutas `unknown`/aclaración; no cambia el contrato.
- **Decisión requerida:** aprobar el comportamiento.

### 3.10 H-07b — Falsos positivos del validador

- **Recomendación:** no cambiar la política en esta orden. Proponer una política contextual que distinga:
  - «unidades de procesamiento/almacenamiento» (concepto) de «N unidades en stock» (dato comercial);
  - «disponible en varios formatos» (concepto) de «disponible en la tienda» (dato comercial);
  - «existencias» en sentido contable/genérico de existencias de catálogo.
- **Motivo:** el validador actual es conservador y protege contra invención de datos; un cambio apresurado podría abrir un hueco. Requiere decisión y pruebas.
- **Efecto:** C-03 solo añade regresiones para expresiones que ya pasan; H-07b cambiaría el validador.
- **Decisión requerida:** aprobar la política contextual o diferirla.

---

## 4. Correcciones autorizadas en NATURAL-16

| ID | Trabajo | Alcance | ¿Cambia comportamiento? |
|---|---|---|---|
| **C-01** | Trazabilidad documental | Addendum al registro NATURAL-02, actualización de `ARCHITECTURE.md`, registro de NATURAL-14 como orden formal, corrección de comentarios de ratificación no respaldada. | **No** |
| **C-02** | Prueba de recomendación autocontenida | Pruebas unitaria y de integración para «¿Me recomiendas una laptop para programar?». | **No** (solo pruebas) |
| **C-03** | Regresiones del validador | Casos de explicaciones legítimas que ya pasan y documentación del comportamiento conservador pendiente (H-07b). | **No** (solo pruebas y documentación) |

Estas correcciones se implementan después de este documento, sin tocar la bandera, sin llamadas reales a proveedores y sin modificar F1, T24, F2.3, F2.3-R1 ni ADMIN-02.

---

## 5. Revisión complementaria de otras decisiones

| ID | Estado documental | Situación en el código | Estado final |
|---|---|---|---|
| **N11-06** `CHAT_GENERAL_QUESTIONS_ENABLED=false` | Propuesta en el registro. | Implementada y en `false` por defecto. | **AUTORIZADA para F2** (parámetro y rollback); ratificación formal del nombre/valor, **PENDIENTE**. |
| **N11-07** Contrato aditivo solo `clarification` | Aprobado D-04; no implementado antes de F2. | Implementado en backend y frontend; sin `suggestedReplies`. | **AUTORIZADA para F2**; formalización documental, **AUTORIZADA** (C-01). |
| **N11-08** Precedencia comercial | Propuesta. | Implementada: señal inequívoca vence al router. | **AUTORIZADA para F2**; ratificación formal, **PENDIENTE**. |
| **N11-10** F2 sin contexto estructurado | Propuesta; reforzada por N13. | Sin `ConversationContext`, sin historial en el router. | **AUTORIZADA para F2**; ratificación formal, **PENDIENTE**. |
| **DA-03** Límites y `suggestedReplies` | **PENDIENTE**. | No se implementa `suggestedReplies`; se conserva el límite global de 4.000 caracteres. | **DIFERIDA** (correctamente excluida de F2). |
| **DA-08** Orden de implementación | **PENDIENTE** en el registro. | NATURAL-14 es la orden de implementación de F2. | **AUTORIZADA** (N14); actualización del registro, **AUTORIZADA** (C-01). |
| **DA-10** Bandera y reversión | **PENDIENTE**. | Bandera `false` y rollback implementados. | **AUTORIZADA para F2**; ratificación formal, **PENDIENTE**. |
| **N13-01…N13-12** | Propuestas. | F2 aplica las que le corresponden; F3 no está autorizada. | **DIFERIDAS** las de F3/F4; las de F2 quedan **PENDIENTES** de ratificación formal, sin cambio de código. |

---

## 6. Declaración de no invención

- NATURAL-14 autorizó **implementar** F2; no ratificó retroactivamente N11-02…N11-05, DA-01 ni DA-04/N11-09.
- Las decisiones marcadas **PENDIENTE** no se consideran aprobadas y no se implementan en NATURAL-16.
- Las decisiones marcadas **DIFERIDA** quedan fuera de F2 y pertenecen a F3/F4/F5.
- Las correcciones C-01, C-02 y C-03 están autorizadas expresamente por esta orden y no alteran el comportamiento funcional.
- La bandera `CHAT_GENERAL_QUESTIONS_ENABLED` permanece en `false`.

---

## 7. Trazabilidad

| Elemento | Referencia |
|---|---|
| Orden de regularización | TECHSTORE-CHAT-NATURAL-16 |
| Implementación auditada | NATURAL-14 |
| Auditoría de origen | NATURAL-15 |
| Registro de decisiones | `docs/plans/TECHSTORE-CHAT-NATURAL-02-DECISION-REGISTER.md` |
| Arquitectura | `docs/ARCHITECTURE.md` |
| Frontera F2/F3 | `TECHSTORE-CHAT-NATURAL-13-F2-F3-BOUNDARY.md` |
| Informe de implementación NATURAL-16 | `docs/plans/TECHSTORE-CHAT-NATURAL-16-IMPLEMENTATION-REPORT.md` |
| Matriz de aceptación NATURAL-16 | `docs/plans/TECHSTORE-CHAT-NATURAL-16-ACCEPTANCE-MATRIX.md` |

---

**Fin del documento de resolución de decisiones NATURAL-16.**
