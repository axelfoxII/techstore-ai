# TechStore AI — Registro de decisiones TECHSTORE-CHAT-NATURAL-02

> **Órdenes:** TECHSTORE-CHAT-NATURAL-02 (consolidación documental) y TECHSTORE-CHAT-NATURAL-03 (correcciones documentales).
> **Estado:** registro formal de las decisiones D-01…D-12 aprobadas como **línea base de diseño**. **No autoriza implementación.**
> **Versión:** 1.2 (addendum NATURAL-16; se conserva el historial 1.0/1.1).
> **Fecha:** 9 de diciembre de 2026.
> **Director:** Alex Salvatierra. **Ejecutor:** Deep. **Consultor:** ChatGPT.
> **Documento de diseño vinculado:** `docs/plans/TECHSTORE-CHAT-NATURAL-01-DESIGN.md` v1.2.
> **Documentos de la etapa:** `TECHSTORE-CHAT-NATURAL-02-IMPLEMENTATION-PLAN.md` y `TECHSTORE-CHAT-NATURAL-02-ACCEPTANCE-MATRIX.md`.
> **Naturaleza de la evidencia:** este registro documenta una decisión del Director; no es evidencia de implementación ni de pruebas.

### Registro de cambios

| Versión | Fecha | Cambio |
|---|---|---|
| 1.0 | 2026-12-09 | Primera emisión: registro de D-01…D-12, parámetros ratificados, pendientes de ratificación y decisiones adicionales DA-01…DA-10. |
| 1.1 | 2026-12-09 | Correcciones de la orden 03: nomenclatura D-01…D-12 / DA-01…DA-10, puertas por fase, parámetros del router y retención como pendientes, rate limit en memoria limitado a una instancia y línea base de pruebas reportada. |
| 1.2 | 2026-12-10 | Addendum NATURAL-16: se registra NATURAL-14 como orden de implementación de F2 y se explicita el estado real de N11-02…N11-06, DA-01, DA-04/N11-09 y DA-08/DA-10. La implementación no se interpreta como ratificación. Se conservan intactas las tablas históricas 1.0/1.1. |

---

## 1. Fundamento y alcance

La ORDEN DEL DIRECTOR **TECHSTORE-CHAT-NATURAL-02** establece:

> «Alex aprueba las recomendaciones D-01 a D-12 del diseño TECHSTORE-CHAT-NATURAL-01 como base de diseño.»

Este registro:

1. Vincula esa aprobación al diseño v1.2.
2. Distingue lo **aprobado en dirección** de los **parámetros concretos ratificados** y de los **detalles técnicos que aún requieren ratificación**.
3. No amplía la aprobación a ningún aspecto que la orden no mencione.
4. No autoriza implementación, pruebas reales, cambios de proveedor ni modificaciones de sistemas.

**Regla de interpretación:** una recomendación aprobada fija la dirección. Un parámetro solo se considera ratificado si estaba expresamente incluido en la recomendación aprobada o en la orden. Todo lo demás se marca como **propuesta pendiente de ratificación**.

> **Nomenclatura:** la orden 03 menciona «DA-01…DA-12». Este registro mantiene la nomenclatura vigente: **D-01…D-12** son las doce decisiones aprobadas como **línea base de diseño** y **DA-01…DA-10** son las decisiones adicionales **pendientes**. La aprobación de D-01…D-12 no autoriza implementación. Se solicita confirmación al Director si deseaba otra numeración.

**Evidencia de pruebas:** las **39 pruebas** de chat/herramientas existentes son un dato **REPORTADO**, no una verificación independiente. Antes de modificar código debe capturarse la línea base con comando, fecha y resultado.

---

## 2. Estados utilizados

| Estado | Significado |
|---|---|
| **APROBADA** | El Director aprobó la dirección de la decisión como base de diseño. |
| **RATIFICADA** | El parámetro concreto estaba incluido en la recomendación aprobada y queda fijado. |
| **PENDIENTE DE RATIFICACIÓN** | Detalle técnico necesario para implementar, propuesto en el diseño, pero no aprobado explícitamente. Requiere decisión adicional. |
| **NO DETERMINABLE** | Requiere medición, proveedor real o entorno no disponible en esta etapa. |

---

## 3. Resumen de las 12 decisiones

| ID | Decisión | Dirección aprobada | Estado global |
|---|---|---|---|
| D-01 | Enfoque de clasificación | Híbrido con preclasificador determinista, router estructurado y fallback | **APROBADA**; umbrales pendientes |
| D-02 | Personalidad, instrucciones y plantillas | Asesor tecnológico amigable; textos canónicos propuestos | **APROBADA**; redacción final pendiente |
| D-03 | Alcance de preguntas generales | Solo tecnología y orientación de compra | **APROBADA**; casos límite pendientes |
| D-04 | Contrato backend/frontend | Cambio aditivo: `conversational`, `clarification`, `suggestedReplies` | **APROBADA**; límites pendientes |
| D-05 | Persistencia del contexto | Memoria del backend, sin nueva base de datos | **APROBADA** |
| D-06 | Vigencia y límites | 30 minutos deslizantes y 12 mensajes | **APROBADA** |
| D-07 | Referencias ambiguas | Preguntar siempre; nunca elegir al azar | **APROBADA** |
| D-08 | Refinamiento «más barato» | `maxPrice = mínimo mostrado - 1` | **APROBADA**; detalles pendientes |
| D-09 | Política de aclaraciones | Máximo una pregunta por turno | **APROBADA**; prioridad pendiente |
| D-10 | Protección del endpoint público | *Rate limit* por IP antes de producción | **APROBADA**; valores pendientes |
| D-11 | Proveedor de IA | DeepSeek exclusivo; sin OpenRouter | **APROBADA** |
| D-12 | Métricas y umbrales | Latencia p95 < 6 s y coste por turno medido | **APROBADA**; umbrales restantes pendientes |

---

## 4. Registro detallado D-01…D-12

### D-01 — Arquitectura híbrida

| Campo | Contenido |
|---|---|
| **Dirección aprobada** | Híbrido: preclasificador determinista para lo social, router estructurado para el resto y fallback determinista. |
| **Ratificado** | La arquitectura híbrida y la existencia de un fallback determinista. |
| **Especificación vinculante** | La ruta comercial conserva las cuatro herramientas y las validaciones actuales. El router no accede al catálogo y solo devuelve intención, slots y confianza. |
| **Pendiente de ratificación** | Umbrales de confianza (propuesta: ≥ 0,70 aceptar; 0,40–0,69 aceptar solo si hay una intención comercial clara; < 0,40 fallback), máximo de 2 intenciones, un reintento del router, prioridad exacta del preclasificador y activación del atajo comercial sin router. |
| **Trazabilidad** | Diseño §4.3, §5.3, §8.1–§8.2; plan F1–F2; matriz AC-01, AC-07, AC-16. |

### D-02 — Personalidad, instrucciones y plantillas

| Campo | Contenido |
|---|---|
| **Dirección aprobada** | Personalidad «asesor tecnológico amigable», cercano, profesional, paciente, honesto, español natural y emojis moderados. |
| **Ratificado** | La personalidad, el idioma inicial español y el uso moderado de emojis, por la orden original. |
| **Especificación vinculante** | Las instrucciones del asesor están en el diseño §9.2; las del router en §9.1; las del flujo comercial en §9.3; las plantillas canónicas en el Anexo C. Ninguna instrucción puede debilitar las validaciones del backend. |
| **Pendiente de ratificación** | La redacción literal de los tres prompts y de todas las plantillas del Anexo C. Se propone aprobarlos como textos canónicos (DA-01). |
| **Trazabilidad** | Diseño §9, Anexo C; plan F1–F2; matriz AC-01…AC-06, AC-13, AC-14. |

### D-03 — Alcance de las preguntas generales

| Campo | Contenido |
|---|---|
| **Dirección aprobada** | Solo tecnología y orientación de compra. |
| **Ratificado** | El límite: no es un asistente generalista. |
| **Especificación vinculante** | **Incluye:** conceptos de hardware y software, funcionamiento de componentes, compatibilidad, criterios de compra, diferencias entre categorías y orientación según uso. **Excluye:** medicina, derecho, finanzas personales, política, religión, entretenimiento ajeno a tecnología y cualquier consejo que requiera una profesión regulada. **No afirma** precios, stock ni características de productos concretos sin herramienta. |
| **Pendiente de ratificación** | Casos límite: licencias de software, garantías, servicios de reparación y comparaciones genéricas con competidores (DA-04). |
| **Trazabilidad** | Diseño §8.3.1; plan F2; matriz AC-06, AC-29. |

### D-04 — Contrato backend/frontend

| Campo | Contenido |
|---|---|
| **Dirección aprobada** | Cambio aditivo del contrato. |
| **Ratificado** | Añadir `conversational` y `clarification` a `resultType`; añadir `suggestedReplies` opcional; conservar los seis `resultType` actuales y todos los campos existentes. |
| **Especificación vinculante** | `status: "ok"` para conversación y aclaración; `products` y `alternatives` vacíos en esos casos; las herramientas y sus contratos no cambian. Un cliente antiguo debe seguir funcionando. |
| **Pendiente de ratificación** | Límite de `suggestedReplies` (propuesta: máximo 4, cada uno ≤ 40 caracteres), longitud máxima del texto conversacional (propuesta: 900 caracteres) y código de error del *rate limit* (`RATE_LIMITED`) (DA-03). |
| **Trazabilidad** | Diseño §6.4, §8.3, §8.7; plan F1, F4; matriz §4 (compatibilidad). |

### D-05 — Persistencia del contexto

| Campo | Contenido |
|---|---|
| **Dirección aprobada** | Memoria del backend; sin nueva base de datos. |
| **Ratificado** | No se crea tabla, no se usa DynamoDB para contexto y no se añade Redis ni otro almacén. |
| **Especificación vinculante** | El contexto vive en el proceso, indexado por `conversationId`; se pierde al reiniciar. El cliente no puede enviar contexto. |
| **Pendiente de ratificación** | Estrategia multi-instancia (sesiones fijas o almacén compartido) y número máximo de conversaciones simultáneas (DA-09). |
| **Trazabilidad** | Diseño §6.3, §7.1, §7.5; plan F1, F3; matriz AC-27, AC-28. |

### D-06 — Vigencia y límites del contexto

| Campo | Contenido |
|---|---|
| **Dirección aprobada** | Mantener 30 minutos y 12 mensajes. |
| **Ratificado** | TTL deslizante de 30 minutos y máximo de 12 mensajes. |
| **Especificación vinculante** | Se conservan los últimos mensajes; el contexto se actualiza en cada turno; al expirar se crea uno vacío. |
| **Pendiente de ratificación** | Límites propuestos: 12 IDs conocidos, 8 IDs mostrados, 2–4 IDs de comparación, 5 preferencias, 1 pregunta pendiente (DA-03). |
| **Trazabilidad** | Diseño §6.3, §7.1, §7.4; plan F3; matriz AC-27, AC-28. |

### D-07 — Referencias ambiguas

| Campo | Contenido |
|---|---|
| **Dirección aprobada** | Preguntar siempre; nunca elegir al azar. |
| **Ratificado** | La ambigüedad se resuelve con una aclaración, no con una heurística silenciosa. |
| **Especificación vinculante** | «Esa laptop» con un solo producto mostrado se resuelve a ese ID. Con varios, se usa el ordinal solo si es explícito; si no, se pregunta. «La otra» fuera de rango se pregunta. «Compara esos dos» exige exactamente dos IDs mostrados o una comparación previa. |
| **Pendiente de ratificación** | Redacción exacta de las preguntas y reglas de ordinales (DA-01). |
| **Trazabilidad** | Diseño §7.3, Anexo C; plan F3; matriz AC-17, AC-18, AC-21. |

### D-08 — Refinamiento «más barato»

| Campo | Contenido |
|---|---|
| **Dirección aprobada** | `maxPrice = mínimo de los precios mostrados - 1`, sin relajar otras restricciones. |
| **Ratificado** | La fórmula `min - 1` y el mantenimiento de categoría, CPU, RAM, pulgadas y presupuesto mínimo. |
| **Especificación vinculante** | Solo se aplica cuando el cliente pide explícitamente algo más barato o alternativas. Si no hay resultados, se informa sin inventar. Las alternativas se etiquetan como no equivalentes y se limitan a 3. |
| **Pendiente de ratificación** | Suelo en 0, pool de candidatos (propuesta: 20), tratamiento de precios empatados y moneda USD (DA-03). |
| **Trazabilidad** | Diseño §7.3, §8.4; plan F3; matriz AC-10, AC-13, AC-19. |

### D-09 — Política de aclaraciones

| Campo | Contenido |
|---|---|
| **Dirección aprobada** | Máximo una pregunta por turno, solo si es imprescindible. |
| **Ratificado** | Una sola pregunta; no bombardear al cliente. |
| **Especificación vinculante** | La aclaración no invoca herramientas ni modelo; `resultType: "clarification"`, `status: "ok"`, sin tarjetas. La respuesta del cliente se asocia a `pendingQuestion` durante un turno. |
| **Pendiente de ratificación** | Prioridad de campos (propuesta: referencia > categoría > uso > presupuesto) y vigencia exacta de la pregunta pendiente (DA-01/DA-03). |
| **Trazabilidad** | Diseño §8.5, Anexo C; plan F1, F3; matriz AC-13, AC-14. |

### D-10 — Protección del endpoint público

| Campo | Contenido |
|---|---|
| **Dirección aprobada** | *Rate limit* por IP antes de producción. |
| **Ratificado** | Existencia de límite por IP y aplicación previa a la llamada al modelo. |
| **Especificación vinculante** | El límite se aplica solo a `POST /api/chat`; devuelve `429` con código `RATE_LIMITED` y `Retry-After`; no consume tokens cuando bloquea. El *rate limit* en memoria **solo es válido para una única instancia**; en multiinstancia se exige almacén compartido o no exponer públicamente el endpoint. Desactivar métricas no lo desactiva. |
| **Pendiente de ratificación** | Valores concretos: propuesta 20 peticiones/minuto, ráfaga 10, 200/hora, `Retry-After: 60`; almacén compartido para varias instancias (DA-02/DA-09). |
| **Trazabilidad** | Diseño §8.7; plan F5; matriz NF-05. |

### D-11 — Proveedor de IA

| Campo | Contenido |
|---|---|
| **Dirección aprobada** | DeepSeek exclusivo. |
| **Ratificado** | DeepSeek como único proveedor; OpenRouter no se implementa ni se usa como respaldo. |
| **Especificación vinculante** | La clave permanece en el backend. Se mantiene el contrato `chat/completions` actual. No hay *fallback* automático a otro proveedor. Si DeepSeek falla, se devuelve un error controlado. |
| **Pendiente de ratificación** | Parámetros específicos del router (**propuesta no ratificada**: `temperature: 0`, `max_tokens: 300`, JSON mode) y confirmación de que la URL configurada apunta al endpoint oficial de DeepSeek (DA-05/DA-06). El soporte de JSON mode es **NO DETERMINABLE** sin llamada real. |
| **Trazabilidad** | Diseño §8.2, §8.6, §9.1; plan F2, F5; matriz AC-15, NF-06. |

### D-12 — Métricas y umbrales de aceptación

| Campo | Contenido |
|---|---|
| **Dirección aprobada** | Medir latencia, tokens, acierto del router y satisfacción; latencia p95 < 6 s y coste por turno. |
| **Ratificado** | p95 < 6 s y medición de coste por turno. |
| **Especificación vinculante** | Las métricas se miden sobre una campaña autorizada; no se ejecutan llamadas reales en esta etapa. La integridad comercial es un criterio binario: 0 violaciones. |
| **Pendiente de ratificación** | Acierto del router (propuesta ≥ 90 % sobre 200 casos), salidas conversacionales inseguras (propuesta 0/100 adversariales), tasa de fallback (propuesta < 5 %), tasa de aclaración (propuesta < 20 %), errores de herramienta (propuesta < 1 %) y techo de coste (propuesta ≤ USD 0,005/turno; el precio real es **NO DETERMINABLE** sin proveedor) (DA-05). Retención de métricas de 30 días pendiente de DA-07. |
| **Trazabilidad** | Diseño §15.1; plan F5; matriz §5. |

---

## 5. Decisiones adicionales que requieren autorización

| ID | Decisión adicional | Por qué se necesita | Propuesta | Puerta de fase | Estado |
|---|---|---|---|---|---|
| DA-01 | Ratificar textos canónicos de prompts y plantillas | D-02 aprobó la personalidad, no la redacción final | Aprobar §9.1–§9.3 y Anexo C del diseño v1.2 | **F1** | **PENDIENTE** |
| DA-02 | Ratificar valores del *rate limit* | D-10 aprobó el mecanismo, no los números | 20/min, ráfaga 10, 200/hora, `Retry-After: 60` | **F5** | **PENDIENTE** |
| DA-03 | Ratificar límites del contrato y del contexto | D-04/D-06/D-08 dejaron detalles abiertos | `suggestedReplies` 4×40; texto 900; IDs 12/8/2–4; pool 20 | **F1, F3 y F4** | **PENDIENTE** |
| DA-04 | Ratificar casos límite de preguntas generales | D-03 fijó el alcance, no los bordes | Licencias, garantías, reparaciones, competidores | **F2** | **PENDIENTE** |
| DA-05 | Ratificar umbrales de calidad y coste | D-12 fijó p95 y medición de coste | Acierto ≥ 90 %, seguridad 0/100, fallback < 5 %, coste ≤ USD 0,005 | **F5** | **PENDIENTE** |
| DA-06 | Autorizar campaña con DeepSeek real | Medir latencia, coste y calidad sin datos reales | Clave, presupuesto, corpus y entorno de solo lectura | **Solo campaña real** | **PENDIENTE** |
| DA-07 | Aprobar logging y retención de métricas | Evitar PII y medir sin almacenar conversaciones | Métricas agregadas; sin mensajes completos; retención 30 días | **F5** | **PENDIENTE** |
| DA-08 | Emitir la orden de implementación | Esta orden es solo documental | Nueva orden F1–F5 con alcance y archivos | **Todas las fases** | **PENDIENTE** |
| DA-09 | Aprobar estrategia multi-instancia | Contexto y *rate limit* en memoria no escalan horizontalmente | *Sticky sessions* o almacén compartido; si no, no exposición pública | **Producción multiinstancia** | **PENDIENTE** |
| DA-10 | Aprobar despliegue gradual y reversión | Evitar activar todo el lenguaje natural de golpe | Banderas por fase y rollback; el *rate limit* no se desactiva | **F1** | **PENDIENTE** |

**No se exige ratificar DA-01…DA-10 antes de F1.** Cada fase consume solo sus puertas. **DA-06** solo antes de una campaña real; **DA-09** antes de producción multiinstancia.

---

## 6. Riesgos residuales vinculados a las decisiones

| Riesgo | Decisión afectada | Estado |
|---|---|---|
| Router mal clasificado | D-01 | Abierto; requiere corpus y umbral |
| Respuesta general afirma datos del catálogo | D-03/D-04 | Abierto; validador no implementado |
| Coste y latencia del router | D-12 | **NO DETERMINABLE** sin campaña |
| *Rate limit* insuficiente o mal dimensionado | D-10 | Abierto; valores pendientes |
| Contexto contaminado o pérdida al reiniciar | D-05/D-06 | Abierto; pruebas pendientes |
| Multi-instancia sin contexto compartido | D-05/D-09 | Abierto; DA-09 |
| JSON mode no soportado por DeepSeek | D-11 | **NO DETERMINABLE** |
| Textos de personalidad no ratificados | D-02 | Abierto; DA-01 |

---

## 7. Trazabilidad de la aprobación

| Elemento | Referencia |
|---|---|
| Orden que aprueba | TECHSTORE-CHAT-NATURAL-02, §1 |
| Diseño vinculado | `TECHSTORE-CHAT-NATURAL-01-DESIGN.md` v1.2, §16 |
| Plan de implementación | `TECHSTORE-CHAT-NATURAL-02-IMPLEMENTATION-PLAN.md` |
| Matriz de aceptación | `TECHSTORE-CHAT-NATURAL-02-ACCEPTANCE-MATRIX.md` |
| Auditoría de origen | `TECHSTORE-CHAT-NATURAL-01-AUDIT-REPORT.md` v1.0 |

---

## 8. Declaración de no invención

No se registra ninguna aprobación que no conste en la orden o en las recomendaciones aprobadas. Los parámetros marcados como **PENDIENTE DE RATIFICACIÓN** son propuestas técnicas del diseño; no se consideran aprobados. Los aspectos marcados como **NO DETERMINABLE** requieren medición o proveedor real.

**Esta aprobación es de diseño. No autoriza implementación, pruebas reales, cambios de proveedor, modificaciones de código ni alteración de sistemas.**

---

## 9. Addendum NATURAL-14 / NATURAL-16 (10 de diciembre de 2026)

> **Naturaleza:** este addendum **no reescribe** las tablas históricas de las secciones 3–5. Registra el estado real posterior a NATURAL-14 y la regularización de NATURAL-16. La autorización de implementar no equivale a ratificación de cada parámetro, texto o política.

### 9.1 NATURAL-14 como orden formal

| Elemento | Registro |
|---|---|
| Orden | TECHSTORE-CHAT-NATURAL-14 |
| Objeto | Implementación de F2: router de intenciones, ruta general sin herramientas, aclaración determinista, contrato aditivo `clarification` y bandera `CHAT_GENERAL_QUESTIONS_ENABLED=false`. |
| Alcance | Implementación y pruebas de F2; no cierra ni acepta F2; no autoriza F3/F4/F5. |
| Efecto sobre decisiones | Habilita la implementación, pero **no ratifica** N11-02…N11-05, DA-01 ni DA-04/N11-09. |

### 9.2 Estado real a fecha de NATURAL-16

| ID | Estado histórico (sección 5) | Estado real tras NATURAL-16 | Nota |
|---|---|---|---|
| N11-02 `temperature: 0` | No figuraba en este registro | **PENDIENTE** de ratificación; aplicado en código | Ver `TECHSTORE-CHAT-NATURAL-16-DECISION-RESOLUTION.md`. |
| N11-03 `max_tokens: 300` | No figuraba | **PENDIENTE**; aplicado en código | Incluye detección de truncamiento. |
| N11-04 JSON mode opcional | No figuraba | **PENDIENTE**; aplicado en código | Soporte real del proveedor **NO DETERMINABLE**. |
| N11-05 Umbrales 0,70/0,40 y máximo 2 | No figuraba | **PENDIENTE**; aplicado en código | H-03 matiza la confianza media. |
| DA-01 Textos canónicos | **PENDIENTE** | **PENDIENTE**; textos de F2 provisionales y sustituibles | Ajustes: sin «desktop»; referencia por nombre/ID. |
| DA-03 Límites y `suggestedReplies` | **PENDIENTE** | **DIFERIDA**; no implementada en F2 | Correctamente excluida. |
| DA-04 Casos límite | **PENDIENTE** | **PENDIENTE**; servicios de tienda/fuera de alcance sin reconducción determinista | Ver H-02/N11-09. |
| DA-08 Orden de implementación | **PENDIENTE** | **AUTORIZADA** para F2 por NATURAL-14; registro actualizado aquí | No se extiende a F3/F4/F5. |
| DA-10 Bandera y reversión | **PENDIENTE** | **AUTORIZADA para F2**; ratificación formal pendiente | Bandera `false` y rollback implementados. |

### 9.3 Decisiones de NATURAL-13

Las decisiones N13-01…N13-12 siguen siendo **propuestas** salvo en lo que F2 aplica por la orden NATURAL-14. Las que pertenecen a F3/F4 quedan **DIFERIDAS**. El detalle y la recomendación están en `TECHSTORE-CHAT-NATURAL-16-DECISION-RESOLUTION.md`.

### 9.4 Declaración

- No se registra ninguna ratificación que no conste en una autorización expresa.
- Las afirmaciones de ratificación no respaldadas se corrigen en la documentación de NATURAL-16.
- La bandera `CHAT_GENERAL_QUESTIONS_ENABLED` permanece en `false`.

---

**Fin del registro de decisiones.**
