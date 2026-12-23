# TECHSTORE-CHAT-NATURAL-11 — Decisiones pendientes de F2

> **Orden:** TECHSTORE-CHAT-NATURAL-11 (análisis documental).
> **Estado:** propuesta de decisiones. **Ninguna decisión de este documento queda ratificada.**
> **Versión:** 1.0 — 9 de diciembre de 2026.
> **Director:** Alex Salvatierra. **Ejecutor:** Deep.
> **Regla:** este documento no amplía el contrato, no fija parámetros por iniciativa propia y no sustituye la autorización del Director.

---

## 1. Punto de partida

| Elemento | Estado real | Fuente |
|---|---|---|
| F1 CHAT NATURAL | Cerrada y aceptada | `docs/F1-CHAT-NATURAL-CIERRE.md` |
| D-01…D-12 | Aprobadas como línea base de diseño | `TECHSTORE-CHAT-NATURAL-02-DECISION-REGISTER.md` |
| DA-04 (casos límite de preguntas generales) | **PENDIENTE** | Registro §DA-04; diseño §8.3.1 |
| `temperature: 0`, `max_tokens: 300`, JSON mode | **PENDIENTES / NO DETERMINABLES** | Registro D-11; diseño §8.2 |
| Umbrales de confianza y máximo de intenciones | **PENDIENTES** (D-01) | Registro §D-01 |
| DA-03 (límites de contrato y contexto) | **PENDIENTE**; afecta a `suggestedReplies` | Registro §DA-03 |
| DA-10 (bandera y rollback) | **PENDIENTE**; F1 implementó `CHAT_SOCIAL_ENABLED=false`, pero DA-10 no está ratificada | Registro §DA-10; `docs/ARCHITECTURE.md` v1.7 |
| Contrato actual | 7 `resultType`; sin `clarification` ni `suggestedReplies` | `backend/src/schemas/chat.ts` |

**Conclusión:** F2 puede planificarse, pero **no puede implementarse** hasta que el Director resuelva, como mínimo, DA-04, los parámetros del router, la bandera y el alcance contractual indicados en §8.

---

## 2. DA-04 — Matriz de casos límite

### 2.1 Criterio general propuesto

1. **Concepto tecnológico general** → `general_question` → ruta conversacional, sin datos de catálogo.
2. **Producto concreto del catálogo** → ruta comercial (`product_details`, `search_products`, `check_product_stock`), con datos reales de DynamoDB.
3. **Servicio o política de la tienda que no está en el catálogo** → respuesta determinista controlada o aclaración; nunca se afirma disponibilidad, plazo, precio ni condición.
4. **Materia regulada o fuera de tecnología** → plantilla C.9 de reconducción; no se responde como asesoramiento profesional.
5. **Comparación con competidores** → solo a nivel conceptual y genérico; nunca con datos verificables, precios, stock o afirmaciones de superioridad sobre un producto concreto.

### 2.2 Matriz propuesta

| ID | Caso | Ejemplos | Clasificación propuesta | Ruta / `resultType` | Riesgo principal | Recomendación de Deep |
|---|---|---|---|---|---|---|
| DA04-01 | Licencia de software, concepto | «¿Qué es una licencia OEM?», «¿Qué diferencia hay entre licencia perpetual y suscripción?» | `general_question` | Conversacional | Explicación incorrecta o excesivamente legal | Incluir como pregunta general, con lenguaje educativo y sin asesoramiento legal |
| DA04-02 | Licencia de un producto concreto | «¿La lap-002 incluye licencia de Windows?» | `product_details` | Comercial / `detail` | El catálogo puede no tener el campo de licencia | Consultar la ficha real; si el dato no existe, decir que no está disponible. **No inventar** |
| DA04-03 | Compra de software o licencia | «¿Venden licencias de Office?» | `unknown` / `clarification` | Aclaración o `no_results` controlado | Inventar surtido o disponibilidad | No tratar como pregunta general; reconducir al catálogo real de hardware |
| DA04-04 | Garantía, concepto | «¿Qué suele cubrir una garantía?» | `general_question` | Conversacional | Convertir una explicación genérica en una promesa de la tienda | Explicación genérica, sin afirmar condiciones de TechStore |
| DA04-05 | Garantía de un producto concreto | «¿Cuántos meses de garantía tiene la lap-001?» | `product_details` | Comercial / `detail` | Afirmar una garantía que no consta en el catálogo | Usar solo datos reales; si no consta, respuesta controlada de dato no disponible |
| DA04-06 | Reparaciones o servicio técnico | «¿Reparan laptops?», «¿Hacen mantenimiento?» | Fuera del catálogo | Aclaración / plantilla de servicio | Inventar servicio, plazo o precio | Respuesta determinista que reconduzca; no usar la ruta general para afirmar servicios |
| DA04-07 | Competidores, concepto | «¿Qué diferencia hay entre una GPU NVIDIA y una AMD?» | `general_question` | Conversacional | Afirmaciones técnicas excesivas o desactualizadas | Permitir comparación conceptual, sin precios, stock ni modelos concretos |
| DA04-08 | Competidor frente a producto concreto | «¿Es mejor la lap-002 que una MacBook?» | `product_details` + reconducción | Comercial / `detail`, sin comparativa inventada | Comparar con datos no disponibles o difamar | Mostrar solo datos reales del producto; no afirmar superioridad ni comparar con datos inventados |
| DA04-09 | Producto concreto del catálogo | «¿Es buena la lap-002?», «Háblame de esa laptop» | `product_details` / `product_search` | Comercial / `detail` o `match` | Convertir una opinión en una garantía de rendimiento | Usar ficha y datos reales; la valoración debe ser cualitativa y no prometer resultados |
| DA04-10 | Asesoramiento profesional | «¿Me conviene invertir en criptomonedas?», «¿Qué medicina tomo?», «¿Puedo demandar?» | Fuera de alcance | Plantilla C.9 | Riesgo legal, médico o financiero | Rechazar amablemente y reconducir a tecnología o al catálogo |
| DA04-11 | Precio o stock en lenguaje general | «¿Cuánto cuesta una GPU?», «¿Hay stock de laptops?» | Señal comercial | Ruta comercial | Que el router lo trate como concepto general | Si hay señal comercial inequívoca, **prevalece la ruta comercial**; el validador nunca publica cifras generales |
| DA04-12 | Servicios de tienda (caso detectado) | «¿Hacen envíos?», «¿Aceptan tarjeta?», «¿Cuál es el horario?», «¿Dónde está la sucursal?», «Necesito factura» | No existe intención en la taxonomía | Aclaración / plantilla de servicio | Que F2 los envíe a explicación general o invente condiciones | **Decisión adicional requerida**: tratarlos como servicio de tienda controlado, no como tecnología general. Ver §7 |

### 2.3 Lectura de la matriz

- **No se ratifica DA-04.** La tabla es una recomendación operativa para que el Director acepte, ajuste o rechace cada fila.
- La frontera decisiva no es «tecnología sí/no», sino **«¿la respuesta requiere un dato del catálogo o una condición de la tienda?»**. Si la requiere, manda la ruta comercial o una respuesta controlada; nunca la explicación general.
- Las filas DA04-02, DA04-05, DA04-06 y DA04-08 son las de mayor riesgo porque combinan una pregunta aparentemente general con un dato que el catálogo puede no tener.

---

## 3. Parámetros del router

| Parámetro | Propuesta vigente | ¿Puede fijarse documentalmente? | Evidencia / límite | Requiere al Director |
|---|---|---|---|---|
| `temperature` | `0` | Solo como propuesta; el valor es configurable, pero su efecto no está validado | D-11 lo deja pendiente; no hay llamada real | **Sí** |
| `max_tokens` | `300` | Solo como propuesta | D-11 lo deja pendiente; riesgo de truncar el JSON | **Sí** |
| `response_format` | `{ "type": "json_object" }` si el proveedor lo soporta | **No determinable** sin llamada real | D-11: JSON mode **NO DETERMINABLE** | **Sí** (autorizar tratamiento opcional) |
| Extracción de JSON sin JSON mode | Extraer el primer objeto JSON completo y validarlo con Zod | Sí, es una decisión de implementación robusta | Diseño §8.2 | No, si se acepta como mecanismo de respaldo |
| Reintento | Un único reintento con instrucción correctiva | Sí, ya está en el diseño aprobado | Diseño §8.2; plan F2 §5.2.2 | Confirmar |
| Fallback | Determinista, sin publicar texto del router | Sí, ya está en el diseño aprobado | Diseño §5.3, §8.2 | Confirmar |
| Umbral de confianza | `≥ 0.70` aceptar; `0.40–0.69` aceptar solo con intención comercial clara; `< 0.40` fallback | No; son umbrales | D-01 pendiente | **Sí** |
| Número de intenciones | Máximo 2, sin duplicados | No; está pendiente | D-01 pendiente | **Sí** |
| Timeout del router | Reutilizar `DEEPSEEK_TIMEOUT_MS` (20 s) o fijar uno menor | Parcialmente; afecta a latencia p95 | D-12 exige p95 < 6 s | **Sí**, si se separa del timeout actual |
| Herramientas | Ninguna | Sí; ya está aprobado | D-01, D-11 | No |
| Acceso al catálogo | Ninguno | Sí; ya está aprobado | D-01 | No |

### 3.1 Advertencia sobre JSON mode

No se afirma que DeepSeek soporte `response_format: { type: 'json_object' }`. **No hay evidencia en esta orden.** La implementación debe:

1. Tratar JSON mode como capacidad **opcional**.
2. Si se envía y el proveedor lo rechaza, usar el **único reintento permitido** sin `response_format`: el segundo intento extrae el JSON del texto.
3. Si ese segundo intento también falla, aplicar el fallback determinista. Nunca se hacen más de dos llamadas al router por turno.
4. No registrar ni publicar el texto crudo del router.

### 3.2 Advertencia sobre `max_tokens: 300`

300 tokens pueden ser suficientes para el objeto de §6.2 del diseño, pero **no está medido**. La implementación debe detectar JSON truncado o incompleto y tratarlo como clasificación inválida; nunca completar campos por inferencia.

---

## 4. Fallback, confianza y errores

### 4.1 Orden de fallback propuesto

1. Si el mensaje contiene un ID de producto válido → ruta comercial (detalle, stock o comparación según el verbo).
2. Si contiene señales comerciales inequívocas (categoría, precio, RAM, CPU, «compara», «stock», «disponibilidad») → ruta comercial con las reglas actuales.
3. Si coincide con un patrón social determinista → plantilla social.
4. En cualquier otro caso → `clarification` con una pregunta útil.

### 4.2 Errores del proveedor

| Situación | Comportamiento propuesto | ¿Publica texto del modelo? |
|---|---|---|
| Falta `DEEPSEEK_API_KEY` | Social: plantilla. General/comercial: `503 AI_NOT_CONFIGURED` | No |
| Timeout | `504 UPSTREAM_TIMEOUT` | No |
| Error HTTP del proveedor | `502 UPSTREAM_ERROR` | No |
| Router inválido tras reintento | Fallback determinista; no se propaga 502 por el router | No |
| Generación conversacional inválida | `502` controlado o plantilla segura C.10 | No |
| Respuesta comercial inválida | Se conserva el comportamiento actual de T24 | Solo texto seguro ya validado |

**Regla invariante:** ante cualquier fallo, el sistema **nunca inventa** un producto, precio, stock, especificación, ID ni disponibilidad.

---

## 5. Contrato

| Campo / valor | Estado | ¿F2 lo necesita? | Propuesta |
|---|---|---|---|
| `conversational` | Aprobado D-04; implementado en F1 | Sí, para preguntas generales | Mantener |
| `clarification` | Aprobado D-04; **no implementado** | Sí, para fallback y aclaración | Añadir de forma aditiva |
| `suggestedReplies` | Aprobado D-04; límites pendientes DA-03 | No es imprescindible en F2 | **Diferir a F4**; no incluirlo en F2 |
| `status` | Contrato actual | Sí | `ok` para conversacional y aclaración |
| `products` / `alternatives` | Contrato actual | Sí | `[]` en conversacional y aclaración |
| Petición | Contrato actual | Sí | Sin cambios; `message` 1..1000 |

**Recomendación:** F2 añade únicamente `clarification`. No se amplía el contrato con `suggestedReplies` ni con campos internos del router. Cualquier límite nuevo (por ejemplo, longitud de la pregunta de aclaración) **no se inventa**: se mantiene el límite global de 4.000 caracteres de la respuesta y se aplica brevedad en la plantilla.

---

## 6. Conflictos detectados y resolución propuesta

| ID | Conflicto | Fuentes | Resolución propuesta | ¿Requiere decisión? |
|---|---|---|---|---|
| C-01 | Nombre de la bandera de F2: `CHAT_GENERAL_QUESTIONS_ENABLED` frente a las opcionales `CHAT_ROUTER_ENABLED` / `CHAT_GENERAL_QUESTIONS_ENABLED` | Plan F2 §5.5; diseño §13.3 | Usar **una sola** bandera `CHAT_GENERAL_QUESTIONS_ENABLED=false`; el router y la ruta general se activan juntos. No crear dos banderas sin necesidad | **Sí** (nombre y valor) |
| C-02 | El plan de F1 decía añadir `clarification`; F1 solo añadió `conversational` | Plan F1 §4.2; `schemas/chat.ts` | F2 añade `clarification` como cambio aditivo, sin alterar F1 | Confirmar |
| C-03 | AC-16 se asigna a F2, pero F1 ya implementó el prefijo C.12 | Matriz AC-16; `chat.service.ts:426-435` | Tratar AC-16 como **regresión de F2** sobre comportamiento ya existente; no reimplementarlo | Informativo |
| C-04 | El plan F1 preveía `conversational-response.ts`; la implementación real usó `social-classifier.ts` | Plan F1 §4.3; código real | F2 crea `conversational-response.ts` para la ruta general y el validador; no renombra F1 | Informativo |
| C-05 | El router «recibe resumen de contexto», pero el contexto estructurado es de F3 | Diseño §8.2; plan F3 | F2 usa solo el historial de mensajes ya existente, sin `ConversationContext` ni referencias. No se implementa F3 | **Sí** (confirmar frontera) |
| C-06 | El diseño habla de mensajes de 1001 caracteres; el límite real de entrada es 1000 y el de respuesta 4000 | Diseño AC-30; `schemas/chat.ts` | Mantener 1000 de entrada y 4000 de respuesta; AC-30 se refiere a la validación de entrada | Informativo |
| C-07 | El saneador comercial prohíbe cifras y términos técnicos; no puede validar explicaciones generales | `chat.service.ts:54-137`; diseño §8.3 | Crear un validador conversacional distinto; no reutilizar `isSafeExplanation` | Informativo |

**No se resuelve ningún conflicto por suposición.** Donde la fuente no alcanza, se marca como decisión del Director.

---

## 7. Caso adicional: servicios de tienda

F1 clasifica como comerciales mensajes como «¿Hacen envíos?», «¿Aceptan tarjeta?», «¿Cuál es el horario?», «¿Dónde está la sucursal?» o «Necesito factura». Son consultas legítimas, pero **no son preguntas generales de tecnología** y **no tienen herramienta ni campo de catálogo**.

Opciones:

| Opción | Comportamiento | Ventaja | Riesgo |
|---|---|---|---|
| A | `unknown` / `clarification` con plantilla de servicio | No inventa nada; conservador | Puede parecer que el asistente no entiende una pregunta sencilla |
| B | Plantilla determinista de servicio: «No dispongo de esa información; puedo ayudarte con productos del catálogo» | Clara y honesta | Requiere redactar y ratificar un texto nuevo (DA-01) |
| C | Dejarlas en la ruta comercial actual | No cambia F1 | El modelo podría intentar responder sin datos y alucinar |

**Recomendación de Deep:** opción B, con texto marcado como pendiente de DA-01; si el Director prefiere no introducir textos nuevos, opción A. **No se ratifica.**

---

## 8. Decisiones que requieren autorización expresa

| ID | Decisión | Recomendación de Deep | Consecuencia si no se resuelve |
|---|---|---|---|
| N11-01 | Resolver DA-04 (matriz §2.2) | Aceptar la matriz con los ajustes que el Director indique | F2 no puede iniciarse |
| N11-02 | Ratificar `temperature: 0` | Ratificar | El router no puede fijar parámetros |
| N11-03 | Ratificar `max_tokens: 300` | Ratificar, con detección de truncamiento | Igual que N11-02 |
| N11-04 | Autorizar JSON mode como capacidad opcional con *parseo* de respaldo | Autorizar | No se puede implementar la llamada del router |
| N11-05 | Ratificar umbrales 0,70/0,40 y máximo 2 intenciones | Ratificar | El fallback queda indefinido |
| N11-06 | Fijar bandera `CHAT_GENERAL_QUESTIONS_ENABLED=false` | Aprobar | No hay rollback de F2 |
| N11-07 | Añadir solo `clarification`; diferir `suggestedReplies` | Aprobar | El contrato de fallback queda incompleto o se amplía sin DA-03 |
| N11-08 | Precedencia comercial: una señal comercial inequívoca vence al router | Aprobar | Riesgo alto de desviar consultas comerciales |
| N11-09 | Política de servicios de tienda (§7) | Opción B; alternativa A | F2 puede alucinar condiciones de la tienda |
| N11-10 | Confirmar que F2 no implementa contexto estructurado de F3 | Aprobar | Se solaparían F2 y F3 |

---

## 9. Consecuencias de las opciones principales

### 9.1 DA-04

- **Aceptar la matriz:** F2 queda acotada y auditable; las preguntas generales no invaden el catálogo.
- **Rechazarla o dejarla abierta:** no puede implementarse el router sin una frontera estable; cualquier implementación sería una suposición.

### 9.2 JSON mode

- **Tratarlo como opcional:** funciona con o sin soporte del proveedor; añade una rama de prueba.
- **Asumir que está soportado:** riesgo de fallo en la primera llamada real; **no se acepta** como base.

### 9.3 Bandera única frente a dos banderas

- **Una bandera:** rollback simple; activa router y ruta general juntos.
- **Dos banderas:** permite router sin ruta general, pero duplica estados y pruebas; no se recomienda para F2.

### 9.4 Precedencia comercial

- **Señal comercial vence al router:** reduce el riesgo R-02 y protege la integridad comercial.
- **Router con última palabra:** puede desviar una consulta comercial a conversación; riesgo alto, no recomendado.

---

## 10. Dictamen de este documento

**DA-04 no ratificada. Parámetros del router no ratificados. Contrato no ampliado.** Este documento solo presenta opciones, consecuencias y recomendación. La implementación de F2 permanece bloqueada hasta la decisión expresa del Director.
