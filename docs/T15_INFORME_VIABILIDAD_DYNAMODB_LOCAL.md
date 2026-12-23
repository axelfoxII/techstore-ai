# INFORME T15 — VIABILIDAD DE MIGRACIÓN A DYNAMODB LOCAL

**Código:** INF-T15-2026-12-04
**Fecha:** 4 de diciembre de 2026
**Director:** Alex Salvatierra
**Consultor:** ChatGPT
**Ejecutor:** Deep / OpenCode
**Orden:** `ORD-T15-AUDITORIA-DYNAMODB-LOCAL-2026-12-04`
**Naturaleza:** Auditoría técnica READ-ONLY
**Autorización:** otorgada por el Director antes de ejecutar.

---

## 1. Resumen ejecutivo

**DICTAMEN: VIABLE CON RESERVAS.**

DynamoDB Local es técnicamente compatible con las operaciones que usa TechStore AI y puede proporcionar **persistencia real** mediante `-dbPath` sobre un volumen Docker. No requiere cambiar el código del backend, porque el endpoint y el certificado ya están externalizados en variables de entorno.

Sin embargo, la viabilidad tiene cinco reservas que deben resolverse antes de una migración:

1. **La imagen oficial arranca en modo `-inMemory` por defecto.** Un `docker run amazon/dynamodb-local` sin argumentos **no persiste nada**. Es obligatorio sustituir el comando y montar un volumen. Es la trampa más importante de esta migración.
2. **DynamoDB Local sirve HTTP, no HTTPS.** El endpoint actual es `https://127.0.0.1:9297` con CA local. Habría que pasar a `http://127.0.0.1:8000` y vaciar `AWS_CA_PATH`, o interponer un proxy TLS. Es un cambio de configuración, no de código.
3. **El volumen necesita permisos.** La imagen corre como uid 1000 y un volumen nombrado nuevo se crea como root; hace falta un paso de `chown` o un bind mount con permisos adecuados.
4. **Hay diferencias de comportamiento documentadas** en paginación, mensajes de error y metadatos (`billingModeSummary` nulo). Ninguna afecta a las operaciones actuales, pero exigen verificación tras la migración.
5. **La persistencia está documentada, no probada en este entorno.** T15 es READ-ONLY: no se creó ningún contenedor ni volumen. La evidencia de supervivencia a reinicios es **REPORTADA** por AWS, no **DEMOSTRADA** aquí.

La compatibilidad del código con las operaciones usadas (GetItem, BatchGetItem, Query sobre GSI, Scan, BatchWriteItem, CreateTable, DescribeTable, ListTables) es **DEMOSTRADA por análisis estático** y **REPORTADA** por la documentación oficial.

La integración con DeepSeek y las cuatro herramientas no requieren cambios funcionales: solo cambia la fuente de datos. No se llamó a DeepSeek ni se ejecutaron pruebas de chat durante T15.

**No se instaló, descargó, creó ni migró nada.** El contenedor principal `objective_benz` sigue `Up` con los 24 productos intactos y `db:verify` 6/6.

---

## 2. Estado inicial

### 2.1 Repositorio y Git

| Elemento | Valor | Clasificación |
|---|---|---|
| Repositorio | `G:\misproyectos\techstore-ai` | DEMOSTRADO |
| Commit único | `12665a2` (`12665a26172e475309f326cbc415a154411733ce`) | DEMOSTRADO |
| Git inicial | 56 archivos = 16 modificados + 40 nuevos | DEMOSTRADO |
| Entradas colapsadas | 48 | DEMOSTRADO |
| `docs/T14_INFORME_PERSISTENCIA_BACKUP.md` | Presente (entrega de T14) | DEMOSTRADO |

### 2.2 Infraestructura

| Elemento | Valor | Clasificación |
|---|---|---|
| Docker | `29.9.3` | DEMOSTRADO |
| Docker Compose | `v5.7.1` | DEMOSTRADO |
| Docker Server OSType | `linux` | DEMOSTRADO |
| Arquitectura | `x86_64` | DEMOSTRADO |
| Experimental | `false` | DEMOSTRADO |
| Driver de almacenamiento | `overlayfs` | DEMOSTRADO |
| RAM de la VM Docker | 3.987.980.288 B (≈ 3,99 GB) | DEMOSTRADO |
| Contenedor | `objective_benz` / `aws-emulator` / `Up` | DEMOSTRADO |
| Endpoint | `https://127.0.0.1:9297` | DEMOSTRADO |
| Entrypoint | `["aws-emulator","-b","0.0.0.0"]` | DEMOSTRADO |
| Cmd | `["-p","9297"]` | DEMOSTRADO |
| Usuario | `1000` | DEMOSTRADO |
| AutoRemove | `true` | DEMOSTRADO |
| RestartPolicy | `no` | DEMOSTRADO |
| StartedAt | `2026-12-03T23:36:42.893754006Z` | DEMOSTRADO |
| RestartCount | `0` | DEMOSTRADO |
| Límite de memoria | 2 GB | DEMOSTRADO |
| Consumo actual | 1,315 GiB / 2 GiB (65,74 %) | DEMOSTRADO |
| Bind mount | `C:\Users\Alex\.aws\emulator` → `/home/emulator/.aws/emulator` | DEMOSTRADO |
| Volúmenes Docker | Ninguno para datos | DEMOSTRADO |
| Imagen `amazon/dynamodb-local` local | **No existe** (no se descargó) | DEMOSTRADO |
| Java en el host | **No instalado** (irrelevante: la imagen lo incluye) | DEMOSTRADO |
| Puerto 8000 | **Libre** | DEMOSTRADO |
| Puerto 9297 | Ocupado por el emulador | DEMOSTRADO |
| Puertos 3000 / 4200 | Libres (servidores de desarrollo detenidos) | DEMOSTRADO |
| `docker-compose.yml` en el repo | **No existe**; el emulador se lanzó con `docker run` | DEMOSTRADO |

### 2.3 Catálogo y respaldo

| Elemento | Valor | Clasificación |
|---|---|---|
| Tabla | `TechStoreProducts` (`ACTIVE`) | DEMOSTRADO |
| GSI | `category-price-index` (`ACTIVE`) | DEMOSTRADO |
| Registros | **24** | DEMOSTRADO |
| `db:verify` | **6/6** (solo lectura) | DEMOSTRADO |
| Respaldo T14 | `G:\misproyectos\techstore-ai-backups\T14\2026-12-04T02-27-46Z` | DEMOSTRADO |
| `items.ndjson` | 11.786 B — SHA-256 `9892d2d3…27f4a8f` (coincide) | DEMOSTRADO |
| `table-metadata.json` | 1.009 B — SHA-256 `5d5b1354…7b65a2` (coincide) | DEMOSTRADO |
| `manifest.json` | 605 B — `recordCount=24` | DEMOSTRADO |
| `SHA256SUMS.txt` | 165 B | DEMOSTRADO |

El respaldo se verificó por lectura y recálculo de hashes al inicio de T15. **No se modificó.**

### 2.4 Archivos protegidos

| Archivo | SHA-256 | Estado |
|---|---|---|
| `docs/ARCHITECTURE.md` | `E978F081F076D2D92C3C0C1BCC76C1742ABEC5A7A58ABB58C61A2A8910E3D0AC` | Intacto |
| `docs/GUIA_ESTUDIANTES.md` | `A4A44FB739A42AD820BD86D8CA5B377C3DBBE3BA9476D32D534DBF45E80C76BA` | Intacto |
| `Dockerfile` | `DC1B4E40AA156820A5DC7F8B7D7B763057F6996DC6CA96A9140E1E26C6E05AB8` | Intacto |
| Certificado `.crt` | `B1C286EBF31E3CC325E802D1039425DC103600A7790E4F7413A4D00A99583F1B` | Intacto |

### 2.5 Salida de `db:verify` (solo lectura)

```text
PASS | ListTables                | HTTP 200, 1 tabla(s)
PASS | DescribeTable             | estado=ACTIVE
PASS | GetItem lap-002           | name=TechBook Pro 14 price=899
PASS | Query laptops <= 700 USD  | 3 resultado(s)
PASS | Scan periféricos agotados | 1 resultado(s)
PASS | BatchGetItem 2 IDs        | 2 producto(s)

[db:verify] 6/6 comprobaciones correctas.
```

**Clasificación: DEMOSTRADO.**

---

## 3. Documentación técnica consultada

| Fuente | Qué aporta | Clasificación |
|---|---|---|
| AWS — *Setting up DynamoDB local (downloadable version)* | Existe versión descargable, Maven y Docker; requiere JRE; AWS recomienda ExtendDB para desarrollo nuevo | REPORTADO |
| AWS — *Deploying DynamoDB locally on your computer* | Ejemplo oficial de Docker Compose con `-sharedDb -dbPath ./data` y volumen `./docker/dynamodb:/home/dynamodblocal/data` | REPORTADO |
| AWS — *DynamoDB local usage notes* | `-dbPath`, `-inMemory`, `-sharedDb`, nombres de archivo, `billingModeSummary` nulo, diferencias con el servicio | REPORTADO |
| AWS — *Differences between downloadable DynamoDB and the DynamoDB web service* | Limitaciones: sin regiones/cuentas, throughput ignorado, Scan secuencial, nombres de tabla sin distinguir mayúsculas, sin tagging, sin PITR, sin vector indexes | REPORTADO |
| AWS — *Release history for DynamoDB local* | Versión actual `3.3.2` (15 oct 2026); `3.3.1` (31 jul 2026); `3.3.0` (19 ene 2026) | REPORTADO |
| Docker Hub — `amazon/dynamodb-local` | Tag `3.3.2` y `latest` actualizados el 15 oct 2026; tamaño 228 MB; arquitecturas `amd64`, `arm64` | DEMOSTRADO (metadatos del registro) |
| Docker Docs — *Volumes* | Los volúmenes son el mecanismo preferido de persistencia; sobreviven al contenedor | REPORTADO |
| Docker Docs — `docker compose down` | `down` elimina contenedores y redes; los volúmenes nombrados no se eliminan salvo `--volumes` | REPORTADO |
| Docker Docs — `docker volume prune` | `prune -a` elimina volúmenes no usados; riesgo de borrado accidental | REPORTADO |
| AWS — *Programming Amazon DynamoDB with JavaScript* | `DynamoDBClient({ region, endpoint: "http://localhost:8000" })` | REPORTADO |
| Código del proyecto | Operaciones reales, filtros, GSI, manejo de errores y cursor | DEMOSTRADO (estático) |

Referencias:

```text
https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.html
https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.DownloadingAndRunning.html
https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.UsageNotes.html
https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocalHistory.html
https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/ExtendDB.html
https://hub.docker.com/r/amazon/dynamodb-local
https://docs.docker.com/engine/storage/volumes/
https://docs.docker.com/reference/cli/docker/compose/down/
https://docs.docker.com/reference/cli/docker/volume/prune/
```

**Nota relevante:** la documentación oficial de AWS ahora recomienda **ExtendDB** para desarrollo local nuevo, no DynamoDB Local. DynamoDB Local sigue disponible y es la opción evaluada por esta orden. ExtendDB queda fuera del alcance de T15 y requeriría una auditoría propia.

---

## 4. Comparación AWS Emulator vs DynamoDB Local

| Criterio | AWS Emulator 1.0.1036 (actual) | DynamoDB Local 3.3.2 (propuesto) | Clasificación |
|---|---|---|---|
| Motor | Emulador propio de AWS | Implementación local oficial de DynamoDB (Java) | REPORTADO |
| Protocolo | HTTPS con CA local | HTTP (por defecto, puerto 8000) | REPORTADO |
| TLS nativo | Sí | **No** | REPORTADO |
| Persistencia nativa | **No** (memoria) | **Sí**, con `-dbPath` + volumen | REPORTADO |
| Persistencia por defecto en Docker | No aplica | **No**: la imagen arranca con `-inMemory` | REPORTADO |
| Directorio de datos | No existe | `-dbPath` (en la imagen, `/home/dynamodblocal/data`) | REPORTADO |
| Archivo de datos | No existe | `shared-local-instance.db` con `-sharedDb`; `<accesskey>_<region>.db` sin él | REPORTADO |
| Supervivencia a `stop`/`start` | **No** (demostrado en T14) | Sí, si el volumen persiste | REPORTADO |
| Supervivencia a recreación | **No** | Sí, si el volumen persiste | REPORTADO |
| Pérdida al borrar volumen | No aplica | **Sí**, por diseño | REPORTADO |
| Imagen | `aws-emulator:latest` (RPM propio) | `amazon/dynamodb-local:3.3.2` (228 MB) | DEMOSTRADO / REPORTADO |
| Runtime | Binario nativo Amazon Linux | Java 17 (incluido en la imagen) | REPORTADO |
| Credenciales | Credenciales del emulador | Cualquier valor; el SDK firma igualmente | REPORTADO |
| Autenticación IAM real | No | No | REPORTADO |
| Consola/administración | `GET /__admin/health` | Sin consola; API DynamoDB estándar | REPORTADO |
| Throughput provisionado | Ignorado | Ignorado | REPORTADO |
| Tagging | No usado | No soportado | REPORTADO |
| PITR | No | No soportado | REPORTADO |
| ItemCount / TableSizeBytes | No fiables (T14) | No es fiable como métrica de negocio | REPORTADO |
| Escritura en disco | Ninguna | Archivo de base de datos en el volumen | REPORTADO |
| Coste | Gratuito | Gratuito, sin cuenta AWS | REPORTADO |
| Recomendación AWS actual | No aplica | AWS recomienda ExtendDB para desarrollo nuevo | REPORTADO |

### 4.1 Conclusión de la comparación

DynamoDB Local es la única de las dos opciones que ofrece un mecanismo de persistencia soportado. La diferencia crítica no es la API —ambas hablan DynamoDB— sino **dónde viven los datos**: el emulador en memoria del proceso, DynamoDB Local en un archivo dentro de un volumen.

---

## 5. Matriz de compatibilidad

Estados: **COMPATIBLE**, **COMPATIBLE CON RESERVAS**, **NO COMPATIBLE**, **NO DETERMINABLE**.

| # | Área | Resultado | Evidencia / referencia |
|---|---|---|---|
| 1 | AWS SDK JS v3 con endpoint local | **COMPATIBLE** | `createDynamoDbClient()` ya acepta `AWS_ENDPOINT_URL`; AWS documenta `endpoint: "http://localhost:8000"` (DEMOSTRADO estático + REPORTADO) |
| 2 | `GetItem` | **COMPATIBLE** | Usado en `getById`; API estándar (DEMOSTRADO estático) |
| 3 | `BatchGetItem` | **COMPATIBLE** | Usado en `getByIds` con lotes de 100; API estándar (DEMOSTRADO estático) |
| 4 | `Query` sobre GSI con HASH+RANGE, `FilterExpression`, `Limit`, `ExclusiveStartKey` | **COMPATIBLE CON RESERVAS** | Soportado; DynamoDB Local puede devolver `LastEvaluatedKey` en el último page. El bucle del repositorio tolera una página extra vacía, pero debe verificarse (REPORTADO) |
| 5 | `Scan` con `FilterExpression` y paginación | **COMPATIBLE** | Soportado; Scan secuencial, sin parallel scan (no usado) (REPORTADO) |
| 6 | `BatchWriteItem` | **COMPATIBLE CON RESERVAS** | Soportado; `seed-products.ts` **no reintenta `UnprocessedItems`**; con 24 ítems en un lote de 25 debería procesar todo, pero debe verificarse el conteo (DEMOSTRADO estático) |
| 7 | `CreateTable` con GSI y `PAY_PER_REQUEST` | **COMPATIBLE CON RESERVAS** | Soportado; throughput ignorado; el GSI pasa por `CREATING` y `setup-table` solo espera `TableStatus=ACTIVE`, no `IndexStatus=ACTIVE` (DEMOSTRADO estático + REPORTADO) |
| 8 | `DescribeTable` / `ListTables` | **COMPATIBLE** | Soportado; `billingModeSummary` puede ser nulo, pero el backend solo lee `TableStatus` (DEMOSTRADO estático + REPORTADO) |
| 9 | Manejo de errores y excepciones | **COMPATIBLE CON RESERVAS** | Los nombres usados (`ResourceNotFoundException`) se mantienen; los mensajes difieren. El código decide por `error.name`, no por mensaje (DEMOSTRADO estático) |
| 10 | Transporte HTTPS/TLS | **NO COMPATIBLE** (nativo) | DynamoDB Local sirve HTTP; requiere cambiar endpoint o proxy TLS (REPORTADO) |
| 11 | Persistencia tras `docker stop` + `start` | **COMPATIBLE CON RESERVAS** | Solo con `-dbPath` + volumen; la imagen por defecto usa `-inMemory` (REPORTADO) |
| 12 | Persistencia tras recrear el contenedor | **COMPATIBLE CON RESERVAS** | El volumen debe conservarse y remontarse (REPORTADO) |
| 13 | Persistencia si se borra el volumen | **NO COMPATIBLE** | Pérdida total por diseño; `compose down -v` y `volume prune -a` son peligrosos (REPORTADO) |
| 14 | Respaldo y restauración | **COMPATIBLE CON RESERVAS** | Export lógico por `Scan` (probado en T14 contra el emulador) y copia del archivo con el contenedor detenido; sin PITR (DEMOSTRADO / REPORTADO) |
| 15 | Tagging, PITR, transacciones con conflicto, vector indexes | **NO COMPATIBLE** | No soportados y **no usados** por la aplicación (REPORTADO) |
| 16 | Nombres de tabla sensibles a mayúsculas | **COMPATIBLE CON RESERVAS** | DynamoDB Local no distingue mayúsculas; la app usa un único nombre exacto (REPORTADO) |
| 17 | Parallel scan | **NO COMPATIBLE** | No usado por la aplicación (REPORTADO) |
| 18 | Límites de ítem y resultado (1 MB) | **COMPATIBLE CON RESERVAS** | Aplican; el catálogo de 24 ítems está muy por debajo (REPORTADO) |

### 5.1 Lectura de la matriz

- **Ninguna operación usada por la aplicación es NO COMPATIBLE.**
- Las incompatibilidades (`TLS`, borrado de volumen, tagging, PITR, parallel scan) son de infraestructura o de funciones no utilizadas.
- Las reservas se concentran en **persistencia, permisos, TLS y verificación de paginación/seed**.

---

## 6. Análisis de persistencia Docker

### 6.1 Dónde escribe DynamoDB Local

| Elemento | Valor | Clasificación |
|---|---|---|
| Opción de directorio | `-dbPath <directorio>` | REPORTADO |
| Directorio por defecto | Directorio de trabajo actual | REPORTADO |
| Directorio de trabajo de la imagen | `/home/dynamodblocal` | REPORTADO |
| Ruta recomendada | `/home/dynamodblocal/data` | REPORTADO |
| Archivo con `-sharedDb` | `shared-local-instance.db` | REPORTADO |
| Archivo sin `-sharedDb` | `<AWS_ACCESS_KEY_ID>_<region>.db` | REPORTADO |
| Modo sin disco | `-inMemory` | REPORTADO |
| Modo por defecto de la imagen | `java -jar DynamoDBLocal.jar -inMemory` | REPORTADO |
| Combinación inválida | `-dbPath` + `-inMemory` | REPORTADO |

### 6.2 Conexión con un volumen Docker

El patrón oficial documentado por AWS es:

```yaml
services:
  dynamodb-local:
    image: "amazon/dynamodb-local:3.3.2"
    command: "-jar DynamoDBLocal.jar -sharedDb -dbPath ./data"
    working_dir: /home/dynamodblocal
    ports:
      - "8000:8000"
    volumes:
      - "techstore-dynamodb-data:/home/dynamodblocal/data"
```

El volumen se monta exactamente en el directorio que usa `-dbPath`. Si el volumen se monta en otra ruta, los datos se escriben fuera de él y se pierden al recrear el contenedor.

### 6.3 Comportamiento por escenario

| Escenario | Resultado esperado | Clasificación |
|---|---|---|
| `docker stop` + `docker start` con volumen | Datos conservados | REPORTADO |
| `docker restart` con volumen | Datos conservados | REPORTADO |
| `docker rm` + nuevo `docker run` con el mismo volumen | Datos conservados | REPORTADO |
| Recrear sin volumen | Datos perdidos | REPORTADO |
| `docker compose down` sin `-v` | Volumen conservado | REPORTADO |
| `docker compose down -v` | **Volumen eliminado; datos perdidos** | REPORTADO |
| `docker volume prune -a` | **Volumen eliminado si no está en uso** | REPORTADO |
| Borrado manual del volumen | **Datos perdidos** | REPORTADO |
| Contenedor sin `-dbPath` (modo por defecto) | **Datos en memoria; perdidos al parar** | REPORTADO |

### 6.4 Permisos del volumen

| Elemento | Valor | Clasificación |
|---|---|---|
| Usuario de la imagen | `dynamodblocal`, uid 1000 | REPORTADO |
| Volumen nombrado nuevo | Creado como root | REPORTADO |
| Consecuencia | uid 1000 no puede escribir en `/home/dynamodblocal/data` | REPORTADO |
| Mitigación | `chown 1000:1000` previo o bind mount con permisos adecuados | REPORTADO |

### 6.5 Persistencia real vs almacenamiento temporal vs respaldo externo

| Concepto | Definición | En esta migración |
|---|---|---|
| **Persistencia real** | Los datos sobreviven a stop, restart y recreación del contenedor | Volumen Docker + `-dbPath` |
| **Almacenamiento temporal** | Los datos viven en memoria o en la capa efímera del contenedor | Modo `-inMemory` (default de la imagen) |
| **Respaldo externo** | Copia independiente del volumen y del contenedor | `items.ndjson` + metadatos T14, o export lógico periódico |

Un volumen **no es un respaldo**. Si el volumen se corrompe o se borra, la persistencia desaparece. El respaldo externo sigue siendo obligatorio.

### 6.6 Respaldo y restauración de DynamoDB Local

| Método | Procedimiento | Ventaja | Limitación |
|---|---|---|---|
| Export lógico | `Scan` paginado → NDJSON + metadatos (equivalente a T14) | Portátil, legible, verificable por hash | Requiere script y ventana de consistencia |
| Copia del archivo | Detener el contenedor y copiar `shared-local-instance.db` | Rápido, copia exacta | Depende del formato interno; no portátil entre versiones |
| Snapshot del volumen | Copiar el volumen con herramientas del host | Rápido | Igual dependencia del formato |

El método recomendado para TechStore AI es el **export lógico**, porque ya está probado en T14 y permite verificar los 24 productos con hash canónico.

**Conclusión de la sección:** la persistencia real es posible y está documentada, pero **no está demostrada en este entorno** porque T15 prohíbe crear contenedores y volúmenes. Es una reserva explícita del dictamen.

---

## 7. Compatibilidad con las cuatro herramientas

| Herramienta | Operaciones reales | Resultado | Observación |
|---|---|---|---|
| `search_products` | `repository.list()` → `Query` sobre GSI si hay categoría; `Scan` si no; `FilterExpression` para stock, precio y texto; filtros de `specs` en memoria | **COMPATIBLE CON RESERVAS** | Depende de paginación y de `contains(searchText, …)`; verificar página extra y filtros combinados |
| `get_product_details` | `GetItem` por `id` | **COMPATIBLE** | Sin cambios |
| `check_product_stock` | `GetItem` por `id` | **COMPATIBLE** | Sin cambios |
| `compare_products` | `BatchGetItem` por lote de IDs | **COMPATIBLE** | Sin cambios |

Detalle relevante de `search_products`:

- La consulta por categoría usa la GSI `category-price-index` con `category` (HASH) y `price` (RANGE).
- Los filtros de CPU, RAM y pulgadas se aplican **en memoria** después de leer de DynamoDB. No dependen del motor.
- El filtro de texto usa `contains(#searchText, :query)` sobre `Scan`; DynamoDB Local lo soporta.
- El cursor es un `LastEvaluatedKey` serializado en base64url. Si DynamoDB Local devuelve una página extra con `LastEvaluatedKey`, el bucle actual la tolera y termina cuando no hay clave.

**Clasificación global de las herramientas: COMPATIBLE CON RESERVAS.** La lógica de negocio no cambia; la verificación runtime queda pendiente.

---

## 8. Impacto en DeepSeek

| Aspecto | Impacto | Clasificación |
|---|---|---|
| Protocolo con DeepSeek | Ninguno | DEMOSTRADO (estático) |
| `DEEPSEEK_API_KEY`, `DEEPSEEK_BASE_URL`, `DEEPSEEK_MODEL` | Sin cambios | DEMOSTRADO (estático) |
| Definiciones de herramientas (`toolDefinitions`) | Sin cambios | DEMOSTRADO (estático) |
| Esquemas de argumentos y validación Zod | Sin cambios | DEMOSTRADO (estático) |
| Forma de las respuestas de las herramientas | Sin cambios | DEMOSTRADO (estático) |
| `SYSTEM_PROMPT` y política de mensajes seguros | Sin cambios | DEMOSTRADO (estático) |
| Llamadas reales a DeepSeek durante T15 | **No ejecutadas** | DEMOSTRADO (no se llamó) |
| Escenarios funcionales tras la migración | **No determinables sin ejecutar** | NO DETERMINABLE |

La migración sustituye la fuente de datos, no el contrato de las herramientas. DeepSeek seguirá recibiendo los mismos JSON y el backend seguirá construyendo los mensajes comerciales con datos reales. Aun así, la orden prohíbe ejecutar pruebas, por lo que la equivalencia funcional en vivo **no se declara demostrada**.

---

## 9. Arquitectura futura propuesta

### 9.1 Arquitectura actual

```text
Angular 20 (localhost:4200)
        |
        v
Backend Node.js 24 + Express (localhost:3000)
        |
        |  HTTPS + CA local (puerto 9297)
        v
objective_benz (aws-emulator)
   datos en memoria del proceso
        |
        +--> bind C:\Users\Alex\.aws\emulator
             (certificados, config, telemetría; SIN catálogo)
```

### 9.2 Arquitectura futura propuesta

```text
Angular 20 (localhost:4200)
        |
        v
Backend Node.js 24 + Express (localhost:3000)
        |
        |  HTTP local (127.0.0.1:8000)
        v
techstore-dynamodb (amazon/dynamodb-local:3.3.2)
        |
        |  -dbPath ./data -sharedDb
        v
Volumen Docker "techstore-dynamodb-data"
        |
        +--> shared-local-instance.db
        |
        +--> Respaldo externo periódico (NDJSON + hashes)
```

### 9.3 Componentes que cambiarían

| Componente | Cambio |
|---|---|
| Contenedor de base de datos | AWS Emulator → DynamoDB Local 3.3.2 |
| Imagen | `aws-emulator:latest` → `amazon/dynamodb-local:3.3.2` |
| Endpoint | `https://127.0.0.1:9297` → `http://127.0.0.1:8000` |
| TLS | CA local → sin TLS (o proxy TLS si se exige) |
| `AWS_CA_PATH` | Valor actual → vacío |
| Almacenamiento | Memoria → volumen Docker |
| Comando de arranque | `aws-emulator -b 0.0.0.0 -p 9297` → `java -jar DynamoDBLocal.jar -sharedDb -dbPath ./data` |
| Infraestructura declarativa | No existe compose → añadir `docker-compose.yml` o script de arranque |
| Respaldo | Manual T14 → export programado + verificación |

### 9.4 Componentes que permanecen iguales

| Componente | Estado |
|---|---|
| Código del backend | Sin cambios |
| Repositorio DynamoDB (`product.repository.ts`) | Sin cambios |
| Cliente (`dynamodb.ts`) | Sin cambios; ya lee endpoint y CA de entorno |
| Esquemas Zod y validaciones | Sin cambios |
| Servicios (`ProductService`, `ChatService`) | Sin cambios |
| Herramientas de DeepSeek | Sin cambios |
| Frontend Angular | Sin cambios |
| Catálogo canónico (`products.ts`) | Sin cambios |
| Tabla, clave `id`, GSI `category-price-index` | Sin cambios |
| Variables `PRODUCTS_TABLE`, `AWS_REGION`, credenciales | Sin cambios funcionales |

### 9.5 Variables de entorno que requieren ajuste

| Variable | Valor actual | Valor propuesto | Obligatorio |
|---|---|---|---|
| `AWS_ENDPOINT_URL` | `https://127.0.0.1:9297` | `http://127.0.0.1:8000` | Sí |
| `AWS_CA_PATH` | Ruta al `.pem` del emulador | vacío | Sí |
| `AWS_ACCESS_KEY_ID` | 20 caracteres alfanuméricos | se mantiene o se usa un dummy alfanumérico | No |
| `AWS_SECRET_ACCESS_KEY` | 40 caracteres | se mantiene o se usa un dummy | No |
| `AWS_REGION` | `us-east-1` | `us-east-1` | No |
| `PRODUCTS_TABLE` | `TechStoreProducts` | `TechStoreProducts` | No |
| `DEEPSEEK_*` | Sin cambios | Sin cambios | No |

No se modificó `.env` en T15.

---

## 10. Plan conceptual de migración

> **Este plan no se ejecutó.** Requiere una orden nueva y autorización expresa.

### Fase 0 — Preparación y compuerta

1. Confirmar que el respaldo T14 sigue íntegro (hashes).
2. Ejecutar un **export fresco** del catálogo actual a un directorio fuera del repositorio.
3. Verificar 24 registros, 24 IDs únicos, 24/24 esquemas y hash canónico.
4. Documentar el comando exacto para recrear el emulador actual (reversión).
5. Cerrar backend, frontend y cualquier cliente conectado.

**Compuerta:** sin export fresco verificado, no se detiene el emulador.

### Fase 1 — Infraestructura DynamoDB Local

1. Descargar la imagen fijada: `amazon/dynamodb-local:3.3.2` (no usar `latest` sin pin).
2. Crear el volumen `techstore-dynamodb-data`.
3. Inicializar permisos del volumen (`chown 1000:1000`).
4. Arrancar el contenedor con:

```text
docker run -d --name techstore-dynamodb \
  -p 127.0.0.1:8000:8000 \
  -v techstore-dynamodb-data:/home/dynamodblocal/data \
  amazon/dynamodb-local:3.3.2 \
  -Xmx512m -jar DynamoDBLocal.jar -sharedDb -dbPath ./data
```

5. Comprobar `ListTables` por HTTP.

### Fase 2 — Configuración de la aplicación

1. Cambiar `AWS_ENDPOINT_URL` a `http://127.0.0.1:8000`.
2. Vaciar `AWS_CA_PATH`.
3. Mantener `PRODUCTS_TABLE`, `AWS_REGION` y credenciales.
4. No tocar código.

### Fase 3 — Aprovisionamiento y restauración

1. `npm run db:setup`.
2. Esperar `TableStatus=ACTIVE` **y** `IndexStatus=ACTIVE`.
3. Implementar/ejecutar la restauración desde `items.ndjson` con `BatchWriteItem` en lotes de 25 y reintento de `UnprocessedItems`.
4. Verificar 24 registros, 24 IDs únicos, 24/24 esquemas y GSI con 8 laptops.
5. Comparar hash canónico con el respaldo.

### Fase 4 — Verificación funcional

1. `npm run db:verify` → 6/6.
2. Repetir los siete escenarios de chat de T09 con DeepSeek real.
3. Verificar las cuatro herramientas: búsqueda, detalle, stock y comparación.
4. Verificar paginación y cursor con más de un página.
5. Verificar filtros combinados de categoría, precio, CPU, RAM y pulgadas.

### Fase 5 — Persistencia (prueba obligatoria antes de declarar éxito)

1. Crear un producto de prueba en una tabla aislada.
2. `docker stop` + `docker start` → el dato debe seguir.
3. `docker rm` + recrear con el mismo volumen → el dato debe seguir.
4. Documentar el resultado.

### Fase 6 — Respaldo operativo

1. Implementar `db:export` y `db:restore` permanentes.
2. Programar export periódico fuera del volumen y del repositorio.
3. Probar una restauración aislada.

### Criterios de aceptación

| Criterio | Umbral |
|---|---|
| Registros restaurados | 24/24 |
| IDs únicos | 24 |
| Esquema | 24/24 |
| GSI laptops | 8 |
| Hash canónico | Idéntico al respaldo |
| `db:verify` | 6/6 |
| Supervivencia a restart | Demostrada |
| Supervivencia a recreación | Demostrada |
| Escenarios de chat | 7/7 |
| Errores controlados | Sin regresiones |

---

## 11. Plan de reversión

La reversión debe ser posible en cualquier fase.

| Paso | Acción |
|---|---|
| 1 | Detener el backend y el frontend |
| 2 | Detener y eliminar el contenedor `techstore-dynamodb` **sin** `-v` |
| 3 | Conservar el volumen `techstore-dynamodb-data` durante un periodo de gracia |
| 4 | Restaurar `.env`: endpoint `https://127.0.0.1:9297` y `AWS_CA_PATH` original |
| 5 | Recrear el emulador con el comando documentado en Fase 0 |
| 6 | `npm run db:setup` (el emulador arranca vacío) |
| 7 | `npm run db:seed` con el catálogo canónico o restaurar el export T14 |
| 8 | `npm run db:verify` → 6/6 |
| 9 | Verificar los 24 productos y el GSI |
| 10 | Recién entonces, decidir si se elimina el volumen de DynamoDB Local |

**Advertencia:** el emulador actual tiene `AutoRemove=true`. Al detenerlo se elimina y **no se puede reiniciar**: hay que recrearlo y volver a cargar los datos. Por eso la reversión depende del export y del procedimiento documentado, no del contenedor.

---

## 12. Riesgos

| ID | Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|---|
| R-01 | Usar la imagen sin `-dbPath`: modo `-inMemory` y pérdida al parar | **Alta** | **Crítico** | Comando explícito con `-dbPath`; prueba de persistencia obligatoria |
| R-02 | Montar el volumen en una ruta distinta de `-dbPath` | Media | Crítico | Montar en `/home/dynamodblocal/data` y usar `-dbPath ./data` |
| R-03 | Permisos del volumen (uid 1000 vs root) | Alta | Alto | `chown 1000:1000` inicial |
| R-04 | `docker compose down -v` o `docker volume prune -a` borra el volumen | Media | Crítico | Nunca usar `-v`; excluir el volumen de prune; respaldo externo |
| R-05 | Sin TLS: exposición si se publica en `0.0.0.0` | Media | Alto | Publicar solo en `127.0.0.1`; no exponer a la red |
| R-06 | Memoria insuficiente al convivir emulador (1,3 GB) y JVM | Media | Alto | Detener el emulador antes; `-Xmx512m`; no ejecutar ambos |
| R-07 | Diferencias de paginación/errores respecto al servicio | Media | Medio | Verificación con `db:verify`, cursores y pruebas de chat |
| R-08 | `seed` no reintenta `UnprocessedItems` | Baja | Medio | Verificar conteo 24; implementar reintento |
| R-09 | GSI aún en `CREATING` al ejecutar `db:verify` | Media | Medio | Esperar `IndexStatus=ACTIVE` |
| R-10 | Pérdida del respaldo si vive solo en `G:` | Media | Alto | Copia externa; no cumple 3-2-1 |
| R-11 | Migración sin repetir los escenarios de chat | Media | Alto | Repetir T09 7/7 con DeepSeek real |
| R-12 | AWS recomienda ExtendDB y DynamoDB Local queda como opción secundaria | Baja | Bajo | Evaluar ExtendDB en una orden separada |

---

## 13. Costos y requisitos

| Elemento | Valor | Clasificación |
|---|---|---|
| Coste de licencia | Gratuito | REPORTADO |
| Coste de AWS | **0** (no se usa la nube) | REPORTADO |
| Imagen | 228 MB (`3.3.2`) | DEMOSTRADO (metadatos) |
| Java en el host | No necesario (incluido en la imagen) | REPORTADO |
| RAM recomendada | 512 MB de heap (`-Xmx512m`) | Recomendación |
| RAM de la VM Docker | 3,99 GB totales | DEMOSTRADO |
| Consumo actual del emulador | 1,315 GiB | DEMOSTRADO |
| Disco para 24 productos | Muy bajo (< 1 MB de datos) | Estimación |
| Puerto | 8000 libre | DEMOSTRADO |
| Sistema operativo | Docker Desktop en Windows con contenedores Linux | DEMOSTRADO |
| Arquitectura | `amd64` / `arm64` soportadas | DEMOSTRADO (metadatos) |
| Dependencia nueva en el proyecto | **Ninguna** (solo infraestructura) | DEMOSTRADO |
| Tiempo estimado de migración | 2–4 horas con verificación | Estimación |

---

## 14. Conclusión técnica

DynamoDB Local **es una alternativa técnicamente adecuada** para sustituir al AWS Emulator como motor de desarrollo de TechStore AI, con las siguientes condiciones:

1. **Persistencia:** usar `-dbPath ./data` y un volumen nombrado montado en `/home/dynamodblocal/data`; nunca el modo `-inMemory` por defecto.
2. **Transporte:** aceptar HTTP local en `127.0.0.1` o añadir un proxy TLS; actualizar `AWS_ENDPOINT_URL` y `AWS_CA_PATH`.
3. **Permisos:** inicializar el volumen con uid 1000.
4. **Verificación:** demostrar la supervivencia a stop/restart/recreación y repetir `db:verify` 6/6 y los siete escenarios de chat.
5. **Respaldo:** mantener el export lógico externo; el volumen no es un respaldo.

Ninguna operación del backend es incompatible. El código no requiere cambios; solo configuración e infraestructura.

La clasificación **VIABLE CON RESERVAS** —y no **VIABLE**— se debe a que la persistencia está documentada pero **no fue probada en este entorno** (T15 es READ-ONLY) y a que el modo por defecto de la imagen es engañosamente no persistente. La clasificación **NO VIABLE** no corresponde: no hay incompatibilidad demostrada con las operaciones usadas.

---

## 15. Recomendación del programador

**Recomiendo aprobar DynamoDB Local 3.3.2 con las reservas de §14, en una orden de implementación separada.**

Recomendaciones concretas:

1. **Fijar la versión** `amazon/dynamodb-local:3.3.2`; no usar `latest`.
2. **Usar volumen nombrado** `techstore-dynamodb-data`, no bind mount, para evitar problemas de permisos de Windows.
3. **Publicar solo en `127.0.0.1:8000`**, nunca en `0.0.0.0`.
4. **Limitar el heap** a 512 MB y detener el emulador antes de arrancar DynamoDB Local.
5. **Implementar `db:export` y `db:restore` permanentes** antes de migrar; el script de restauración de T14 era temporal y ya no existe.
6. **Añadir un `docker-compose.yml`** versionado para que el arranque sea reproducible; hoy no existe.
7. **Probar la persistencia de forma explícita** antes de declarar la migración completada.
8. **Evaluar ExtendDB** en una auditoría aparte si el Director quiere alinearse con la recomendación actual de AWS; T15 no lo evalúa.

**La recomendación no autoriza la migración.** Cualquier instalación, descarga de imagen, creación de contenedor o cambio de `.env` requiere una nueva orden y autorización expresa de Alex Salvatierra.

---

## 16. Evidencias de auditoría

### 16.1 Comandos ejecutados (solo lectura)

```text
git status --porcelain -uall
git status --short
git log --oneline
git rev-parse HEAD
Get-FileHash -Algorithm SHA256 docs/ARCHITECTURE.md docs/GUIA_ESTUDIANTES.md Dockerfile 2d492933....crt
Get-FileHash -Algorithm SHA256 <backup>/items.ndjson <backup>/table-metadata.json <backup>/manifest.json
Get-Content <backup>/SHA256SUMS.txt
docker --version
docker compose version
docker info --format ...
docker ps -a
docker inspect objective_benz --format ...
docker images
docker volume ls
docker stats --no-stream
npm run db:verify
Get-NetTCPConnection -State Listen -LocalPort 8000,9297,3000,4200
Get-PSDrive
node --version
npm --version
```

### 16.2 Consultas de documentación (sin descargar imágenes)

```text
https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.html
https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.DownloadingAndRunning.html
https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.UsageNotes.html
https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocalHistory.html
https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/ExtendDB.html
https://hub.docker.com/v2/repositories/amazon/dynamodb-local/
https://hub.docker.com/v2/repositories/amazon/dynamodb-local/tags
https://docs.docker.com/engine/storage/volumes/
https://docs.docker.com/reference/cli/docker/compose/down/
https://docs.docker.com/reference/cli/docker/volume/prune/
```

### 16.3 Archivos del proyecto inspeccionados (solo lectura)

```text
backend/package.json
backend/.env.example
backend/src/config/env.ts
backend/src/repositories/dynamodb.ts
backend/src/repositories/product.repository.ts
backend/src/schemas/product.ts
backend/src/schemas/tools.ts
backend/src/ai/tools.ts
backend/src/ai/deepseek.ts
backend/src/services/chat.service.ts
backend/src/services/product.service.ts
backend/src/services/health.service.ts
backend/src/scripts/setup-table.ts
backend/src/scripts/seed-products.ts
backend/src/scripts/verify-emulator.ts
backend/src/app.ts
Dockerfile
README.md
infra/aws-emulator/README.md
docs/T14_INFORME_PERSISTENCIA_BACKUP.md
<backup>/manifest.json
<backup>/table-metadata.json
```

### 16.4 Comprobaciones de no modificación

| Comprobación | Resultado |
|---|---|
| Imágenes Docker descargadas | **Ninguna** |
| Contenedores creados/eliminados | **Ninguno** |
| Volúmenes creados/modificados | **Ninguno** |
| Contenedor principal detenido/reiniciado | **No** |
| Archivos del proyecto modificados | **Ninguno** (salvo el informe T15) |
| `.env` modificado | **No** |
| `Dockerfile` / Compose modificados | **No** (Compose no existe) |
| Tablas o registros alterados | **No** |
| Respaldo T14 modificado | **No** |
| Dependencias instaladas | **Ninguna** |
| Commits realizados | **Ninguno** |
| Llamadas a DeepSeek | **Ninguna** |
| Secretos impresos | **Ninguno** |

### 16.5 Salida de `db:verify` (evidencia)

```text
PASS | ListTables                | HTTP 200, 1 tabla(s)
PASS | DescribeTable             | estado=ACTIVE
PASS | GetItem lap-002           | name=TechBook Pro 14 price=899
PASS | Query laptops <= 700 USD  | 3 resultado(s)
PASS | Scan periféricos agotados | 1 resultado(s)
PASS | BatchGetItem 2 IDs        | 2 producto(s)

[db:verify] 6/6 comprobaciones correctas.
```

### 16.6 Estado del contenedor al cierre de la auditoría

```text
objective_benz | Up | 127.0.0.1:9297->9297/tcp
StartedAt=2026-12-03T23:36:42.893754006Z
RestartCount=0
AutoRemove=true
RestartPolicy=no
Memory=2 GiB (uso 1,315 GiB)
```

---

## 17. Inventario Git antes y después

### 17.1 Antes (inicio de T15)

```text
git status --porcelain -uall  →  56 archivos = 16 modificados + 40 nuevos
git status --short            →  48 entradas colapsadas
git log --oneline             →  12665a2 (único commit)
```

### 17.2 Después (cierre de T15)

```text
git status --porcelain -uall  →  57 archivos = 16 modificados + 41 nuevos
git status --short            →  49 entradas colapsadas
git log --oneline             →  12665a2 (único commit)
```

Único archivo nuevo de T15:

```text
docs/T15_INFORME_VIABILIDAD_DYNAMODB_LOCAL.md
```

Archivos modificados (16, sin cambios en T15):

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

- **Sin commits nuevos.**
- **Sin operaciones Git de escritura.**
- El respaldo T14 sigue fuera del repositorio y fuera de Git.
- `backend/dist` y `frontend/dist` siguen ignorados.

### 17.3 Archivos protegidos (final)

| Archivo | SHA-256 | Estado |
|---|---|---|
| `docs/ARCHITECTURE.md` | `E978F081F076D2D92C3C0C1BCC76C1742ABEC5A7A58ABB58C61A2A8910E3D0AC` | Intacto |
| `docs/GUIA_ESTUDIANTES.md` | `A4A44FB739A42AD820BD86D8CA5B377C3DBBE3BA9476D32D534DBF45E80C76BA` | Intacto |
| `Dockerfile` | `DC1B4E40AA156820A5DC7F8B7D7B763057F6996DC6CA96A9140E1E26C6E05AB8` | Intacto |
| Certificado `.crt` | `B1C286EBF31E3CC325E802D1039425DC103600A7790E4F7413A4D00A99583F1B` | Intacto |

---

## Control de cierre

- Informe creado: `docs/T15_INFORME_VIABILIDAD_DYNAMODB_LOCAL.md`.
- Auditoría realizada en modo **READ-ONLY**.
- Ninguna instalación, descarga de imagen, contenedor, volumen ni migración.
- Contenedor principal intacto y catálogo de 24 productos verificado (6/6).
- Respaldo T14 intacto y hashes recalculados.
- Sin cambios de código, configuración, `.env`, Dockerfile, certificados ni documentación protegida.
- Sin dependencias nuevas, sin commits, sin despliegue.
- Sin secretos expuestos.
- Sin llamadas a DeepSeek.

**DICTAMEN: VIABLE CON RESERVAS.**

**ESTADO: T15 COMPLETADO — STOP ABSOLUTO.**
