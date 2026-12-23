# T25 — Diagnóstico del error de búsqueda de micrófonos

**Fecha:** 2026-12-04  
**Tipo:** auditoría técnica READ-ONLY  
**Ruta:** `G:\misproyectos\techstore-ai`  
**Estado:** diagnóstico completado. No se aplicó ninguna corrección.

---

## 1. Resumen ejecutivo

La consulta `quiero ver microfonos` muestra en la interfaz:

> El servicio de IA devolvió una respuesta no válida.

Ese texto **no lo genera** el manejo de categorías, el catálogo, el contrato `ChatResponse` ni el frontend. Se genera en un único punto del backend:

- `backend/src/ai/deepseek.ts`, líneas 116-121, cuando DeepSeek responde con un estado HTTP no exitoso.

La cuenta de DeepSeek está sin saldo disponible. La comprobación directa del endpoint de balance devolvió:

```json
{"is_available":false,"balance_infos":[{"currency":"USD","total_balance":"-0.00","granted_balance":"0.00","topped_up_balance":"-0.00"}]}
```

Por tanto, la primera llamada al modelo falla antes de que el backend pueda interpretar «micrófonos», ejecutar una búsqueda o decidir si hay coincidencias. El fallo afecta a **cualquier** consulta de chat, no solo a micrófonos.

La investigación también confirmó defectos secundarios reales en el tratamiento de «micrófonos»:

- No existe la categoría `microphone`; las categorías son `laptop`, `monitor`, `peripheral` y `component`.
- No hay micrófonos como producto independiente. Solo hay dos auriculares con `specs.microphone: true`: `per-005` (stock 9) y `per-006` (stock 0).
- El extractor determinista no reconoce «micrófono/micrófonos» como categoría.
- La búsqueda textual es por subcadena: `q=microfonos` devuelve 0 resultados y `q=microfono` devuelve `per-005`.
- Si el modelo eligiera `category: peripheral`, la búsqueda devolvería teclados y ratones, no micrófonos.

Ninguno de esos defectos produce el mensaje de error investigado. Con un LLM guionizado y el catálogo real, las cinco consultas comparativas devolvieron respuestas válidas; ninguna produjo el texto «respuesta no válida».

**Causa raíz del error reportado: DeepSeek sin saldo (HTTP 402), traducido por el backend a HTTP 502 `UPSTREAM_ERROR` con el mensaje genérico.** Clasificación: **DEMOSTRADO** por código, estado actual del proveedor y captura previa de la misma sesión (T23).

---

## 2. Reproducción del error

### 2.1 Restricción aplicada

DeepSeek sigue sin saldo. Por instrucción expresa de T25, **no se repitieron llamadas reales de chat** para no insistir contra el proveedor. La reproducción en vivo se apoya en:

1. La captura HTTP real de T23, obtenida con la misma cuenta y el mismo proveedor.
2. La comprobación actual del endpoint de balance, que confirma que la cuenta sigue sin disponibilidad.
3. La reproducción determinista del recorrido interno con un LLM guionizado y el repositorio real de DynamoDB Local.

### 2.2 Cadena exacta del error

| Paso | Componente | Evidencia |
|---|---|---|
| 1 | El usuario envía `quiero ver microfonos` | `frontend/src/app/features/chat/chat.component.ts` |
| 2 | El frontend hace `POST /api/chat` | `frontend/src/app/core/services/chat.service.ts` |
| 3 | `ChatService.chat()` inicia la ronda 0 y llama al modelo **antes** de procesar herramientas | `backend/src/services/chat.service.ts:246-250` |
| 4 | DeepSeek rechaza la petición por saldo | HTTP 402 `insufficient_balance_error` (capturado en T23) |
| 5 | `DeepSeekClient.complete()` detecta `!response.ok` y lanza `AppError(502, 'UPSTREAM_ERROR', 'El servicio de IA devolvió una respuesta no válida.')` | `backend/src/ai/deepseek.ts:116-121` |
| 6 | El middleware de errores devuelve el JSON con ese `message` | `backend/src/middleware/error-handler.ts:32-39` |
| 7 | El frontend devuelve `error.error.message` tal cual | `frontend/src/app/features/chat/chat.component.ts:230-246` |
| 8 | La interfaz muestra el texto reportado | Confirmado por el texto exacto del Director |

La clave del diagnóstico es el paso 3: la llamada al modelo ocurre en la primera iteración, antes de que se ejecute cualquier herramienta o se evalúe la palabra «micrófonos». El error no puede originarse en la lógica de categorías porque esa lógica nunca llega a ejecutarse.

### 2.3 Captura HTTP real disponible (T23)

DeepSeek respondió:

```text
HTTP 402
{"error":{"message":"Insufficient Balance (request_id: c161dfa4-9451-4c59-a548-52d4bfcf3bdd)","type":"insufficient_balance_error","param":null,"code":"insufficient_balance_error"}}
```

El backend devolvió:

```json
{"status":"error","code":"UPSTREAM_ERROR","message":"El servicio de IA devolvió una respuesta no válida."}
```

Esta captura está documentada en `docs/T23_INFORME_INVESTIGACION_FILTROS.md`, líneas 244-255. Es la misma cuenta y el mismo proveedor; la comprobación de balance de T25 confirma que la condición persiste.

### 2.4 Reproducción determinista del caso «micrófonos»

Con `ChatService`, el repositorio real de DynamoDB Local y un LLM guionizado se probaron variantes plausibles de la consulta. Ninguna lanzó el error de «respuesta no válida»:

| Variante | Argumentos simulados | Resultado |
|---|---|---|
| `quiero ver microfonos` | `search_products({ query: 'microfonos' })` | `status=no_results`, `resultType=no_results`, 0 productos, mensaje claro, sin «cumplen» |
| `quiero ver microfonos` | `search_products({ query: 'microfono' })` | `status=ok`, `resultType=match`, `per-005`, mensaje de coincidencia |
| `quiero ver microfonos` | `search_products({ category: 'peripheral' })` | `status=ok`, `resultType=match`, 5 periféricos (incluye teclados y ratones) |
| `¿Tienen micrófonos disponibles?` | `search_products({ query: 'microfono' })` | `status=ok`, `resultType=match`, `per-005` |
| `¿Tienen micrófonos disponibles?` | `search_products({ category: 'peripheral' })` | `status=ok`, `resultType=match`, 5 periféricos |

El controlador responde **HTTP 200** siempre que el servicio resuelve (`backend/src/controllers/chat.controller.ts:7-10`). Por tanto, estas variantes habrían llegado al frontend como respuestas válidas, no como el error investigado.

---

## 3. Evidencias HTTP y JSON

### 3.1 Estado actual del proveedor

Comprobación realizada contra el endpoint de balance, sin enviar una consulta de chat y sin exponer la clave:

```text
GET {DEEPSEEK_BASE_URL}/user/balance
HTTP 200
{"is_available":false,"balance_infos":[{"currency":"USD","total_balance":"-0.00","granted_balance":"0.00","topped_up_balance":"-0.00"}]}
```

Interpretación: la cuenta no está disponible para completar peticiones. Es consistente con el 402 capturado en T23.

### 3.2 API de productos (solo lectura)

Estas consultas no usan DeepSeek y confirman el comportamiento del catálogo y del filtro textual:

```text
GET /api/products?q=microfonos
HTTP 200, count=0

GET /api/products?q=microfono
HTTP 200, count=1, id=per-005

GET /api/products?q=micr%C3%B3fonos
HTTP 200, count=0

GET /api/products?category=peripheral&limit=20&inStockOnly=true
HTTP 200, count=5, ids=per-003,per-002,per-004,per-001,per-005
```

### 3.3 Salud de los servicios

```text
GET /api/health        → health=ok
GET /api/health/ready  → ready, dynamodb=up
GET http://localhost:4200 → HTTP 200
```

### 3.4 Logs

No existen archivos `.log`, `.out` ni `.err` persistentes en el proyecto (excluyendo `node_modules`, `.git`, `dist` y `.angular`). La correlación se realizó por código, por la captura HTTP de T23 y por el estado actual del proveedor, no por líneas de log.

---

## 4. Archivos y funciones inspeccionados

| Archivo | Función o zona | Hallazgo |
|---|---|---|
| `frontend/src/app/core/services/chat.service.ts` | `send()` | `POST /api/chat`; no transforma la respuesta ni el error |
| `frontend/src/app/core/models/product.model.ts` | `ChatResponse`, `ChatResultType` | Incluye `resultType`, `alternatives` y `status` |
| `frontend/src/app/features/chat/chat.component.ts` | `sendMessage()`, `describeError()` | Muestra `error.error.message` literalmente; los productos vacíos no generan error |
| `backend/src/controllers/chat.controller.ts` | `chat()` | Valida la petición y responde 200 con el objeto del servicio |
| `backend/src/services/chat.service.ts` | `chat()` | Llama al modelo en la ronda 0 antes de procesar herramientas |
| `backend/src/services/chat.service.ts` | `buildResponseMessage()` | Solo `match` usa «cumplen los criterios»; `no_results` usa un mensaje propio |
| `backend/src/schemas/chat.ts` | `chatResponseSchema` | `resultType` obligatorio; `alternatives` con `default([])`; `status` explícito |
| `backend/src/ai/deepseek.ts` | `complete()` | Traduce cualquier respuesta no exitosa a 502 con el texto investigado |
| `backend/src/ai/tools.ts` | `execute()`, `search()` | Valida argumentos, aplica restricciones y mapea `query` a `q` |
| `backend/src/schemas/tools.ts` | `searchProductsArgsSchema` | Acepta `query`, `category`, `cpu`, RAM, precio, stock y `limit`; no acepta `kind` |
| `backend/src/schemas/product.ts` | `categorySchema` | Solo cuatro categorías; no existe `microphone` |
| `backend/src/schemas/product.ts` | `productViewSchema`, `toProductView()` | Añade `inStock`; no altera la estructura esperada por el frontend |
| `backend/src/services/commercial-constraints.ts` | `CATEGORY_PATTERNS`, `extractMessageConstraints()` | No reconoce «micrófono/micrófonos» como categoría |
| `backend/src/repositories/product.repository.ts` | `toStoredProduct()`, `buildFilter()` | `searchText` se construye con nombre, marca, categoría y keywords; `q` usa `contains` |
| `backend/src/middleware/error-handler.ts` | `errorHandler()` | Devuelve `{status, code, message}` con el texto original de `AppError` |
| `backend/src/data/products.ts` | catálogo | 24 productos; sin categoría ni `kind` de micrófono |
| DynamoDB Local | tabla `TechStoreProducts` | 24 filas, 24 IDs, categorías coherentes con el catálogo |

---

## 5. Clasificación de categorías del catálogo

### 5.1 Categorías y tipos

| Categoría | Productos | Tipos (`specs.kind`) |
|---|---:|---|
| `laptop` | 8 | — |
| `monitor` | 6 | — |
| `peripheral` | 6 | `keyboard` (2), `mouse` (2), `headset` (2) |
| `component` | 4 | `ssd` (2), `ram` (2) |
| **Total** | **24** | — |

No existe la categoría `microphone` ni el tipo `microphone`. El esquema `categorySchema` solo admite `laptop`, `monitor`, `peripheral` y `component` (`backend/src/schemas/product.ts:3-8`).

### 5.2 Micrófonos en el catálogo

Los micrófonos no son productos independientes. Aparecen únicamente como una característica de dos auriculares:

| ID | Nombre | Categoría | `kind` | `microphone` | Stock | Keywords |
|---|---|---|---|---|---:|---|
| `per-005` | SoundMax H1 | `peripheral` | `headset` | `true` | 9 | `auriculares`, `headset`, `microfono`, `oficina` |
| `per-006` | SoundMax H7 Wireless | `peripheral` | `headset` | `true` | 0 | `auriculares`, `inalambrico`, `7.1`, `gaming` |

`per-006` está agotado y no aparece en búsquedas con stock positivo. `per-005` es el único producto disponible que contiene la palabra «microfono» en su texto de búsqueda.

### 5.3 Comportamiento del filtro textual

`searchText` se compone así:

```text
nombre + marca + categoría + keywords, todo en minúsculas
```

La consulta se aplica con `contains(searchText, q)`. Esto produce una coincidencia por subcadena, no por palabra ni por forma singular/plural:

- `microfonos` no es subcadena de `microfono` → 0 resultados.
- `microfono` sí es subcadena de `microfono` → `per-005`.
- `micro` también coincide → `per-005`.
- `microphone` no aparece en el texto → 0 resultados.

Además, la extracción determinista del mensaje no asigna categoría a «micrófonos»:

```text
"quiero ver laptops"              → {"category":"laptop"}
"quiero ver monitores"            → {"category":"monitor"}
"quiero ver perifericos"          → {"category":"peripheral"}
"quiero ver microfonos"           → {}
"¿Tienen micrófonos disponibles?" → {}
```

Esto significa que, sin el modelo, el backend no sabe que «micrófonos» pertenece a periféricos. La interpretación queda enteramente en manos del LLM, que actualmente no puede responder por falta de saldo.

---

## 6. Comparación de las cinco consultas

Se usó el mismo `ChatService` y el repositorio real de DynamoDB Local, con un LLM guionizado. La columna «Argumentos» representa lo que el modelo habría pedido; no son llamadas reales a DeepSeek.

| Consulta | Extracción local | Argumentos simulados | Resultado | ¿Muestra el error investigado? |
|---|---|---|---|---|
| `quiero ver laptops` | `category=laptop` | `{category:'laptop'}` | `match`, 5 laptops en stock | No |
| `quiero ver monitores` | `category=monitor` | `{category:'monitor'}` | `match`, 5 monitores en stock | No |
| `quiero ver perifericos` | `category=peripheral` | `{category:'peripheral'}` | `match`, 5 periféricos en stock | No |
| `quiero ver microfonos` | `{}` | `{query:'microfonos'}` | `no_results`, mensaje claro, 0 productos | No |
| `quiero ver microfonos` | `{}` | `{query:'microfono'}` | `match`, `per-005` | No |
| `quiero ver microfonos` | `{}` | `{category:'peripheral'}` | `match`, 5 periféricos (teclados, ratones, headset) | No |
| `¿Tienen micrófonos disponibles?` | `{}` | `{query:'microfono'}` | `match`, `per-005` | No |
| `¿Tienen micrófonos disponibles?` | `{}` | `{category:'peripheral'}` | `match`, 5 periféricos | No |

### 6.1 Conclusión de la comparación

1. **El error no es específico de micrófonos.** Cualquier consulta falla en la primera llamada a DeepSeek mientras la cuenta no tenga saldo.
2. **El fallo ocurre antes de la interpretación.** La ronda 0 llama al modelo antes de ejecutar herramientas; el 402 impide que el backend llegue a la lógica de categorías.
3. **Las variantes de micrófonos producen respuestas válidas**, no el mensaje «respuesta no válida».
4. **Sí existe un problema de precisión** cuando el modelo usa `category: peripheral`: devuelve teclados y ratones como si fueran la respuesta a «micrófonos». Es un defecto distinto del error reportado y queda pendiente de corrección.

---

## 7. Causa raíz demostrada

### 7.1 Causa del mensaje mostrado

**DeepSeek no tiene saldo disponible.** La petición de chat es rechazada con HTTP 402. `DeepSeekClient` no distingue el tipo de error y convierte cualquier respuesta no exitosa en:

```text
HTTP 502
{"status":"error","code":"UPSTREAM_ERROR","message":"El servicio de IA devolvió una respuesta no válida."}
```

El frontend muestra ese `message` sin modificarlo. Esa es exactamente la frase reportada.

### 7.2 Por qué no es un problema de micrófonos

- La llamada al modelo ocurre en `chat.service.ts:246-250`, antes de leer o ejecutar herramientas.
- El 402 se produce en esa primera llamada, por lo que el backend nunca evalúa la palabra «micrófonos».
- La reproducción determinista de todas las variantes de micrófonos devuelve respuestas válidas.
- El contrato `ChatResponse` se valida con Zod antes de responder (`chat.service.ts:393-400`) y el frontend lee los mismos campos (`resultType`, `products`, `alternatives`).

### 7.3 Condición temporal

El error comenzó a aparecer cuando la cuenta de DeepSeek agotó el saldo. Coincide en el tiempo con la consulta de micrófonos, pero la causa es transversal a todas las consultas de chat. La API de productos sigue funcionando porque no depende del proveedor.

---

## 8. Hipótesis descartadas y pendientes

| Hipótesis | Resultado | Evidencia |
|---|---|---|
| **H-01:** incompatibilidad `ChatResponse` backend/frontend tras T24 | **DESCARTADA** | El backend valida y devuelve `resultType`, `products`, `alternatives` y `status`; el frontend declara y consume los mismos campos. No hay error de contrato en el camino del 502. |
| **H-02:** «micrófonos» no se interpreta como categoría | **DEMOSTRADO PARCIAL** | El extractor determinista devuelve `{}`; el modelo no está disponible para comprobar su interpretación real. Pero esta variante produce `no_results`, no el error investigado. |
| **H-03:** categoría inexistente o incompatible | **DEMOSTRADO** | No existe `microphone`; el catálogo solo tiene `peripheral/headset` con `microphone:true`. Un `category:'microphone'` es rechazado por el esquema y termina en `no_results`, no en 502. |
| **H-04:** HTTP inesperado o JSON inválido | **DESCARTADA como causa** | El 502 es explícito y estructurado; el JSON del backend es válido. El problema es el estado del proveedor, no la serialización. |
| **H-05:** error de DeepSeek, incluido 402 | **DEMOSTRADA — CAUSA RAÍZ** | Balance `is_available:false`; captura 402 de T23; `!response.ok` genera el texto exacto. |
| **H-06:** manejo incorrecto de respuestas sin coincidencias | **DESCARTADA** | `no_results` devuelve HTTP 200, 0 productos y un mensaje claro; no lanza 502. |
| **H-07:** incompatibilidad `resultType`/`alternatives` | **DESCARTADA** | Ambos campos existen en el esquema y en el modelo; `alternatives` tiene `default([])`. |

### 8.1 Hipótesis pendiente de confirmación en vivo

- **Comportamiento real del modelo con «micrófonos»:** no determinable sin saldo. Podría elegir `query:'microfonos'`, `query:'microfono'`, `category:'peripheral'` u otra combinación. Las consecuencias de cada opción están demostradas de forma determinista, pero no cuál elegirá DeepSeek.

---

## 9. Impacto sobre otras consultas

### 9.1 Mientras la cuenta no tenga saldo

- **Todas** las consultas de `/api/chat` fallan con 502 y el mismo mensaje genérico.
- `quiero ver laptops`, `quiero ver monitores`, `quiero ver perifericos` y `quiero ver microfonos` se comportan igual.
- La API de productos (`/api/products`) y el catálogo siguen operativos.
- La interfaz sigue cargando; el error se muestra dentro del chat.

### 9.2 Después de recargar saldo

- La consulta de micrófonos dependerá de cómo la interprete el modelo.
- Si usa `query:'microfonos'`, obtendrá `no_results` (falso negativo por plural).
- Si usa `query:'microfono'`, obtendrá `per-005` (headset con micrófono, no micrófono independiente).
- Si usa `category:'peripheral'`, obtendrá teclados y ratones mezclados con el headset, y el mensaje afirmará que «cumplen los criterios». Este es el riesgo comercial más relevante.
- Ninguna de estas variantes debería producir el 502, salvo que el proveedor vuelva a fallar.

---

## 10. Estado de DeepSeek

| Comprobación | Resultado |
|---|---|
| Endpoint de balance | HTTP 200 |
| `is_available` | `false` |
| `total_balance` | `-0.00` USD |
| `granted_balance` | `0.00` USD |
| `topped_up_balance` | `-0.00` USD |
| Llamada de chat en T25 | **No realizada** por instrucción y por falta de saldo |
| Validación E2E con el modelo real | **NO DETERMINABLE** |

No se recargó saldo, no se cambió de cuenta, no se modificó la clave ni la configuración.

---

## 11. Integridad de código, catálogo, configuración e infraestructura

### 11.1 Código y configuración

| Comprobación | Resultado |
|---|---|
| Cambios de código en T25 | **Ninguno** |
| Archivos de prueba modificados en T25 | **Ninguno** |
| `.env` | Sin cambios; SHA-256 `c271bef5311944c96915a3cb049e70cb9034569a9c6c7a8da46503b4096e8126` |
| `backend/src/data/products.ts` | Sin cambios; SHA-256 `3f07c3fd99edf276452ab151a4c42bd7738b3ef33cb262d74c7d11905a6c07db` |
| Dependencias | No se instalaron, actualizaron ni eliminaron |
| Commits / push / deploy | Ninguno |
| Documentos protegidos | Sin cambios |
| Informe T23 | Sin cambios; 47.270 bytes, 2026-12-04 23:02:39 |
| Informe T24 | Sin cambios; 21.404 bytes, 2026-12-04 23:32:04 |
| Archivos fuente antes de este informe | 122 (excluyendo `node_modules`, `.git`, `dist`, `.angular`, `coverage`) |
| Archivos fuente después de este informe | 123 (incluye este documento) |

### 11.2 DynamoDB

| Comprobación | Resultado |
|---|---|
| Tabla `TechStoreProducts` | `ACTIVE` |
| GSI `category-price-index` | `ACTIVE` |
| Filas | 24 |
| IDs únicos | 24 |
| Hash canónico | `9892d2d3adcb8631d4be11473ac38a152e05a5a3c1168ce27b5d0527c27f4a8f` (idéntico a T23 y T24) |
| Operaciones realizadas | Solo lectura: `Get`, `Query`, `Scan`, `BatchGet` |
| Escrituras, migraciones o semillas | Ninguna |

### 11.3 Infraestructura y servicios

| Recurso | Estado |
|---|---|
| Backend `127.0.0.1:3000` | Activo; `/api/health` = `ok`; `/api/health/ready` = `ready` |
| Frontend `localhost:4200` | Activo; HTTP 200 |
| DynamoDB Local `127.0.0.1:9397` | Activo |
| Contenedor `techstore-t16-dynamodb` | Sin cambios |
| Volúmenes, respaldos, claves age | Sin acceso ni modificaciones |
| Docker / Dockerfile | Sin cambios |

---

## 12. Recomendación de corrección (no implementada)

### 12.1 Prioridad inmediata — desbloquear el chat

1. **Recargar saldo en DeepSeek** o cambiar a una cuenta con saldo. Es la única acción que restaura el chatbot; no requiere cambios de código.
2. **Mejorar el mapeo de errores del proveedor** (hallazgo T23 F-11, fuera del alcance de T25):
   - Distinguir 402 (`saldo insuficiente`), 401 (`credencial inválida`), 429 (`límite de tasa`) y 5xx.
   - Devolver un mensaje accionable, por ejemplo: «La cuenta de IA no tiene saldo disponible. Contacta al administrador.»
   - Registrar el `request_id` del proveedor para trazabilidad.
   - No exponer la clave ni detalles sensibles al frontend.

### 12.2 Prioridad siguiente — precisión de «micrófonos»

Sin implementar en T25, se recomienda evaluar:

1. **Definir la taxonomía:** decidir si «micrófono» es una categoría, un `kind` dentro de `peripheral` o una característica (`hasMicrophone`) de los headsets.
2. **Añadir un filtro específico** (`kind` o `hasMicrophone`) para que una búsqueda de micrófonos no devuelva teclados ni ratones.
3. **Normalizar la búsqueda textual:**
   - Ignorar acentos y mayúsculas.
   - Resolver singular/plural (`microfonos` → `microfono`).
   - Buscar por palabras completas en lugar de subcadena, o ampliar las keywords con plurales.
4. **Añadir pruebas deterministas** para:
   - `quiero ver microfonos` con plural.
   - `¿Tienen micrófonos disponibles?`.
   - Búsqueda por categoría `peripheral` que no debe presentar teclados/ratones como micrófonos.
   - Producto agotado (`per-006`) que no debe aparecer como disponible.
5. **Ajustar el mensaje de `no_results`** para explicar que no hay micrófonos independientes y, si se desea, ofrecer los headsets con micrófono como alternativas claramente etiquetadas.
6. **Mantener la distinción de `resultType`:** una alternativa nunca debe presentarse como coincidencia.

### 12.3 Lo que no se debe hacer

- No presentar `per-005` como «micrófono» sin aclarar que es un headset con micrófono.
- No usar `category:'peripheral'` como sustituto de una búsqueda de micrófonos.
- No afirmar que el problema está corregido mientras la cuenta siga sin saldo.

---

## 13. Clasificación de afirmaciones

| Afirmación | Clasificación |
|---|---|
| El texto «El servicio de IA devolvió una respuesta no válida.» se genera en `deepseek.ts` ante una respuesta HTTP no exitosa | **DEMOSTRADO** |
| La cuenta de DeepSeek no tiene saldo disponible (`is_available:false`) | **DEMOSTRADO** |
| El 402 de DeepSeek se traduce a 502 `UPSTREAM_ERROR` con ese texto | **DEMOSTRADO** por código; **REPORTADO** por la captura HTTP de T23; no re-ejecutado en T25 |
| El fallo ocurre antes de interpretar «micrófonos» | **DEMOSTRADO** por el orden de ejecución de `ChatService` |
| El error afecta a todas las consultas de chat, no solo a micrófonos | **DEMOSTRADO** por el camino de código; no re-ejecutado en vivo por falta de saldo |
| No existe la categoría `microphone` ni un producto «micrófono» independiente | **DEMOSTRADO** |
| `per-005` es un headset con micrófono, en stock; `per-006` está agotado | **DEMOSTRADO** |
| El extractor determinista no clasifica «micrófonos» como periférico | **DEMOSTRADO** |
| `q=microfonos` devuelve 0 y `q=microfono` devuelve `per-005` | **DEMOSTRADO** |
| Las variantes de micrófonos producen respuestas válidas, no el 502 | **DEMOSTRADO** con LLM guionizado y repositorio real |
| La consulta `category:'peripheral'` puede devolver teclados y ratones como «coincidencias» | **DEMOSTRADO** a nivel de backend; probabilidad real **NO DETERMINABLE** sin modelo |
| Qué argumentos elegirá DeepSeek con «micrófonos» | **NO DETERMINABLE** (sin saldo) |
| No se modificó código, catálogo, configuración ni infraestructura en T25 | **DEMOSTRADO** |

---

## 14. Veredicto

**Causa raíz del error reportado: DEMOSTRADA.**

El mensaje «El servicio de IA devolvió una respuesta no válida.» corresponde al 502 genérico que el backend genera cuando DeepSeek rechaza la petición. La cuenta de DeepSeek está sin saldo (`is_available:false`), y la primera llamada al modelo ocurre antes de cualquier lógica de categorías. Por eso la consulta de micrófonos —y cualquier otra— falla con ese texto.

**Defectos secundarios confirmados, pero no causantes del error:**

- No existe categoría ni producto de micrófono independiente.
- El extractor no reconoce «micrófonos».
- La búsqueda textual no resuelve plurales ni acentos.
- Una búsqueda por `peripheral` puede mezclar teclados y ratones.

**Limitación:** no se repitió la llamada real de chat porque DeepSeek sigue sin saldo. La integración en vivo con el modelo real permanece **NO DETERMINABLE** hasta que se recargue la cuenta.

**No se aplicó ninguna corrección.** T25 termina con este informe.

**STOP ABSOLUTO.**
