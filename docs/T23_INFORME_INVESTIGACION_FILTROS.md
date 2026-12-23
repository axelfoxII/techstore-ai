# T23 — Informe de investigación del filtrado de productos

**Proyecto:** TechStore AI  
**Director:** Alex Salvatierra  
**Ejecutor:** Deep  
**Consultor:** ChatGPT  
**Ruta:** `G:\misproyectos\techstore-ai`  
**Fecha:** 2026-12-05  
**Tipo:** Auditoría técnica y funcional de solo lectura  
**Estado:** T23 ejecutada; sin correcciones aplicadas

---

## 1. Resumen ejecutivo

### 1.1 Respuesta directa

Los productos aparecen como coincidencias porque el backend **publica la unión de todos los productos devueltos por todas las rondas de Tool Calling**, sin comprobar que esos productos cumplan las restricciones obligatorias de la solicitud original. Cuando la búsqueda estricta devuelve cero resultados, DeepSeek relaja u omite filtros en la ronda siguiente; el backend acepta esos resultados relajados, los acumula y construye el mensaje **“Encontré N productos que cumplen los criterios”**.

DynamoDB y el repositorio **sí filtran correctamente** cuando reciben los filtros completos. El defecto no está en el motor de base de datos ni en la validación de tipos de los argumentos: está en la **orquestación entre el modelo, las herramientas y la respuesta final**.

### 1.2 Causa raíz demostrada

| Elemento | Clasificación |
|---|---|
| Acumulación de productos de todas las rondas sin validar restricciones | **DEMOSTRADO** |
| DeepSeek relaja u omite restricciones tras obtener 0 resultados | **DEMOSTRADO** (Caso A en vivo) |
| `ramGb` se aplica como igualdad exacta, no como mínimo | **DEMOSTRADO** |
| `inStockOnly` puede ser desactivado por el modelo y el backend lo acepta | **DEMOSTRADO** |
| Los filtros de DynamoDB (precio, stock, texto, specs) son correctos con argumentos completos | **DEMOSTRADO** |
| Secuencia exacta de argumentos de DeepSeek en los Casos B y C de esta sesión | **NO DETERMINABLE** (bloqueo 402) |
| Resultados observados por el Director en sus pruebas originales | **REPORTADO** |

### 1.3 Hallazgos

| Severidad | Cantidad | IDs |
|---|---:|---|
| **CRÍTICA** | 1 | F-01 |
| **ALTA** | 2 | F-02, F-03 |
| **MEDIA** | 4 | F-04, F-05, F-06, F-07 |
| **BAJA** | 6 | F-08, F-09, F-10, F-11, F-12, F-13 |
| **Bloqueo externo** | 1 | B-01 |

### 1.4 Bloqueo externo detectado

Durante T23, DeepSeek pasó a responder **HTTP 402 `Insufficient Balance`**. El backend lo traduce a **HTTP 502 `UPSTREAM_ERROR`**. Esto impide reproducir en vivo los Casos B y C y también impide que el Director use el chatbot en este momento. No es un defecto del código ni del catálogo; es una condición de la cuenta del proveedor. **No se intentó corregir, recargar ni modificar nada.**

### 1.5 Estado de los servicios

Los servicios de T22 siguen activos y no fueron detenidos ni reiniciados:

| Servicio | Estado |
|---|---|
| Backend `http://localhost:3000` | Activo; `/api/health` y `/api/health/ready` responden 200 |
| Frontend `http://localhost:4200` | Activo; Angular sirve la aplicación |
| DynamoDB Local `http://127.0.0.1:9397` | Activo; tabla y GSI `ACTIVE`, 24 filas |
| Chat con DeepSeek | **Bloqueado por 402 del proveedor**; `/api/chat` devuelve 502 |

> Nota operativa: la interfaz sigue cargando, pero cualquier consulta al chatbot fallará con un error genérico mientras la cuenta de DeepSeek no tenga saldo. La verificación funcional del filtrado se realizó con pruebas deterministas y consultas de solo lectura, que no dependen de DeepSeek.

---

## 2. Alcance, método y clasificación

### 2.1 Alcance autorizado

- Inspección estática de backend, frontend, esquemas, pruebas y scripts.
- Ejecución de pruebas existentes sin escritura persistente.
- Consultas de solo lectura a DynamoDB Local (`Get`, `Query`, `Scan`, `BatchGet`).
- Reproducción controlada de los tres casos.
- Comparación entre restricciones solicitadas, argumentos de herramienta y productos devueltos.
- Creación de este informe.

### 2.2 Restricciones respetadas

- No se modificó código fuente.
- No se corrigió ningún defecto.
- No se instalaron ni actualizaron dependencias.
- No se modificó `.env` ni se revelaron secretos.
- No se modificaron documentos protegidos.
- No se detuvieron ni reiniciaron los servicios de T22.
- No se modificaron contenedores, volúmenes ni datos de DynamoDB.
- No se ejecutaron semillas ni migraciones.
- No se modificaron respaldos.
- No se hicieron commits ni despliegues.
- No se amplió el alcance.

Los scripts auxiliares de T23 se ejecutaron desde `%TEMP%`, fuera del repositorio, y se eliminaron al terminar. No escribieron en DynamoDB ni en el sistema de archivos del proyecto.

### 2.3 Clasificación de afirmaciones

| Clasificación | Significado |
|---|---|
| **DEMOSTRADO** | Verificado con código, consulta de solo lectura o reproducción controlada en esta sesión |
| **REPORTADO** | Observado por el Director en pruebas anteriores; no se pudo repetir en vivo por el bloqueo 402 |
| **NO DETERMINABLE** | Requiere una ejecución que no pudo realizarse o depende de información no disponible |

### 2.4 Método de reproducción determinista

Para separar el comportamiento del modelo del comportamiento del backend se usó un `LlmClient` con respuestas programadas (sin llamar a DeepSeek) y el **repositorio real de DynamoDB Local**. Así se replica exactamente la secuencia de Tool Calling observada o reportada, manteniendo datos reales y sin escribir nada.

Estas pruebas demuestran que, **incluso con argumentos válidos y productos reales**, el backend publica productos que no cumplen la solicitud cuando una ronda posterior relaja el filtro. No son una simulación del catálogo: leen los 24 productos reales.

---

## 3. Evidencia de los casos reproducidos

### 3.1 Catálogo real de laptops (solo lectura)

| ID | Nombre | Precio USD | RAM | Stock | CPU |
|---|---|---:|---:|---:|---|
| lap-008 | TechBook Go 12 | 399 | 8 GB | **0** | Ryzen 3 7320U |
| lap-006 | EcoBook 13 | 549 | 8 GB | 15 | Core i3-1215U |
| lap-001 | TechBook Air 14 | 649 | 8 GB | 12 | Ryzen 5 7530U |
| lap-004 | Vertex 14 Intel | 749 | 16 GB | 10 | Core i5-13420H |
| lap-002 | TechBook Pro 14 | 899 | 16 GB | 8 | Ryzen 7 7735U |
| lap-005 | Vertex 15 Pro | 999 | 16 GB | 6 | Core i7-13620H |
| lap-007 | Creator 16 OLED | 1199 | 32 GB | 3 | Core i7-13700H |
| lap-003 | TechBook Studio 16 | 1299 | 32 GB | 4 | Ryzen 9 7940HS |

No existe ninguna laptop con **16 GB o más y precio máximo de 700 USD**. No existe ninguna laptop con **Ryzen 9, 64 GB y precio máximo de 300 USD**.

### 3.2 Caso A — Laptop, máximo 700 USD, mínimo 16 GB

**Solicitud reproducida:** “Busco una laptop por máximo 700 dólares con al menos 16 GB de RAM.”

#### A.1 Consulta estricta en el repositorio real

| Filtros enviados | Resultado |
|---|---|
| `category=laptop`, `maxPrice=700`, `ramGb=16`, `inStockOnly=true` | **0 productos** |

La consulta estricta es correcta: no hay ninguna coincidencia real.

#### A.2 Ejecución en vivo con DeepSeek (capturada antes del 402)

| Ronda | Argumentos reales enviados por DeepSeek | Resultado de la herramienta |
|---|---|---|
| 1 | `{"category":"laptop","ramGb":16,"maxPrice":700,"inStockOnly":true,"limit":10}` | **0 productos** |
| 2 | `{"category":"laptop","limit":10,"maxPrice":700,"inStockOnly":false,"ramGb":16}` | **0 productos** |
| 3 | Búsqueda relajada: se omite `ramGb` (y se mantiene el resto) | **Productos de 8 GB** |

La respuesta final se publicó con `status=ok`, **3 productos de 8 GB** y el mensaje generado por el backend. La lista exacta se reprodujo de forma determinista en D2: `lap-008` (stock 0), `lap-006` y `lap-001`.

**Clasificación:** DEMOSTRADO (argumentos de las rondas 1 y 2 capturados en vivo; composición final reproducida de forma determinista con datos reales).

#### A.3 Reproducción determinista

| Escenario | Secuencia | Resultado publicado |
|---|---|---|
| D1 | Búsqueda estricta 16 GB/700 → 0; búsqueda sin `ramGb` → 2; respuesta cualitativa | `lap-006`, `lap-001`; `status=ok`; mensaje “Encontré 2 productos que cumplen los criterios” |
| D2 | Búsqueda estricta → 0; búsqueda con `inStockOnly=false` → 3 | `lap-008` (stock 0), `lap-006`, `lap-001`; `status=ok` |
| D4 | Una sola búsqueda sin `ramGb` (relajada desde el inicio) | `lap-006`, `lap-001`; `status=ok`; mensaje “cumplen los criterios” |

D1 es la prueba decisiva: la primera consulta demuestra que **no hay coincidencias**; la segunda, relajada, introduce productos de 8 GB; el backend los publica como si cumplieran.

### 3.3 Caso B — Ryzen 9, 64 GB, máximo 300 USD

**Solicitud reproducida:** “Busco una laptop con procesador Ryzen 9, 64 GB de RAM y presupuesto máximo de 300 dólares.”

#### B.1 Consulta estricta en el repositorio real

| Filtros enviados | Resultado |
|---|---|
| `category=laptop`, `cpu=Ryzen 9`, `ramGb=64`, `maxPrice=300`, `inStockOnly=true` | **0 productos** |

#### B.2 Consulta relajada equivalente

| Filtros enviados | Resultado |
|---|---|
| `category=laptop`, `cpu=Ryzen 9`, `inStockOnly=true` | **`lap-003`** — TechBook Studio 16, 32 GB, 1299 USD |

Ese es exactamente el producto reportado por el Director: **Ryzen 9, 32 GB, 1299 USD**, que incumple RAM (64 GB) y presupuesto (300 USD).

#### B.3 Reproducción determinista

| Escenario | Secuencia | Resultado publicado |
|---|---|---|
| D3 | Búsqueda estricta Ryzen 9/64 GB/300 → 0; búsqueda solo con CPU `Ryzen 9` → `lap-003`; respuesta cualitativa | `lap-003`; `status=ok`; mensaje “El modelo encaja por su procesador” |

**Clasificación:** REPORTADO (resultado observado por el Director) + DEMOSTRADO (el mecanismo y el resultado relajado se reproducen con datos reales). La secuencia exacta de argumentos que envió DeepSeek en la prueba original del Director no está disponible y no pudo repetirse por el 402: **NO DETERMINABLE** en vivo.

### 3.4 Caso C — Laptop, mínimo 16 GB, sin límite de precio

**Solicitud reproducida:** “Busco una laptop con al menos 16 GB de RAM, sin límite de precio.”

#### C.1 Comportamiento del repositorio

| Filtros enviados | Resultado | ¿Cumple “al menos 16 GB”? |
|---|---|---|
| `category=laptop`, `ramGb=16` | `lap-004`, `lap-002`, `lap-005` (3 laptops de 16 GB) | Sí, pero **omite las de 32 GB** |
| `category=laptop`, `ramGb=32` | `lap-007`, `lap-003` (2 laptops de 32 GB) | Solo devuelve las de 32 GB |
| `category=laptop` (sin `ramGb`) | Las 8 laptops, incluidas 3 de 8 GB | **No** |

El catálogo tiene **5 laptops con 16 GB o más**: `lap-004`, `lap-002`, `lap-005`, `lap-007`, `lap-003`. El filtro `ramGb` es de **igualdad exacta**, por lo que no puede expresar “16 GB o más”: si DeepSeek envía `ramGb=16`, el resultado es parcial (3 de 5); si omite el filtro para no perder las de 32 GB, aparecen las de 8 GB.

#### C.2 Clasificación

- Igualdad exacta de `ramGb`: **DEMOSTRADO**.
- Resultado concreto que produciría DeepSeek en vivo: **NO DETERMINABLE** por el bloqueo 402.
- Consecuencia funcional (falso negativo si se usa 16 exacto; falso positivo si se omite): **DEMOSTRADO** con las consultas anteriores.

### 3.5 Semántica del mensaje con las otras herramientas

| Escenario | Solicitud | Herramienta | Resultado publicado | Mensaje |
|---|---|---|---|---|
| D5 | “¿Hay stock del per-006?” | `check_product_stock` | `per-006`, **stock 0**, `status=ok` | “Encontré 1 producto que cumple los criterios: SoundMax H7 Wireless…” |
| D6 | “Dame el detalle del lap-003” | `get_product_details` | `lap-003` (1299 USD), `status=ok` | “Encontré 1 producto que cumple los criterios…” + explicación |
| D7 | “Busca laptop de máximo 700” | `search_products` laptop + `search_products` monitor | 2 laptops **y 5 monitores**, `status=ok` | “Encontré 7 productos que cumplen los criterios…” |

D5 demuestra que un producto **agotado** se presenta como “cumple los criterios”. D7 demuestra que la unión mezcla categorías distintas bajo la misma afirmación de cumplimiento.

---

## 4. Argumentos reales de Tool Calling

### 4.1 Evidencia en vivo disponible

La única captura en vivo completa de T23 corresponde al Caso A, antes de que el proveedor agotara el saldo:

```json
Ronda 1:
{
  "name": "search_products",
  "arguments": "{\"category\": \"laptop\", \"ramGb\": 16, \"maxPrice\": 700, \"inStockOnly\": true, \"limit\": 10}"
}
Resultado: 0 productos.

Ronda 2:
{
  "name": "search_products",
  "arguments": "{\"category\": \"laptop\", \"limit\": 10, \"maxPrice\": 700, \"inStockOnly\": false, \"ramGb\": 16}"
}
Resultado: 0 productos.

Ronda 3:
Búsqueda relajada (sin ramGb), que devuelve laptops de 8 GB.
```

La ronda 2 es especialmente relevante: DeepSeek **desactiva `inStockOnly`** por iniciativa propia. La ronda 3 **elimina `ramGb`**. Ninguna de esas relajaciones fue solicitada por el usuario ni autorizada por el backend.

### 4.2 Casos B y C

No fue posible capturar los argumentos reales de DeepSeek para B y C en esta sesión: tras las primeras llamadas, el proveedor respondió:

```text
HTTP 402
{"error":{"message":"Insufficient Balance (request_id: c161dfa4-9451-4c59-a548-52d4bfcf3bdd)","type":"insufficient_balance_error","param":null,"code":"insufficient_balance_error"}}
```

El backend devolvió:

```json
{"status":"error","code":"UPSTREAM_ERROR","message":"El servicio de IA devolvió una respuesta no válida."}
```

Por tanto:

- Los argumentos exactos de B y C: **NO DETERMINABLE** en esta sesión.
- El patrón de relajación (estricta → 0 → relajada → publicar): **DEMOSTRADO** con el Caso A y con D1–D7.
- La coincidencia entre el resultado reportado por el Director (`lap-003`) y la consulta relajada “solo CPU”: **DEMOSTRADO**.

### 4.3 Determinismo del modelo

El cliente fija `temperature: 0.2` (`backend/src/ai/deepseek.ts`). No es temperatura 0, por lo que distintas ejecuciones pueden producir secuencias de argumentos diferentes. Esto explica por qué el defecto puede aparecer de forma intermitente y por qué no basta con una sola prueba manual para descartarlo.

---

## 5. Resultados de las consultas DynamoDB

Todas las consultas fueron de solo lectura, contra la tabla real `TechStoreProducts` en `127.0.0.1:9397`.

| Consulta | Filtros | Resultado |
|---|---|---:|
| A estricta | laptop, máx. 700, RAM 16, stock | **0** |
| A sin RAM | laptop, máx. 700, stock | 2: `lap-006`, `lap-001` |
| A sin stock | laptop, máx. 700 | 3: `lap-008`, `lap-006`, `lap-001` |
| B estricta | laptop, Ryzen 9, RAM 64, máx. 300, stock | **0** |
| B solo CPU | laptop, Ryzen 9, stock | 1: `lap-003` |
| C RAM 16 | laptop, RAM 16 | 3: `lap-004`, `lap-002`, `lap-005` |
| C RAM 32 | laptop, RAM 32 | 2: `lap-007`, `lap-003` |
| C sin RAM | laptop | 8 (todas) |
| Universo ≥16 GB | calculado sobre las 8 laptops | 5: `lap-004`, `lap-002`, `lap-005`, `lap-007`, `lap-003` |

### 5.1 Lo que funciona correctamente

- El filtro de **precio máximo** se aplica en la condición de clave del GSI `category-price-index` y en el `FilterExpression`; devuelve solo productos dentro del rango.
- El filtro de **stock** se aplica con `#stock > :zero` cuando `inStockOnly=true`.
- El filtro de **texto** usa `contains(#searchText, :query)`.
- Los filtros de **CPU, RAM y pulgadas** se aplican en memoria sobre filas ya leídas, sin inventar datos.
- La **paginación** y el cursor funcionan; el GSI está `ACTIVE`.

### 5.2 Lo que no puede expresar el contrato actual

- `ramGb` es **igualdad**, no mínimo ni rango.
- `screenInches` es **igualdad**, no mínimo ni rango.
- No existe `minRamGb`, `maxRamGb`, `minScreenInches` ni `maxScreenInches`.
- `inStockOnly` es un booleano opcional que el modelo puede poner en `false`.
- La herramienta no devuelve un eco de los filtros aplicados ni un estado `NO_MATCH` diferenciado.

---

## 6. Archivos y funciones involucrados

| Archivo | Función / zona | Papel en el defecto |
|---|---|---|
| `backend/src/services/chat.service.ts` | `chat()` líneas 188–232 | Acumula productos de todas las rondas y construye la respuesta |
| `backend/src/services/chat.service.ts` | `buildProductsMessage()` líneas 120–136 | Afirma “cumplen los criterios” sin validarlos |
| `backend/src/services/chat.service.ts` | `SYSTEM_PROMPT` | No prohíbe relajar restricciones obligatorias |
| `backend/src/ai/tools.ts` | `search()` líneas 171–191 | Devuelve `ok:true` con 0 resultados y sin eco de filtros |
| `backend/src/ai/tools.ts` | `getDetails()`, `checkStock()`, `compare()` | Añaden productos al conjunto publicado aunque no sean “coincidencias” |
| `backend/src/schemas/tools.ts` | `searchProductsArgsSchema` líneas 18–35 | `ramGb` numérico exacto; `inStockOnly` opcional |
| `backend/src/repositories/product.repository.ts` | `matchesSpecFilters()` líneas 84–110 | Compara `specs.ramGb !== filters.ramGb` (igualdad) |
| `backend/src/repositories/product.repository.ts` | `list()` líneas 206–240 | Aplica filtros correctamente a los argumentos recibidos |
| `backend/src/schemas/product.ts` | `ramGbFilterSchema` línea 147 | Solo valida rango 4–128, no semántica de mínimo |
| `backend/src/services/conversation.store.ts` | `append()` | Guarda solo el mensaje final, sin restricciones estructuradas |
| `backend/src/ai/deepseek.ts` | `complete()` | `temperature: 0.2`; traduce 402 a 502 genérico |
| `backend/src/controllers/chat.controller.ts` | `chat()` | Pasa la petición al servicio sin contrato de restricciones |
| `frontend/src/app/features/chat/chat.component.ts` | líneas 84, 191 | Renderiza directamente `response.products` como tarjetas |
| `backend/tests/chat.service.test.ts` | 8 pruebas | No cubre relajación ni agregación entre rondas |
| `backend/tests/tools.test.ts` | 11 pruebas | Verifica filtros exactos, no la fidelidad a la solicitud |
| `backend/src/scripts/verify-chat-compare.ts` | 14 comprobaciones | Verifica repositorio y comparación; no el bucle de relajación |

### 6.1 Código crítico

El bucle de orquestación acumula sin validar:

```ts
const collected = new Map<string, Product>();

for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
  // ...
  for (const product of execution.products) {
    collected.set(product.id, product);
  }
}

const products = [...collected.values()].slice(0, MAX_PRODUCTS);
const status: ChatStatus = products.length > 0 ? 'ok' : 'no_results';
const message = buildSafeMessage(finalText, products);
```

El mensaje afirma cumplimiento sin comprobarlo:

```ts
return `Encontré ${count} ${noun} que ${verb} los criterios: ${names}${extra}. ...`;
```

El filtro de RAM es igualdad:

```ts
if (filters.ramGb !== undefined && specs.ramGb !== filters.ramGb) {
  return false;
}
```

La herramienta declara `inStockOnly` como opcional y con `default: true`, pero nada impide que el modelo envíe `false`:

```ts
inStockOnly: { type: 'boolean', default: true },
```

### 6.2 Flujo completo

```text
Mensaje del usuario
  → DeepSeek elige search_products y argumentos (puede relajar)
  → ToolExecutor valida tipos con Zod (correcto)
  → ProductRepository aplica los filtros recibidos (correcto)
  → ChatService acumula TODOS los productos de TODAS las rondas
  → buildProductsMessage afirma que "cumplen los criterios"
  → Frontend renderiza las tarjetas
```

El fallo se produce entre los pasos 4 y 5: nadie compara los productos con las restricciones originales.

---

## 7. Causa raíz

### 7.1 Cadena causal

1. El usuario expresa restricciones obligatorias: presupuesto, RAM mínima, CPU, disponibilidad.
2. DeepSeek las traduce a argumentos de `search_products`. En la primera ronda suele ser fiel.
3. Si el resultado es 0, la herramienta responde `ok:true` con `items: []`. No hay un estado `NO_MATCH` ni un eco de los filtros.
4. DeepSeek concluye que debe ampliar la búsqueda y, en una ronda posterior, **omite o relaja** `ramGb`, `maxPrice` o `inStockOnly`.
5. `ToolExecutor` y el repositorio aplican fielmente los nuevos argumentos; devuelven productos reales, pero ya no cumplen la solicitud original.
6. `ChatService` acumula esos productos en `collected` y **no conserva ni verifica las restricciones originales**.
7. `buildProductsMessage` afirma que los productos “cumplen los criterios”.
8. El frontend muestra las tarjetas como coincidencias.

### 7.2 Causa primaria

**El backend no tiene un contrato de restricciones ni una validación de cumplimiento antes de publicar tarjetas.** La unión de resultados de múltiples rondas convierte una búsqueda exploratoria del modelo en la respuesta oficial del sistema. El mensaje de cumplimiento es una afirmación no verificada.

### 7.3 Causas contribuyentes

| Causa | Efecto |
|---|---|
| El prompt no prohíbe relajar restricciones obligatorias | El modelo improvisa alternativas sin pedir permiso |
| La herramienta devuelve `ok:true` con 0 resultados | El modelo no distingue “no hay coincidencias” de “consulta inválida” |
| `ramGb` es igualdad exacta | “Al menos 16 GB” no se puede expresar; se pierden las de 32 GB o se incluyen las de 8 GB |
| `inStockOnly` es controlable por el modelo | Puede publicar productos agotados |
| `get_product_details`, `check_product_stock` y `compare_products` añaden productos al mismo conjunto | Se presentan fichas o consultas de stock como “coincidencias” |
| `ConversationStore` guarda solo el mensaje final | Las restricciones de un turno anterior no se conservan de forma estructurada |
| La cobertura de pruebas usa una sola búsqueda estricta | El defecto de agregación no se detecta |

### 7.4 Lo que NO es la causa

- **No es un fallo de DynamoDB:** las consultas con filtros completos devuelven exactamente lo esperado.
- **No es un fallo del GSI:** el índice de precio está `ACTIVE` y filtra bien.
- **No es una alucinación de datos:** los productos, precios, specs y stock son reales; el problema es de **pertinencia y cumplimiento**, no de autenticidad.
- **No es un fallo del saneamiento de texto:** el mecanismo que descarta explicaciones con cifras funciona; las tarjetas no pasan por ese mecanismo.
- **No es un fallo del frontend:** la interfaz muestra fielmente lo que el backend publica.
- **No es un fallo de validación de tipos:** Zod rechaza argumentos inválidos correctamente.

### 7.5 Clasificación

**Causa raíz DEMOSTRADA.** La combinación de relajación por parte del modelo y agregación sin validación por parte del backend explica los tres casos y los resultados reportados.

---

## 8. Hallazgos por criticidad

### F-01 — CRÍTICA — Publicación de productos que incumplen restricciones obligatorias

**Descripción:** `ChatService` publica la unión de los productos devueltos por todas las rondas de herramientas y afirma que cumplen los criterios, sin validar presupuesto, RAM, CPU ni stock contra la solicitud del usuario.

**Evidencia:**
- Caso A en vivo: búsqueda 16 GB/700 → 0; ronda relajada → 3 productos de 8 GB publicados con `status=ok`.
- D1: `lap-006` y `lap-001` (8 GB) publicados como cumplidores de “16 GB mínimo”.
- D2: `lap-008` (stock 0) publicado.
- D3: `lap-003` (32 GB, 1299 USD) publicado para “64 GB, máx. 300 USD”.
- D7: laptops y monitores mezclados en una misma respuesta.

**Impacto:** el chatbot incumple su promesa central (“los productos provienen del catálogo real” no equivale a “cumplen lo que pides”). Puede inducir una compra equivocada. Es un defecto funcional sistémico, no un caso aislado.

**Clasificación:** DEMOSTRADO.

---

### F-02 — ALTA — `ramGb` es igualdad exacta; no existe mínimo de RAM

**Descripción:** El contrato de `search_products` solo admite `ramGb` como número exacto. El repositorio compara `specs.ramGb !== filters.ramGb`. No se puede expresar “16 GB o más”, que es la formulación habitual del usuario.

**Evidencia:**
- `ramGb=16` devuelve 3 laptops de 16 GB y omite `lap-007` y `lap-003` (32 GB).
- El universo real ≥16 GB tiene 5 laptops.
- Si el modelo omite `ramGb` para no perder las de 32 GB, aparecen las 3 de 8 GB.

**Impacto:** falsos negativos (se ocultan opciones válidas) o falsos positivos (se muestran opciones inválidas), según cómo reaccione el modelo. Afecta directamente al Caso C.

**Clasificación:** DEMOSTRADO.

---

### F-03 — ALTA — `inStockOnly` es controlado por el modelo y no se impone la disponibilidad solicitada

**Descripción:** `inStockOnly` es un booleano opcional con `default: true`, pero DeepSeek puede enviar `false`. El backend no conserva ni impone la preferencia del usuario. Además, `check_product_stock` añade el producto al conjunto publicado aunque tenga stock 0.

**Evidencia:**
- Caso A en vivo, ronda 2: DeepSeek envía `"inStockOnly": false`.
- D2: `lap-008` (stock 0) publicado como coincidencia.
- D5: `per-006` (stock 0) publicado con el mensaje “cumple los criterios”.

**Impacto:** se ofrecen productos agotados como si estuvieran disponibles. Es una de las cuatro condiciones obligatorias señaladas por el Director.

**Clasificación:** DEMOSTRADO.

---

### F-04 — MEDIA — El prompt y la herramienta permiten relajar restricciones sin confirmación

**Descripción:** El `SYSTEM_PROMPT` ordena no inventar datos, pero no prohíbe ampliar ni omitir restricciones obligatorias. La herramienta devuelve `ok:true` con `items: []`, sin un estado `NO_MATCH` ni un eco de los filtros aplicados.

**Evidencia:** Caso A en vivo, rondas 1–3; D1; D4. El modelo pasa de una búsqueda estricta a una relajada sin intervención del usuario.

**Impacto:** es el disparador del defecto. Sin esta relajación, F-01 no se activaría en el Caso A; con ella, cualquier consulta sin coincidencias es vulnerable.

**Clasificación:** DEMOSTRADO.

---

### F-05 — MEDIA — El mensaje “cumplen los criterios” se usa para cualquier herramienta

**Descripción:** `buildProductsMessage` se aplica por igual a resultados de `search_products`, `get_product_details`, `check_product_stock` y `compare_products`. También se aplica cuando no se aplicó ningún filtro.

**Evidencia:** D5 (stock 0), D6 (ficha por ID), D7 (mezcla de categorías). En los tres casos el mensaje afirma cumplimiento. Además, al re-ejecutar `db:verify-chat` en T23, la comprobación “chat compare_products (2 IDs reales)” pasa con el mensaje: “Encontré 2 productos que cumplen los criterios: TechBook Pro 14, VisionView 27 QHD”. Es decir, el verificador existente acepta la afirmación de cumplimiento para una comparación explícita por ID.

**Impacto:** afirmaciones falsas o engañosas incluso cuando el producto es real. Un usuario que pregunta por stock recibe una tarjeta de un producto agotado con un mensaje de coincidencia.

**Clasificación:** DEMOSTRADO.

---

### F-06 — MEDIA — La cobertura de pruebas no detecta la relajación ni la agregación

**Descripción:** Las 36 pruebas del backend pasan, pero `chat.service.test.ts` usa guiones con una sola búsqueda estricta y nunca simula una segunda ronda relajada. `db:verify-chat` verifica el repositorio y `compare_products`, no la fidelidad del conjunto final a la solicitud.

**Evidencia (re-ejecutada en T23):**
- `npm test`: **36/36 pruebas PASS**, 5 archivos.
- `npm run typecheck`: PASS.
- `npm run db:verify-chat`: **14/14 comprobaciones PASS**.
- `chat.service.test.ts`: 8 pruebas; la principal usa `search_products {category:'laptop', maxPrice:700, inStockOnly:true}` y espera `lap-001`, `lap-006`.
- `tools.test.ts`: 11 pruebas; verifica filtros exactos.
- `verify-chat-compare.ts`: 14 comprobaciones; no incluye “estricta → 0 → relajada → publicar”. Una de sus comprobaciones PASS acepta el mensaje “cumplen los criterios” para una comparación por ID, lo que confirma que el criterio de éxito no evalúa la semántica de cumplimiento.

**Impacto:** el defecto sobrevivió a T07, T09, T21 y T22 sin ser detectado. Las pruebas validan piezas, no el comportamiento extremo a extremo.

**Clasificación:** DEMOSTRADO.

---

### F-07 — MEDIA — Pérdida de restricciones entre turnos

**Descripción:** `ConversationStore.append()` guarda únicamente el mensaje del usuario y el mensaje final del asistente. El mensaje final contiene nombres y conteo, no las restricciones estructuradas. En un turno siguiente, el modelo no dispone de un contrato de restricciones previo.

**Evidencia:** `backend/src/services/conversation.store.ts`; `chat.service.ts` líneas 234–238.

**Impacto:** un seguimiento como “y algo más barato” o “¿y con 32 GB?” puede perder el presupuesto o la RAM mínima y producir nuevas coincidencias inválidas.

**Clasificación:** DEMOSTRADO (por inspección de código).

---

### F-08 — BAJA — Truncado silencioso a 8 productos

**Descripción:** `MAX_PRODUCTS = 8` y `slice(0, MAX_PRODUCTS)` recortan el conjunto sin indicar que hay más resultados. La herramienta permite `limit` hasta 10 y la unión de varias rondas puede superar 8.

**Evidencia:** `chat.service.ts` líneas 20 y 230. D7 devuelve 7; con una ronda adicional se superaría el límite.

**Impacto:** el usuario puede creer que solo existen 8 coincidencias. No afecta a la corrección de cada tarjeta, pero sí a la completitud.

**Clasificación:** DEMOSTRADO (por código).

---

### F-09 — BAJA — Filtro de CPU por subcadena laxa

**Descripción:** `cpu` se compara con `includes()` en minúsculas. Un valor genérico como “Ryzen” coincide con Ryzen 3, 5, 7 y 9; un valor como “i7” coincide con varias generaciones.

**Evidencia:** `product.repository.ts` líneas 90–96; catálogo real con `Ryzen 3`, `Ryzen 5`, `Ryzen 7`, `Ryzen 9`, `Core i3`, `Core i5`, `Core i7`.

**Impacto:** si el modelo simplifica el procesador solicitado, puede ampliar el conjunto sin que el usuario lo note. Es un factor secundario, no la causa principal.

**Clasificación:** DEMOSTRADO.

---

### F-10 — BAJA — `screenInches` también es igualdad exacta

**Descripción:** Igual que `ramGb`, `screenInches` se compara por igualdad. “27 pulgadas” funciona; “al menos 27” o “entre 24 y 27” no se pueden expresar.

**Evidencia:** `product.repository.ts` líneas 105–109; `schemas/product.ts`.

**Impacto:** mismo patrón de falsos negativos que F-02, limitado a monitores y laptops.

**Clasificación:** DEMOSTRADO.

---

### F-11 — BAJA — El 502 genérico oculta la causa real del upstream

**Descripción:** Cualquier respuesta HTTP no exitosa de DeepSeek se traduce a `502 UPSTREAM_ERROR` con el mensaje “respuesta no válida”. Un 402 por saldo insuficiente, un 429 por límite de tasa o un 401 por credencial se presentan igual.

**Evidencia:** `deepseek.ts` líneas 116–121; respuesta actual 402 → 502.

**Impacto:** dificulta el diagnóstico y la operación. Ya fue señalado como A-05 en T21; T23 lo reencuentra en un escenario real.

**Clasificación:** DEMOSTRADO.

---

### F-12 — BAJA — No se valida la coherencia entre categoría y especificaciones

**Descripción:** El esquema de `search_products` permite `ramGb` junto con `category=monitor`. En ese caso `specs.ramGb` no existe y `matchesSpecFilters` descarta todas las filas, devolviendo 0 sin explicar que el filtro no aplica a la categoría.

**Evidencia:** `schemas/tools.ts` líneas 18–35; `matchesSpecFilters` líneas 84–110.

**Impacto:** una alucinación de filtro del modelo produce un vacío engañoso en lugar de un error de validación.

**Clasificación:** DEMOSTRADO (por código).

---

### F-13 — BAJA — El agotamiento de rondas descarta resultados parciales

**Descripción:** Si el modelo no produce una respuesta final dentro de `MAX_TOOL_ROUNDS = 4`, `ChatService` lanza `502 UPSTREAM_ERROR` aunque haya productos válidos acumulados.

**Evidencia:** `chat.service.ts` líneas 19 y 220–228; prueba existente “detiene el bucle al superar el máximo de rondas”.

**Impacto:** el usuario pierde resultados potencialmente válidos y recibe un error genérico.

**Clasificación:** DEMOSTRADO (por código y prueba existente).

---

### B-01 — ALTA (bloqueo externo) — DeepSeek sin saldo

**Descripción:** El proveedor devuelve `402 Insufficient Balance`. El backend lo convierte en 502.

**Evidencia:** respuesta HTTP 402 con `request_id c161dfa4-9451-4c59-a548-52d4bfcf3bdd`; `/api/chat` devuelve 502.

**Impacto:** impide la reproducción en vivo de B y C y el uso interactivo del chatbot. No es un defecto del código, del catálogo ni de la configuración local. Requiere acción del Director (recargar saldo o cambiar de cuenta), fuera del alcance de T23.

**Clasificación:** DEMOSTRADO.

---

## 9. Corrección recomendada (sin implementar)

> Ninguna de estas acciones se aplicó. Son propuestas para una tarea posterior autorizada.

### 9.1 Principio de diseño

La respuesta publicada debe ser el resultado de **restricciones verificadas por el backend**, no la unión de lo que el modelo haya explorado. El modelo puede explorar, pero no puede convertir una exploración en una coincidencia oficial sin validación.

### 9.2 Opción robusta (recomendada)

Separar la extracción de restricciones de la conversación:

1. **Fase de extracción:** una llamada al modelo con un esquema estricto (`category`, `maxPrice`, `minRamGb`, `cpu`, `inStockOnly`, `query`) que devuelva **solo** las restricciones obligatorias del mensaje. Si el usuario no las menciona, quedan ausentes.
2. **Fase de consulta:** el backend ejecuta el repositorio con esas restricciones, sin intervención del modelo.
3. **Fase de redacción:** el modelo solo explica cualitativamente los productos ya validados; no elige qué productos se muestran.
4. **Alternativas:** si no hay coincidencias, el backend puede ofrecer una ampliación **etiquetada como alternativa**, solo tras confirmación explícita del usuario o con una marca clara en la respuesta.

Ventaja: elimina la dependencia de que el modelo respete los filtros en cada ronda.

### 9.3 Opción mínima (parche acotado)

Si no se quiere cambiar la arquitectura:

1. En `ChatService`, conservar las restricciones de la **primera** llamada a `search_products` de cada turno (la que suele ser fiel) y validar cada producto candidato antes de añadirlo a `collected`:
   - `price <= maxPrice`
   - `specs.ramGb >= minRam` (requiere el cambio de F-02)
   - `specs.cpu` coincide con el solicitado
   - `stock > 0` si el usuario pidió disponibilidad
2. Si una ronda posterior relaja una restricción, **no publicar** esos productos como coincidencias. Como máximo, devolverlos en un campo `alternatives` separado y con mensaje propio.
3. Si no hay productos válidos, responder `no_results` con el mensaje de ausencia de coincidencias.
4. Etiquetar el origen: `match`, `detail`, `stock`, `comparison`, `alternative`. Solo `match` puede usar el texto “cumplen los criterios”.

### 9.4 Cambios de contrato necesarios

| Cambio | Detalle |
|---|---|
| `minRamGb` / `maxRamGb` | Sustituir o complementar `ramGb`; actualizar tool schema, Zod, repositorio, API y pruebas |
| `minScreenInches` / `maxScreenInches` | Mismo tratamiento para pantallas |
| `appliedFilters` en el resultado de la herramienta | La herramienta devuelve eco de lo aplicado |
| `match: 'none' \| 'partial' \| 'exact'` | El modelo distingue ausencia de coincidencias de consulta inválida |
| `inStockOnly` no controlable | El backend impone `true` para búsquedas de coincidencias; el stock se consulta con `check_product_stock` |
| `source` en cada producto | `search`, `details`, `stock`, `compare`; el frontend solo muestra como coincidencia `search` validado |

### 9.5 Prompt

Añadir una regla explícita:

> “No relajes, omitas ni sustituyas restricciones obligatorias del usuario (presupuesto máximo, RAM mínima, procesador, disponibilidad). Si no hay coincidencias, dilo y pide permiso antes de ampliar la búsqueda. Nunca presentes una alternativa como si cumpliera los criterios originales.”

### 9.6 Mensajes

- Coincidencias validadas: “Encontré N productos que cumplen **todos** los criterios”.
- Alternativas: “No hay coincidencias exactas; estas opciones se acercan, pero **no cumplen** todos los criterios”.
- Ficha: “Ficha del producto solicitado”.
- Stock: “Disponibilidad del producto consultado” (sin tarjeta de coincidencia).
- Comparación: “Comparación de los productos solicitados”.

### 9.7 Observabilidad

Registrar, sin datos personales:

- Filtros solicitados y filtros aplicados por ronda.
- Productos descartados por incumplimiento y motivo.
- Número de rondas y si hubo relajación.
- Estado final (`match`, `no_results`, `alternatives`).

Esto permitiría detectar el defecto en producción sin depender de una reproducción manual.

---

## 10. Pruebas necesarias para validar una futura corrección

### 10.1 Pruebas unitarias deterministas (sin DeepSeek)

| ID | Escenario | Criterio de aceptación |
|---|---|---|
| U-01 | Estricta 16 GB/700 → 0; segunda ronda sin RAM → 8 GB | 0 tarjetas; `status=no_results`; el mensaje no dice “cumplen” |
| U-02 | Estricta 16 GB/700 → 0; segunda ronda con `inStockOnly=false` | No se publica ningún producto con stock 0 |
| U-03 | Ryzen 9/64 GB/300 → 0; segunda ronda solo CPU | No se publica `lap-003` como coincidencia |
| U-04 | “Al menos 16 GB” sin precio | Se incluyen las 5 laptops ≥16 GB y se excluyen las 3 de 8 GB |
| U-05 | `check_product_stock` de `per-006` (stock 0) | No se publica tarjeta de coincidencia; mensaje de “sin stock” |
| U-06 | `get_product_details` de un producto fuera de presupuesto | Se muestra como ficha, no como coincidencia |
| U-07 | Búsqueda de laptop y luego de monitor | No se mezclan categorías en el misma respuesta de coincidencias |
| U-08 | Segunda ronda relajada tras una estricta | Los productos relajados no contaminan el conjunto publicado |
| U-09 | Más de 8 coincidencias | Se indica truncamiento o se pagina; no se oculta silenciosamente |
| U-10 | Agotamiento de rondas con productos válidos | Se devuelven los válidos o un error explicable, no un 502 genérico |

### 10.2 Pruebas de integración HTTP

- `POST /api/chat` con LLM guionizado: verificar `status`, `products`, `message` y ausencia de productos que incumplan.
- `GET /api/products` con `minRamGb` (si se añade): mismos resultados que el repositorio.
- Verificar que un `conversationId` conserva restricciones entre turnos.

### 10.3 Pruebas en vivo con DeepSeek

- Batería de 20–30 prompts con restricciones explícitas (presupuesto, RAM mínima, CPU, stock).
- Repetir cada prompt 3–5 veces por la temperatura 0.2.
- Criterio: **0 productos que incumplan una restricción obligatoria**; si se muestran alternativas, deben estar etiquetadas.
- Criterio de regresión: los 36 tests actuales y las 14 comprobaciones de `db:verify-chat` siguen pasando.

### 10.4 Pruebas de datos

- Verificar que todo producto publicado existe en DynamoDB y que sus campos coinciden (ya cubierto por `db:verify-chat`).
- Verificar que el conjunto publicado es subconjunto del resultado de la consulta estricta, no de la unión de consultas relajadas.

### 10.5 Criterio de cierre

Una corrección se considerará validada cuando:

1. Los tres casos del Director devuelvan **0 coincidencias** (o alternativas claramente etiquetadas).
2. Ningún producto publicado incumpla presupuesto, RAM mínima, CPU o stock solicitados.
3. Las pruebas U-01 a U-10 pasen.
4. La batería en vivo no registre violaciones.
5. No haya regresiones en las pruebas existentes.

---

## 11. Integridad de los recursos

### 11.1 Código y configuración

| Comprobación | Resultado |
|---|---|
| Instantánea de fuentes antes de T23 | 117 archivos |
| Archivos modificados por T23 | **0** |
| Archivos de código añadidos por T23 | **0** |
| Único archivo nuevo | `docs/T23_INFORME_INVESTIGACION_FILTROS.md` |
| `.env` | Sin cambios; hash SHA-256 sin alteración |
| Dependencias | Sin instalar, actualizar ni eliminar |

### 11.2 DynamoDB

| Comprobación | Resultado |
|---|---|
| Tabla `TechStoreProducts` | `ACTIVE` |
| GSI `category-price-index` | `ACTIVE` |
| Filas | 24 |
| IDs únicos | 24 |
| Hash canónico | `9892d2d3adcb8631d4be11473ac38a152e05a5a3c1168ce27b5d0527c27f4a8f` |
| Operaciones realizadas | Solo lectura (`Get`, `Query`, `Scan`, `BatchGet`) |
| Migraciones / semillas / escrituras | Ninguna |

### 11.3 Servicios

| Servicio | Estado |
|---|---|
| Backend `127.0.0.1:3000` | Activo; salud y readiness 200 |
| Frontend `localhost:4200` | Activo |
| DynamoDB Local `127.0.0.1:9397` | Activo |
| Contenedor `techstore-t16-dynamodb` | `running=true`; no se detuvo, reinició ni recreó |

### 11.4 Otros recursos

- No se modificaron volúmenes ni respaldos.
- No se accedió a `G:` ni a la clave age.
- No se modificaron documentos protegidos.
- No se hicieron commits ni despliegues.
- Los scripts temporales de T23 se eliminaron de `%TEMP%`.

---

## 12. Comparación histórica y contexto

| Referencia | Relación con T23 |
|---|---|
| T07-R1 (H-01) | La corrección de `cpu`/`ramGb` sigue vigente **a nivel de repositorio**: cuando los filtros llegan, se aplican. T23 demuestra que la orquestación puede no enviarlos o relajarlos. |
| T09 (F-01/F-06) | Los filtros estrictos siguen funcionando; el defecto actual está en la capa de agregación, no en la consulta. |
| T17 | La migración a DynamoDB Local 9397 es correcta; tabla, GSI y datos están íntegros. |
| T21 | La auditoría verificó filtros exactos y anti-alucinación de texto, pero no probó relajación de restricciones entre rondas. Este hallazgo es nuevo y explica un comportamiento no cubierto entonces. |
| T22 | La activación funcionó; el chatbot respondió correctamente a las 02:15. El 402 apareció después y es un bloqueo externo, no una regresión del código. |

**Nota:** el mecanismo anti-alucinación de T21 sigue siendo válido para el **texto**: las explicaciones con cifras o afirmaciones comerciales se descartan. No protege las **tarjetas**, porque estas se construyen con productos reales pero no necesariamente pertinentes. Es importante no confundir “dato auténtico” con “dato que cumple la solicitud”.

---

## 13. Limitaciones y cuestiones no determinables

| Cuestión | Estado | Motivo |
|---|---|---|
| Argumentos exactos de DeepSeek en el Caso B de esta sesión | **NO DETERMINABLE** | 402 del proveedor |
| Argumentos exactos de DeepSeek en el Caso C de esta sesión | **NO DETERMINABLE** | 402 del proveedor |
| Repetición en vivo de los tres casos | **NO DETERMINABLE** | 402 del proveedor |
| Secuencia original exacta de las pruebas del Director | **NO DETERMINABLE** | No hay registro de esa conversación |
| Resultado concreto de “al menos 16 GB” en vivo | **NO DETERMINABLE** | Depende de si el modelo envía `ramGb=16` u omite el filtro; ambos comportamientos son defectuosos por vías distintas |
| Reproducción del mecanismo con datos reales | **DEMOSTRADO** | D1–D7 + consultas de solo lectura |
| Causa raíz | **DEMOSTRADO** | Código + evidencia en vivo del Caso A + reproducción determinista |

La limitación principal es la indisponibilidad del proveedor. No impide identificar la causa ni diseñar la corrección; sí impide afirmar qué argumentos concretos elegiría DeepSeek hoy para B y C.

---

## 14. Conclusiones

1. **El filtrado de DynamoDB es correcto.** Con los filtros completos, el repositorio devuelve exactamente los productos que cumplen.
2. **El defecto está en la orquestación.** `ChatService` acumula productos de todas las rondas y afirma que cumplen los criterios sin validarlos.
3. **DeepSeek contribuye al defecto.** Cuando una búsqueda estricta devuelve 0, relaja u omite restricciones en la siguiente ronda. El Caso A lo demuestra en vivo.
4. **El contrato de filtros es insuficiente.** `ramGb` y `screenInches` son igualdad exacta; `inStockOnly` es controlable por el modelo; no hay eco de filtros ni estado `NO_MATCH`.
5. **El mensaje es engañoso incluso fuera de `search_products`.** Fichas, consultas de stock y comparaciones se presentan como “coincidencias que cumplen los criterios”.
6. **Las pruebas no cubrían este comportamiento.** 36 pruebas y 14 comprobaciones pasan porque validan piezas, no la fidelidad del conjunto final a la solicitud.
7. **La corrección requiere un contrato de restricciones y validación server-side.** La opción robusta separa extracción, consulta y redacción; la opción mínima valida cada candidato y separa coincidencias de alternativas.
8. **El bloqueo 402 es externo y actual.** Mientras no se restablezca el saldo, el chatbot no puede usarse en vivo, aunque el backend, el frontend y DynamoDB estén operativos.

**No se aplicó ninguna corrección. No se ejecutó T23-R1. No se modificó ningún recurso persistente.**

---

## 15. Anexos

### A. Comandos y pruebas ejecutadas

| Prueba | Método | Resultado |
|---|---|---|
| Catálogo de laptops | `DynamoProductRepository.list` (solo lectura) | 8 laptops, datos de la tabla 3.1 |
| Consultas A/B/C | Repositorio real, filtros exactos y relajados | Tabla de la sección 5 |
| Caso A en vivo | `ChatService` + `DeepSeekClient` real | 2 rondas capturadas; 0 resultados; ronda 3 relajada |
| D1–D7 | `LlmClient` guionizado + repositorio real | Resultados de las secciones 3.2–3.5 |
| Sonda DeepSeek | `POST /chat/completions` mínimo | **402 Insufficient Balance** |
| `/api/chat` actual | `POST` al backend activo | **502 UPSTREAM_ERROR** |
| Salud | `/api/health`, `/api/health/ready` | 200; DynamoDB `up` |
| Catálogo | `backend/scripts/backup/health.mjs` | 24 filas; tabla/GSI `ACTIVE`; hash canónico correcto |
| Typecheck | `npm run typecheck` | PASS |
| Pruebas backend | `npm test` | **36/36 PASS** |
| Verificador de chat | `npm run db:verify-chat` | **14/14 PASS** (sin cubrir relajación) |
| Integridad | Instantánea SHA-256 antes/después | 0 archivos de código modificados |

### B. Evidencia cruda de los escenarios deterministas

```text
D1 status=ok products=lap-006(8GB,$549,stock15),lap-001(8GB,$649,stock12)
D1 message=Encontré 2 productos que cumplen los criterios: EcoBook 13, TechBook Air 14. ...

D2 status=ok products=lap-008(8GB,$399,stock0),lap-006(8GB,$549,stock15),lap-001(8GB,$649,stock12)

D3 status=ok products=lap-003(32GB,$1299,stock4)

D4 status=ok products=lap-006(8GB,$549,stock15),lap-001(8GB,$649,stock12)

D5 status=ok products=per-006(peripheral,stock0)
D5 message=Encontré 1 producto que cumple los criterios: SoundMax H7 Wireless. ...

D6 status=ok products=lap-003(laptop,stock4)

D7 status=ok products=lap-006,lap-001,mon-006,mon-001,mon-002,mon-005,mon-003
D7 message=Encontré 7 productos que cumplen los criterios: EcoBook 13, TechBook Air 14, Office 22 y 4 más. ...
```

### C. Evidencia de la sonda del proveedor

```text
http_status=402
content_type=application/json
body={"error":{"message":"Insufficient Balance (request_id: c161dfa4-9451-4c59-a548-52d4bfcf3bdd)","type":"insufficient_balance_error","param":null,"code":"insufficient_balance_error"}}
```

### D. Ubicación de los cambios

- Informe creado: `docs/T23_INFORME_INVESTIGACION_FILTROS.md`.
- Código fuente: sin cambios.
- Configuración: sin cambios.
- Datos: sin cambios.

---

**FIN DEL INFORME T23.**

No se ejecutó T23-R1. No se corrigió ningún defecto. No se modificaron recursos persistentes.

**STOP ABSOLUTO.**
