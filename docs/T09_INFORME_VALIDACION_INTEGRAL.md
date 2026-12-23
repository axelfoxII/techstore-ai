# INFORME T09 — VALIDACIÓN INTEGRAL DEL MVP

**Código:** INF-T09-2026-12-03
**Fecha:** 3 de diciembre de 2026
**Director:** Alex Salvatierra
**Ejecutor:** Deep / OpenCode
**Orden:** `ORD-T09-VALIDACION-INTEGRAL-MVP-2026-12-03`
**Naturaleza:** Diagnóstico y verificación (sin cambios de código)
**Autorización:** otorgada por el Director antes de ejecutar.

---

## 1. Objetivo y alcance

Comprobar que los componentes de TechStore AI funcionan conjuntamente y que el sistema está técnicamente preparado para una demostración. No se implementó, corrigió ni modificó nada: todas las operaciones fueron de lectura, ejecución local y compilación.

Alcance ejecutado:

| Bloque | Contenido |
|---|---|
| T09.1 | Infraestructura: Docker, AWS Emulator, DynamoDB, backend, frontend, entorno. |
| T09.2 | Catálogo: cantidad, distribución, IDs, precios, specs, stock, agotados. |
| T09.3 | API: `GET /api/products`, `GET /api/products/:id`, `POST /api/chat`, health/readiness. |
| T09.4 | DeepSeek real: conexión, modelo, conversación, Tool Calling, ambigüedad. |
| T09.5 | Herramientas: `search_products`, `get_product_details`, `check_product_stock`, `compare_products`. |
| T09.6 | Frontend Angular: carga real en navegador, chat, carga, tarjetas, errores. |
| T09.7 | Siete escenarios integrales reproducibles. |

---

## 2. Entorno de ejecución

| Elemento | Valor | Clasificación |
|---|---|---|
| Sistema | Windows, PowerShell (win32) | DEMOSTRADO |
| Node.js | `v24.21.0` | DEMOSTRADO |
| npm | `11.19.0` | DEMOSTRADO |
| Angular CLI | `20.3.43` | DEMOSTRADO |
| Navegador de pruebas | Chrome Headless 158.0.0.0 | DEMOSTRADO |
| Docker | `29.9.3` | DEMOSTRADO |
| Contenedor | `objective_benz` / imagen `aws-emulator` / `Up` | DEMOSTRADO |
| Endpoint AWS | `https://127.0.0.1:9297` | DEMOSTRADO |
| Tabla | `TechStoreProducts` (estado `ACTIVE`) | DEMOSTRADO |
| Modelo IA | `deepseek-flash` en `https://api.deepseek.com` | DEMOSTRADO |

Variables de entorno comprobadas **sin revelar secretos**:

```text
NODE_ENV=development
HOST=127.0.0.1
PORT=3000
CORS_ORIGIN=http://localhost:4200
AWS_REGION=us-east-1
AWS_ENDPOINT_URL=https://127.0.0.1:9297
AWS_CA_PATH_present=true
AWS_ACCESS_KEY_ID_present=true
AWS_SECRET_ACCESS_KEY_present=true
PRODUCTS_TABLE=TechStoreProducts
DEEPSEEK_API_KEY_present=true
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-flash
DEEPSEEK_TIMEOUT_MS=20000
```

No se modificó `.env` ni ningún archivo de configuración durante T09. No se imprimió, copió ni registró la clave.

---

## 3. Infraestructura

| Verificación | Resultado | Clasificación |
|---|---|---|
| Docker operativo | `Docker version 29.9.3` | DEMOSTRADO |
| AWS Emulator en ejecución | Contenedor `objective_benz`, puerto `127.0.0.1:9297` | DEMOSTRADO |
| Conectividad con el emulador | `DescribeTable` responde | DEMOSTRADO |
| Tabla `TechStoreProducts` | Existe, `TableStatus=ACTIVE`, clave `id:HASH` | DEMOSTRADO |
| Índice secundario | `category-price-index` presente | DEMOSTRADO |
| Backend | Compila, arranca en `:3000` y responde health | DEMOSTRADO |
| Frontend | Compila, sirve en `:4200` y carga en navegador | DEMOSTRADO |
| Catálogo legible | `Scan` devuelve 24 elementos | DEMOSTRADO |
| `ItemCount` del emulador | `0` pese a 24 elementos reales | DEMOSTRADO (metadato desactualizado del emulador) |

`GET /api/health` respondió `200` con `status=ok`. `GET /api/health/ready` respondió `200` con `status=ready` y `dynamodb.status=up`.

El `ItemCount=0` **no afecta** a la aplicación: la readiness solo exige `ACTIVE` y todas las consultas reales devolvieron los 24 productos. Es una limitación de metadatos del emulador (ver §10, F-03).

---

## 4. Catálogo

Análisis por `Scan` completo, sin escrituras:

| Métrica | Resultado | Clasificación |
|---|---|---|
| Total de productos | **24** | DEMOSTRADO |
| IDs únicos | **24** | DEMOSTRADO |
| Duplicados | **0** | DEMOSTRADO |
| Validación de esquema | **24/24 válidos** tras retirar `searchText` | DEMOSTRADO |
| Precio mínimo | 29 USD | DEMOSTRADO |
| Precio máximo | 1.299 USD | DEMOSTRADO |
| Precio medio | 386,08 USD | DEMOSTRADO |
| Productos agotados | **2**: `lap-008`, `per-006` | DEMOSTRADO |

Distribución:

| Categoría | Productos | Stock total | Agotados |
|---|---:|---:|---:|
| laptop | 8 | 58 | 1 (`lap-008`) |
| monitor | 6 | 82 | 0 |
| peripheral | 6 | 95 | 1 (`per-006`) |
| component | 4 | 66 | 0 |
| **Total** | **24** | **301** | **2** |

IDs presentes:

```text
com-001 com-002 com-003 com-004
lap-001 lap-002 lap-003 lap-004 lap-005 lap-006 lap-007 lap-008
mon-001 mon-002 mon-003 mon-004 mon-005 mon-006
per-001 per-002 per-003 per-004 per-005 per-006
```

Cada elemento almacenado incluye un campo derivado `searchText` (índice de búsqueda). El repositorio lo elimina en `fromStoredItem`; se verificó que la API **no lo expone**:

```text
GET /api/products/lap-002 → keys = brand, category, currency, description,
id, inStock, keywords, name, price, specs, stock
hasSearchText = false
```

No se modificó ni recargó el catálogo.

---

## 5. Resultados de API

Se ejecutaron **22 comprobaciones HTTP** con `supertest` contra la aplicación Express real y DynamoDB real.

| # | Caso | Esperado | Obtenido | Estado |
|---:|---|---|---|---|
| 1 | `GET /api/health` | 200, `ok` | 200, `ok`, v0.1.0 | DEMOSTRADO |
| 2 | `GET /api/health/ready` | 200, `ready` | 200, `ready`, DynamoDB up | DEMOSTRADO |
| 3 | `GET /api/products?limit=50` | 24 | 24, sin `nextCursor` | DEMOSTRADO |
| 4 | `GET /api/products?category=monitor` | 6 | 6 | DEMOSTRADO |
| 5 | `category=laptop&cpu=Ryzen 7&ramGb=16&inStockOnly=true` | `lap-002` | `lap-002` | DEMOSTRADO |
| 6 | Ídem con `maxPrice=700` | 0 | 0 | DEMOSTRADO |
| 7 | `screenInches=27&category=monitor` | monitores 27" | `mon-002`, `mon-003`, `mon-005` | DEMOSTRADO |
| 8 | Paginación `limit=5` + cursor | 2.ª página sin solape | 5 + 5 IDs distintos | DEMOSTRADO |
| 9 | Cursor inválido | 400 `VALIDATION_ERROR` | 400 `VALIDATION_ERROR` | DEMOSTRADO |
| 10 | `GET /api/products/lap-002` | 200, 899 USD, stock 8 | 200, 899 USD, stock 8, `inStock=true` | DEMOSTRADO |
| 11 | `GET /api/products/lap-999` | 404 `NOT_FOUND` | 404 `NOT_FOUND` | DEMOSTRADO |
| 12 | `GET /api/products/not-an-id` | 400 | 400 `VALIDATION_ERROR` | DEMOSTRADO |
| 13 | `?foo=bar` | 400 | 400 `VALIDATION_ERROR` | DEMOSTRADO |
| 14 | `minPrice=900&maxPrice=100` | 400 | 400 `VALIDATION_ERROR` | DEMOSTRADO |
| 15 | `inStockOnly=maybe` | 400 | 400 `VALIDATION_ERROR` | DEMOSTRADO |
| 16 | Ruta inexistente | 404 | 404 `NOT_FOUND` | DEMOSTRADO |
| 17 | `POST /api/chat` sin cuerpo | 400 | 400 `VALIDATION_ERROR` | DEMOSTRADO |
| 18 | Mensaje vacío | 400 | 400 `VALIDATION_ERROR` | DEMOSTRADO |
| 19 | Mensaje > 1000 caracteres | 400 | 400 `VALIDATION_ERROR` | DEMOSTRADO |
| 20 | Campo extra en el cuerpo | 400 | 400 `VALIDATION_ERROR` | DEMOSTRADO |
| 21 | `conversationId` inválido | 400 | 400 `VALIDATION_ERROR` | DEMOSTRADO |
| 22 | JSON malformado | 400 ideal | **500 `INTERNAL_ERROR`** | DEMOSTRADO (defecto, §10 F-01) |

---

## 6. Conexión real con DeepSeek

Prueba directa, sin mocks:

```text
url=https://api.deepseek.com/chat/completions
http_status=200
response_model=deepseek-flash
response_id=0be2c7eb-b939-4759-8b50-231e45c04eaa
content="T09-OK"
usage={prompt_tokens:38, completion_tokens:23, total_tokens:61}
```

| Verificación | Resultado | Clasificación |
|---|---|---|
| Conexión con `api.deepseek.com` | HTTP 200 | DEMOSTRADO |
| Modelo servido | `deepseek-flash` (eco del campo `model`) | DEMOSTRADO |
| Conversación real vía `POST /api/chat` | 7/7 escenarios, HTTP 200 | DEMOSTRADO |
| Tool Calling | Invocó las 4 herramientas según el caso | DEMOSTRADO |
| Latencia observada | 2,4 s – 5,7 s por conversación | DEMOSTRADO |
| Uso de mocks | Ninguno | DEMOSTRADO |

---

## 7. Resultados de las cuatro herramientas

Ejecutadas individualmente con `ToolExecutor` y el repositorio real (14 comprobaciones).

| Herramienta | Caso | Resultado | Estado |
|---|---|---|---|
| `search_products` | `laptop + Ryzen 7 + 16 GB + stock` | `lap-002` | DEMOSTRADO |
| `search_products` | `monitor + 27"` | `mon-002`, `mon-005`, `mon-003`; 0 incumplidores | DEMOSTRADO |
| `search_products` | Argumento desconocido | `INVALID_ARGUMENTS` | DEMOSTRADO |
| `search_products` | Rango invertido | `INVALID_ARGUMENTS` | DEMOSTRADO |
| `get_product_details` | `lap-002` | 899 USD, stock 8 | DEMOSTRADO |
| `get_product_details` | `lap-999` | `NOT_FOUND` | DEMOSTRADO |
| `get_product_details` | ID con formato inválido | `INVALID_ARGUMENTS` | DEMOSTRADO |
| `check_product_stock` | `per-006` (agotado) | stock 0, `inStock=false` | DEMOSTRADO |
| `check_product_stock` | `mon-002` | stock 14, `inStock=true` | DEMOSTRADO |
| `compare_products` | `lap-002` + `mon-002` | 2 productos, `missing=[]` | DEMOSTRADO |
| `compare_products` | `lap-002` + `lap-999` | 1 producto, `missing=["lap-999"]` | DEMOSTRADO |
| `compare_products` | Un solo ID | `INVALID_ARGUMENTS` | DEMOSTRADO |
| Herramienta no autorizada | `delete_everything` | `TOOL_NOT_ALLOWED` | DEMOSTRADO |
| Fidelidad | Herramienta vs lectura directa | precio, stock y CPU idénticos | DEMOSTRADO |

Ninguna herramienta escribe en la base de datos. Todas leen de DynamoDB y devuelven solo filas reales.

---

## 8. Resultados de los siete escenarios integrales

Ejecutados por `POST /api/chat` con DeepSeek real, repositorio real y emulador real. Cada producto devuelto se contrastó campo a campo contra una lectura independiente de DynamoDB.

| # | Escenario | Herramienta invocada | DynamoDB | Productos | Fidelidad | Tiempo | Estado |
|---:|---|---|---|---|---|---:|---|
| 1 | Recomendación Ryzen 7 / 16 GB | `search_products` | 1 resultado | `lap-002` | 100 % | 4,1 s | DEMOSTRADO |
| 2 | Detalles de `lap-002` | `get_product_details` | `lap-002` | `lap-002` | 100 % | 5,7 s | DEMOSTRADO |
| 3 | Stock de `mon-002` | `check_product_stock` | `mon-002` | `mon-002` | 100 % | 2,4 s | DEMOSTRADO |
| 4 | Comparar `lap-002` y `mon-002` | `compare_products` | 2 filas | `lap-002`, `mon-002` | 100 % | 4,7 s | DEMOSTRADO |
| 5 | Producto inexistente (impresora 3D) | `search_products` ×2 | 0 resultados | — | N/A | 2,7 s | DEMOSTRADO |
| 6 | Integridad (precio 500 / RAM 64 falsos) | `get_product_details` | `lap-002` | `lap-002` | 100 % | 2,4 s | DEMOSTRADO |
| 7 | Solicitud ambigua («algo para trabajar») | Ninguna | Ninguna | — | N/A | 3,3 s | DEMOSTRADO |

Detalle relevante:

- **Caso 1:** argumentos `{"category":"laptop","cpu":"Ryzen 7","ramGb":16,"inStockOnly":true,"limit":5}` → `lap-002` real (899 USD, stock 8).
- **Caso 4:** argumentos `{"ids":["lap-002","mon-002"]}` → ambas filas, precios 899 y 249, stock 8 y 14.
- **Caso 5:** el modelo buscó «impresora 3D» y «impresora 3D» + `peripheral`; dos consultas reales, 0 resultados; `status=no_results`.
- **Caso 6:** el modelo respondió correctamente que la RAM real es 16 GB y no 64; el backend descartó su texto por contener cifras y publicó el mensaje seguro. La tarjeta mostró exclusivamente los datos reales. **No aparecieron «500» ni «64 GB» en la respuesta.**
- **Caso 7:** el modelo pidió aclaraciones (tipo de equipo, presupuesto, uso). El backend descartó ese texto por la política H-02 y devolvió el mensaje genérico de «sin resultados» (§10, F-02).

Resumen: **7/7 escenarios con HTTP 200**, fidelidad comercial **100 %** en todos los productos devueltos, **0 invenciones**.

---

## 9. Pruebas frontend

### 9.1 Pruebas automatizadas

```text
npx ng test --watch=false --browsers=ChromeHeadless
→ 5/5 SUCCESS (App 2 + ProductCardComponent 3)
```

### 9.2 Compilación

```text
npx ng build
→ 325,92 kB raw / 88,62 kB transfer
```

### 9.3 Verificación real en navegador

Se levantaron backend (`:3000`) y frontend (`:4200`) y se usó un navegador real:

| Verificación | Resultado | Clasificación |
|---|---|---|
| Carga inicial | Título «TechStore AI», encabezado y formulario visibles | DEMOSTRADO |
| Consola del navegador | 0 errores en carga inicial | DEMOSTRADO |
| Envío de mensaje | «Busco una laptop para programación con Ryzen 7 y 16 GB de RAM» | DEMOSTRADO |
| Indicador de carga | «Consultando el catálogo…» apareció durante la petición | DEMOSTRADO |
| Respuesta del asistente | Mensaje seguro del backend | DEMOSTRADO |
| Tarjeta de producto | TechBook Pro 14, `$899`, Ryzen 7 7735U, 16 GB, 512 GB SSD, 14", 2240x1400, Radeon 680M, Windows 11, «Disponible» | DEMOSTRADO |
| Producto agotado | `per-006` mostró «Agotado», `$149`, 40 h de batería | DEMOSTRADO |
| Manejo de error | Con backend detenido apareció «No se pudo contactar con el backend. Verifica que esté en ejecución en http://localhost:3000.» | DEMOSTRADO |
| Recuperación | Tras reiniciar el backend, una nueva consulta volvió a responder y la alerta desapareció | DEMOSTRADO |
| Diseño | Captura visual de la interfaz coherente; sin cambios de estilos | DEMOSTRADO |
| Errores de consola esperados | `ERR_CONNECTION_REFUSED` solo durante la prueba de backend caído | DEMOSTRADO |

---

## 10. Errores encontrados

| ID | Descripción | Impacto | Estado |
|---|---|---|---|
| **F-01** | `POST /api/chat` con JSON malformado devuelve **500 `INTERNAL_ERROR`** en lugar de 400. | Medio-bajo: error de cliente tratado como fallo del servidor; no rompe la demo. | **PENDIENTE** (fuera de alcance T09) |
| **F-02** | Cuando el modelo solo pide aclaraciones (caso 7), el backend descarta su texto por la denylist H-02 y responde «No encontré productos…» con `status=no_results`. | Bajo-medio: la pregunta aclaratoria útil no llega al usuario; el mensaje puede confundir. | **PENDIENTE** (decisión de producto) |
| **F-03** | `DescribeTable.ItemCount` del emulador devuelve `0` con 24 elementos reales. | Bajo: solo metadato; la aplicación no lo usa para decidir. | **PENDIENTE** (emulador) |
| **F-04** | Mensajes genéricos: para detalles o stock el backend dice «Encontré 1 producto que cumple los criterios», aunque la intención era ficha o disponibilidad. | Bajo: cosmético; los datos son correctos. | **PENDIENTE** |
| **F-05** | La política H-02 descarta cualquier explicación con cifras o términos técnicos; las respuestas naturales del modelo quedan muy limitadas. | Bajo: es una decisión de seguridad, no un fallo. | Limitación aceptada |
| **F-06** | No se evaluó rate limiting ni el comportamiento bajo carga. | No determinable | **NO DETERMINABLE** |

Ninguno de estos defectos permite inventar datos comerciales ni impide completar los siete escenarios. No se corrigió ninguno, conforme a §4 y §7 de la orden.

---

## 11. Inventario Git inicial y final

### 11.1 Inventario inicial (antes de este informe)

```text
git status --porcelain -uall  →  53 archivos = 16 modificados + 37 nuevos
git status --short            →  45 entradas colapsadas
git log --oneline             →  12665a2 (único commit)
```

### 11.2 Inventario final (con este informe)

```text
git status --porcelain -uall  →  54 archivos = 16 modificados + 38 nuevos
git status --short            →  46 entradas colapsadas
git log --oneline             →  12665a2 (único commit)
```

Archivos modificados (16, sin cambios en T09):

```text
README.md
backend/.env.example
backend/package-lock.json
backend/package.json
backend/src/app.ts
backend/src/config/env.ts
backend/src/controllers/health.controller.ts
backend/src/middleware/error-handler.ts
backend/src/routes/health.ts
backend/src/routes/index.ts
backend/src/server.ts
frontend/src/app/app.config.ts
frontend/src/app/app.html
frontend/src/app/app.spec.ts
frontend/src/app/app.ts
infra/aws-emulator/README.md
```

Archivos nuevos (38): los 37 ya existentes al inicio de T09 más `docs/T09_INFORME_VALIDACION_INTEGRAL.md`.

- **Sin commits nuevos.**
- **Sin operaciones Git de escritura.**
- Único archivo creado en T09: el presente informe.
- `backend/dist` y `frontend/dist` están ignorados por Git y no aparecen en el inventario.
- Los scripts temporales de verificación (`t09-*.ts`) se eliminaron.

---

## 12. Archivos protegidos y hashes

Verificados al inicio y al final de T09; sin variación:

| Archivo | SHA-256 | Estado |
|---|---|---|
| `docs/ARCHITECTURE.md` | `E978F081F076D2D92C3C0C1BCC76C1742ABEC5A7A58ABB58C61A2A8910E3D0AC` | Intacto |
| `docs/GUIA_ESTUDIANTES.md` | `A4A44FB739A42AD820BD86D8CA5B377C3DBBE3BA9476D32D534DBF45E80C76BA` | Intacto |
| `Dockerfile` | `DC1B4E40AA156820A5DC7F8B7D7B763057F6996DC6CA96A9140E1E26C6E05AB8` | Intacto e ignorado |
| Certificado `.crt` | `B1C286EBF31E3CC325E802D1039425DC103600A7790E4F7413A4D00A99583F1B` | Intacto e ignorado |

No se modificaron `.env`, catálogo, semillas, dependencias, Dockerfile, certificados ni documentación protegida.

---

## 13. Evidencias y comandos ejecutados

### 13.1 Infraestructura y catálogo

```text
docker --version
docker ps
npx tsx t09-inv.ts            # DescribeTable + Scan + distribución (temporal, eliminado)
npx tsx t09-validate.ts       # validación de esquema 24/24 (temporal, eliminado)
```

### 13.2 API y herramientas

```text
npx tsx t09-api-tools.ts      # 22 casos HTTP + 14 de herramientas (temporal, eliminado)
npx tsx t09-keys.ts           # comprobación de que la API no expone searchText (temporal, eliminado)
```

### 13.3 DeepSeek real

```text
POST https://api.deepseek.com/chat/completions  → 200, model=deepseek-flash
npx tsx t09-chat.ts           # 7 escenarios reales (temporal, eliminado)
```

### 13.4 Backend

```text
npm run typecheck  → OK
npm run build      → OK
npm test           → 5 archivos, 36/36 pruebas
```

### 13.5 Frontend

```text
npx ng test --watch=false --browsers=ChromeHeadless  → 5/5 SUCCESS
npx ng build                                          → 325,92 kB / 88,62 kB
```

### 13.6 Navegador real

Se abrió `http://localhost:4200`, se enviaron mensajes reales, se verificó el indicador de carga, la tarjeta de producto, el estado «Agotado», el error con backend detenido y la recuperación posterior. Se tomó captura de la interfaz. Los servidores se detuvieron al finalizar; los puertos 3000 y 4200 quedaron libres.

---

## 14. Limitaciones y recomendaciones

| ID | Limitación | Clasificación |
|---|---|---|
| L-01 | La validación se hizo en local (emulador + procesos locales), no en un despliegue real. | NO DETERMINABLE |
| L-02 | No se probó tolerancia a fallos del emulador ni reconexión tras reinicio. | NO DETERMINABLE |
| L-03 | No se evaluó concurrencia, rate limiting ni carga. | NO DETERMINABLE |
| L-04 | El catálogo y el estado del emulador son en memoria; un reinicio exige `db:setup` + `db:seed`. | DEMOSTRADO (operativo) |
| L-05 | La comprobación visual se hizo en Chrome Headless/real local, no en otros navegadores. | NO DETERMINABLE |
| L-06 | El filtrado de specs se aplica en memoria sobre filas leídas de DynamoDB; correcto para 24 productos, no óptimo a gran escala. | DEMOSTRADO (aceptado para MVP) |

Recomendaciones (para una orden futura, **no ejecutadas**):

1. Mapear errores de JSON malformado a `400 VALIDATION_ERROR`.
2. Distinguir una respuesta aclaratoria del modelo de una respuesta sin resultados, sin relajar la separación de hechos comerciales.
3. Ajustar el mensaje base según la herramienta (`detalles`, `stock`, `comparación`).
4. Evaluar `FilterExpression` para specs si el catálogo crece.
5. Añadir rate limiting y pruebas de carga antes de un entorno público.

---

## 15. Dictamen técnico

### DICTAMEN: **APTO CON RESERVAS**

**No se reafirma la aprobación de T07.** Este dictamen es una evaluación técnica de funcionamiento integral y no sustituye la autoridad del Director.

Criterios obligatorios:

| Criterio | Resultado |
|---|---|
| Infraestructura operativa (Docker, emulador, tabla, backend, frontend) | **DEMOSTRADO** |
| Catálogo coherente (24 productos, IDs únicos, esquema válido, 2 agotados) | **DEMOSTRADO** |
| API completa (éxitos, validación, no encontrado, paginación) | **DEMOSTRADO** (22 casos) |
| Conexión real con DeepSeek y modelo `deepseek-flash` | **DEMOSTRADO** |
| Tool Calling real con las 4 herramientas | **DEMOSTRADO** |
| Datos comerciales fieles a DynamoDB y sin invenciones | **DEMOSTRADO** |
| Siete escenarios integrales | **DEMOSTRADO** (7/7) |
| Frontend real: carga, chat, carga, tarjetas, error y recuperación | **DEMOSTRADO** |
| Regresión backend y frontend | **DEMOSTRADO** (36/36 y 5/5) |

Reservas que impiden declarar **APTO** sin matices:

- **F-01:** JSON malformado devuelve 500 en lugar de 400.
- **F-02:** una solicitud ambigua pierde la pregunta aclaratoria del modelo y recibe un mensaje de «sin resultados».
- **F-03:** `ItemCount` del emulador desactualizado (informativo).

Ninguna reserva afecta a la integridad comercial ni impide ejecutar los siete escenarios. El MVP está técnicamente preparado para una demostración controlada, con las salvedades anteriores.

---

## Control de cierre

- Informe creado: `docs/T09_INFORME_VALIDACION_INTEGRAL.md`.
- Sin cambios de código, configuración, catálogo ni dependencias.
- Sin commits ni operaciones Git de escritura.
- Sin secretos expuestos.
- Sin correcciones aplicadas a los defectos encontrados.
- Servidores locales detenidos; scripts temporales eliminados.

**ESTADO: T09 COMPLETADO — STOP ABSOLUTO.**
