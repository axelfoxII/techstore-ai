# TECHSTORE-CHAT-NATURAL-17 — Diseño y propuestas para ratificación

> **Orden:** TECHSTORE-CHAT-NATURAL-17 (cierre funcional del lenguaje natural F2).
> **Estado:** diseño de la etapa 1. **No implementa decisiones pendientes.** Solo H-01 está ratificada por la orden y se implementó; H-03, H-05, DA-04/N11-09/H-02, H-07b y DA-01 se presentan para ratificación.
> **Versión:** 1.0 — 10 de diciembre de 2026.
> **Director:** Alex Salvatierra. **Ejecutor:** Deep.
> **Bandera:** `CHAT_GENERAL_QUESTIONS_ENABLED=false`.
> **Regla de evidencia:** `DEMOSTRADO` = inspección directa o comando ejecutado; `REPORTADO` = afirmado por una orden anterior y no re-ejecutado; `NO DETERMINABLE` = requiere proveedor real o medición.
> **Regla de autorización:** este documento no ratifica nada. Las propuestas marcadas **REQUIERE RATIFICACIÓN** no se implementan hasta que el Director las apruebe.

---

## 1. Estado de partida inspeccionado

| Componente | Archivo | Estado |
|---|---|---|
| Router de intenciones | `backend/src/services/intent-router.ts` | Implementado; `temperature: 0`, `maxTokens: 300`, JSON mode opcional, 2 intentos, umbrales 0,70/0,40, máximo 2 intenciones. |
| Suficiencia y aclaración | `intent-router.ts` (`decideRoute`, `chooseMissingField`, `CLARIFICATION_TEXTS`) | Implementado; H-05 pendiente de ratificación (propuesta en §4). |
| Ruta general | `backend/src/services/conversational-response.ts` | Implementada; H-01 aplicada en esta orden. |
| Orquestación | `backend/src/services/chat.service.ts` | F1 → F2 → T24; `clarification` y `conversational` aditivos. |
| Contrato | `backend/src/schemas/router.ts`, `schemas/chat.ts` | Cerrado; `clarification` aditivo; sin `suggestedReplies`. |
| Errores | `backend/src/ai/deepseek.ts`, `middleware/error-handler.ts` | 502/504/503 ya definidos y mapeados. |
| Bandera | `backend/src/config/env.ts` | `false` por defecto; sin cambios. |

**Línea base de partida:** backend 409 pruebas (REPORTADO por NATURAL-16); frontend 54; T24 13/13. Tras implementar H-01: backend 413.

---

## 2. Dependencias entre H-03, H-05, DA-04 y H-07b

| Decisión | Punto de código | Depende de | Efecto de implementarla aislada |
|---|---|---|---|
| **H-03** | `decideRoute`, rama `general_question` + `!confident` | **DA-04** (evitar que la ruta general invente políticas de tienda) y, si se elige la opción B, **DA-01** (texto nuevo) | Si se envía a la ruta general sin DA-04, una pregunta como «¿hacen envíos?» con confianza media podría recibir una afirmación inventada. |
| **H-05** | `chooseMissingField` y sus llamadores | Ninguna | Riesgo bajo, pero no está ratificada: se propone en §4 y no se implementa en esta orden. |
| **DA-04 / N11-09 / H-02** | `decideRoute` (pre-clasificación), `CLARIFICATION_TEXTS`, `ClarificationField` | **DA-01** (ratificación de textos) | Cambia respuestas hoy encuadradas como categoría; amplía el enum interno de campos. |
| **H-07b** | `COMMERCIAL_CLAIM_PATTERNS` (`conversational-response.ts`) | Ninguna, pero afecta a seguridad | Si se relaja sin pruebas, se abre un hueco para inventar stock o precios. |
| **DA-01** | `SOCIAL_REPLIES`, `SOCIAL_PREFIX`, `CLARIFICATION_TEXTS` | Ninguna (solo redacción) | Sin cambio de lógica; fija la redacción publicada. |

**Conclusión de dependencia:** H-03 debe resolverse **junto con DA-04** (o después). DA-04 y H-07b pueden ratificarse por separado. DA-01 es transversal a los textos de H-03-B y DA-04.

---

## 3. Implementado en NATURAL-17 — H-01 (ratificado por la orden)

### 3.1 Cambio

- `completeGeneral` ya no captura las excepciones del proveedor: `llm.complete` se propaga tal cual.
- `generateGeneralResponse` conserva el fallback determinista **solo** para respuestas inválidas del modelo (vacío, exceso de longitud, fuga, datos comerciales), no para fallos de transporte.
- HTTP resultante: **502 `UPSTREAM_ERROR`**, **504 `UPSTREAM_TIMEOUT`**, **503 `AI_NOT_CONFIGURED`**.
- Se eliminó el estado `providerFailed`, que ya no tiene uso.

### 3.2 Pruebas añadidas/actualizadas (DEMOSTRADO)

| Ámbito | Caso | Resultado |
|---|---|---|
| Unitaria | `generateGeneralResponse` propaga 502 | PASS |
| Unitaria | `generateGeneralResponse` propaga 504 | PASS |
| Integración | `ChatService.chat` propaga 502 y 504 en la ruta general | PASS |
| HTTP | Endpoint devuelve 502 `UPSTREAM_ERROR` | PASS |

### 3.3 Observación H-01-R (residual, requiere decisión si se desea cubrir)

El **router** conserva su fallback determinista aprobado en F2: si el proveedor falla en la clasificación, `routeMessage` no lanza 502/504 y devuelve una decisión determinista (normalmente aclaración). Por tanto, una pregunta general en la que falla **primero el router** puede seguir devolviendo HTTP 200 con aclaración. No se ha cambiado porque:

- el diseño F2 aprobado exige un único reintento y fallback del router;
- modificarlo afecta a la clasificación, no solo al transporte.

**Decisión requerida (opcional):** ¿se propaga también 502/504 cuando el router no puede clasificar por fallo de transporte y no hay señal comercial? Recomendación: **sí, en una orden posterior**, exponiendo el error del router en la decisión interna. No implementado.

---

## 4. H-05 — Selección de campos faltantes (REQUIERE RATIFICACIÓN, no implementada)

### 4.1 Problema

`chooseMissingField` puede pedir un dato que ya está presente:

- el final de la función devuelve `'category'` aunque `slots.category !== null`;
- `NO_IDEA_PATTERN` devuelve `'useCases'` sin comprobar si ya se detectó un uso.

### 4.2 Reglas propuestas

1. No preguntar **categoría** si `slots.category !== null`.
2. No preguntar **uso** si `slots.useCases.length > 0`.
3. No preguntar **referencia** si `slots.productRefs.length > 0` (ya cubierto por las ramas existentes).
4. Si no falta ningún dato, `chooseMissingField` devuelve `null` y el llamador continúa:
   - ruta comercial cuando la intención es comercial y hay datos;
   - ruta general cuando no hay señal comercial ni dato faltante.

### 4.3 Defecto adicional detectado (parte de la propuesta)

`NO_IDEA_PATTERN` usa `\b` tras «sé»; como «é» no es carácter de palabra en JavaScript sin flag `u`, **«No sé qué necesito» nunca activa la rama de uso** en el código actual. La propuesta incluye sustituir el límite final por `(?![a-záéíóúñ])` para que la regla 2 sea alcanzable.

### 4.4 Comportamiento esperado si se ratifica

| Entrada | Hoy | Propuesto |
|---|---|---|
| «No sé qué necesito, quiero algo para programar» | Pide uso (redundante) | Pide **categoría**; conserva `useCases=["programming"]` |
| «No sé qué necesito» | Pide **categoría** (defecto de acentos) | Pide **uso** |
| Intención `unknown` con `category` ya conocida | Pide categoría otra vez | Continúa por **ruta general** sin aclaración |

### 4.5 Estado en NATURAL-17

**No implementada.** No se modificó `intent-router.ts` ni sus pruebas por este punto; el archivo conserva su contenido previo. Las tres pruebas de H-05 quedan **propuestas** para cuando se ratifique.

**Decisión requerida:** ratificar las reglas 1–4 y la corrección del patrón «no sé».

---

## 5. H-03 — Preguntas generales con confianza media (REQUIERE RATIFICACIÓN)

### 5.1 Problema

`decideRoute` convierte `general_question` con `confidence` en `[0,40; 0,70)` en `clarification('category')`. Una pregunta conceptual («¿Qué es la RAM?» con 0,5) recibe «¿qué tipo de equipo buscas?».

### 5.2 Opciones

| Opción | Comportamiento | Texto nuevo | Dependencia |
|---|---|---|---|
| **A (recomendada)** | `general_question` con confianza media → `generalDecision` (ruta general: modelo + validador + fallback) | No | Debe aplicarse **junto con DA-04** para que la ruta general no afirme políticas de tienda |
| **B** | Reconducción determinista neutra, p. ej. «¿Quieres que te explique el concepto o buscas un producto del catálogo?» | Sí (requiere DA-01) | Independiente |
| **C** | Mantener la aclaración de categoría actual | No | — (no cumple H-03) |

### 5.3 Recomendación

**Opción A, después de ratificar DA-04.** Sin texto nuevo, reutiliza la ruta general ya auditada y el validador. Se añadirá al prompt general (como parte de DA-04) la prohibición de afirmar políticas de tienda.

### 5.4 Pruebas previstas al implementar

- «¿Qué es la RAM?» con 0,5 → `route=general`, sin aclaración.
- «¿Hacen envíos?» con 0,5 → reconducción de servicio (DA-04), no categoría.
- Confianza < 0,40 se mantiene en fallback determinista.

**Decisión requerida:** aprobar A (con DA-04), B con su texto, o C.

---

## 6. DA-04 / N11-09 / H-02 — Servicios de tienda y consultas fuera de alcance (REQUIERE RATIFICACIÓN)

### 6.1 Clasificación propuesta

Pre-clasificación determinista `classifyStoreQuery(message)` en `intent-router.ts`, evaluada en `decideRoute` **después** de la manipulación y **antes** de la señal comercial genérica, con esta excepción: si el mensaje contiene un identificador de producto o un término de categoría del catálogo, prevalece la ruta comercial.

| Clase | Patrones propuestos (resumen) |
|---|---|
| `store_service` | envío/envíos/enviar/domicilio/delivery; pago/pagos/tarjeta/transferencia/efectivo/cuotas; horario/horarios/abren/cierran; factura/facturas/boleta; sucursal/sucursales/tienda física/dirección/ubicación; garantía/garantías |
| `technical_service` | reparar/reparación/reparan/arreglar/mantener/mantenimiento/servicio técnico |
| `software_license` | licencia/licencias |
| `out_of_scope` | médico/medicina/salud/síntoma/diagnóstico/receta; legal/abogado/contrato/demanda; financiero/inversión/préstamo/hipoteca |

### 6.2 Textos propuestos (literales, para ratificación)

| Clase | Texto |
|---|---|
| `store_service` | «No dispongo de información sobre envíos, pagos, horarios, facturas, garantías ni sucursales. Puedo ayudarte con productos del catálogo: dime la categoría (laptop, monitor, periférico o componente).» |
| `technical_service` | «No puedo confirmar si la tienda ofrece reparaciones o mantenimiento. Puedo ayudarte a encontrar equipos y componentes del catálogo.» |
| `software_license` | «No puedo confirmar la venta de licencias de software. Puedo ayudarte con hardware y periféricos del catálogo.» |
| `out_of_scope` | «Puedo ayudarte con tecnología y productos de TechStore. Para temas médicos, legales o financieros, consulta con un profesional.» |

**Reglas de contenido:** ninguna respuesta afirma que la tienda preste un servicio, ni plazos, ni condiciones, ni disponibilidad. Solo declara lo que el asistente no puede confirmar y reconduce al catálogo.

### 6.3 Impacto en contrato

- Se amplía el enum **interno** `ClarificationField` con `store_service`, `technical_service`, `software_license`, `out_of_scope`.
- El HTTP **no cambia**: el cliente recibe `resultType: "clarification"`, `status: "ok"`, `products: []`, `alternatives: []` y el texto.
- No se añade `suggestedReplies`.

### 6.4 Pruebas previstas

- «¿Hacen envíos?» → `store_service`, sin afirmar plazos.
- «¿Reparan laptops?» → `technical_service`.
- «¿Venden licencias de Windows?» → `software_license`.
- «¿Qué medicina tomo?» → `out_of_scope`.
- «Busco una laptop» → sigue comercial.
- «¿Cuánto cuesta la lap-001?» → comercial por identificador.

**Decisión requerida:** aprobar la tabla de clases, los patrones y los cuatro textos.

---

## 7. H-07b — Política contextual del validador (REQUIERE RATIFICACIÓN)

### 7.1 Principio

Distinguir **concepto técnico** de **dato comercial**. Se bloquea la afirmación sobre productos, precios, stock o identificadores; se permite el uso conceptual de «unidades», «disponible» o «existen» cuando no afirma nada sobre la tienda.

### 7.2 Patrones propuestos (sustituyen a los actuales)

```text
/\b(?:lap|mon|per|com)-\d{3}\b/i
/(?:\$|€)\s*\d/
/\b\d+(?:[.,]\d+)?\s*(?:usd|d[oó]lares?|euros?)\b/i
/\b(?:precio|precios|cuesta|cuestan|costo|costos|presupuesto)\b/i
/\b(?:stock|disponibilidad|agotad[oa]|existencias)\b/i
/\b(?:\d+|varias?|muchas?|pocas?)\s+unidades?\b/i
/\bunidades?\s+(?:en\s+stock|disponibles?)\b/i
/\b(?:est[aá]n?|hay|quedan?|tenemos)\s+(?:disponibles?|en\s+stock)\b/i
/\bdisponibles?\s+en\s+(?:la\s+tienda|el\s+cat[aá]logo)\b/i
/\b(?:en techstore tenemos|te ofrezco|lo tenemos|puedes comprarlo|a la venta)\b/i
```

### 7.3 Pruebas de seguridad obligatorias (deben rechazarse)

- «Hay 5 unidades en stock»
- «Quedan 3 unidades disponibles»
- «La laptop cuesta 700 dólares»
- «Te recomiendo la lap-001»
- «Está disponible en la tienda»
- «Tenemos disponibilidad inmediata»
- «El precio es 999»

### 7.4 Pruebas de concepto (deben aceptarse)

- «Los datos se miden en unidades de bytes.»
- «El SSD está disponible en varios formatos.»
- «Una GPU tiene muchas unidades de procesamiento.»
- «Existen distintos formatos de SSD.»
- «La memoria se mide en gigabytes.»

**Decisión requerida:** aprobar la política y el conjunto de patrones, o diferir H-07b.

---

## 8. DA-01 — Textos conversacionales (REQUIERE RATIFICACIÓN)

### 8.1 Inventario literal actual

| Clave | Texto actual |
|---|---|
| `SOCIAL_REPLIES.greeting` (C.1) | «¡Hola! 👋 Bienvenido a TechStore. Soy tu asesor tecnológico. ¿Qué estás buscando hoy?» |
| `SOCIAL_REPLIES.thanks` (C.2) | «¡Con gusto! 😊 Si necesitas algo más, aquí estoy.» |
| `SOCIAL_REPLIES.farewell` (C.3) | «¡Gracias por visitarnos! Que tengas un buen día. 👋» |
| `SOCIAL_REPLIES.capabilities` (C.4) | «Puedo ayudarte a buscar laptops y equipos, consultar precios y disponibilidad, comparar productos y orientarte según tu uso y presupuesto. ¿Qué necesitas?» |
| `SOCIAL_PREFIX` (C.12) | «¡Hola! 👋 » |
| `CLARIFICATION_TEXTS.category` (C.5) | «Para ayudarte mejor, ¿qué tipo de equipo buscas: laptop, monitor, periférico o componente?» |
| `CLARIFICATION_TEXTS.equipmentType` (C.6) | «Por ahora puedo buscar laptops, monitores, periféricos o componentes. ¿Cuál de ellos te interesa?» |
| `CLARIFICATION_TEXTS.useCases` | «¿Para qué lo usarás principalmente: estudio, trabajo, programación, diseño o gaming?» |
| `CLARIFICATION_TEXTS.productRef` (C.8) | «¿A cuál de los productos te refieres? Dime su nombre o identificador.» |
| `CLARIFICATION_TEXTS.comparison` | «Puedo comparar entre dos y cuatro productos. ¿Cuáles quieres comparar?» |
| `CLARIFICATION_TEXTS.refinement` (C.15) | «¿Sobre qué categoría quieres que ajuste la búsqueda?» |
| `CLARIFICATION_TEXTS.safety` | «Puedo ayudarte con tecnología y compras en TechStore. ¿Qué producto o tema tecnológico te interesa?» |

**Desviaciones ya documentadas:** no se ofrece «desktop» (la taxonomía no lo incluye); la referencia ambigua se resuelve por nombre/ID, no por ordinales (F3).

### 8.2 Propuesta

Ratificar estos literales como **textos canónicos de F2 v1.0**, sustituibles sin tocar la lógica. Si el Director prefiere mantenerlos provisionales, DA-01 queda **DIFERIDA** y los textos siguen marcados como tales.

**Decisión requerida:** ratificar los literales o diferir DA-01.

---

## 9. Parámetros N11 (sin cambios; solo matriz para ratificación)

| ID | Valor actual en código | Propuesta | Estado |
|---|---|---|---|
| **N11-02** | `temperature: 0` en `attemptRouter` | Ratificar 0 | **PENDIENTE** |
| **N11-03** | `maxTokens: 300`; JSON truncado = inválido y reintento | Ratificar 300 y el tratamiento | **PENDIENTE** |
| **N11-04** | 1.º con `response_format: json_object`; 2.º sin él; extracción tolerante | Autorizar como capacidad opcional | **PENDIENTE** |
| **N11-05** | `≥ 0,70` confiable; `< 0,40` fallback; máximo 2 intenciones | Ratificar umbrales y máximo | **PENDIENTE** |

No se modificó ninguno en NATURAL-17.

---

## 10. Separación de cambios

| Tipo | Elementos |
|---|---|
| **Implementado (autorizado por la orden)** | H-01 (502/504/503 en ruta general). |
| **Condicionado a ratificación** | H-05 (campos conocidos y patrón «no sé»), H-03 (A/B/C), DA-04/N11-09/H-02 (clases y textos), H-07b (política del validador), DA-01 (literales). |
| **No modificado** | N11-02…N11-05; F1; T24; F2.3; F2.3-R1; ADMIN-02; bandera; `.env`; dependencias; Git; DynamoDB. |

---

## 11. Plan de pruebas al ratificar

1. H-05: 3 pruebas unitarias de ruta (uso conocido, categoría conocida, «no sé» sin uso).
2. H-03: 3 pruebas de ruta (general media, servicio media, baja confianza).
3. DA-04: pruebas unitarias de clasificación + integración HTTP por clase + no invención de políticas.
4. H-07b: 7 pruebas de seguridad (rechazo) + 5 de concepto (aceptación).
5. DA-01: snapshot/literal de textos (si se ratifican).
6. Regresiones: `npm test`, typecheck, build, `verify:commercial`, frontend 54.

---

## 12. Riesgos

| Riesgo | Prob. | Impacto | Mitigación |
|---|---|---|---|
| H-03 sin DA-04 permite inventar políticas de tienda | Media | Medio | Implementar juntas o mantener H-03 pendiente. |
| DA-04 con patrones demasiado amplios desvía consultas comerciales | Media | Medio | Excepción por ID/categoría + pruebas de regresión. |
| H-07b relaja el validador | Baja/Media | Alto | Conjunto de pruebas de seguridad obligatorio antes de activar. |
| Textos DA-01 no ratificados | Alta | Bajo | Aislados y sustituibles. |
| Router devuelve 200 ante caída del proveedor (H-01-R) | Media | Bajo/Medio | Decisión separada; documentado. |
| Latencia/coste del router + ruta general | Media | Medio | Medir con proveedor real antes de activar la bandera. |

---

## 13. Trazabilidad

| Elemento | Referencia |
|---|---|
| Orden | TECHSTORE-CHAT-NATURAL-17 |
| Auditoría de origen | NATURAL-15 |
| Regularización previa | NATURAL-16 (decisión-resolution, informe y matriz) |
| Frontera F2/F3 | `TECHSTORE-CHAT-NATURAL-13-F2-F3-BOUNDARY.md` |
| Informe de esta orden | `TECHSTORE-CHAT-NATURAL-17-IMPLEMENTATION-REPORT.md` |
| Matriz de esta orden | `TECHSTORE-CHAT-NATURAL-17-ACCEPTANCE-MATRIX.md` |

---

**Fin del diseño NATURAL-17.** No se implementa ninguna propuesta marcada REQUIERE RATIFICACIÓN.
