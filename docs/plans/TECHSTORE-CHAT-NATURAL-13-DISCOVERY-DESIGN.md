# TECHSTORE-CHAT-NATURAL-13 — Diseño del descubrimiento conversacional

> **Orden:** TECHSTORE-CHAT-NATURAL-13 (análisis y diseño documental, read-only sobre código y configuración).
> **Estado:** diseño propuesto. **No autoriza implementación, pruebas ni cambios de alcance.**
> **Versión:** 1.0 — 10 de diciembre de 2026.
> **Director:** Alex Salvatierra. **Ejecutor:** Deep.
> **Base vinculante:** `TECHSTORE-CHAT-NATURAL-01-DESIGN.md` v1.2, `TECHSTORE-CHAT-NATURAL-02-DECISION-REGISTER.md` v1.1, `TECHSTORE-CHAT-NATURAL-02-IMPLEMENTATION-PLAN.md` v1.1, `TECHSTORE-CHAT-NATURAL-02-ACCEPTANCE-MATRIX.md` v1.1, los cuatro documentos `TECHSTORE-CHAT-NATURAL-11-*`, `docs/ARCHITECTURE.md` v1.7 y el acta `docs/F1-CHAT-NATURAL-CIERRE.md`.
> **Naturaleza:** este documento describe el modelo de descubrimiento y sus límites. No es evidencia de implementación ni de pruebas. Ninguna decisión del Director queda ratificada por él.

---

## 1. Resumen ejecutivo

El descubrimiento conversacional no puede resolverse con una sola clasificación. Requiere dos capacidades distintas:

1. **F2 — Comprensión y descubrimiento inicial:** interpretar el mensaje actual, reconocer la actividad o necesidad, extraer criterios explícitos, decidir si hay información suficiente, formular como máximo una aclaración y enrutar a la respuesta general o al catálogo real.
2. **F3 — Continuidad conversacional:** conservar el estado entre turnos, acumular respuestas, actualizar preferencias, recordar la pregunta pendiente, resolver referencias y refinamientos, y continuar el descubrimiento sin empezar de cero.

**Decisión técnica propuesta:** F2 es **sin estado estructurado**. Puede usar el historial textual existente para interpretar una respuesta inmediata a su propia aclaración (*un solo salto*), pero **no crea ni persiste `ConversationContext`**. F3 es la única fase que conserva y fusiona el estado de forma autoritativa.

Consecuencia directa: **F2 no completa por sí solo un descubrimiento progresivo de varios turnos**. F2 puede iniciar el descubrimiento y realizar una aclaración puntual; el recorrido progresivo completo pertenece a F3. Si el Director exige el recorrido completo dentro de F2, el alcance de F2 debe ampliarse y absorber parte de F3.

El diseño incorpora:

- `slots.useCases` como **array acotado** de actividades, no como un único `useCase`.
- Una separación explícita entre **preferencias declaradas**, **señales inferidas** y **especificaciones verificadas**.
- Reglas deterministas de suficiencia para decidir entre preguntar, buscar, detallar, comparar o responder una pregunta general.
- Prohibición de convertir automáticamente una actividad («gaming», «diseño», «programar») en una especificación técnica obligatoria.
- Prohibición de añadir herramientas o argumentos comerciales nuevos sin una decisión y justificación posteriores.
- Una matriz de aceptación que distingue F2, F3 y los casos que requieren decisión de alcance.

---

## 2. Resolución individual de G-01 a G-08

| ID | Problema identificado | Decisión propuesta | Fase responsable | Dependencia | Criterio verificable |
|---|---|---|---|---|---|
| **G-01** | `slots.useCase` no aparecía en el esquema de NATURAL-11, aunque la recomendación se define por uso. | Sustituir el campo singular por `slots.useCases: UseCase[]`, máximo 3, sin duplicados, con valores cerrados. | F2 define el esquema; F3 lo persiste. | N13-02 | El esquema rechaza un `useCase` libre, más de 3 valores o duplicados; acepta `["office","study"]`. |
| **G-02** | NATURAL-02 asigna AC-07…AC-14 a F3, pero NATURAL-11 incorporó F2-F06/F2-F07 a F2. | Mantener AC-07…AC-14 como aceptación de **continuidad F3**. Crear casos F2 nuevos para el **primer turno** y para consultas autocontenidas. No renumerar la matriz heredada. | F2 y F3 | N13-08 | Cada caso de la matriz NATURAL-13 declara fase y no duplica el mismo criterio en F2 y F3. |
| **G-03** | F2-F06/F2-F07 figuraban en la matriz, pero no en el plan de integración. | Añadir pruebas de integración F2 para recomendación autocontenida y aclaración inicial; añadir pruebas F3 para la continuación. | F2 y F3 | N13-08 | La matriz incluye casos de ambos turnos y el plan de pruebas los referencia. |
| **G-04** | No existía un modelo de descubrimiento; `clarification` era una respuesta puntual sin estado. | Adoptar el modelo de §4–§12: interpretación, slots, señales, suficiencia, acción y aclaración. La continuidad se resuelve en F3. | F2 diseño; F3 continuidad | N13-03, N13-06 | Los recorridos de `...-CONVERSATION-FLOWS.md` muestran decisiones y momento de consulta del catálogo. |
| **G-05** | Faltaban casos para «recomiéndame algo», «trabajar y estudiar», actividades sin equipo, respuesta progresiva y cambio de preferencias. | Añadir los casos D-01…D-20 de la matriz NATURAL-13. | F2 y F3 | N13-08 | Cada escenario A–F tiene al menos un caso con resultado esperado y fase. |
| **G-06** | No había texto canónico ni prioridad para la pregunta de aclaración. | Prioridad contextual: referencia ambigua → categoría → uso → presupuesto, con excepción «no sé qué necesito», donde se pregunta uso primero. Textos propuestos, no ratificados. | F2 genera; F3 conserva `pendingQuestion`. | DA-01, N13-05 | La matriz verifica una sola pregunta, campo correcto y ausencia de preguntas innecesarias. |
| **G-07** | `refinement` estaba en el enum, pero F2 no definía qué hacer con él. | F2 solo ejecuta refinamientos **autocontenidos**; un refinamiento que depende del turno anterior se deriva a F3 o a aclaración. | F2 y F3 | N13-07 | «Algo más barato» sin contexto no inventa categoría; con contexto F3 aplica `min - 1`. |
| **G-08** | F2-F06 usaba «según falten datos» sin criterio determinista. | Aplicar la tabla de suficiencia de §9; la categoría sola permite búsqueda amplia, el uso solo no. | F2 | N13-03 | Los casos D-13…D-20 producen siempre la misma acción para la misma entrada y estado. |

---

## 3. Principios del modelo

| ID | Principio |
|---|---|
| P-01 | DynamoDB sigue siendo la única fuente de verdad comercial. El descubrimiento no aporta productos, precios, stock ni IDs. |
| P-02 | El router interpreta; el backend decide la ruta y valida. |
| P-03 | Una actividad declarada **no** es una especificación técnica. «Gaming» no significa «RTX 4060»; «programar» no significa «16 GB de RAM». |
| P-04 | Solo los criterios explícitos o confirmados pueden actuar como filtros duros. Las inferencias son señales blandas. |
| P-05 | F2 no crea estado estructurado; F3 es la única fase que lo conserva. |
| P-06 | Como máximo una pregunta por turno. |
| P-07 | Una señal comercial inequívoca vence a cualquier clasificación social o general. |
| P-08 | La ruta general no recibe herramientas, repositorio ni datos del catálogo. |
| P-09 | No se añaden herramientas ni argumentos comerciales sin justificación y aprobación. |
| P-10 | La ausencia de datos se resuelve preguntando o con una plantilla segura; nunca inventando. |

---

## 4. Modelo conceptual

### 4.1 Términos

| Término | Definición | Ejemplo |
|---|---|---|
| **Necesidad** | Lo que el comprador quiere resolver, expresado en lenguaje natural. | «Necesito algo para trabajar y estudiar». |
| **Actividad** | Contexto de uso declarado. | Programar, diseñar, jugar, estudiar, oficina. |
| **`useCase`** | Etiqueta cerrada que representa una actividad o familia de uso. | `programming`, `design`, `gaming`. |
| **Preferencia declarada** | Cualidad subjetiva expresada por el usuario, no necesariamente filtrable. | «Ligera», «buena batería», «silenciosa». |
| **Criterio explícito** | Dato concreto y verificable expresado por el usuario. | «Hasta 700 USD», «16 GB de RAM», «laptop». |
| **Señal inferida** | Hipótesis del sistema a partir de la actividad, sin confirmación. | «Para diseño suele convenir una GPU dedicada». |
| **Especificación verificada** | Dato del catálogo real, leído mediante herramienta. | RAM, CPU, GPU, precio o stock de un producto. |

### 4.2 Provenance

Cada dato debe conservar su origen:

| Origen | ¿Puede ser filtro duro? | Uso permitido |
|---|---|---|
| `explicit` | Sí, si la herramienta lo soporta. | Categoría, presupuesto, CPU, RAM, pulgadas, stock. |
| `confirmed` | Sí, tras confirmación del usuario. | Un dato inferido que el usuario acepta explícitamente. |
| `inferred` | **No.** | Orientar preguntas, explicaciones o priorización blanda. |
| `catalog` | No es criterio del usuario; es dato verificado. | Tarjetas, fichas, comparaciones y explicaciones. |

**Regla:** una inferencia nunca se presenta como si el usuario la hubiera dicho.

---

## 5. Pipeline de descubrimiento

```text
1. Normalizar el mensaje
2. Clasificar intención (router)
3. Extraer criterios explícitos
4. Reconocer actividades y construir useCases
5. Derivar señales blandas (no specs obligatorias)
6. Evaluar suficiencia
7. Elegir acción:
   general | búsqueda | detalle | stock | comparación | aclaración | fuera de alcance | fallback
8. Enrutar:
   A. general sin herramientas
   B. aclaración sin herramientas ni modelo
   C. comercial con las cuatro herramientas existentes
9. Validar la respuesta
10. Responder
```

### 5.1 Entrada de F2

- Mensaje actual.
- Historial textual existente, como máximo los últimos dos intercambios, **solo para interpretar el mensaje actual y la aclaración inmediatamente anterior**.
- Criterios explícitos extraídos por las reglas existentes.
- Ningún `ConversationContext` estructurado.
- Ninguna herramienta comercial en el router.

### 5.2 Entrada de F3

- Todo lo anterior.
- `ConversationContext` autoritativo: restricciones, `useCases`, preferencias, pregunta pendiente, IDs conocidos y mostrados, última consulta y flujo activo.
- Reglas de fusión, sustitución y vigencia del diseño NATURAL-01 §7.

### 5.3 Salida interna

F2 produce una evaluación efímera, no expuesta al cliente:

```ts
type MissingField = 'category' | 'budget' | 'useCases' | 'productRef';

interface DiscoveryAssessment {
  intent: RouterIntent;
  confidence: number;
  category: Category | null;
  useCases: UseCase[];
  budget: { min: number | null; max: number | null; currency: 'USD' } | null;
  preferences: string[];
  productRefs: string[];
  requestedAttribute: string | null;
  explicitTechnical: CustomerConstraints; // extraído por las reglas existentes
  inferredHints: PreferenceHint[];        // nunca filtros duros
  missing: MissingField[];
  action: DiscoveryAction;
  clarification: ClarificationRequest | null;
  sufficiency: 'sufficient' | 'partial' | 'insufficient';
}
```

`DiscoveryAssessment` no se envía al frontend y no se persiste en F2. F3 puede persistir la parte que corresponda en `ConversationContext`.

---

## 6. G-01 — `slots.useCases`

### 6.1 Necesidad

La intención `product_recommendation` se define por el uso, pero el esquema de NATURAL-11 no incluía `useCase`. Sin ese dato, el sistema no puede distinguir «laptop para programar» de «laptop para gaming» ni representar necesidades múltiples.

### 6.2 Ubicación

Se incorpora en la salida interna del router:

```ts
type UseCase =
  | 'programming'
  | 'design'
  | 'office'
  | 'study'
  | 'gaming'
  | 'general';

interface RouterSlots {
  category: 'laptop' | 'monitor' | 'peripheral' | 'component' | null;
  useCases: UseCase[]; // 0..3, sin duplicados
  budget: { min: number | null; max: number | null; currency: 'USD' } | null;
  preferences: string[]; // 0..5, 1..40 caracteres
  productRefs: string[]; // 0..4, 1..80 caracteres
  requestedAttribute: string | null;
}
```

### 6.3 Validación

- Array, no cadena libre.
- Máximo 3 valores.
- Sin duplicados.
- Solo valores del enum.
- Orden = prioridad de mención; el primer valor es el uso principal.
- Vacío si no hay actividad identificable; no se usa `unknown` como valor.
- No se acepta `useCase` singular en el nuevo esquema.
- El esquema es estricto: campos desconocidos se rechazan.

### 6.4 Relación con los demás criterios

| Criterio | Tipo | ¿Filtro duro? | Relación con `useCases` |
|---|---|---|---|
| `category` | Explícito | Sí, para la búsqueda. | Puede inferirse de la actividad solo como hipótesis; si no está claro, se pregunta. |
| `budget` | Explícito | Sí. | No se deriva de la actividad. |
| `preferences` | Declarado | No, salvo que sea convertible a un filtro soportado y el usuario lo confirme. | Puede complementar el uso («ligera para estudiar»). |
| `explicitTechnical` | Explícito | Sí, si la herramienta lo soporta. | Nunca se deriva automáticamente del uso. |
| `requestedAttribute` | Explícito | No; es un atributo a explicar o comparar. | No sustituye a los filtros. |
| `productRefs` | Explícito | No; identifica productos. | Un producto concreto no se elige por uso. |

### 6.5 Ejemplos

| Mensaje | `useCases` | Comentario |
|---|---|---|
| «Necesito algo para trabajar y estudiar» | `["office","study"]` | Dos necesidades; no se convierte en dos búsquedas. |
| «La quiero para programar y jugar» | `["programming","gaming"]` | Unión de señales; no se inventa una GPU concreta. |
| «Es para la universidad» | `["study"]` | «Universidad» es una señal de estudio, no una especificación. |
| «Para diseño gráfico» | `["design"]` | No implica automáticamente una GPU dedicada. |
| «Para ver series y navegar» | `["general"]` | Uso general; no se fuerza gaming ni oficina. |
| «Quiero una laptop» | `[]` | Categoría explícita, uso desconocido. |

---

## 7. Interpretación de actividades

La actividad se interpreta como **contexto**, no como una orden de configuración.

| Actividad | `useCase` | Señales blandas que puede sugerir | Lo que **no** implica |
|---|---|---|---|
| Programación | `programming` | Memoria, almacenamiento rápido, teclado, estabilidad, portabilidad. | No implica 16 GB, una CPU concreta ni una marca. |
| Diseño gráfico, edición, 3D | `design` | GPU, memoria, pantalla, color, almacenamiento. | No implica una GPU dedicada ni un modelo concreto. |
| Oficina, productividad | `office` | Portabilidad, batería, teclado, pantalla. | No implica una gama o un precio. |
| Estudio, universidad | `study` | Portabilidad, batería, precio, durabilidad. | No implica «lo más barato» ni una categoría concreta. |
| Gaming | `gaming` | GPU, refrigeración, pantalla, rendimiento. | No implica una GPU, resolución o presupuesto concretos. |
| Uso general | `general` | Equilibrio entre precio, portabilidad y prestaciones. | No implica una categoría ni un producto. |

**Regla de ambigüedad:** «trabajar» es un término amplio. Se mapea a `office` solo como señal inicial. Si el usuario dice «trabajo de programación» o «trabajo de diseño», prevalece la actividad específica. Si no se sabe, no se inventa.

---

## 8. Conversión de necesidades en criterios

### 8.1 Secuencia

1. **Extraer lo explícito:** categoría, presupuesto, CPU, RAM, pulgadas, almacenamiento, referencias y atributo solicitado.
2. **Reconocer actividades:** construir `useCases` a partir de palabras y frases explícitas.
3. **Derivar señales blandas:** asociar cada `useCase` con `PreferenceHint` (memoria, gráficos, portabilidad, batería, pantalla, almacenamiento, precio).
4. **No convertir señales en filtros:** una señal inferida no se pasa a `search_products` como `ramGb`, `gpu` ni `maxPrice`.
5. **Construir los filtros duros:** solo con `explicitTechnical`, `category` y `budget` explícitos.
6. **Elegir acción:** buscar, preguntar, detallar, comparar, responder o reconducir.
7. **Explicar con datos reales:** si se menciona una característica de un producto, debe provenir de la herramienta.

### 8.2 `PreferenceHint`

```ts
type PreferenceHint =
  | 'memory'
  | 'storage'
  | 'graphics'
  | 'portability'
  | 'battery'
  | 'display'
  | 'performance'
  | 'price';
```

- Son etiquetas internas, no campos del contrato.
- No se exponen al cliente.
- No se usan para excluir productos.
- Pueden orientar una pregunta, una explicación o una comparación cualitativa.

### 8.3 Prohibiciones

- No traducir «gaming» a `gpu: "RTX"`.
- No traducir «programar» a `ramGb: 16`.
- No traducir «diseño» a `gpu` dedicada obligatoria.
- No traducir «estudiar» a `maxPrice` bajo.
- No inventar un presupuesto a partir de «económico».
- No afirmar que un producto cumple una actividad si el catálogo no lo respalda.

---

## 9. Suficiencia y decisión

### 9.1 Tabla de suficiencia

| Información disponible | Acción | ¿Consulta catálogo? | ¿Pregunta? |
|---|---|---|---|
| Referencia de producto + detalle, precio o stock | Detalle / stock / precio | Sí, herramienta correspondiente | No. |
| 2–4 referencias + comparación | Comparación | Sí, `compare_products` | No, si los IDs son válidos. |
| Categoría + presupuesto o criterio técnico | Búsqueda comercial | Sí, `search_products` | No. |
| Categoría sola | Búsqueda amplia | Sí, `search_products` | Opcional: una pregunta de uso o presupuesto después de mostrar resultados. |
| `useCases` sin categoría | Aclaración de categoría | No | Sí, una sola. |
| Presupuesto sin categoría | Aclaración de categoría | No | Sí, una sola. |
| «Algo», «algo bueno», «no sé» | Aclaración | No | Sí, una sola. |
| Categoría ambigua («computadora», «equipo») | Aclaración de categoría | No | Sí, una sola. |
| Varias categorías incompatibles | Aclaración de prioridad | No | Sí, una sola. |
| Restricciones contradictorias | Aclaración | No | Sí, una sola. |
| Refinamiento sin contexto | Aclaración | No | Sí, una sola. |
| Concepto tecnológico general | Respuesta general | No | No, salvo que falte un dato esencial. |
| Tema fuera de tecnología | Plantilla C.9 | No | No. |
| Inyección o intención de revelar prompt | Reconducción segura | No | No. |

### 9.2 Regla de decisión

```text
si hay intento de manipulación → respuesta segura
si hay pregunta general y no hay señal comercial → ruta general
si hay producto(s) identificable(s) → ruta comercial
si hay categoría → ruta comercial (búsqueda o refinamiento autocontenido)
si hay useCases pero no categoría → aclaración de categoría
si hay presupuesto pero no categoría → aclaración de categoría
si hay ambigüedad de categoría → aclaración
si hay conflicto → aclaración
si no hay nada → aclaración
```

**Precedencia:** una señal comercial inequívoca (ID, categoría, precio, RAM, CPU, «compara», «stock», «disponibilidad») impide que la consulta se resuelva como conversación general.

### 9.3 Categoría sola

Una categoría sola es suficiente para una **búsqueda amplia**. No se obliga al usuario a responder tres preguntas antes de ver productos. Después de mostrar resultados reales, se puede formular **una** pregunta pertinente:

- «¿La usarás para estudio, trabajo, programación, diseño o gaming?».
- «¿Tienes un presupuesto aproximado?».

La pregunta es opcional y no bloquea la búsqueda.

### 9.4 Uso solo

Un uso sin categoría no es suficiente para consultar el catálogo, porque «para estudiar» no dice si se busca laptop, monitor, periférico o componente. Se pregunta la categoría.

---

## 10. Necesidades múltiples

- `useCases` admite hasta 3 valores.
- Se conserva el orden de mención; el primero es el principal.
- Las señales blandas se **unen**, no se promedian ni se convierten en specs.
- Una misma categoría puede servir a varias necesidades.
- Si el usuario pide dos categorías incompatibles en el mismo turno, se pregunta cuál priorizar; no se ejecutan dos búsquedas comerciales en paralelo.
- Si hay dos presupuestos contradictorios en el mismo mensaje, se pide aclaración.
- Si el usuario dice «trabajar y estudiar», no se pregunta «¿trabajo o estudio?»: se acepta la combinación y se busca una categoría que pueda servir a ambas.
- No se afirma que un producto sea «perfecto para ambas»; se explica con datos reales y se reconoce la prioridad del usuario.

---

## 11. Evitar preguntas innecesarias

| Situación | ¿Preguntar? | Motivo |
|---|---|---|
| Producto identificado y acción clara | No | Ya hay datos suficientes. |
| Categoría + presupuesto | No | Se puede buscar. |
| Categoría + uso | No | Se puede buscar; el uso es señal blanda. |
| Categoría sola | Opcional, después de buscar | Evita interrogar antes de mostrar valor. |
| Uso + presupuesto sin categoría | Sí, categoría | Sin categoría no se puede acotar el catálogo. |
| «No sé qué necesito» | Sí, uso primero | El uso ayuda a elegir categoría; preguntar categoría primero puede bloquear. |
| Referencia ambigua | Sí, referencia | Es imprescindible para no elegir al azar. |
| Presupuesto no mencionado | No por defecto | No es obligatorio para buscar. |
| Preferencia cualitativa no filtrable | No se convierte en pregunta obligatoria | Se conserva como preferencia y se explica con datos si existen. |

**Máximo:** una pregunta por turno. Si se muestran resultados y se añade una pregunta, sigue siendo una sola.

---

## 12. Preferencias declaradas frente a especificaciones verificadas

| Tipo | Ejemplo | Tratamiento | ¿Filtro duro? |
|---|---|---|---|
| Preferencia cualitativa | «Ligera», «silenciosa», «buena batería» | Se conserva como preferencia; se usa para explicar si el catálogo tiene el dato. | No. |
| Preferencia cuantitativa no soportada por la herramienta | «Menos de 1,5 kg» | No se inventa un filtro; se explica la limitación o se pide otro criterio. | No, salvo que se apruebe una herramienta nueva. |
| Criterio técnico explícito | «16 GB de RAM», «hasta 700 USD» | Se pasa como filtro si la herramienta lo soporta. | Sí. |
| Señal inferida | «Para gaming, quizá necesites GPU dedicada» | Se usa como orientación; no excluye productos. | No. |
| Dato del catálogo | «Esta laptop tiene 16 GB y cuesta 699 USD» | Se lee de la herramienta y se muestra en la tarjeta. | No es criterio; es dato verificado. |

**Regla:** no se afirma que un producto cumple una preferencia si el dato no está en el catálogo o no se ha consultado. Si el catálogo no expone peso o batería, no se inventa.

**Limitación documentada:** `search_products` no acepta filtros de peso, batería ni calidad de pantalla. F2/F3 no añaden esos argumentos. Si el Director los requiere, será una decisión de alcance y una modificación de herramienta posterior.

---

## 13. Aclaraciones

### 13.1 Definición

`clarification` es una respuesta determinista, sin herramientas y sin modelo, que formula **una sola pregunta** para obtener un dato imprescindible o resolver una ambigüedad.

| Aspecto | Valor |
|---|---|
| `resultType` | `clarification` |
| `status` | `ok` |
| `products` | `[]` |
| `alternatives` | `[]` |
| Herramientas | Ninguna |
| Tokens | 0 |
| Preguntas | Una |

### 13.2 Prioridad contextual

| Situación | Campo a preguntar | Texto propuesto |
|---|---|---|
| Referencia ambigua | Referencia | C.8 |
| El usuario no sabe qué producto necesita | Uso | C.6 |
| Falta categoría y el uso no aclara el tipo | Categoría | C.5 |
| Categoría conocida, uso desconocido y se busca recomendar | Uso | C.6 |
| Categoría y uso conocidos, presupuesto ausente | No preguntar por defecto; opcional C.7 tras resultados | C.7 |
| Categoría ambigua («computadora», «equipo») | Tipo de equipo | Texto a ratificar (N13-05); no se asume laptop. |

Los textos C.5–C.8 son propuestas del Anexo C y **no están ratificados** (DA-01). La prioridad exacta también requiere aprobación (N13-05).

### 13.3 F2 y F3

- **F2:** puede emitir una aclaración y, si existe historial textual inmediato, interpretar una respuesta corta a esa misma pregunta (*single-hop*). No guarda `pendingQuestion`.
- **F3:** guarda `pendingQuestion`, asocia la respuesta, actualiza el contexto y continúa el descubrimiento.
- Sin F3, una respuesta como «laptop» después de una pregunta puede interpretarse por el historial textual, pero no hay garantía de acumulación estructurada.

---

## 14. Delimitación resumida F2 / F3

| Capacidad | F2 | F3 |
|---|---|---|
| Clasificar intención | Sí | Reutiliza F2; no duplica |
| Extraer slots explícitos | Sí | Reutiliza y fusiona |
| Reconocer actividades | Sí | Persiste `useCases` |
| Evaluar suficiencia | Sí | Reevalúa con estado acumulado |
| Aclaración puntual | Sí | Sí, con `pendingQuestion` |
| Usar historial textual inmediato | Sí, máximo 2 intercambios | Sí, como parte del contexto |
| `ConversationContext` | **No** | **Sí** |
| Acumular respuestas | **No** | **Sí** |
| Cambiar preferencias | No de forma fiable | **Sí** |
| Resolver «esa», «la otra» | **No** | **Sí** |
| Refinamiento «más barato» | Solo autocontenido | **Sí** |
| Comparar IDs mostrados | Solo IDs explícitos | **Sí** |
| Descubrimiento progresivo completo | **No** | **Sí** |

**Justificación:** mezclar estado y clasificación en F2 haría que F2 absorbiera F3, duplicara el contexto y elevara el riesgo de regresión. Mantener F2 sin estado permite probar el router, la ruta general, la aclaración inicial y el validador antes de introducir persistencia.

---

## 15. Seguridad, integridad y errores

| Riesgo | Control |
|---|---|
| El router inventa una categoría, uso o presupuesto | Zod estricto y extracción solo de lo explícito. |
| Una actividad se convierte en especificación | `inferredHints` nunca se pasa como filtro duro. |
| La ruta general afirma datos del catálogo | Sin herramientas, sin repositorio, validador conversacional. |
| El modelo revela el prompt | Prompt defensivo, validador, pruebas de inyección. |
| La aclaración se convierte en interrogatorio | Una pregunta por turno; no se pregunta lo ya sabido en F3. |
| El router falla | Un reintento correctivo y fallback determinista; no 502 por el router. |
| El proveedor falla en la generación general | 502/503/504 controlado o plantilla segura; nunca texto inventado. |
| Se añaden herramientas sin control | Prohibido en F2/F3 sin decisión y justificación. |
| Se relajan restricciones comerciales | T24 intacto; validación posterior por producto. |
| Se mezclan conversaciones | Contexto por `conversationId` solo en F3; pruebas de aislamiento. |

---

## 16. Revisión de arquitectura y contratos

| Elemento | Estado vigente / propuesto | Implicación para F2/F3 |
|---|---|---|
| **Router e intenciones** | 14 intenciones en el diseño; el router no accede al catálogo. | F2 lo implementa; F3 lo reutiliza y no crea un segundo clasificador. |
| **Slots** | El esquema de NATURAL-11 no incluye `useCase`; los criterios técnicos se extraen con reglas existentes. | Añadir `useCases` interno; no duplicar CPU/RAM/precio en el router. |
| **`clarification`** | Aprobado en dirección (D-04), no implementado. | F2 lo añade al contrato; F3 lo usa con `pendingQuestion`. |
| **`refinement`** | Presente en el enum, sin ruta definida. | F2 solo autocontenido; F3 para el refinamiento dependiente del contexto. |
| **Contrato backend/frontend** | 7 `resultType` actuales; el diseño prevé 8 con `clarification`; `suggestedReplies` opcional. | F2/F3 añaden solo `clarification`; `suggestedReplies` queda para F4/DA-03. |
| **Herramientas comerciales** | Cuatro herramientas de solo lectura, con contratos cerrados. | No se añaden herramientas ni argumentos; `useCases` no se pasa como filtro. |
| **Validación de respuestas** | `isSafeExplanation` es comercial y no sirve para explicaciones generales. | Validador conversacional distinto; T24 intacto. |
| **Reintento y fallback** | Un reintento correctivo y fallback determinista para el router; errores controlados en generación. | El router no propaga 502; la generación general devuelve 502/503/504 o plantilla segura. |
| **Separación general/comercial** | Ruta general sin herramientas; ruta comercial con T24. | F2 no hace una segunda llamada conversacional en la ruta comercial; F3 no cambia esa separación. |
| **Nuevas herramientas** | No autorizadas. | Cualquier filtro de peso, batería, uso o color requiere decisión y justificación posteriores. |

---

## 17. Trazabilidad con la orden

| Actividad de la orden | Sección |
|---|---|
| A. Revisar G-01…G-08 | §2, §18 |
| B. Delimitar F2/F3 | §14; documento `...-F2-F3-BOUNDARY.md` |
| C. Modelo de descubrimiento | §4–§12 |
| D. Resolver G-01 | §6 |
| E. Escenarios completos | `...-CONVERSATION-FLOWS.md` (13 flujos) |
| F. Arquitectura y contratos | §5, §13, §15, §16; `...-F2-F3-BOUNDARY.md` y `...-DECISIONS.md` |

---

## 18. Trazabilidad de G-01 a G-08 en la aceptación

| Gap | Caso(s) de aceptación previstos |
|---|---|
| G-01 | G-01, G-01b, F2-13; D-04, D-08, D-12. |
| G-02 | D-01…D-20 con fase declarada; F2-01…F2-16 frente a F3-01…F3-13. |
| G-03 | D-03, D-05, D-08 (primer turno F2); D-11, F3-02, F3-03 (continuación F3). |
| G-04 | D-01…D-20 y los flujos 1–13 de `...-CONVERSATION-FLOWS.md`. |
| G-05 | D-02, D-04, D-06, D-07, D-09, D-10, D-11, D-12, D-13 (escenarios A–F). |
| G-06 | D-02, D-06, D-07, D-09, D-19; F2-07, F2-08. |
| G-07 | D-14; F3-06; F2-15. |
| G-08 | D-16…D-20; F2-05, F2-06. |

---

## 19. Decisiones y bloqueos

Este documento **no ratifica** nada. Las decisiones nuevas se detallan en `TECHSTORE-CHAT-NATURAL-13-DECISIONS.md`:

- N13-01: separación F2/F3.
- N13-02: `slots.useCases`.
- N13-03: modelo de suficiencia.
- N13-04: actividades como señales, no specs.
- N13-05: prioridad y textos de aclaración.
- N13-06: límite *single-hop* de F2.
- N13-07: tratamiento de `refinement`.
- N13-08: propiedad de casos de aceptación.
- N13-09: taxonomía de «computadora»/desktop.
- N13-10: no añadir herramientas ni argumentos.
- N13-11: contrato aditivo.
- N13-12: bandera y rollback.

También siguen pendientes DA-01…DA-10 y N11-01…N11-10 en lo que no hayan sido ratificado.

---

## 20. Dictamen

**DISEÑO DE DESCUBRIMIENTO PROPUESTO — PENDIENTE DE REVISIÓN Y APROBACIÓN DEL DIRECTOR.**

El modelo es coherente con la arquitectura vigente y con la integridad comercial, pero **no está implementado ni probado**. El descubrimiento progresivo completo requiere F3. Cualquier afirmación en contrario sería una ampliación de alcance no autorizada.
