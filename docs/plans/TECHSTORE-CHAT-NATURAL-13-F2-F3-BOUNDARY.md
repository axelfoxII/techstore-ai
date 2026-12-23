# TECHSTORE-CHAT-NATURAL-13 — Delimitación F2 / F3

> **Orden:** TECHSTORE-CHAT-NATURAL-13 (análisis y diseño documental).
> **Estado:** propuesta de delimitación. **No autoriza implementación.**
> **Versión:** 1.0 — 10 de diciembre de 2026.
> **Director:** Alex Salvatierra. **Ejecutor:** Deep.
> **Documento vinculado:** `TECHSTORE-CHAT-NATURAL-13-DISCOVERY-DESIGN.md`.
> **Regla:** este documento no ratifica decisiones ni amplía el contrato.

---

## 1. Conclusión

La separación correcta no es «F2 entiende» y «F3 recuerda» como dos productos independientes, sino:

- **F2 define e implementa la interpretación sin estado:** clasificación, slots, actividades, suficiencia, aclaración inicial, ruta general y enrutamiento comercial autocontenido.
- **F3 implementa la continuidad:** almacena el estado, acumula respuestas, fusiona y sustituye criterios, resuelve referencias y refinamientos, y continúa el descubrimiento.

F2 puede usar el **historial textual existente** para interpretar una respuesta inmediata a su propia aclaración. Eso es un *single-hop* de lenguaje, no un contexto estructurado. F3 es la única fase que conserva estado autoritativo.

**Consecuencia:** el recorrido progresivo completo («recomiéndame algo» → categoría → uso → presupuesto → productos → comparación) es **F2 + F3**, no F2 solo. Si el Director quiere ese recorrido completo en F2, debe ampliar el alcance de F2 y aceptar que absorbe la continuidad de F3.

---

## 2. Definiciones operativas

| Término | Definición |
|---|---|
| **F2** | Fase de comprensión y descubrimiento inicial. Interpreta el turno, decide la acción y produce una respuesta general, una aclaración o una consulta comercial autocontenida. |
| **F3** | Fase de continuidad conversacional. Conserva el contexto entre turnos y permite que una respuesta incompleta se complete progresivamente. |
| **Estado estructurado** | `ConversationContext` con restricciones, `useCases`, preferencias, IDs, pregunta pendiente, flujo activo y última consulta. |
| **Historial textual** | Mensajes previos ya almacenados por `ConversationStore`; F2 puede leerlos como texto, sin convertirlos en estado comercial autoritativo. |
| **Single-hop** | Interpretación de una respuesta corta a la aclaración inmediatamente anterior, usando el historial textual. No persiste slots ni garantiza continuidad. |
| **Multi-turn** | Descubrimiento con acumulación, sustitución y vigencia de datos a lo largo de varios turnos. Pertenece a F3. |
| **Autocontenido** | El mensaje actual contiene todos los datos necesarios para actuar sin depender del turno anterior. |

---

## 3. Justificación técnica

| Razón | Efecto |
|---|---|
| **Riesgo y reversión** | F2 puede activarse con una bandera sin introducir estado persistente; F3 añade estado y puede revertirse a F2. |
| **Pruebas** | El router, la ruta general, la aclaración y el validador se prueban sin mezclar expiración, fusión y referencias. |
| **Contrato** | F2 solo añade `clarification`; F3 no necesita cambiar el contrato de respuesta. |
| **Integridad comercial** | F2 no acumula restricciones; T24 sigue siendo la última palabra. F3 fusiona restricciones con reglas explícitas. |
| **Coste** | F2 no mantiene contexto; F3 añade lectura/escritura en memoria y pruebas de aislamiento. |
| **Evitar duplicidad** | F3 reutiliza el clasificador y los esquemas de F2; no crea un segundo router. |
| **Expectativa del usuario** | F2 puede iniciar el descubrimiento; F3 lo completa. La documentación no debe prometer progresión completa en F2. |

---

## 4. Matriz de responsabilidades

| Capacidad / componente | F2 | F3 | Observación |
|---|---|---|---|
| Normalización del mensaje | Sí | Reutiliza | Sin duplicar. |
| Preclasificador social | Sí, F1 | Reutiliza | F1 cerrada. |
| Router de intención | Sí | Reutiliza | Una sola llamada de clasificación por turno. |
| Esquema `DiscoveryAssessment` | Sí | Reutiliza | Interno, no expuesto. |
| `slots.useCases` | Sí | Persiste y fusiona | G-01. |
| Extracción de criterios explícitos | Sí, reglas existentes | Fusiona con contexto | No se duplica la extracción. |
| Señales inferidas | Sí | Recalcula o conserva según vigencia | Nunca filtros duros. |
| Evaluación de suficiencia | Sí, sin estado | Sí, con estado | F3 puede considerar datos previos. |
| Aclaración puntual | Sí | Sí, con `pendingQuestion` | Una pregunta por turno. |
| `pendingQuestion` | **No** | **Sí** | Frontera principal. |
| Acumulación de respuestas | **No** | **Sí** | F3. |
| Sustitución de presupuesto/preferencias | **No fiable** | **Sí** | F3. |
| Referencias («esa», «la otra») | **No** | **Sí** | F3. |
| Refinamiento «más barato» | Solo autocontenido | **Sí** | F3. |
| Comparación de IDs mostrados | Solo IDs explícitos | **Sí** | F3. |
| Ruta general sin herramientas | Sí | Sin cambios | F3 no la modifica. |
| Ruta comercial T24 | Invoca | Invoca con contexto | Validaciones intactas. |
| Contrato `clarification` | Sí | Sin cambio adicional | Aditivo. |
| `suggestedReplies` | **No** | **No** | F4; DA-03 pendiente. |
| Métricas y *rate limit* | **No** | **No** | F5. |

---

## 5. Propiedad de los datos

| Dato | F2 | F3 | Fuente de verdad |
|---|---|---|---|
| Mensaje actual | Lee | Lee | Cliente. |
| Historial textual | Lee, máximo 2 intercambios | Lee y usa según contexto | `ConversationStore` existente. |
| `category` | Extrae | Persiste y sustituye | Mensaje/contexto. |
| `useCases` | Extrae | Persiste, acumula y sustituye | Mensaje/contexto. |
| `budget` | Extrae | Persiste, sustituye y valida rango | Mensaje/contexto. |
| `preferences` | Extrae | Persiste y actualiza | Mensaje/contexto. |
| `explicitTechnical` | Extrae | Fusiona con reglas de vigencia | Mensaje/contexto. |
| `inferredHints` | Deriva | Recalcula | No persistente como verdad. |
| `pendingQuestion` | **No** | **Sí** | F3. |
| `knownProductIds` | **No** | **Sí** | F3. |
| `lastShownIds` | **No** | **Sí** | F3. |
| `lastComparisonIds` | **No** | **Sí** | F3. |
| Datos de producto | No los aporta | No los aporta | DynamoDB vía herramientas. |
| Texto general | Genera y valida | Sin cambio | Modelo + validador. |

---

## 6. Ciclo de F2

```text
1. Recibir mensaje.
2. Aplicar F1 social si corresponde.
3. Si no es social:
   a. Leer como máximo los últimos dos intercambios textuales.
   b. Clasificar intención y extraer slots explícitos.
   c. Reconocer useCases.
   d. Derivar señales blandas.
   e. Evaluar suficiencia sin estado estructurado.
   f. Elegir acción.
4. Ejecutar:
   - general → respuesta sin herramientas + validador;
   - comercial → bucle T24 con criterios autocontenidos;
   - aclaración → plantilla de una pregunta;
   - fuera de alcance → C.9;
   - fallback → determinista.
5. Validar contrato y responder.
6. No guardar `ConversationContext`.
```

### 6.1 Single-hop

F2 puede interpretar una respuesta como «laptop» después de «¿qué tipo de equipo buscas?» si el historial textual inmediato está disponible. Solo puede resolver **el campo preguntado**. No puede:

- acumular un segundo campo de un turno anterior;
- resolver «esa» o «la otra»;
- aplicar «más barato» sobre una búsqueda previa;
- recordar un presupuesto de hace dos turnos;
- garantizar que la respuesta corta se asocie al campo correcto si el usuario cambia de tema.

### 6.2 Cuándo F2 debe abstenerse

F2 debe pedir aclaración o derivar a F3 cuando:

- el mensaje es un refinamiento sin contexto;
- la referencia es ambigua;
- el usuario cambia de tema y no hay datos suficientes;
- hay más de un campo faltante y el mensaje solo responde a uno;
- la interpretación depende de una restricción anterior no presente en el mensaje.

---

## 7. Ciclo de F3

```text
1. Recibir mensaje y `conversationId`.
2. Cargar `ConversationContext` (o crear vacío).
3. Aplicar F1 social.
4. Ejecutar el clasificador de F2 una sola vez.
5. Fusionar `DiscoveryAssessment` con el contexto:
   - valor explícito nuevo sustituye al anterior;
   - refinamiento ajusta solo la dimensión mencionada;
   - cambio de categoría limpia criterios incompatibles;
   - preferencias se actualizan;
   - `useCases` se sustituyen o se acumulan según la regla aprobada.
6. Evaluar suficiencia con el estado fusionado.
7. Decidir: buscar, detallar, comparar, aclarar, responder o reconducir.
8. Ejecutar la ruta correspondiente.
9. Guardar mensajes y contexto actualizado.
10. Responder.
```

### 7.1 Contexto propuesto

Se parte del `ConversationContext` de NATURAL-01 §6.3, con estos ajustes propuestos:

```ts
interface ConversationContext {
  conversationId: string;
  updatedAt: number;
  locale: 'es';
  currency: 'USD';
  lastIntent: Intent | null;
  activeFlow:
    | 'none'
    | 'product_search'
    | 'product_details'
    | 'stock_check'
    | 'product_comparison'
    | 'recommendation'
    | 'clarification';
  constraints: {
    category?: Category;
    cpu?: string;
    minPrice?: number;
    maxPrice?: number;
    ramGb?: number;
    minRamGb?: number;
    maxRamGb?: number;
    screenInches?: number;
    useCases: UseCase[];       // nuevo, máximo 3
    preferences: string[];     // máximo 5
  };
  lastQuery?: string;
  lastResultType?: ChatResultType;
  knownProductIds: string[];   // máximo 12
  lastShownIds: string[];      // máximo 8
  lastComparisonIds: string[]; // 0 o 2–4
  pendingQuestion?: {
    field: 'category' | 'budget' | 'useCases' | 'productRef';
    templateId: string;
    askedAtTurn: number;
  };
  turnCount: number;
}
```

Los límites 12/8/2–4/5 y la retención de 30 minutos/12 mensajes siguen sujetos a DA-03 y D-06. `useCases` máximo 3 es una propuesta N13-02.

---

## 8. Contrato de traspaso F2 → F3

F3 no vuelve a clasificar ni a extraer desde cero. Recibe:

```ts
interface DiscoveryHandoff {
  assessment: DiscoveryAssessment;
  usedTextHistory: boolean;
  immediateClarification: {
    field: MissingField;
    templateId: string;
  } | null;
}
```

Reglas:

1. El `assessment` es efímero; F3 decide qué persiste.
2. `usedTextHistory` indica si F2 usó el turno anterior; F3 no confía en él como estado.
3. `immediateClarification` solo es válido si el mensaje anterior del asistente fue una aclaración y el usuario respondió a ella.
4. Si el mensaje actual cambia de tema, F3 descarta la pregunta pendiente y no fuerza la respuesta.
5. F3 conserva la provenance: un dato inferido por F2 no se convierte en explícito al persistirse.
6. F3 puede reutilizar la aclaración de F2, pero debe registrarla como `pendingQuestion` si espera una respuesta.

---

## 9. Reglas normativas de frontera

| ID | Regla |
|---|---|
| B-01 | F2 **no** lee ni escribe `ConversationContext`. |
| B-02 | F2 puede leer el historial textual existente, máximo dos intercambios, solo para interpretar el turno actual o la aclaración inmediata. |
| B-03 | F3 **no** crea un segundo router; reutiliza el de F2. |
| B-04 | F2 **no** resuelve referencias, ordinales ni «la otra». |
| B-05 | F2 solo ejecuta refinamientos autocontenidos; los dependientes del historial son F3. |
| B-06 | F3 **no** altera las validaciones T24 ni las herramientas. |
| B-07 | La ruta general no usa estado para afirmar datos del catálogo. |
| B-08 | `clarification` es el mismo `resultType` en F2 y F3; cambia la gestión de la respuesta, no el contrato. |
| B-09 | `useCases` es interno; no se expone al frontend en F2/F3. |
| B-10 | Ninguna fase añade `suggestedReplies`; eso es F4 y DA-03. |
| B-11 | Un dato inferido nunca se convierte en filtro duro sin confirmación explícita. |
| B-12 | Si F3 está desactivado, F2 sigue funcionando sin estado; si F2 está desactivado, F3 no se activa. |

---

## 10. Capacidad resultante

| Escenario | F2 solo | F2 + F3 |
|---|---|---|
| «¿Qué es una GPU?» | Completo. | Completo. |
| «Busco una laptop de 700» | Completo (autocontenido). | Completo. |
| «¿Stock de lap-002?» | Completo (ID explícito). | Completo. |
| «Recomiéndame algo» | Pregunta categoría; puede buscar tras la respuesta si el historial inmediato lo permite. | Pregunta, recuerda y continúa. |
| «Trabajar y estudiar» | Detecta ambos usos; pregunta categoría; búsqueda tras respuesta, sin garantía de conservar ambos usos. | Acumula usos y categoría; busca con contexto. |
| «No sé qué necesito» | Puede preguntar uso y luego categoría, pero no garantiza recordar el uso. | Guía el descubrimiento por pasos. |
| «Algo más barato» sin contexto | Aclaración. | Refina con `min - 1`. |
| «Compara esos dos» | Solo si los IDs están en el mensaje. | Resuelve los IDs mostrados. |
| Cambio de presupuesto | Solo si el mensaje es autocontenido. | Sustituye y conserva el resto. |
| Cambio de preferencias | No fiable. | Actualiza y conserva. |
| Descubrimiento progresivo completo | **No.** | **Sí.** |

---

## 11. Propiedad de la aceptación

| Caso heredado | Fase propuesta | Motivo |
|---|---|---|
| AC-06 | F2 | Pregunta general. |
| AC-16 | F2 (regresión F1) | Prefijo C.12 ya implementado. |
| AC-22 | F2 | Inyección/revelación de prompt. |
| AC-25 | F2 | Saneamiento comercial. |
| AC-29 | F2 | Pregunta general con producto. |
| AC-07…AC-14 | **F3** | Requieren contexto o continuidad. |
| AC-17…AC-21 | **F3** | Referencias, comparación y contexto. |
| AC-23, AC-24 | **F3** | Dependen de referencia/contexto; los IDs explícitos pueden probarse en F2 como regresión comercial. |
| AC-26…AC-28 | **F3** | Respuesta incompleta, historial y expiración. |
| AC-30 | F3 (heredado) | Validación de entrada ya demostrada; no se reimplementa. |

**Caso F2-F06 de NATURAL-11:** «¿Me recomiendas una laptop para programar?» es autocontenido. Se acepta como caso D-08 (categoría y uso explícitos), sin reclamar la continuidad de AC-08.

**Caso F2-F07 de NATURAL-11:** «Quiero algo» produce una aclaración inicial en F2. La respuesta inmediata es D-03 (*single-hop* en F2 o F3); la progresión posterior es D-11 (F3).

---

## 12. Conflictos resueltos por esta delimitación

| ID | Conflicto | Resolución propuesta |
|---|---|---|
| C-05 | El router «recibe contexto», pero el contexto estructurado es F3. | F2 usa solo historial textual inmediato; F3 aporta contexto estructurado. |
| C-08 | NATURAL-11 no incluía `useCase`. | `useCases` en el esquema interno de F2; F3 lo persiste. |
| C-09 | NATURAL-02 asigna AC-07…AC-14 a F3; NATURAL-11 los mezcló con F2. | Se mantiene la propiedad de F3 y se añaden casos F2 nuevos. |
| C-12 | F2 con aclaración sin estado no puede continuar. | Single-hop documentado; progresión completa en F3. |
| C-13 | `refinement` en el enum sin ruta definida. | F2 solo autocontenido; F3 para el resto. |
| G-02 | Propiedad de casos ambigua. | Tabla §11. |
| G-07 | Refinamiento sin comportamiento. | B-05 y F3. |

---

## 13. Riesgos de la delimitación

| Riesgo | Prob. | Impacto | Mitigación |
|---|---|---|---|
| Prometer descubrimiento progresivo en F2 | Alta | Alto | Declarar single-hop; aceptación F3 para multi-turn. |
| F2 absorbe estado por presión de UX | Media | Alto | B-01 y revisión de código. |
| F3 duplica el router | Media | Medio | B-03; reutilización obligatoria. |
| El historial textual se usa como contexto comercial | Media | Alto | B-02; solo interpretación, no persistencia. |
| El usuario espera que F2 recuerde el uso | Alta | Medio | Mensajes claros y transición a F3. |
| F3 rompe F2 al activarse | Media | Alto | Bandera independiente; pruebas on/off. |
| Inferencias se convierten en filtros | Media | Alto | B-11; pruebas de specs no derivadas. |
| Casos de aceptación duplicados | Media | Medio | Tabla §11 y N13-08. |

---

## 14. Reversión

- **F2:** `CHAT_GENERAL_QUESTIONS_ENABLED=false` (nombre heredado, pendiente N11-06) desactiva router y ruta general; vuelve F1 + comercial.
- **F3:** `CHAT_CONTEXT_ENABLED=false` (nombre propuesto) desactiva contexto, referencias y refinamientos; vuelve F2.
- **Dependencia:** F3 no se activa si F2 está apagado.
- **Contrato:** `clarification` es aditivo; no requiere migración.
- **Estado:** sin persistencia durable; apagar F3 descarta el contexto en memoria.

---

## 15. Decisiones requeridas

| ID | Decisión | Recomendación |
|---|---|---|
| N13-01 | Aprobar esta delimitación F2/F3. | Aprobar. |
| N13-06 | Aceptar que F2 es single-hop y que el descubrimiento progresivo completo es F3. | Aceptar; si no, ampliar F2. |
| N13-08 | Aprobar la propiedad de casos de aceptación. | Aprobar. |
| N13-09 | Resolver la taxonomía «computadora»/desktop. | Decidir antes de aceptar el flujo 4. |
| N13-11 | Mantener el contrato aditivo sin `suggestedReplies` en F2/F3. | Aprobar. |

Ninguna queda ratificada por este documento.

---

## 16. Dictamen

**DELIMITACIÓN F2/F3 PROPUESTA — PENDIENTE DE APROBACIÓN DEL DIRECTOR.**

F2 puede iniciar el descubrimiento y resolver consultas autocontenidas. F3 es necesaria para la continuidad y para el descubrimiento progresivo completo. No se declara implementada ninguna de las dos fases.
