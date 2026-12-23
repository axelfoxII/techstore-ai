# TECHSTORE-CHAT-NATURAL-13 — Decisiones pendientes del Director

> **Orden:** TECHSTORE-CHAT-NATURAL-13 (análisis y diseño documental).
> **Estado:** propuesta de decisiones. **Ninguna decisión queda ratificada por este documento.**
> **Versión:** 1.0 — 10 de diciembre de 2026.
> **Director:** Alex Salvatierra. **Ejecutor:** Deep.
> **Regla:** este documento no amplía el contrato, no fija parámetros por iniciativa propia y no sustituye la autorización del Director.
> **Documentos vinculados:** los cinco entregables NATURAL-13, el diseño NATURAL-01 v1.2, el registro NATURAL-02 v1.1 y los cuatro documentos NATURAL-11.

---

## 1. Punto de partida

| Elemento | Estado real | Fuente |
|---|---|---|
| F1 CHAT NATURAL | Cerrada y aceptada | `docs/F1-CHAT-NATURAL-CIERRE.md` |
| D-01…D-12 | Aprobadas como línea base de diseño | Registro NATURAL-02 §3–§4 |
| DA-01…DA-10 | Pendientes, salvo lo que el Director haya ratificado fuera de estos documentos | Registro NATURAL-02 §5 |
| N11-01…N11-10 | Pendientes | `...-NATURAL-11-F2-DECISIONS.md` §8 |
| F2 | Planificada, no implementada | NATURAL-11 |
| F3 | Planificada, no implementada | NATURAL-02 §6 |
| Descubrimiento progresivo | No implementado ni planificado con estado en F2 | NATURAL-12 §10–§12 |
| G-01…G-08 | Resueltos documentalmente en NATURAL-13, sin ratificar | Este conjunto documental |

**Regla de interpretación:** una recomendación técnica de Deep no es una autorización. Las decisiones de este documento se marcan como **PENDIENTES** hasta que el Director las apruebe expresamente.

---

## 2. Decisiones heredadas de NATURAL-02

| ID | Decisión | Estado | Efecto si sigue pendiente |
|---|---|---|---|
| DA-01 | Ratificar textos canónicos de prompts y plantillas. | **PENDIENTE** | No se pueden fijar literalmente las aclaraciones ni los prompts. |
| DA-02 | Ratificar valores del *rate limit*. | **PENDIENTE** | F5 no puede cerrar la protección del endpoint. |
| DA-03 | Ratificar límites del contrato y del contexto. | **PENDIENTE** | F3 no puede fijar 12/8/2–4/5, pool 20 ni `suggestedReplies`. |
| DA-04 | Ratificar casos límite de preguntas generales. | **PENDIENTE** | F2 no puede cerrar la frontera general/comercial. |
| DA-05 | Ratificar umbrales de calidad y coste. | **PENDIENTE** | La aceptación no puede medir acierto, fallback ni coste. |
| DA-06 | Autorizar campaña con DeepSeek real. | **PENDIENTE** | JSON mode, latencia y calidad real siguen sin evidencia. |
| DA-07 | Aprobar logging y retención de métricas. | **PENDIENTE** | F5 no puede instrumentar sin política de PII. |
| DA-08 | Emitir la orden de implementación. | **PENDIENTE** | Ninguna fase puede implementarse. |
| DA-09 | Aprobar estrategia multi-instancia. | **PENDIENTE** | Contexto y *rate limit* en memoria no escalan. |
| DA-10 | Aprobar despliegue gradual y reversión. | **PENDIENTE** | No hay activación controlada por fases. |

---

## 3. Decisiones heredadas de NATURAL-11

| ID | Decisión | Estado | Relación con NATURAL-13 |
|---|---|---|---|
| N11-01 | Resolver DA-04. | **PENDIENTE** | Bloquea la frontera general/comercial de F2. |
| N11-02 | Ratificar `temperature: 0`. | **PENDIENTE** | Parámetro del router. |
| N11-03 | Ratificar `max_tokens: 300`. | **PENDIENTE** | Riesgo de truncamiento. |
| N11-04 | Autorizar JSON mode como capacidad opcional. | **PENDIENTE** | No se afirma soporte; requiere prueba real. |
| N11-05 | Ratificar umbrales 0,70/0,40 y máximo 2 intenciones. | **PENDIENTE** | Afecta al fallback y a la multiintención. |
| N11-06 | Aprobar bandera `CHAT_GENERAL_QUESTIONS_ENABLED=false`. | **PENDIENTE** | Rollback de F2. |
| N11-07 | Añadir solo `clarification`; diferir `suggestedReplies`. | **PENDIENTE** | Contrato de F2/F3. |
| N11-08 | Precedencia comercial sobre el router. | **PENDIENTE** | Protección de integridad comercial. |
| N11-09 | Política de servicios de tienda. | **PENDIENTE** | No se resuelve en NATURAL-13; sigue fuera de F2/F3. |
| N11-10 | Confirmar que F2 no implementa contexto estructurado de F3. | **PENDIENTE** | NATURAL-13 lo refuerza y lo convierte en N13-01/N13-06. |

---

## 4. Decisiones nuevas N13-01 a N13-12

### N13-01 — Delimitación F2/F3

| Campo | Contenido |
|---|---|
| **Decisión propuesta** | Aprobar la delimitación de `...-F2-F3-BOUNDARY.md`: F2 sin estado estructurado; F3 con contexto autoritativo. |
| **Recomendación** | Aprobar. |
| **Alternativa** | Ampliar F2 para que incluya contexto y descubrimiento progresivo, absorbiendo parte de F3. |
| **Consecuencia si se rechaza** | No hay una frontera técnica clara; F2 y F3 pueden duplicar estado y pruebas. |
| **Fase afectada** | F2 y F3. |
| **Dependencia** | N13-06, N13-08, DA-08. |

### N13-02 — `slots.useCases`

| Campo | Contenido |
|---|---|
| **Decisión propuesta** | Sustituir el `useCase` singular por `useCases: UseCase[]`, máximo 3, sin duplicados, con valores `programming`, `design`, `office`, `study`, `gaming`, `general`. |
| **Recomendación** | Aprobar. |
| **Alternativa** | Mantener un solo `useCase` y no representar necesidades múltiples. |
| **Consecuencia si se rechaza** | «Trabajar y estudiar» no puede representarse; se pierde precisión. |
| **Fase afectada** | F2 (esquema), F3 (persistencia). |
| **Dependencia** | N13-03, N13-04. |

### N13-03 — Modelo de suficiencia

| Campo | Contenido |
|---|---|
| **Decisión propuesta** | Aprobar la tabla de suficiencia de `...-DISCOVERY-DESIGN.md` §9: categoría sola permite búsqueda amplia; uso solo no; presupuesto solo no; producto identificado permite detalle/stock. |
| **Recomendación** | Aprobar. |
| **Alternativa** | Exigir categoría + uso + presupuesto antes de buscar. |
| **Consecuencia si se rechaza** | El sistema interroga demasiado o busca a ciegas; la aceptación no es determinista. |
| **Fase afectada** | F2 y F3. |
| **Dependencia** | N13-01, N13-05. |

### N13-04 — Actividades como señales, no especificaciones

| Campo | Contenido |
|---|---|
| **Decisión propuesta** | Aprobar que una actividad (`gaming`, `design`, `programming`, `office`, `study`) genera `PreferenceHint` blanda y **nunca** un filtro duro automático. |
| **Recomendación** | Aprobar. |
| **Alternativa** | Derivar specs automáticamente (por ejemplo, gaming → GPU dedicada). |
| **Consecuencia si se rechaza** | Se pueden excluir productos válidos y atribuir al usuario requisitos que no dijo. |
| **Fase afectada** | F2 y F3. |
| **Dependencia** | N13-02, N13-10. |

### N13-05 — Prioridad y textos de aclaración

| Campo | Contenido |
|---|---|
| **Decisión propuesta** | Aprobar la prioridad contextual: referencia ambigua → categoría → uso → presupuesto; excepción «no sé qué necesito», donde se pregunta uso primero. Los textos C.5–C.8 quedan sujetos a DA-01; el texto para «computadora/escritorio» se ratifica aparte. |
| **Recomendación** | Aprobar la prioridad; ratificar los textos en DA-01. |
| **Alternativa** | Prioridad fija categoría → uso → presupuesto en todos los casos. |
| **Consecuencia si se rechaza** | La aclaración puede ser incoherente o interrogar de más. |
| **Fase afectada** | F2 y F3. |
| **Dependencia** | DA-01, N13-09. |

### N13-06 — Límite *single-hop* de F2

| Campo | Contenido |
|---|---|
| **Decisión propuesta** | Aceptar que F2 solo interpreta la respuesta inmediata a su propia aclaración usando el historial textual; no persiste estado ni garantiza progresión. |
| **Recomendación** | Aceptar. |
| **Alternativa** | Exigir progresión completa en F2, ampliando su alcance. |
| **Consecuencia si se rechaza** | F2 necesitaría contexto y se solaparía con F3; la estimación y el riesgo aumentan. |
| **Fase afectada** | F2. |
| **Dependencia** | N13-01, N13-08. |

### N13-07 — Tratamiento de `refinement`

| Campo | Contenido |
|---|---|
| **Decisión propuesta** | F2 ejecuta refinamientos solo si el mensaje es autocontenido; «algo más barato» o «con más RAM» sin datos se derivan a F3 o a aclaración. |
| **Recomendación** | Aprobar. |
| **Alternativa** | Intentar inferir el contexto anterior en F2. |
| **Consecuencia si se rechaza** | F2 puede inventar una categoría o un presupuesto. |
| **Fase afectada** | F2 y F3. |
| **Dependencia** | N13-01, N13-03. |

### N13-08 — Propiedad de los casos de aceptación

| Campo | Contenido |
|---|---|
| **Decisión propuesta** | Mantener AC-07…AC-14 en F3; asignar AC-06, AC-16, AC-22, AC-25 y AC-29 a F2; crear casos F2/F3 nuevos sin renumerar la matriz heredada. |
| **Recomendación** | Aprobar. |
| **Alternativa** | Reasignar AC-07…AC-14 a F2. |
| **Consecuencia si se rechaza** | Se duplican criterios y F2 se evalúa por comportamientos que no puede garantizar. |
| **Fase afectada** | F2, F3 y aceptación. |
| **Dependencia** | N13-01, N13-06. |

### N13-09 — Taxonomía «computadora» / desktop

| Campo | Contenido |
|---|---|
| **Decisión propuesta** | No añadir `desktop` a la taxonomía sin una decisión de producto. Mientras no exista, «computadora» se trata como ambiguo y se pregunta laptop/escritorio; si el usuario pide escritorio, se reconduce sin inventar surtido. |
| **Recomendación** | Decidir antes de aceptar el flujo 4. Si el catálogo no tiene desktop, mantener la reconducción. |
| **Alternativa** | Añadir `desktop` a `Category`, a `search_products` y al catálogo; requiere datos y contrato nuevos. |
| **Consecuencia si se rechaza** | «Quiero una computadora para diseño» no tiene un comportamiento aprobado. |
| **Fase afectada** | F2, F3 y catálogo. |
| **Dependencia** | Decisión de producto; no se resuelve en código por iniciativa del ejecutor. |

### N13-10 — Sin herramientas ni argumentos nuevos

| Campo | Contenido |
|---|---|
| **Decisión propuesta** | F2/F3 no añaden herramientas ni argumentos a `search_products` para `useCase`, peso, batería o color. Las preferencias no soportadas no se convierten en filtros. |
| **Recomendación** | Aprobar. |
| **Alternativa** | Añadir filtros de uso, peso o batería; requiere justificación, contrato y pruebas. |
| **Consecuencia si se rechaza** | Se puede prometer un filtrado que el catálogo no soporta. |
| **Fase afectada** | F2, F3 y herramientas. |
| **Dependencia** | N13-04; decisión de producto. |

### N13-11 — Contrato aditivo

| Campo | Contenido |
|---|---|
| **Decisión propuesta** | Mantener el contrato de F2 con `clarification` y sin `suggestedReplies`; F3 no añade campos de respuesta. |
| **Recomendación** | Aprobar. |
| **Alternativa** | Añadir `suggestedReplies` en F2/F3. |
| **Consecuencia si se rechaza** | Se amplía el contrato sin DA-03 y se mezcla F4 con F2/F3. |
| **Fase afectada** | F2, F3 y F4. |
| **Dependencia** | DA-03, N11-07. |

### N13-12 — Banderas y reversión

| Campo | Contenido |
|---|---|
| **Decisión propuesta** | Mantener `CHAT_GENERAL_QUESTIONS_ENABLED=false` para F2 (pendiente N11-06) y proponer `CHAT_CONTEXT_ENABLED=false` para F3. F3 no se activa si F2 está apagado. |
| **Recomendación** | Aprobar. |
| **Alternativa** | Una sola bandera para F2+F3. |
| **Consecuencia si se rechaza** | No se puede revertir F3 sin apagar F2, o viceversa. |
| **Fase afectada** | F2 y F3. |
| **Dependencia** | DA-10, N11-06. |

---

## 5. Conflictos documentales

| ID | Conflicto | Resolución propuesta |
|---|---|---|
| C-01 | El diseño enumera varias banderas (`CHAT_ROUTER_ENABLED`, `CHAT_GENERAL_QUESTIONS_ENABLED`); NATURAL-11 propone una sola. | Usar una bandera F2, sujeta a N11-06. |
| C-02 | El plan F1 preveía `clarification`; F1 solo implementó `conversational`. | F2 lo añade de forma aditiva; D-04 ya lo aprobó en dirección. |
| C-03 | AC-16 aparece en F2, pero F1 ya implementó el prefijo C.12. | Tratarlo como regresión F2, no como reimplementación. |
| C-04 | El plan F1 preveía `conversational-response.ts`; la implementación real usó `social-classifier.ts`. | F2 crea la ruta general en un archivo propio; no renombra F1. |
| C-05 | El router «recibe contexto», pero el contexto estructurado pertenece a F3. | F2 usa historial textual inmediato; F3 aporta `ConversationContext`. |
| C-06 | El diseño menciona 1001 caracteres; el límite real de entrada es 1000 y el de respuesta 4000. | Mantener ambos límites; AC-30 se refiere a la entrada. |
| C-07 | `isSafeExplanation` prohíbe cifras y términos técnicos; no sirve para explicaciones generales. | Validador conversacional distinto. |
| C-08 | NATURAL-11 no incluye `useCase`; el diseño NATURAL-01 sí. | `useCases` en el esquema interno (G-01). |
| C-09 | NATURAL-02 asigna AC-07…AC-14 a F3; NATURAL-11 incorpora F2-F06/F2-F07 a F2. | Mantener F3 para la continuidad; añadir casos F2 nuevos (N13-08). |
| C-10 | «Computadora» no equivale a `laptop`; la categoría `desktop` no existe en el contrato actual. | Aclarar y decidir N13-09; no inventar. |
| C-11 | Preferencias como peso o batería no tienen filtro en `search_products`. | No convertirlas en filtros; N13-10. |
| C-12 | F2 con aclaración sin estado no puede continuar de forma fiable. | Single-hop documentado; progresión completa en F3 (N13-06). |
| C-13 | `refinement` está en el enum, pero no tiene ruta definida en F2. | Solo autocontenido en F2; F3 para el resto (N13-07). |
| C-14 | Las cifras de pruebas históricas (133/54) son reportadas, no verificadas en esta orden. | Recapturar línea base antes de implementar. |
| C-15 | NATURAL-11 F2-F06/F2-F07 se solapan con AC-07/AC-14 de F3. | Reclasificar y dividir por turno. |

---

## 6. Riesgos de alcance y dependencias

| Riesgo | Prob. | Impacto | Mitigación |
|---|---|---|---|
| F2 absorbe F3 por presión de UX | Alta | Alto | N13-01/N13-06; revisión de código. |
| Se promete descubrimiento progresivo completo en F2 | Alta | Alto | Declarar F2+F3; aceptación separada. |
| Una actividad se convierte en especificación | Media | Alto | N13-04; pruebas S-15. |
| El sistema interroga demasiado | Media | Medio | N13-03/N13-05; categoría sola permite buscar. |
| El sistema busca a ciegas sin categoría | Media | Medio | Uso solo → aclaración. |
| «Computadora» se trata como laptop sin decidir | Alta | Medio | N13-09; flujo 4. |
| Se añaden filtros no soportados | Media | Alto | N13-10; pruebas de preferencias. |
| F3 duplica el router | Media | Medio | B-03; reutilización. |
| Contexto contaminado entre conversaciones | Baja | Alto | Aislamiento y TTL; F3-09/F3-10. |
| El contrato se amplía sin DA-03 | Baja | Medio | N13-11. |
| JSON mode no soportado | Alta | Medio | Capacidad opcional; E-09. |
| `max_tokens: 300` trunca | Media | Medio | Detección, reintento, fallback; E-10. |
| Latencia/coste por dos llamadas | Alta | Medio | Medición; solo general; N-01/N-02. |
| Casos de aceptación duplicados | Media | Medio | N13-08. |
| Se reabre F1 | Baja | Alto | F1 cerrada; solo regresión. |

---

## 7. Dependencias y puertas

| Decisión | Depende de | Puerta |
|---|---|---|
| N13-01 | DA-08, N13-06 | Diseño F2/F3 |
| N13-02 | N13-03 | Esquema F2 |
| N13-03 | N13-01, N13-05 | Comportamiento F2 |
| N13-04 | N13-02, N13-10 | Integridad F2 |
| N13-05 | DA-01, N13-09 | Aclaraciones F2/F3 |
| N13-06 | N13-01 | Alcance F2 |
| N13-07 | N13-01 | Refinamientos F2/F3 |
| N13-08 | N13-01, N13-06 | Aceptación |
| N13-09 | Decisión de producto | Flujo 4 |
| N13-10 | N13-04 | Herramientas |
| N13-11 | DA-03, N11-07 | Contrato |
| N13-12 | DA-10, N11-06 | Rollback |

**Ruta crítica propuesta:** N13-01 → N13-06 → N13-08 → DA-08 → F2 → F3. La decisión N13-09 puede bloquear el flujo 4, pero no toda la fase.

---

## 8. Lo que esta orden no ratifica

- No ratifica DA-01…DA-10.
- No ratifica N11-01…N11-10.
- No ratifica `temperature: 0`, `max_tokens: 300` ni JSON mode.
- No ratifica umbrales de confianza, máximo de intenciones ni tasas.
- No ratifica la bandera F2 ni la bandera F3.
- No ratifica `useCases`, la prioridad de aclaración ni los textos.
- No ratifica la taxonomía desktop.
- No autoriza herramientas nuevas ni argumentos nuevos.
- No autoriza implementar F2 ni F3.
- No declara F1 reabierta.
- No modifica F2.3, F2.3-R1 ni ADMIN-02.

---

## 9. Recomendación al Director

1. **Aprobar N13-01, N13-02, N13-03, N13-04, N13-06 y N13-08** como base del modelo de descubrimiento y de la separación F2/F3.
2. **Aprobar N13-05** en cuanto a prioridad; ratificar los textos en DA-01.
3. **Aprobar N13-07, N13-10, N13-11 y N13-12** para evitar inferencias peligrosas, filtros inexistentes y ampliaciones de contrato.
4. **Decidir N13-09 antes de aceptar el flujo 4**; no se debe asumir que «computadora» es una laptop.
5. Si el Director exige el descubrimiento progresivo completo dentro de F2, **ampliar formalmente el alcance** y reasignar AC-07…AC-14; en caso contrario, aceptar que F2 inicia y F3 continúa.
6. Mantener DA-08 pendiente: este diseño no autoriza implementación.

---

## 10. Dictamen

**DECISIONES PROPUESTAS — PENDIENTES DE RATIFICACIÓN DEL DIRECTOR.**

Ninguna recomendación de este documento es una autorización. El diseño es coherente, pero el alcance definitivo de F2 y F3 depende de las decisiones anteriores.
