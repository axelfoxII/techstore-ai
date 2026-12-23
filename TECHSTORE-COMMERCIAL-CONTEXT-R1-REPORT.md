# TECHSTORE-COMMERCIAL-CONTEXT-R1 — Informe de auditoría READ-ONLY

**Proyecto:** `G:\misproyectos\techstore-ai`  
**Director:** Alex Salvatierra  
**Ejecutor:** Deep / DeepSeek mediante DeepSeek Harness  
**Fecha de auditoría:** 2026-12-15  
**Carácter:** READ-ONLY. No se modificó código, pruebas, datos ni documentación
durante la auditoría.

---

## 0. Vigencia del informe

Este documento es el **registro formal de la auditoría R1** sobre el estado del
código **anterior** a la orden `TECHSTORE-COMMERCIAL-CONTEXT-02`. El veredicto
`NO CONFORME` corresponde a ese estado auditado, no al árbol actual.

Con posterioridad a la auditoría, la orden `TECHSTORE-COMMERCIAL-CONTEXT-02`
implementó y verificó la corrección propuesta en la sección 8. Su informe
(`TECHSTORE-COMMERCIAL-CONTEXT-02-REPORT.md`) documenta el fix y las pruebas. Este
informe se conserva como evidencia de la causa raíz y de las brechas que
permitieron que el defecto llegara a producción.

---

## 1. Veredicto

**NO CONFORME** (estado auditado).

El backend conservaba los productos presentados en la memoria comercial, pero
**no los excluía** cuando el cliente pedía «otras» opciones o «sin repetir». La
búsqueda volvía a devolver los mismos productos. La exclusión solo se activaba
con un rechazo explícito, que es una intención distinta.

| Clasificación | Contenido |
|---|---|
| **VERIFICADO** | Flujo real de datos, punto de fallo, causa raíz y brechas de prueba (secciones 3–7). |
| **REPORTADO** | Corrección propuesta, sin aplicarla (sección 8). |
| **NO DETERMINABLE en R1** | Frecuencia real en conversaciones con el modelo vivo; la auditoría es estática y determinista. |
| **IMPLEMENTADO en R1** | Nada: la orden era READ-ONLY. |

---

## 2. Alcance y método

Se inspeccionaron, sin ejecutar modificaciones:

- `backend/src/services/chat.service.ts` — orquestación del turno y publicación.
- `backend/src/services/commercial-context.ts` — memoria comercial, rechazos y
  extracción de marcas.
- `backend/src/services/commercial-constraints.ts` — restricciones, alternativas
  e intenciones.
- `backend/src/services/conversation.store.ts` — TTL y aislamiento por
  `conversationId`.
- `backend/src/ai/tools.ts` — ejecución de `search_products`.
- `backend/src/repositories/product.repository.ts` — filtros y paginación.
- `backend/tests/commercial-context.test.ts` y pruebas de chat, herramientas y
  paginación.

Método: lectura estática del flujo, trazado de los datos desde el mensaje hasta
la respuesta y contraste con las pruebas existentes. No se usó el modelo vivo ni
se consultaron datos de producción.

---

## 3. Flujo real de datos en el estado auditado

```text
POST /chat { conversationId, message }
        │
        ▼
CommercialContextStore.get(conversationId)      // TTL 30 min, deep clone
  { constraints, availability, presentedProducts,
    rejectedProductIds, excludedBrands, pendingRejectionClarification }
        │
        ▼
extractMessageConstraints(message)  +  extractAvailability(message)
        │
        ├── detectRejection(message, presentedProducts)
        │       └── solo rechazos explícitos ("no me gusta esa", "esa no")
        │
        ├── applyRejection(context, productId)
        │       └── añade a rejectedProductIds  (persistente)
        │
        ├── extractBrandExclusions(message, presentedProducts)
        │       └── añade a excludedBrands
        │
        ▼
searchExcludedProductIds = rejectedProductIds        // ◄── PUNTO DE FALLO
        │
        ▼
CustomerConstraints { …restricciones, excludedProductIds }
        │
        ▼
ToolExecutor.search → enforceSearchArgs → repository.list({
  excludedProductIds, excludedBrands, limit, … })
        │
        ├── el repositorio descarta IDs/marcas antes de completar el límite
        └── postfiltrado defensivo en la herramienta
        │
        ▼
respuesta { products, alternatives }
        │
        ▼
addPresentedProducts(context, [...products, ...alternatives])
contextStore.save(conversationId, context)
```

La memoria sí guardaba los IDs completos de lo presentado y el aislamiento por
`conversationId` era correcto (`conversation.store.ts:5-8,64-100`). El fallo no
estaba en el almacenamiento, sino en el **consumo** de `presentedProducts`.

---

## 4. Punto exacto de fallo

En el turno siguiente, la lista de exclusiones enviada a la búsqueda se construía
**únicamente** con `rejectedProductIds`:

```ts
const rejectedProductIds = [...context.rejectedProductIds];
const excludedBrands = [...context.excludedBrands];
// ...
excludedProductIds: rejectedProductIds
```

`presentedProducts` no participaba. Por tanto:

- «Muéstrame otras laptops» → `detectRejection` devolvía `none` (no es un
  rechazo) → `excludedProductIds = []` → la búsqueda devolvía el mismo top-N.
- «Sin repetir las anteriores» → mismo resultado; además, la extracción de
  marcas podía interpretar «repetir» como marca y añadir
  `excludedBrands: ['repetir']`, un falso positivo sin efecto útil.
- La ruta de alternativas reconocía «otras», pero solo se ejecutaba cuando
  `products.length === 0`; con coincidencias disponibles, nunca se activaba.

El ejecutor de búsqueda **sí** habría respetado las exclusiones
(`tools.ts:278-292` en el árbol actual; mismo contrato en el estado auditado) y el
repositorio ya sabía filtrarlas durante la paginación. El defecto era que **no se
le suministraba ningún ID presentado**.

---

## 5. Causa raíz

**Conflación semántica entre «rechazo» y «quiero productos diferentes».**

El diseño trataba `rejectedProductIds` como el único mecanismo de exclusión
persistente y no modelaba la intención de continuar la exploración sin repetir.
Como consecuencia:

1. No existía un detector determinista de «otras / sin repetir / productos
   distintos».
2. `presentedProducts` se guardaba como historial, pero no se traducía a
   exclusiones del turno.
3. `hasAlternativeIntent` mezclaba dos conceptos: aceptar alternativas que no
   cumplen todo y pedir productos nuevos. Al exigir cero coincidencias, no podía
   resolver el caso normal con coincidencias.
4. La extracción de marcas no distinguía verbos genéricos de nombres de marca.

El fallo era de **orquestación y contrato de intención**, no de persistencia ni de
búsqueda.

---

## 6. Evidencia registrada durante la auditoría

| Evidencia | Observación |
|---|---|
| `context.presentedProducts` se actualizaba al final del turno y se persistía con `conversationId`. | Los datos necesarios existían. |
| La unión de exclusiones se construía solo desde `rejectedProductIds`. | `presentedProducts` nunca entraba en la búsqueda. |
| `detectRejection` exigía intención de rechazo y referencia a un producto presentado; «otras» no cumple ninguna de las dos. | No había rechazo que activara la exclusión. |
| `extractBrandExclusions` podía devolver `repetir` como marca. | Falso positivo secundario, síntoma de la misma ambigüedad. |
| El fallback de alternativas estaba condicionado a cero coincidencias. | No cubría el caso «hay resultados, pero quiero otros». |
| `ToolExecutor.search` aplicaba `excludedProductIds` y `excludedBrands` al repositorio. | El mecanismo de exclusión era correcto; faltaba alimentarlo. |
| Las pruebas cubrían rechazo explícito, aislamiento por conversación y alternativas, pero no la continuidad «otras / sin repetir» con coincidencias. | La brecha explica que el defecto no se detectara. |

Las líneas concretas del estado auditado quedaron desplazadas por la corrección
posterior; por eso este informe cita símbolos y contratos, y remite a
`TECHSTORE-COMMERCIAL-CONTEXT-02-REPORT.md` para la numeración actual.

---

## 7. Brechas de prueba

1. **Continuidad de exploración:** no había un caso «primera búsqueda con
   resultados → segunda petición con “otras/sin repetir” → intersección vacía».
2. **Vocabulario:** no se cubrían variantes («otras laptops», «productos
   distintos», «que no se repitan», «las anteriores»).
3. **Falso positivo de marca:** no se probaba que «sin repetir» no genere una
   marca excluida, frente a «sin Lenovo» que sí debe generarla.
4. **Paginación con exclusiones:** no se verificaba que el límite se completara
   leyendo páginas adicionales cuando la primera solo contenía excluidos.
5. **Aislamiento:** no se probaba que una conversación B no herede los
   presentados de A al pedir «otras».
6. **Rutas explícitas:** no se probaba que una llamada de detalle, stock o
   comparación no reintroduzca un producto excluido en el turno.
7. **UUID:** no se probaba la exclusión exacta de IDs UUID con el mismo prefijo.
8. **Persistencia del rechazo:** no se distinguía que la exclusión de presentados
   es por turno y el rechazo explícito es persistente.

---

## 8. Corrección propuesta (solo propuesta en R1)

Sin aplicar cambios, la corrección mínima y determinista era:

1. **Detectar la intención** de productos diferentes en el mensaje actual
   («otras/otros», «distintos/diferentes», «sin repetir», «que no sean los
   mismos», «las anteriores»), sobre texto normalizado sin acentos.
2. **Traducir `presentedProducts` a IDs** solo cuando esa intención esté
   presente; no persistirlos como rechazo.
3. **Unir sin duplicados** con `rejectedProductIds` y enviar la unión como
   `excludedProductIds` a las restricciones efectivas y a la búsqueda.
4. **Aplicar la exclusión en todas las rutas de publicación**: búsqueda,
   postfiltrado, fallback de alternativas y barrera final para detalle, stock y
   comparación.
5. **Separar `hasAlternativeIntent`** de la intención de productos nuevos: solo
   las expresiones explícitas de alternativas pueden relajar criterios no
   obligatorios.
6. **Corregir el falso positivo de marca** con una lista de términos no-marca
   («repetir», «mostrar», «opciones», etc.), conservando marcas reales.
7. **Añadir pruebas** de los ocho bloques de la sección 7 y verificar que no se
   relajan categoría, presupuesto, disponibilidad, RAM, procesador, pantalla,
   curvatura ni marcas excluidas.

La propuesta no requería cambiar el esquema de producto, los IDs, la persistencia
del catálogo ni el contrato público.

---

## 9. Estado posterior

La propuesta fue implementada en `TECHSTORE-COMMERCIAL-CONTEXT-02`:

- `commercial-constraints.ts` incorpora `hasDifferentProductsIntent` y separa
  `hasAlternativeIntent`.
- `chat.service.ts` convierte los presentados en exclusiones del turno, las une a
  los rechazos y las aplica en búsqueda, alternativas y barrera final.
- `commercial-context.ts` corrige el falso positivo de marca.
- `tools.ts` y `product.repository.ts` reciben y aplican las exclusiones durante
  la paginación.
- `commercial-context.test.ts` y `product.pagination.test.ts` cubren P1–P9 y R5.

El detalle, los comandos y los resultados están en
`TECHSTORE-COMMERCIAL-CONTEXT-02-REPORT.md`.

---

## 10. Limitaciones de esta auditoría

- Es estática: no se ejecutó una conversación real contra DeepSeek ni se midió la
  frecuencia del fallo con el modelo vivo.
- No se consultaron datos de producción ni se modificó el catálogo.
- No se auditó el frontend, porque el defecto era de orquestación del backend.
- El veredicto describe el estado anterior a 02; no debe interpretarse como un
  fallo del árbol actual.

---

**Fin del informe. Auditoría READ-ONLY: no se modificó código, pruebas, datos ni
documentación.**
