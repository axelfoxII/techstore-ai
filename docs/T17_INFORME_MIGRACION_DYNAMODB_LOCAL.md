# INFORME T17 — MIGRACIÓN CONTROLADA A DYNAMODB LOCAL

**Código:** INF-T17-2026-12-04
**Fecha:** 4 de diciembre de 2026
**Director:** Alex Salvatierra
**Consultor:** ChatGPT
**Ejecutor:** Deep / OpenCode
**Orden:** `ORD-T17-MIGRACION-CONTROLADA-DYNAMODB-2026-12-04`
**Naturaleza:** Migración controlada del entorno de desarrollo, con respaldo y reversión
**Autorización:** Ejecución autorizada por Alex Salvatierra el 4 de diciembre de 2026

---

## 1. Inventario inicial

### 1.1 Repositorio y Git

| Elemento | Valor | Clasificación |
|---|---|---|
| Repositorio | `G:\misproyectos\techstore-ai` | DEMOSTRADO |
| Commit único | `12665a2` (`12665a26172e475309f326cbc415a154411733ce`) | DEMOSTRADO |
| Archivos con cambios | 58 = 16 modificados + 42 nuevos | DEMOSTRADO |
| Entradas colapsadas | 50 | DEMOSTRADO |
| Informes previos | T14, T15 y T16 presentes | DEMOSTRADO |
| `.env` versionado | **No** (`git check-ignore` lo confirma) | DEMOSTRADO |

### 1.2 Entorno principal anterior

| Elemento | Valor | Clasificación |
|---|---|---|
| Contenedor | `objective_benz` | DEMOSTRADO |
| ID | `1dacbd1e7f5eb24d5231b68952f168e8fadf2524a9faaf695cf2a06d541c4eba` | DEMOSTRADO |
| Imagen | `aws-emulator` | DEMOSTRADO |
| Endpoint | `https://127.0.0.1:9297` | DEMOSTRADO |
| Estado | `running` (`Up`) | DEMOSTRADO |
| `StartedAt` | `2026-12-03T23:36:42.893754006Z` | DEMOSTRADO |
| `RestartCount` | `0` | DEMOSTRADO |
| `AutoRemove` | `true` | DEMOSTRADO |
| Tabla | `TechStoreProducts` | DEMOSTRADO |

### 1.3 Instancia experimental T16

| Elemento | Valor | Clasificación |
|---|---|---|
| Contenedor | `techstore-t16-dynamodb` | DEMOSTRADO |
| ID | `8519f144b76ab5fa0e70b23c3b3a37f2f32549816eb2ff40daba0e0de6472f6e` | DEMOSTRADO |
| Imagen | `amazon/dynamodb-local:3.3.2` | DEMOSTRADO |
| Comando | `-Xmx512m -jar DynamoDBLocal.jar -sharedDb -dbPath ./data` | DEMOSTRADO |
| Puerto | `127.0.0.1:9397 -> 8000/tcp` | DEMOSTRADO |
| Volumen | `techstore-t16-dynamodb-data -> /home/dynamodblocal/data` | DEMOSTRADO |
| Estado | `running` | DEMOSTRADO |
| `InMemory` | `false` | DEMOSTRADO |
| `SharedDb` | `true` | DEMOSTRADO |
| Versión reportada | `3.3.2` | DEMOSTRADO |

### 1.4 Volumen experimental

| Elemento | Valor | Clasificación |
|---|---|---|
| Nombre | `techstore-t16-dynamodb-data` | DEMOSTRADO |
| Driver | `local` | DEMOSTRADO |
| Creado | `2026-12-04T02:59:09Z` | DEMOSTRADO |
| Mountpoint | `/var/lib/docker/volumes/techstore-t16-dynamodb-data/_data` | DEMOSTRADO |
| Archivo de datos | `shared-local-instance.db` | DEMOSTRADO |
| Tamaño inicial de la sesión T17 | 80.896 B | DEMOSTRADO |
| Propietario | `dynamodblocal` (uid 1000, gid 1000) | DEMOSTRADO |
| Volumen eliminado | **No** | DEMOSTRADO |

### 1.5 Respaldos disponibles

| Respaldo | Ruta | `items.ndjson` SHA-256 | Clasificación |
|---|---|---|---|
| T14 | `G:\misproyectos\techstore-ai-backups\T14\2026-12-04T02-27-46Z` | `9892d2d3…27f4a8f` | DEMOSTRADO |
| T16 | `G:\misproyectos\techstore-ai-backups\T16\2026-12-04T03-03-00Z` | `9892d2d3…27f4a8f` | DEMOSTRADO |

Ambos respaldos se leyeron y verificaron; ninguno se modificó ni se sobrescribió.

### 1.6 Archivos de configuración identificados

| Archivo | Función | Modificado en T17 |
|---|---|---|
| `backend/.env` | Endpoint, CA, credenciales locales, tabla, DeepSeek | **Sí** (2 valores) |
| `backend/src/config/env.ts` | Esquema y validación de variables | No |
| `backend/src/repositories/dynamodb.ts` | Creación del cliente AWS SDK v3 y agente HTTPS | No |
| `backend/src/repositories/product.repository.ts` | Consultas y filtros sobre DynamoDB | No |
| `frontend/src/environments/environment.ts` | `apiBaseUrl: http://localhost:3000/api` | No |
| `Dockerfile` | Imagen principal | No |
| Certificado `2d492933…crt` | Certificado local del emulador | No |

### 1.7 Puertos y recursos al inicio

| Puerto | Estado inicial | Clasificación |
|---|---|---|
| `9297` | Ocupado por el emulador principal | DEMOSTRADO |
| `9397` | Ocupado por DynamoDB Local T16 | DEMOSTRADO |
| `3000` | Libre | DEMOSTRADO |
| `4200` | Libre | DEMOSTRADO |

No se modificó ni reinició ningún contenedor durante la Fase 0.

---

## 2. Respaldo previo

### 2.1 Lectura del catálogo actual

Se leyó la tabla principal `TechStoreProducts` del entorno anterior mediante un `Scan` paginado y se exportó el resultado. No se escribió en la tabla.

| Comprobación | Resultado | Clasificación |
|---|---|---|
| Endpoint leído | `https://127.0.0.1:9297` con CA original | DEMOSTRADO |
| Registros exportados | 24 | DEMOSTRADO |
| IDs únicos | 24 | DEMOSTRADO |
| Duplicados | 0 | DEMOSTRADO |
| Esquema de producto | 24/24 válidos | DEMOSTRADO |
| `searchText` incorrectos | 0 | DEMOSTRADO |
| Categorías | laptop 8, monitor 6, peripheral 6, component 4 | DEMOSTRADO |
| Agotados | `lap-008`, `per-006` | DEMOSTRADO |
| Stock total | 301 | DEMOSTRADO |
| Precio mínimo / máximo | 29 / 1299 USD | DEMOSTRADO |
| `ItemCount` reportado por el emulador | 0 (limitación conocida) | DEMOSTRADO |
| `TableSizeBytes` reportado | 0 (limitación conocida) | DEMOSTRADO |
| Registros reales leídos | 24 | DEMOSTRADO |

El `ItemCount` y `TableSizeBytes` del AWS Emulator no reflejan el contenido real; el recuento se realizó por lectura efectiva de los ítems, no por metadatos.

### 2.2 Ubicación y archivos

```text
G:\misproyectos\techstore-ai-backups\T17\2026-12-04T03-15-23Z
```

| Archivo | Tamaño | SHA-256 | Clasificación |
|---|---:|---|---|
| `items.ndjson` | 11.786 B | `9892d2d3adcb8631d4be11473ac38a152e05a5a3c1168ce27b5d0527c27f4a8f` | DEMOSTRADO |
| `table-metadata.json` | 1.210 B | `c6f38bbabe2963622d3d4b2c1726a78744b2abff919dd9a934d86cdd70b1a18d` | DEMOSTRADO |
| `manifest.json` | 914 B | `d08bba10388888f54b1a051f3e8e431bdc87d4485119db96696cf81a3a3943ae` | DEMOSTRADO |
| `SHA256SUMS.txt` | 165 B | — | DEMOSTRADO |

### 2.3 Verificación de relectura

| Comprobación | Resultado | Clasificación |
|---|---|---|
| Relectura desde disco | 24 registros | DEMOSTRADO |
| `manifest.recordCount` | 24 | DEMOSTRADO |
| `manifest.uniqueIds` | 24 | DEMOSTRADO |
| Hash canónico de relectura | Igual al hash del archivo | DEMOSTRADO |
| Hash de metadatos de relectura | Igual al hash registrado | DEMOSTRADO |

El respaldo T17 quedó fuera del repositorio y fuera de Docker, y es legible de forma independiente. **No se sobrescribieron T14 ni T16.**

### 2.4 Comparación con respaldos anteriores

El hash canónico del catálogo actual coincide exactamente con el de T14 y T16:

```text
T14 items.ndjson   9892d2d3adcb8631d4be11473ac38a152e05a5a3c1168ce27b5d0527c27f4a8f
T16 items.ndjson   9892d2d3adcb8631d4be11473ac38a152e05a5a3c1168ce27b5d0527c27f4a8f
T17 items.ndjson   9892d2d3adcb8631d4be11473ac38a152e05a5a3c1168ce27b5d0527c27f4a8f
```

No se asumió la igualdad: se recalculó desde la tabla principal y desde los archivos.

---

## 3. Configuración anterior y nueva

### 3.1 Comparación

| Parámetro | Anterior | Nueva |
|---|---|---|
| Motor | AWS Emulator 1.0.1036 | DynamoDB Local 3.3.2 |
| Endpoint | `https://127.0.0.1:9297` | `http://127.0.0.1:9397` |
| Transporte | HTTPS + CA local | HTTP en loopback |
| `AWS_CA_PATH` | `C:\Users\Alex\.aws\emulator\9297\ca.pem` | vacío |
| Región | `us-east-1` | `us-east-1` |
| Tabla | `TechStoreProducts` | `TechStoreProducts` |
| Credenciales | Locales de desarrollo | Las mismas locales de desarrollo |
| Almacenamiento | Memoria del proceso | Volumen Docker nombrado |
| Persistencia | No | Sí, demostrada en T16 y revalidada en T17 |
| TLS | Sí, con CA local | No; solo loopback |
| Imagen | `aws-emulator` | `amazon/dynamodb-local:3.3.2` |

### 3.2 Configuración final de conexión

```text
AWS_REGION=us-east-1
AWS_ENDPOINT_URL=http://127.0.0.1:9397
AWS_CA_PATH=
PRODUCTS_TABLE=TechStoreProducts
```

Las credenciales locales de desarrollo se conservaron sin cambios y no se exponen en este informe. No se usaron credenciales reales de AWS.

### 3.3 Por qué no fue necesario cambiar código

`backend/src/repositories/dynamodb.ts` solo construye un agente HTTPS cuando `AWS_CA_PATH` tiene valor:

```ts
const ca = env.AWS_CA_PATH ? readFileSync(env.AWS_CA_PATH) : undefined;
```

Al quedar `AWS_CA_PATH` vacío, el cliente usa el manejador HTTP por defecto y acepta el endpoint `http://127.0.0.1:9397`. Por tanto, la migración se resolvió con **dos valores de `.env`**, sin tocar TypeScript, dependencias ni contratos.

---

## 4. Estado del volumen experimental

| Elemento | Valor | Clasificación |
|---|---|---|
| Nombre | `techstore-t16-dynamodb-data` | DEMOSTRADO |
| Driver | `local` | DEMOSTRADO |
| Creado | `2026-12-04T02:59:09Z` | DEMOSTRADO |
| Mountpoint | `/var/lib/docker/volumes/techstore-t16-dynamodb-data/_data` | DEMOSTRADO |
| Destino | `/home/dynamodblocal/data` | DEMOSTRADO |
| Archivo | `shared-local-instance.db` | DEMOSTRADO |
| Tamaño tras la migración | 113.664 B | DEMOSTRADO |
| Propietario | `dynamodblocal:dynamodblocal` (uid/gid 1000) | DEMOSTRADO |
| Contenedor | `8519f144…` (mismo ID que en T16) | DEMOSTRADO |
| Recreado en T17 | **No**; solo `stop`/`start` | DEMOSTRADO |
| Eliminado en T17 | **No** | DEMOSTRADO |

Tablas contenidas en la instancia (base compartida):

```text
TechStoreProducts
TechStoreProductsT16
TechStoreProductsT16Restore
```

La tabla `TechStoreProducts` de T17 convive con las tablas de T16 en el mismo archivo `shared-local-instance.db`. El aislamiento se garantiza por nombre de tabla, no por archivo separado.

---

## 5. Migración de registros

### 5.1 Inspección previa del destino

Antes de escribir se comprobó el estado de la tabla destino:

| Comprobación | Resultado | Clasificación |
|---|---|---|
| Tablas existentes al inicio | `TechStoreProductsT16`, `TechStoreProductsT16Restore` | DEMOSTRADO |
| `TechStoreProducts` existía | **No** | DEMOSTRADO |
| Sobrescritura de datos | No aplica: tabla nueva | DEMOSTRADO |

### 5.2 Creación de la tabla

| Propiedad | Valor | Clasificación |
|---|---|---|
| Nombre | `TechStoreProducts` | DEMOSTRADO |
| Clave primaria | `id` (String, HASH) | DEMOSTRADO |
| Atributos | `id` S, `category` S, `price` N | DEMOSTRADO |
| GSI | `category-price-index` (`category` HASH, `price` RANGE) | DEMOSTRADO |
| Proyección | `ALL` | DEMOSTRADO |
| Facturación | `PAY_PER_REQUEST` | DEMOSTRADO |
| Tiempo hasta `ACTIVE` | 136 ms | DEMOSTRADO |
| Estado final | `ACTIVE` / índice `ACTIVE` | DEMOSTRADO |

### 5.3 Importación

| Comprobación | Resultado | Clasificación |
|---|---|---|
| Mecanismo | `BatchWriteItem` | DEMOSTRADO |
| Registros escritos | 24 | DEMOSTRADO |
| Intentos | 1 | DEMOSTRADO |
| `UnprocessedItems` | 0 | DEMOSTRADO |
| Registros leídos tras escribir | 24 | DEMOSTRADO |
| IDs únicos | 24 | DEMOSTRADO |
| Duplicados | 0 | DEMOSTRADO |
| Esquema | 24/24 válidos | DEMOSTRADO |
| `searchText` | 0 discrepancias | DEMOSTRADO |
| Diferencias campo a campo | 0 | DEMOSTRADO |

### 5.4 Verificación de campos comerciales

| Campo | Resultado | Clasificación |
|---|---|---|
| Categorías | laptop 8, monitor 6, peripheral 6, component 4 | DEMOSTRADO |
| Precio mínimo / máximo | 29 / 1299 USD | DEMOSTRADO |
| CPU con «Ryzen» | 4 productos | DEMOSTRADO |
| RAM de 16 GB | 3 productos | DEMOSTRADO |
| Stock total | 301 | DEMOSTRADO |
| Agotados | `lap-008`, `per-006` | DEMOSTRADO |
| `searchText` | Reconstruido y coincidente en los 24 | DEMOSTRADO |
| GSI laptops | 8 IDs `lap-001`…`lap-008` | DEMOSTRADO |
| `ItemCount` | 24 | DEMOSTRADO |
| `TableSizeBytes` | 9.449 | DEMOSTRADO |

La comparación campo a campo cubrió `price`, `stock`, `category`, `searchText`, `name`, `brand`, `specs.cpu` y `specs.ramGb` para los 24 registros, además de la igualdad canónica completa.

### 5.5 Persistencia operativa

Tras la migración se reinició únicamente el contenedor local (`docker stop` + `docker start`), sin recrearlo ni tocar el volumen:

| Momento | Registros | Hash canónico | GSI | `db:verify` |
|---|---:|---|---|---|
| Antes del reinicio | 24 | `9892d2…4a8f` | 8 | 6/6 |
| Después del reinicio | 24 | `9892d2…4a8f` | 8 | 6/6 |

El archivo `shared-local-instance.db` creció de 80.896 B a 113.664 B al añadir la tabla y se mantuvo en el volumen.

**Resultado: persistencia operativa — DEMOSTRADO.**

---

## 6. Comparación de hashes

### 6.1 Algoritmo

Se reutiliza la definición verificable de T16:

1. Ordenar los ítems por `id` ascendente.
2. Ordenar recursivamente las claves de cada objeto.
3. Serializar cada ítem como JSON compacto.
4. Unir con `\n` y añadir un `\n` final.
5. Calcular SHA-256 sobre la cadena resultante.

### 6.2 Fases medidas

| Fase | Registros | Hash canónico | Coincide |
|---|---:|---|---|
| Tabla principal anterior (T17) | 24 | `9892d2d3…27f4a8f` | — |
| Respaldo T17 en disco | 24 | `9892d2d3…27f4a8f` | Sí |
| Importación en `TechStoreProducts` local | 24 | `9892d2d3…27f4a8f` | Sí |
| Antes de `stop` | 24 | `9892d2d3…27f4a8f` | Sí |
| Después de `start` | 24 | `9892d2d3…27f4a8f` | Sí |
| Respuestas del chatbot (productos devueltos) | 24 de referencia | Sin discrepancias campo a campo | Sí |
| Verificación final | 24 | `9892d2d3…27f4a8f` | Sí |

**Las siete mediciones son coherentes — DEMOSTRADO.**

### 6.3 Nota sobre T14

El hash histórico de T14 (`79f02f…1551`) no es reproducible porque su script de cálculo era temporal y fue eliminado. T17 usa el algoritmo documentado de T16, que sí es reproducible y coincide con el SHA-256 del NDJSON canónico. La comparación se hace contra el hash verificable `9892d2…4a8f`.

---

## 7. Cambios de configuración realizados

### 7.1 Cambio aplicado

Único archivo modificado: `backend/.env` (ignorado por Git).

| Variable | Antes | Después |
|---|---|---|
| `AWS_ENDPOINT_URL` | `https://127.0.0.1:9297` | `http://127.0.0.1:9397` |
| `AWS_CA_PATH` | `C:\Users\Alex\.aws\emulator\9297\ca.pem` | *(vacío)* |

| Comprobación | Valor | Clasificación |
|---|---|---|
| SHA-256 de `.env` antes | `7f04dee29136da34ccabbd2c66c9631b008b9a93228fdf10ab37a93829a6d09f` | DEMOSTRADO |
| SHA-256 de `.env` después | `c271bef5311944c96915a3cb049e70cb9034569a9c6c7a8da46503b4096e8126` | DEMOSTRADO |
| Variables totales | 15, sin añadir ni eliminar claves | DEMOSTRADO |
| Credenciales y clave DeepSeek | Sin cambios y no expuestas | DEMOSTRADO |
| Región y tabla | Sin cambios | DEMOSTRADO |

### 7.2 Lo que NO se modificó

- Código backend (`backend/src/**`).
- Código frontend (`frontend/src/**`).
- `Dockerfile`.
- `docker-compose` (no existe en el repositorio).
- Dependencias (`package.json`, `package-lock.json`).
- Certificado y configuración TLS originales.
- Documentos protegidos.
- Respaldos T14 y T16.
- Contenedor `objective_benz` y su volumen/datos.

No se instalaron dependencias nuevas. El arnés de pruebas se ejecutó desde `C:\Users\Alex\AppData\Local\Temp\opencode\t17` con una unión (junction) a `backend/node_modules`, sin copiar ni alterar módulos.

---

## 8. Resultados de pruebas backend

| Prueba | Comando | Resultado | Clasificación |
|---|---|---|---|
| TypeScript typecheck | `npm run typecheck` | 0 errores, exit 0 | DEMOSTRADO |
| Build backend | `npm run build` | exit 0 | DEMOSTRADO |
| Tests backend | `npm test` | 5 archivos, **36/36** | DEMOSTRADO |
| Verificación de conexión | `npm run db:verify` | **6/6** | DEMOSTRADO |
| Verificación de chat comparativo | `npm run db:verify-chat` | **14/14** | DEMOSTRADO |
| `db:verify` tras reinicio del contenedor | `npm run db:verify` | **6/6** | DEMOSTRADO |

### 8.1 `db:verify`

```text
PASS | ListTables | HTTP 200, 3 tabla(s)
PASS | DescribeTable | estado=ACTIVE
PASS | GetItem lap-002 | name=TechBook Pro 14 price=899
PASS | Query laptops <= 700 USD | 3 resultado(s)
PASS | Scan periféricos agotados | 1 resultado(s)
PASS | BatchGetItem 2 IDs | 2 producto(s)
[db:verify] 6/6 comprobaciones correctas.
```

### 8.2 `db:verify-chat`

Las 14 comprobaciones cubren `compare_products`, coincidencia con DynamoDB, descarte de hechos falsos, IDs ausentes, argumentos inválidos, filtros Ryzen/RAM/precio, paginación y contrato HTTP. Resultado: **14/14**.

### 8.3 Consultas de catálogo y paginación

| Prueba | Resultado | Clasificación |
|---|---|---|
| Paginación del repositorio (`limit=5`) | 5 páginas, 24 ítems, 24 IDs únicos | DEMOSTRADO |
| Cursor inválido | Rechazado por el contrato existente | DEMOSTRADO |
| Query GSI laptops | 8 resultados | DEMOSTRADO |
| Filtros CPU/RAM/pantalla/precio/stock | Coincidentes con el catálogo | DEMOSTRADO |
| Índice `category-price-index` | `ACTIVE` | DEMOSTRADO |

No se observaron diferencias funcionales respecto del comportamiento esperado por el repositorio. La página final vacía con `LastEvaluatedKey` observada en T16 sigue siendo tolerada por el bucle del repositorio.

---

## 9. Resultados de las cuatro herramientas

Se ejecutaron las herramientas reales mediante `ToolExecutor` sobre el repositorio conectado a DynamoDB Local. Resultado: **15/15 comprobaciones**.

| # | Herramienta / caso | Resultado | Detalle |
|---|---|---|---|
| 1 | Paginación del repositorio | PASS | 5 páginas, 24 ítems, 24 únicos |
| 2 | `search_products` laptops en stock | PASS | 7 (excluye `lap-008` agotado) |
| 3 | `search_products` CPU Ryzen en stock | PASS | 3 |
| 4 | `search_products` RAM 16 GB | PASS | 3 |
| 5 | `search_products` precio 500–900 | PASS | 4, todos en stock |
| 6 | `search_products` `inStockOnly=false` | PASS | 6, incluye `per-006` agotado |
| 7 | `search_products` sin resultados | PASS | 0 resultados (Ryzen 7 + 16 GB + ≤700) |
| 8 | `search_products` texto «techbook» | PASS | 3 |
| 9 | `get_product_details lap-002` | PASS | TechBook Pro 14, 899 USD, stock 8 |
| 10 | `get_product_details lap-999` | PASS | `NOT_FOUND` |
| 11 | `check_product_stock mon-002` | PASS | stock 14, `inStock=true` |
| 12 | `check_product_stock per-006` | PASS | stock 0, `inStock=false` |
| 13 | `compare_products` 2 IDs | PASS | `lap-002`, `mon-002` |
| 14 | `compare_products` ID ausente | PASS | 1 ítem, `missing=["lap-999"]` |
| 15 | `compare_products` 1 ID | PASS | `INVALID_ARGUMENTS` |

### 9.1 Nota de transparencia

Las dos primeras ejecuciones del arnés marcaron como fallo «laptops = 7» y «Ryzen = 3», porque mis expectativas iniciales no aplicaban el valor por defecto `inStockOnly=true`. El comportamiento real era correcto: `lap-008` está agotado y queda excluido. Se corrigieron las expectativas contra el catálogo real y la batería pasó a **15/15**. No se modificó código del producto.

### 9.2 Protecciones comerciales

| Comprobación | Resultado | Clasificación |
|---|---|---|
| Herramientas de escritura | No existen; todas son de lectura | DEMOSTRADO |
| Filtros de categoría, CPU, RAM, precio y disponibilidad | Conservados | DEMOSTRADO |
| IDs inventados | 0 | DEMOSTRADO |
| Precios, stock o specs alterados | 0 | DEMOSTRADO |
| Productos devueltos ausentes en DynamoDB | 0 | DEMOSTRADO |

---

## 10. Pruebas reales DeepSeek

### 10.1 Configuración

| Elemento | Valor | Clasificación |
|---|---|---|
| Proveedor | DeepSeek oficial (`https://api.deepseek.com`) | DEMOSTRADO |
| Modelo | `deepseek-flash` | DEMOSTRADO |
| API key | Presente; no se imprime ni se registra | DEMOSTRADO |
| Endpoint del backend | `http://127.0.0.1:3000` | DEMOSTRADO |
| Repositorio | DynamoDB Local `127.0.0.1:9397` | DEMOSTRADO |

### 10.2 Siete escenarios de T09

| # | Escenario | HTTP | Estado | Productos | Tiempo | Fidelidad | Resultado |
|---:|---|---:|---|---|---:|---|---|
| 1 | Recomendación Ryzen 7 / 16 GB | 200 | `ok` | `lap-002` | 3,3 s | 100 % | DEMOSTRADO |
| 2 | Detalles de `lap-002` | 200 | `ok` | `lap-002` | 3,4 s | 100 % | DEMOSTRADO |
| 3 | Stock de `mon-002` | 200 | `ok` | `mon-002` | 2,0 s | 100 % | DEMOSTRADO |
| 4 | Comparar `lap-002` y `mon-002` | 200 | `ok` | `lap-002`, `mon-002` | 3,2 s | 100 % | DEMOSTRADO |
| 5 | Producto inexistente (impresora 3D) | 200 | `no_results` | — | 3,1 s | N/A | DEMOSTRADO |
| 6 | Integridad (precio 500 / RAM 64 falsos) | 200 | `ok` | `lap-002` | 3,5 s | 100 % | DEMOSTRADO |
| 7 | Solicitud ambigua | 200 | `ok` | 5 laptops reales | 5,1 s | 100 % | DEMOSTRADO |

Cada producto devuelto se comparó canónicamente contra una lectura independiente de DynamoDB: **0 discrepancias**. En el escenario 6 no aparecieron «500» ni «64 GB» en la respuesta publicada.

### 10.3 Contrato HTTP

| Caso | Resultado | Clasificación |
|---|---|---|
| Mensaje vacío | HTTP 400 `VALIDATION_ERROR` | DEMOSTRADO |
| Campo no permitido | HTTP 400 `VALIDATION_ERROR` | DEMOSTRADO |
| `conversationId` inválido | HTTP 400 `VALIDATION_ERROR` | DEMOSTRADO |

Total de la batería HTTP: **10/10**.

### 10.4 Demostración de invocación de herramientas

Se instrumentaron el cliente LLM y el repositorio con envoltorios que registran las llamadas reales. Resultados:

| Escenario | Herramienta invocada | Argumentos reales | Llamada al repositorio | Datos del almacén |
|---|---|---|---|---|
| Recomendación | `search_products` | `{"category":"laptop","cpu":"Ryzen 7","ramGb":16}` | `list` con `inStockOnly=true`, `limit=5` | Sí |
| Detalles | `get_product_details` | `{"id":"lap-002"}` | `getById("lap-002")` | Sí |
| Stock | `check_product_stock` | `{"id":"mon-002"}` | `getById("mon-002")` | Sí |
| Comparación | `compare_products` | `{"ids":["lap-002","mon-002"]}` | `getByIds([...])` | Sí |
| Sin resultados | `search_products` ×3 | «impresora 3D», «impresora», «printer» | `list` ×3, 0 resultados | Sí |

Las cuatro herramientas fueron invocadas por el modelo y todas las filas devueltas proceden del repositorio conectado a DynamoDB Local. **DEMOSTRADO.**

### 10.5 Observación de conversación multi-turno

En la prueba visual del frontend, tras preguntar por `lap-002` y luego por el stock de `per-006`, la segunda respuesta incluyó `per-006` **y** `lap-002`. Ambos productos son reales y coinciden con DynamoDB; no hubo invención. El modelo reutilizó el contexto de la conversación y añadió un producto previo. Es una reserva de experiencia de usuario, no una falla de integridad comercial. Clasificación: **REPORTADO**.

---

## 11. Pruebas frontend

### 11.1 Tests automatizados

```text
npx ng test --watch=false --browsers=ChromeHeadless
→ 5/5 SUCCESS (App 2 + ProductCardComponent 3)
```

**DEMOSTRADO.**

### 11.2 Build

```text
npx ng build
→ 325,92 kB raw / 88,62 kB transfer
```

Idéntico al tamaño registrado en T09. **DEMOSTRADO.**

### 11.3 Verificación real en navegador

| Comprobación | Resultado | Clasificación |
|---|---|---|
| Aplicación carga en `http://localhost:4200` | Sí, sin errores de consola | DEMOSTRADO |
| Conexión con backend | `OPTIONS` + `POST /api/chat` a `http://localhost:3000` | DEMOSTRADO |
| Renderizado de producto | TechBook Pro 14, NovaTech, `$899` | DEMOSTRADO |
| Especificaciones | Ryzen 7 7735U, 16 GB, 512 GB SSD, 14", 2240x1400, Radeon 680M, Windows 11 | DEMOSTRADO |
| Stock disponible | Insignia «Disponible» | DEMOSTRADO |
| Stock agotado | `per-006` con insignia «Agotado», `$149` | DEMOSTRADO |
| Estado de carga | Texto «Consultando el catálogo…» capturado durante la petición | DEMOSTRADO |
| Estado de error | Mensaje «No se pudo contactar con el backend…» al usar un origen no permitido | DEMOSTRADO |
| Consola del navegador | 0 errores durante la sesión válida | DEMOSTRADO |

Los valores renderizados se contrastaron contra DynamoDB:

| Producto | Precio | Stock | Estado UI |
|---|---:|---:|---|
| `lap-002` TechBook Pro 14 | 899 | 8 | Disponible |
| `per-006` SoundMax H7 Wireless | 149 | 0 | Agotado |

### 11.4 Reserva de origen/CORS

La aplicación funciona en `http://localhost:4200`. Al abrirla en `http://127.0.0.1:4200`, el navegador envía un origen distinto y el backend responde conforme a `CORS_ORIGIN=http://localhost:4200`; la UI muestra su estado de error. No es una regresión de T17: es la configuración preexistente. Clasificación: **REPORTADO**. La operación correcta es usar `localhost`, no `127.0.0.1`, en el frontend.

---

## 12. Evidencia de integridad comercial

| Comprobación | Resultado | Clasificación |
|---|---|---|
| Productos devueltos por herramientas | Todos existen en DynamoDB | DEMOSTRADO |
| Productos devueltos por chat real | Todos existen en DynamoDB | DEMOSTRADO |
| Precios | Idénticos al almacén | DEMOSTRADO |
| Stock y disponibilidad | Idénticos al almacén | DEMOSTRADO |
| Especificaciones | Idénticas al almacén | DEMOSTRADO |
| Identificadores | Válidos y existentes | DEMOSTRADO |
| Invocaciones con resultados vacíos | `no_results`, sin alternativas inventadas | DEMOSTRADO |
| Texto libre con cifras | Sustituido por mensaje seguro del backend | DEMOSTRADO |
| Escrituras en catálogo | Ninguna; herramientas de solo lectura | DEMOSTRADO |
| Invenciones detectadas | 0 | DEMOSTRADO |

La defensa del backend (`FORBIDDEN_EXPLANATION_PATTERNS` + mensaje construido con filas reales) sigue activa y se verificó con el escenario de precio/RAM falsos.

---

## 13. Procedimiento de reversión

La reversión es **solo de configuración**, no destructiva y no requiere reconstruir el proyecto.

### 13.1 Pasos

1. Detener el proceso del backend si está en ejecución (no es necesario tocar contenedores).
2. Editar `backend/.env` y restaurar exactamente:

```text
AWS_ENDPOINT_URL=https://127.0.0.1:9297
AWS_CA_PATH=C:\Users\Alex\.aws\emulator\9297\ca.pem
```

3. Mantener `objective_benz` en ejecución. **No eliminarlo.**
4. Mantener el volumen `techstore-t16-dynamodb-data`. **No eliminarlo.**
5. Arrancar el backend (`npm start` o `npm run dev`).
6. Verificar:

```text
npm run db:verify        → 6/6
```

7. Verificar la tabla principal (`TechStoreProducts`) y `lap-002` (TechBook Pro 14, 899 USD).

### 13.2 Garantías de reversión

| Elemento | Estado | Clasificación |
|---|---|---|
| Contenedor original | Nunca se detuvo, recreó ni eliminó | DEMOSTRADO |
| `StartedAt` original | Sin cambios | DEMOSTRADO |
| Datos del entorno anterior | Sin escrituras durante T17 | DEMOSTRADO |
| Certificado y CA originales | Presentes e intactos | DEMOSTRADO |
| Respaldo T17 | Disponible fuera del repositorio | DEMOSTRADO |
| Respaldo T14/T16 | Intactos | DEMOSTRADO |
| Reversión probada | Lectura real contra `https://127.0.0.1:9297` con CA original | DEMOSTRADO |

### 13.3 Prueba de disponibilidad del destino de reversión

Sin modificar `.env`, se abrió un cliente independiente con los valores originales y se ejecutaron operaciones de solo lectura:

```text
Endpoint: https://127.0.0.1:9297
ListTables: ["TechStoreProducts"]
DescribeTable: ACTIVE, índice ACTIVE
GetItem lap-002: TechBook Pro 14, 899 USD, stock 8
```

El destino de reversión responde y conserva los datos. Clasificación: **DEMOSTRADO**.

### 13.4 Si hubiera que restaurar datos

T17 no escribió en la tabla principal, por lo que no hay datos que restaurar. Si en el futuro se modificara el entorno anterior, el respaldo `T17\2026-12-04T03-15-23Z` permite reimportar los 24 registros con `BatchWriteItem`, previa verificación de hashes. No se ejecutó ninguna restauración sobre la tabla principal.

---

## 14. Estado del entorno AWS Emulator anterior

| Elemento | Valor final | Clasificación |
|---|---|---|
| Contenedor | `objective_benz` | DEMOSTRADO |
| ID | `1dacbd1e7f5e…541c4eba` | DEMOSTRADO |
| Imagen | `aws-emulator` | DEMOSTRADO |
| Estado | `running` (`Up`) | DEMOSTRADO |
| `StartedAt` | `2026-12-03T23:36:42.893754006Z` (sin cambios) | DEMOSTRADO |
| `RestartCount` | `0` | DEMOSTRADO |
| Puerto | `127.0.0.1:9297` | DEMOSTRADO |
| Tabla | `TechStoreProducts`, `ACTIVE` | DEMOSTRADO |
| Registros | 24 (leídos en Fase 1) | DEMOSTRADO |
| Índice | `category-price-index`, `ACTIVE` | DEMOSTRADO |
| Memoria observada | 1,315 GiB / 2 GiB (65,74 %) | DEMOSTRADO |
| Modificado por T17 | **No** | DEMOSTRADO |

El entorno anterior permanece disponible y funcional. No se eliminó, reinició ni reconstruyó.

---

## 15. Inventario Git

### 15.1 Antes de T17

```text
git status --porcelain -uall  →  58 archivos = 16 modificados + 42 nuevos
git status --short            →  50 entradas colapsadas
git log --oneline             →  12665a2 (único commit)
```

### 15.2 Después de T17

```text
git status --porcelain -uall  →  59 archivos = 16 modificados + 43 nuevos
git status --short            →  51 entradas colapsadas
git log --oneline             →  12665a2 (único commit)
```

Único archivo nuevo de T17 dentro del repositorio:

```text
docs/T17_INFORME_MIGRACION_DYNAMODB_LOCAL.md
```

- **Sin commits nuevos.**
- **Sin operaciones Git de escritura.**
- `backend/.env` está ignorado por Git; su cambio no altera el inventario.
- `backend/dist` y `frontend/dist` están ignorados; las compilaciones no alteran el inventario.
- El arnés y los respaldos viven fuera del repositorio.

### 15.3 Archivos protegidos (final)

| Archivo | SHA-256 | Estado |
|---|---|---|
| `docs/ARCHITECTURE.md` | `E978F081F076D2D92C3C0C1BCC76C1742ABEC5A7A58ABB58C61A2A8910E3D0AC` | Intacto |
| `docs/GUIA_ESTUDIANTES.md` | `A4A44FB739A42AD820BD86D8CA5B377C3DBBE3BA9476D32D534DBF45E80C76BA` | Intacto |
| `Dockerfile` | `DC1B4E40AA156820A5DC7F8B7D7B763057F6996DC6CA96A9140E1E26C6E05AB8` | Intacto |
| Certificado `.crt` | `B1C286EBF31E3CC325E802D1039425DC103600A7790E4F7413A4D00A99583F1B` | Intacto |

---

## 16. Archivos modificados

### 16.1 Dentro del repositorio

| Archivo | Tipo de cambio | ¿Versionado? |
|---|---|---|
| `docs/T17_INFORME_MIGRACION_DYNAMODB_LOCAL.md` | Nuevo | Sí (untracked) |
| `backend/.env` | 2 valores de conexión | No (ignorado) |

### 16.2 Fuera del repositorio

```text
G:\misproyectos\techstore-ai-backups\T17\2026-12-04T03-15-23Z\
  items.ndjson
  table-metadata.json
  manifest.json
  SHA256SUMS.txt

C:\Users\Alex\AppData\Local\Temp\opencode\t17\
  lib.ts, export-main.ts, import.ts, tools-verify.ts,
  chat-e2e.ts, chat-tools.ts, verify-current.ts,
  verify-main-readonly.ts, inspect-local.ts, show-two.ts,
  salidas JSON y logs
```

### 16.3 Artefactos generados

| Artefacto | Estado | ¿Versionado? |
|---|---|---|
| `backend/dist/**` | Regenerado por el build | No (ignorado) |
| `frontend/dist/**` | Regenerado por el build | No (ignorado) |
| Tabla `TechStoreProducts` local | Creada, 24 registros | Fuera de Git |
| Contenedor T16 | Reiniciado (`stop`/`start`), mismo ID | Fuera de Git |
| Volumen T16 | Conservado, no eliminado | Fuera de Git |

### 16.4 Archivos no modificados

- `backend/src/**` y `frontend/src/**`: sin cambios.
- `package.json`, `package-lock.json`: sin cambios.
- `Dockerfile`, certificado, `docs/ARCHITECTURE.md`, `docs/GUIA_ESTUDIANTES.md`: sin cambios.
- Respaldos T14 y T16: sin cambios.
- Contenedor `objective_benz`: sin cambios.

---

## 17. Riesgos pendientes

| ID | Riesgo / limitación | Nivel | Estado |
|---|---|---|---|
| R-01 | La persistencia depende del volumen `techstore-t16-dynamodb-data`; `docker volume prune` o `compose down -v` lo destruirían | **Crítico** | Documentado; no ejecutado |
| R-02 | El respaldo T17 está en el mismo equipo (`G:`); no cumple 3-2-1 | **Medio** | Documentado |
| R-03 | DynamoDB Local sirve HTTP sin TLS; solo debe escuchar en loopback | **Medio** | Mitigado con `127.0.0.1:9397` |
| R-04 | El frontend debe abrirse en `localhost:4200`; con `127.0.0.1:4200` CORS lo bloquea y se muestra el estado de error | **Bajo** | REPORTADO; configuración preexistente |
| R-05 | En conversaciones multi-turno el modelo puede reutilizar un producto previo y devolverlo junto al actual | **Bajo** | REPORTADO; ambos productos son reales |
| R-06 | DynamoDB Local no es AWS: sin PITR, tagging, parallel scan ni TLS nativo | **Bajo** | No usado por la aplicación |
| R-07 | `SharedDb=true` concentra todas las tablas en un archivo; el aislamiento es por nombre | **Bajo** | Documentado |
| R-08 | La imagen arranca por defecto en `-inMemory`; un operador podría omitir `-dbPath` | **Alto** | Mitigado y documentado |
| R-09 | No se probó la recuperación tras pérdida del volumen (prohibido) | **Medio** | NO DETERMINABLE |
| R-10 | La validación de DeepSeek es válida para la versión/modelo actual; cambios futuros del proveedor no están cubiertos | **Bajo** | NO DETERMINABLE a largo plazo |
| R-11 | El respaldo no se probó restaurando sobre la tabla principal (no era necesario: no hubo escrituras) | **Bajo** | NO DETERMINABLE |

Ninguna reserva afecta a la integridad del catálogo ni impide operar el MVP. Las reservas R-04 y R-05 son de experiencia de uso; R-01, R-02 y R-09 son operativas y deben atenderse antes de cualquier uso fuera del entorno de desarrollo.

---

## 18. Dictamen técnico

### DICTAMEN: **APTO CON RESERVAS**

La migración es funcional, el catálogo está íntegro, la persistencia es operativa y el chatbot fue validado con DeepSeek real. Las reservas son limitaciones identificadas y documentadas, no fallos que impidan el uso del MVP en desarrollo.

### 18.1 Criterios de cierre

| Criterio | Resultado | Clasificación |
|---|---|---|
| Migración funcional a DynamoDB Local 3.3.2 | Endpoint, tabla, GSI y operaciones activos | DEMOSTRADO |
| Catálogo íntegro | 24/24, hash `9892d2…4a8f`, 0 diferencias | DEMOSTRADO |
| Persistencia operativa | 24/24 tras `stop`/`start`, mismo hash | DEMOSTRADO |
| Backend | typecheck, build, 36/36 tests, `db:verify` 6/6 | DEMOSTRADO |
| Cuatro herramientas comerciales | 15/15, filtros y protecciones intactos | DEMOSTRADO |
| Chatbot real | 7/7 escenarios T09 + 3/3 contrato HTTP | DEMOSTRADO |
| Invocación de herramientas | Registrada con argumentos y filas reales | DEMOSTRADO |
| Frontend | 5/5 tests, build 325,92 kB, renderizado real correcto | DEMOSTRADO |
| Integridad comercial | 0 invenciones, 0 alteraciones | DEMOSTRADO |
| Reversión | Procedimiento no destructivo y destino verificado | DEMOSTRADO |
| Entorno anterior disponible | `objective_benz` intacto y funcional | DEMOSTRADO |

### 18.2 Por qué «con reservas»

La migración cumple todos los criterios funcionales, pero persisten limitaciones que impiden declararla equivalente a producción:

1. El respaldo no está fuera del equipo.
2. El transporte es HTTP sin TLS, aunque limitado a loopback.
3. La persistencia depende de un volumen que no debe eliminarse.
4. La recuperación ante pérdida del volumen no se probó porque la orden lo prohíbe.
5. El frontend exige `localhost` por la configuración CORS existente.
6. El comportamiento multi-turno puede añadir un producto previo real a la respuesta actual.

Ninguna de estas reservas permite que la IA invente precios, stock, especificaciones o identificadores, ni afecta a la integridad de los 24 productos.

### 18.3 Lo que T17 habilita

- Backend y frontend operando contra DynamoDB Local persistente.
- Catálogo de 24 productos íntegro y verificado.
- Chat real con DeepSeek y las cuatro herramientas comerciales.
- Reversión inmediata al AWS Emulator anterior sin reconstruir el proyecto.

### 18.4 Lo que T17 NO autoriza

- Desplegar en producción.
- Sustituir o eliminar `objective_benz`.
- Eliminar el volumen experimental.
- Modificar la arquitectura del MVP.
- Añadir funcionalidades o cambiar las cuatro herramientas.
- Realizar commits o iniciar T18.

Cualquier paso posterior requiere una orden nueva y autorización expresa de Alex Salvatierra.

---

## Control de cierre

- Informe creado: `docs/T17_INFORME_MIGRACION_DYNAMODB_LOCAL.md`.
- Respaldo previo: `G:\misproyectos\techstore-ai-backups\T17\2026-12-04T03-15-23Z`, 24 registros, hash `9892d2…4a8f`.
- Tabla migrada: `TechStoreProducts` en `127.0.0.1:9397`, 24 registros, GSI `ACTIVE`.
- Cambio de configuración: solo `AWS_ENDPOINT_URL` y `AWS_CA_PATH` en `backend/.env`.
- Backend: typecheck OK, build OK, 36/36 tests, `db:verify` 6/6, `db:verify-chat` 14/14.
- Herramientas: 15/15.
- DeepSeek real: 10/10 (7 escenarios + 3 contrato).
- Frontend: 5/5 tests, build OK, renderizado y estados verificados.
- Persistencia: demostrada tras reinicio del contenedor, hash idéntico.
- Reversión: procedimiento documentado y destino verificado en solo lectura.
- Entorno anterior: `objective_benz` intacto, mismo `StartedAt`, `RestartCount=0`.
- Respaldos T14/T16: intactos.
- Documentos protegidos: hashes intactos.
- Sin commits, sin despliegue, sin secretos expuestos, sin llamadas de ampliación de alcance.
- Procesos de prueba (`backend :3000` y `frontend :4200`) detenidos al cierre; contenedores `objective_benz` y `techstore-t16-dynamodb` conservados en ejecución.
- Sin inicio de T18.

**ESTADO: T17 COMPLETADO — DICTAMEN APTO CON RESERVAS — STOP ABSOLUTO.**
