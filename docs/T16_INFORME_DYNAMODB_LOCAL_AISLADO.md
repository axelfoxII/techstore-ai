# INFORME T16 — IMPLEMENTACIÓN Y VALIDACIÓN AISLADA DE DYNAMODB LOCAL

**Código:** INF-T16-2026-12-04
**Fecha:** 4 de diciembre de 2026
**Director:** Alex Salvatierra
**Consultor:** ChatGPT
**Ejecutor:** Deep / OpenCode
**Orden:** `ORD-T16-DYNAMODB-LOCAL-AISLADO-2026-12-04`
**Naturaleza:** Implementación experimental aislada y validación técnica
**Autorización:** `ESTADO: AUTORIZADA — EJECUCIÓN AISLADA POR DEEP`

---

## 1. Estado inicial

### 1.1 Repositorio y Git

| Elemento | Valor | Clasificación |
|---|---|---|
| Repositorio | `G:\misproyectos\techstore-ai` | DEMOSTRADO |
| Commit único | `12665a2` (`12665a26172e475309f326cbc415a154411733ce`) | DEMOSTRADO |
| Git inicial | 57 archivos = 16 modificados + 41 nuevos | DEMOSTRADO |
| Entradas colapsadas | 49 | DEMOSTRADO |
| Informes previos | T14 y T15 presentes | DEMOSTRADO |

### 1.2 Entorno principal protegido

| Elemento | Valor | Clasificación |
|---|---|---|
| Contenedor principal | `objective_benz` / `aws-emulator` / `Up` | DEMOSTRADO |
| Endpoint principal | `https://127.0.0.1:9297` | DEMOSTRADO |
| `StartedAt` | `2026-12-03T23:36:42.893754006Z` | DEMOSTRADO |
| `RestartCount` | `0` | DEMOSTRADO |
| `AutoRemove` | `true` | DEMOSTRADO |
| Tabla principal | `TechStoreProducts` | DEMOSTRADO |
| Catálogo principal | 24 productos (verificado en T15 con `db:verify` 6/6) | DEMOSTRADO |
| Respaldo T14 | `G:\misproyectos\techstore-ai-backups\T14\2026-12-04T02-27-46Z` | DEMOSTRADO |
| `items.ndjson` T14 | SHA-256 `9892d2d3…27f4a8f` (recálculo coincidente) | DEMOSTRADO |
| `table-metadata.json` T14 | SHA-256 `5d5b1354…7b65a2` (recálculo coincidente) | DEMOSTRADO |

### 1.3 Docker y recursos

| Elemento | Valor | Clasificación |
|---|---|---|
| Docker | `29.9.3` | DEMOSTRADO |
| Docker Compose | `v5.7.1` | DEMOSTRADO |
| OSType / Arquitectura | `linux` / `x86_64` | DEMOSTRADO |
| Experimental | `false` | DEMOSTRADO |
| RAM de la VM Docker | ≈ 3,99 GB | DEMOSTRADO |
| RAM del emulador principal | 1,315 GiB / 2 GiB (65,74 %) | DEMOSTRADO |
| Puerto 9297 | Ocupado por el emulador principal | DEMOSTRADO |
| Puerto 9397 | **Libre** antes de T16 | DEMOSTRADO |
| Imagen `amazon/dynamodb-local` local | **No existía** antes de T16 | DEMOSTRADO |
| Volumen `techstore-t16-dynamodb-data` | **No existía** antes de T16 | DEMOSTRADO |
| Contenedor `techstore-t16-dynamodb` | **No existía** antes de T16 | DEMOSTRADO |
| Disco C: | 14,06 GB libres | DEMOSTRADO |
| Disco G: | 671,57 GB libres | DEMOSTRADO |

### 1.4 Archivos protegidos (inicio)

| Archivo | SHA-256 | Estado |
|---|---|---|
| `docs/ARCHITECTURE.md` | `E978F081F076D2D92C3C0C1BCC76C1742ABEC5A7A58ABB58C61A2A8910E3D0AC` | Intacto |
| `docs/GUIA_ESTUDIANTES.md` | `A4A44FB739A42AD820BD86D8CA5B377C3DBBE3BA9476D32D534DBF45E80C76BA` | Intacto |
| `Dockerfile` | `DC1B4E40AA156820A5DC7F8B7D7B763057F6996DC6CA96A9140E1E26C6E05AB8` | Intacto |
| Certificado `.crt` | `B1C286EBF31E3CC325E802D1039425DC103600A7790E4F7413A4D00A99583F1B` | Intacto |

No se ejecutó ninguna operación contra la tabla principal `TechStoreProducts` durante T16. La protección se basó en **no acceso**, no en una nueva verificación de datos.

---

## 2. Imagen y versión exactas

### 2.1 Identidad de la imagen

| Elemento | Valor | Clasificación |
|---|---|---|
| Imagen | `amazon/dynamodb-local:3.3.2` | DEMOSTRADO |
| Digest de la lista de manifests | `sha256:6ada631ec7aa5fc83446855eb17233e3dad184fec47477e8140c6c569cfe0c86` | DEMOSTRADO |
| Digest linux/amd64 | `sha256:bc216b4351fab2299ed73511118405721ecc6e26d9a231344b08dc3e8bdddcaf` | DEMOSTRADO |
| Image ID local | `sha256:6ada631ec7aa5fc83446855eb17233e3dad184fec47477e8140c6c569cfe0c86` | DEMOSTRADO |
| Arquitectura / OS | `amd64` / `linux` | DEMOSTRADO |
| Tamaño sin comprimir | 780.420.826 B (≈ 744 MiB) | DEMOSTRADO |
| Tamaño en el registro | 238.758.174 B (≈ 228 MiB) | DEMOSTRADO |
| Versión reportada por el motor | `3.3.2` | DEMOSTRADO |

### 2.2 Verificación de procedencia

Antes de descargar se consultó el registro y se comparó con el manifest de Docker:

```text
Docker Hub tag 3.3.2     → sha256:6ada631ec7aa5fc83446855eb17233e3dad184fec47477e8140c6c569cfe0c86
docker buildx imagetools → sha256:6ada631ec7aa5fc83446855eb17233e3dad184fec47477e8140c6c569cfe0c86
docker manifest inspect  → linux/amd64 sha256:bc216b4351fab2299ed73511118405721ecc6e26d9a231344b08dc3e8bdddcaf
docker pull              → Digest: sha256:6ada631e…cfe0c86
```

Los tres valores coinciden. La imagen se descargó con la etiqueta fijada `3.3.2`; **no se usó `latest`**.

### 2.3 Modo por defecto de la imagen (hallazgo crítico)

La inspección de la imagen confirma:

```text
Entrypoint = ["java"]
Cmd        = ["-jar","DynamoDBLocal.jar","-inMemory"]
User       = dynamodblocal
WorkingDir = /home/dynamodblocal
```

**La imagen oficial arranca en modo `-inMemory` por defecto.** Un `docker run amazon/dynamodb-local:3.3.2` sin argumentos no persistiría nada. Esta es la razón por la que T16 sustituye el `Cmd` de forma explícita.

**Clasificación: DEMOSTRADO.**

---

## 3. Configuración Docker

### 3.1 Secuencia ejecutada

```text
1. docker pull amazon/dynamodb-local:3.3.2
2. docker volume create techstore-t16-dynamodb-data
3. docker run --rm --user root --entrypoint chown \
     -v techstore-t16-dynamodb-data:/home/dynamodblocal/data \
     amazon/dynamodb-local:3.3.2 1000:1000 /home/dynamodblocal/data
4. docker run -d --name techstore-t16-dynamodb \
     -p 127.0.0.1:9397:8000 \
     -v techstore-t16-dynamodb-data:/home/dynamodblocal/data \
     amazon/dynamodb-local:3.3.2 \
     -Xmx512m -jar DynamoDBLocal.jar -sharedDb -dbPath ./data
```

### 3.2 Configuración efectiva del contenedor

| Parámetro | Valor | Clasificación |
|---|---|---|
| Nombre | `techstore-t16-dynamodb` | DEMOSTRADO |
| Imagen | `amazon/dynamodb-local:3.3.2` | DEMOSTRADO |
| Entrypoint | `["java"]` | DEMOSTRADO |
| Cmd | `["-Xmx512m","-jar","DynamoDBLocal.jar","-sharedDb","-dbPath","./data"]` | DEMOSTRADO |
| Usuario | `dynamodblocal` (uid 1000, gid 1000) | DEMOSTRADO |
| WorkingDir | `/home/dynamodblocal` | DEMOSTRADO |
| Modo de datos | `InMemory: false` | DEMOSTRADO |
| `DbPath` | `./data` | DEMOSTRADO |
| `SharedDb` | `true` | DEMOSTRADO |
| Versión | `3.3.2` | DEMOSTRADO |
| Heap máximo | 512 MB | DEMOSTRADO |
| Consumo observado | 177,9 MiB / 3,71 GiB (4,68 %) | DEMOSTRADO |
| CPU observada | 1,09 % | DEMOSTRADO |
| ID inicial | `97ceab0e014f5b466db3e3632d69bcb33fcfdccbc85d7daf8bec7ee402fb82c2` | DEMOSTRADO |
| ID tras recreación | `8519f144b76ab5fa0e70b23c3b3a37f2f32549816eb2ff40daba0e0de6472f6e` | DEMOSTRADO |

### 3.3 Log de arranque

```text
Initializing DynamoDB Local with the following configuration:
Port:     8000
InMemory: false
Version:  3.3.2
DbPath:   ./data
SharedDb: true
shouldDelayTransientStatuses: false
CorsParams: null
```

La configuración confirma que **no se usó `-inMemory`**.

### 3.4 Separación del entorno principal

| Elemento | Entorno principal | Entorno T16 |
|---|---|---|
| Contenedor | `objective_benz` | `techstore-t16-dynamodb` |
| Imagen | `aws-emulator` | `amazon/dynamodb-local:3.3.2` |
| Puerto host | `127.0.0.1:9297` | `127.0.0.1:9397` |
| Protocolo | HTTPS + CA | HTTP local |
| Tabla | `TechStoreProducts` | `TechStoreProductsT16` y `TechStoreProductsT16Restore` |
| Almacenamiento | Memoria | Volumen `techstore-t16-dynamodb-data` |
| `.env` | Sin cambios | No se usa `.env`; configuración explícita en el arnés |

No se modificó `Dockerfile`, no existe `docker-compose.yml` en el repositorio y no se tocó el `.env`.

---

## 4. Volumen utilizado

| Elemento | Valor | Clasificación |
|---|---|---|
| Nombre | `techstore-t16-dynamodb-data` | DEMOSTRADO |
| Driver | `local` | DEMOSTRADO |
| Creado | `2026-12-04T02:59:09Z` | DEMOSTRADO |
| Mountpoint | `/var/lib/docker/volumes/techstore-t16-dynamodb-data/_data` | DEMOSTRADO |
| Destino en el contenedor | `/home/dynamodblocal/data` | DEMOSTRADO |
| Modo | `rw`, propagación `z` | DEMOSTRADO |
| Archivo de datos | `shared-local-instance.db` | DEMOSTRADO |
| Propietario | `dynamodblocal:dynamodblocal` (uid/gid 1000) | DEMOSTRADO |
| Tamaño antes de las pruebas | 53.248 B | DEMOSTRADO |
| Tamaño tras importación y restauración | 80.896 B | DEMOSTRADO |
| Volumen eliminado | **No** (prohibido por la orden) | DEMOSTRADO |

El volumen se inicializó con `chown 1000:1000` antes de arrancar el contenedor. Sin ese paso, un volumen nombrado nuevo quedaría propiedad de root y el proceso uid 1000 no podría escribir.

**Distinción:** el volumen es **persistencia**, no **respaldo**. El respaldo externo se generó aparte en la Fase D.

---

## 5. Puerto y restricciones de acceso

| Elemento | Valor | Clasificación |
|---|---|---|
| Publicación | `127.0.0.1:9397 -> 8000/tcp` | DEMOSTRADO |
| `HostIp` | `127.0.0.1` | DEMOSTRADO |
| Exposición en `0.0.0.0` | **No** | DEMOSTRADO |
| Endpoint usado por el arnés | `http://127.0.0.1:9397` | DEMOSTRADO |
| Protocolo | HTTP (sin TLS) | DEMOSTRADO |
| Puerto 9297 principal | Sin cambios, ocupado por `objective_benz` | DEMOSTRADO |
| Acceso desde otra máquina | **No permitido** por el bind a loopback | DEMOSTRADO |

El puerto 9397 estaba libre antes de T16. El contenedor principal conservó el 9297 y no se detuvo, reinició ni recreó.

---

## 6. Importación de los 24 productos

### 6.1 Origen

Se usó una **copia de lectura** del respaldo T14:

```text
G:\misproyectos\techstore-ai-backups\T14\2026-12-04T02-27-46Z\items.ndjson
```

El archivo original no se modificó. Su SHA-256 se recalculó antes de importar:

```text
9892d2d3adcb8631d4be11473ac38a152e05a5a3c1168ce27b5d0527c27f4a8f
```

### 6.2 Tabla creada

| Propiedad | Valor | Clasificación |
|---|---|---|
| Nombre | `TechStoreProductsT16` | DEMOSTRADO |
| Clave primaria | `id` (String, HASH) | DEMOSTRADO |
| Atributos | `id` S, `category` S, `price` N | DEMOSTRADO |
| GSI | `category-price-index` (`category` HASH, `price` RANGE) | DEMOSTRADO |
| Proyección | `ALL` | DEMOSTRADO |
| Facturación | `PAY_PER_REQUEST` | DEMOSTRADO |
| Protección de borrado | `false` | DEMOSTRADO |
| Estado final | `ACTIVE` / índice `ACTIVE` | DEMOSTRADO |

### 6.3 Validación del origen

| Comprobación | Resultado | Clasificación |
|---|---|---|
| Registros | 24 | DEMOSTRADO |
| IDs únicos | 24 | DEMOSTRADO |
| Duplicados | 0 | DEMOSTRADO |
| Categorías | laptop 8, monitor 6, peripheral 6, component 4 | DEMOSTRADO |
| Agotados | `lap-008`, `per-006` | DEMOSTRADO |
| Stock total | 301 | DEMOSTRADO |
| Esquema de producto | 24/24 válidos | DEMOSTRADO |

**Nota de transparencia:** la primera pasada del validador marcó 24/24 como inválidos porque aplicaba `productSchema` al ítem almacenado completo, que incluye el atributo interno `searchText`. DynamoDB no admite atributos extra en ese esquema estricto. La validación correcta separa el producto de `searchText` y verifica por separado que `searchText` sea exactamente la concatenación normalizada de nombre, marca, categoría y keywords. Con esa corrección:

```text
schemaValid = 24/24
invalid = []
searchTextMismatches = 0
```

No hubo corrupción de datos; fue un falso positivo del validador inicial.

### 6.4 Escritura

| Comprobación | Resultado | Clasificación |
|---|---|---|
| Mecanismo | `BatchWriteItem` en un lote de 24 | DEMOSTRADO |
| Escritos | 24 | DEMOSTRADO |
| Intentos | 1 | DEMOSTRADO |
| `UnprocessedItems` | 0 | DEMOSTRADO |

### 6.5 Tabla creada y metadatos

| Métrica | Valor | Clasificación |
|---|---|---|
| `TableStatus` | `ACTIVE` | DEMOSTRADO |
| `IndexStatus` | `ACTIVE` | DEMOSTRADO |
| `ItemCount` | 24 | DEMOSTRADO |
| `TableSizeBytes` | 9.449 | DEMOSTRADO |
| `BillingModeSummary` | `PAY_PER_REQUEST` con fecha | DEMOSTRADO |
| Tiempo hasta tabla+índice ACTIVE | 1.275 ms (primera observación) | DEMOSTRADO |

---

## 7. Pruebas funcionales

Se ejecutaron **19 comprobaciones** contra DynamoDB Local, todas satisfactorias.

| # | Prueba | Resultado | Detalle |
|---|---|---|---|
| 1 | `ListTables` | PASS | `["TechStoreProductsT16"]` |
| 2 | `DescribeTable` | PASS | `ACTIVE`, índice `ACTIVE` |
| 3 | `GetItem lap-002` | PASS | `TechBook Pro 14`, precio 899 |
| 4 | `BatchGetItem` | PASS | 2 ítems de 3 claves (una inexistente) |
| 5 | `Scan` periféricos agotados | PASS | `per-006` |
| 6 | `Query` GSI laptops ≤ 700 | PASS | 3 resultados |
| 7 | Paginación con `LastEvaluatedKey` | PASS | 5 páginas, 8 IDs únicos |
| 8 | Filtro CPU Ryzen | PASS | 4 productos |
| 9 | Filtro RAM 16 GB | PASS | 3 productos |
| 10 | Filtro pantalla 14" | PASS | 3 productos |
| 11 | Filtro disponibilidad | PASS | 22 con stock, 2 agotados |
| 12 | `BatchWriteItem` put | PASS | 3 escritos, 1 intento, 3 leídos |
| 13 | `BatchWriteItem` delete | PASS | `UnprocessedItems = {}` |
| 14 | `CreateTable` con GSI | PASS | índice `ACTIVE` en 58 ms |
| 15 | GSI ACTIVE tras creación | PASS | `ACTIVE` |
| 16 | Error `DescribeTable` inexistente | PASS | `ResourceNotFoundException` |
| 17 | Error `Query` tabla inexistente | PASS | `ResourceNotFoundException` |
| 18 | `GetItem` inexistente | PASS | Sin ítem, sin excepción |
| 19 | `DescribeTable` GSI principal | PASS | `category-price-index` |

**Resultado: 19/19 — DEMOSTRADO.**

### 7.1 Paginación observada

Con `Limit: 2` sobre 8 laptops, DynamoDB Local devolvió **5 páginas**: cuatro páginas con 2 ítems y una página final vacía con `LastEvaluatedKey`. Es un comportamiento documentado de DynamoDB Local y una diferencia relevante frente al servicio web. El bucle del repositorio de TechStore AI tolera esa página extra porque termina cuando `LastEvaluatedKey` desaparece.

### 7.2 Índices durante la creación

En la tabla principal T16 y en la tabla probe `T16IndexProbe`, el índice ya estaba `ACTIVE` en la primera consulta (1.275 ms y 58 ms respectivamente). **No se observó el estado `CREATING`** con el intervalo de sondeo usado (100 ms). No se puede afirmar que nunca pase por `CREATING`; solo que la creación es lo bastante rápida para no capturarse en esta prueba.

### 7.3 Errores

Los nombres de error observados coinciden con los que usa el backend:

```text
ResourceNotFoundException  → DescribeTable y Query sobre tabla inexistente
GetItem inexistente        → respuesta sin Item (no lanza excepción)
```

El código del proyecto decide por `error.name`, no por el mensaje, por lo que las diferencias de texto no afectan.

### 7.4 Diferencias frente al AWS Emulator

| Aspecto | AWS Emulator 1.0.1036 | DynamoDB Local 3.3.2 | Clasificación |
|---|---|---|---|
| Transporte | HTTPS + CA local | HTTP | DEMOSTRADO |
| Almacenamiento | Memoria del proceso | `shared-local-instance.db` (80.896 B) | DEMOSTRADO |
| Persistencia | No (T14) | Sí (T16) | DEMOSTRADO |
| `ItemCount` | 0 con 24 ítems (T14) | 24 | DEMOSTRADO |
| `TableSizeBytes` | 0 con 24 ítems (T14) | 9.449 | DEMOSTRADO |
| Modo por defecto en Docker | No aplica | `-inMemory` (debe sustituirse) | DEMOSTRADO |
| Paginación | No probada en T16 | 5 páginas para 8 ítems con `Limit: 2` | DEMOSTRADO / NO DETERMINABLE |
| Credenciales | Archivo del emulador | Cualquier valor alfanumérico | DEMOSTRADO |
| Administración | `GET /__admin/health` | Sin endpoint administrativo | DEMOSTRADO |
| GSI | `ACTIVE` | `ACTIVE` | DEMOSTRADO |

La comparación de paginación con el emulador queda **NO DETERMINABLE** porque T16 prohíbe ejecutar pruebas sobre la tabla principal.

---

## 8. Prueba stop/start

### 8.1 Secuencia

```text
1. Verificar 24 registros y hash.
2. docker stop techstore-t16-dynamodb  → Exited (143)
3. docker start techstore-t16-dynamodb → Up
4. Esperar 4 segundos.
5. Consultar tabla, contar, comparar hash y ejecutar 6 comprobaciones.
```

### 8.2 Resultados

| Momento | Contenedor | ID | Registros | Hash | GSI | Checks |
|---|---|---|---|---|---|---|
| Antes de stop | Up | `97ceab0e…` | 24 | `9892d2…4a8f` | 8 laptops | 6/6 |
| Después de start | Up | `97ceab0e…` | 24 | `9892d2…4a8f` | 8 laptops | 6/6 |

El `StartedAt` cambió de `02:59:15Z` a `03:02:06Z`, como corresponde a un reinicio. El archivo `shared-local-instance.db` conservó su tamaño de 53.248 B y su propietario uid 1000.

**Resultado: coincidencia total — DEMOSTRADO.**

---

## 9. Prueba de recreación del contenedor

### 9.1 Secuencia

```text
1. Verificar que el volumen techstore-t16-dynamodb-data existe.
2. docker rm -f techstore-t16-dynamodb   (solo el contenedor)
3. Confirmar que el volumen sigue existiendo.
4. docker run con la misma imagen, el mismo volumen y el mismo comando.
5. Esperar 4 segundos.
6. Consultar tabla, contar, comparar hash y ejecutar 6 comprobaciones.
```

### 9.2 Resultados

| Elemento | Antes | Después |
|---|---|---|
| Contenedor | `97ceab0e…` | `8519f144b76ab5fa0e70b23c3b3a37f2f32549816eb2ff40daba0e0de6472f6e` |
| Volumen | `techstore-t16-dynamodb-data` | Mismo volumen, nunca eliminado |
| Imagen | `3.3.2` | `3.3.2` |
| Comando | `-Xmx512m … -dbPath ./data` | Idéntico |
| Registros | 24 | 24 |
| Hash | `9892d2…4a8f` | `9892d2…4a8f` |
| GSI | 8 laptops, `ACTIVE` | 8 laptops, `ACTIVE` |
| Checks | 6/6 | 6/6 |

El archivo de datos siguió en el volumen con 53.248 B inmediatamente después de recrear; luego creció a 80.896 B al añadir la tabla de restauración.

**Resultado: coincidencia total — DEMOSTRADO.** La persistencia no depende del contenedor, sino del volumen.

---

## 10. Prueba de restauración

### 10.1 Respaldo externo creado

| Archivo | Tamaño | SHA-256 | Clasificación |
|---|---:|---|---|
| `items.ndjson` | 11.786 B | `9892d2d3adcb8631d4be11473ac38a152e05a5a3c1168ce27b5d0527c27f4a8f` | DEMOSTRADO |
| `table-metadata.json` | 1.012 B | `2aefdc7d06ad931f9aee3bd249cc3ee0417954e75713fe329ae4cfa7fdace22b` | DEMOSTRADO |
| `manifest.json` | 683 B | `d4cf03fcfc11987815b7eaadf4f0f26844a57d10e4eed98f493859cad99b9da9` | DEMOSTRADO |
| `SHA256SUMS.txt` | 165 B | — | DEMOSTRADO |

Ubicación, fuera del repositorio y fuera de Docker:

```text
G:\misproyectos\techstore-ai-backups\T16\2026-12-04T03-03-00Z
```

Total: **13.646 B**.

### 10.2 Verificación de la exportación

| Comprobación | Resultado | Clasificación |
|---|---|---|
| Registros exportados | 24 | DEMOSTRADO |
| Relectura desde disco | 24 | DEMOSTRADO |
| IDs únicos | 24 | DEMOSTRADO |
| `manifest.recordCount` | 24 | DEMOSTRADO |
| `manifest.uniqueIds` | 24 | DEMOSTRADO |
| Hash de `items.ndjson` | Coincide | DEMOSTRADO |
| Hash de `table-metadata.json` | Coincide | DEMOSTRADO |
| Hash canónico tras relectura | Coincide | DEMOSTRADO |

### 10.3 Restauración en tabla independiente

Se restauró en `TechStoreProductsT16Restore`, sin tocar `TechStoreProductsT16` ni la tabla principal.

| Comprobación | Resultado | Clasificación |
|---|---|---|
| Tabla creada | `ACTIVE` | DEMOSTRADO |
| GSI creado | `ACTIVE` | DEMOSTRADO |
| Tiempo hasta ACTIVE | 314 ms | DEMOSTRADO |
| Registros restaurados | 24 | DEMOSTRADO |
| IDs únicos | 24 | DEMOSTRADO |
| Esquema | 24/24 válidos | DEMOSTRADO |
| Escritos | 24 en 1 intento, 0 sin procesar | DEMOSTRADO |
| GSI laptops | 8 | DEMOSTRADO |
| Hash del respaldo | `9892d2…4a8f` | DEMOSTRADO |
| Hash restaurado | `9892d2…4a8f` | DEMOSTRADO |
| Bytes canónicos | Idénticos | DEMOSTRADO |
| Tabla original T16 afectada | **No** | DEMOSTRADO |

**Resultado: restauración íntegra — DEMOSTRADO.**

---

## 11. Comparación de hashes

### 11.1 Definición usada en T16

T16 define un hash canónico reproducible:

1. Ordenar los ítems por `id` ascendente.
2. Ordenar recursivamente las claves de cada objeto.
3. Serializar cada ítem en JSON compacto.
4. Unir con `\n` y añadir un `\n` final.
5. Calcular SHA-256 sobre la cadena resultante.

Con esa definición, el hash canónico coincide con el SHA-256 del archivo `items.ndjson` canónico.

### 11.2 Comparación entre fases

| Fase | Registros | Hash canónico | Coincide con origen |
|---|---:|---|---|
| Respaldo T14 (origen) | 24 | `9892d2d3…27f4a8f` | — |
| Importación en T16 | 24 | `9892d2d3…27f4a8f` | Sí |
| Antes de `stop` | 24 | `9892d2d3…27f4a8f` | Sí |
| Después de `start` | 24 | `9892d2d3…27f4a8f` | Sí |
| Después de recrear el contenedor | 24 | `9892d2d3…27f4a8f` | Sí |
| Respaldo T16 exportado | 24 | `9892d2d3…27f4a8f` | Sí |
| Restauración aislada | 24 | `9892d2d3…27f4a8f` | Sí |

**Las siete mediciones son idénticas — DEMOSTRADO.**

### 11.3 Nota sobre el hash histórico de T14

El informe T14 registró un hash canónico `79f02f86348fd362c98aecc258abd9a829265d5be18e2b0f2a2fcb5f644d1551`, pero su script de cálculo era temporal y fue eliminado. No fue posible reproducir ese algoritmo exacto. Para evitar una comparación no verificable, T16 **define y documenta su propio algoritmo** y compara todas sus fases contra el mismo origen. El valor `9892d2…4a8f` es el SHA-256 del NDJSON canónico y coincide en origen, destino, reinicio, recreación, exportación y restauración.

**Clasificación: DEMOSTRADO para T16; NO DETERMINABLE para reproducir el valor histórico de T14.**

---

## 12. Evidencias y comandos

### 12.1 Docker

```text
docker pull amazon/dynamodb-local:3.3.2
docker image inspect amazon/dynamodb-local:3.3.2
docker manifest inspect amazon/dynamodb-local:3.3.2
docker buildx imagetools inspect amazon/dynamodb-local:3.3.2
docker volume create techstore-t16-dynamodb-data
docker run --rm --user root --entrypoint chown -v techstore-t16-dynamodb-data:/home/dynamodblocal/data amazon/dynamodb-local:3.3.2 1000:1000 /home/dynamodblocal/data
docker run -d --name techstore-t16-dynamodb -p 127.0.0.1:9397:8000 -v techstore-t16-dynamodb-data:/home/dynamodblocal/data amazon/dynamodb-local:3.3.2 -Xmx512m -jar DynamoDBLocal.jar -sharedDb -dbPath ./data
docker logs techstore-t16-dynamodb
docker exec techstore-t16-dynamodb id
docker exec techstore-t16-dynamodb stat -c "%n %s %U:%G" /home/dynamodblocal/data/shared-local-instance.db
docker stop techstore-t16-dynamodb
docker start techstore-t16-dynamodb
docker rm -f techstore-t16-dynamodb
docker inspect techstore-t16-dynamodb
docker stats --no-stream
docker volume inspect techstore-t16-dynamodb-data
```

### 12.2 Arnés de pruebas (fuera del repositorio)

```text
C:\Users\Alex\AppData\Local\Temp\opencode\t16\
  lib.ts              configuración, cliente, hash canónico, utilidades
  setup-import.ts     creación de tabla e importación
  validate.ts         validación de esquema y searchText
  functional.ts       19 pruebas funcionales
  check.ts            comprobación de integridad y 6 checks
  export-backup.ts    exportación NDJSON + metadatos + manifest + sums
  restore.ts          restauración en tabla aislada
  tables.ts           listado de tablas
  package.json         type=module
  node_modules         junction a backend/node_modules (sin copiar)
```

Ejecuciones:

```text
node <backend>/node_modules/tsx/dist/cli.mjs setup-import.ts <T14>
node <backend>/node_modules/tsx/dist/cli.mjs validate.ts <T14>
node <backend>/node_modules/tsx/dist/cli.mjs functional.ts <T14>
node <backend>/node_modules/tsx/dist/cli.mjs check.ts <T14>
node <backend>/node_modules/tsx/dist/cli.mjs export-backup.ts TechStoreProductsT16 <T16>
node <backend>/node_modules/tsx/dist/cli.mjs restore.ts <T16>
node <backend>/node_modules/tsx/dist/cli.mjs tables.ts
```

### 12.3 Evidencia de no intervención

| Comprobación | Resultado |
|---|---|
| Contenedor principal detenido/reiniciado | **No** |
| Contenedor principal recreado | **No** |
| Tabla principal consultada o modificada | **No** |
| `.env` modificado | **No** |
| `Dockerfile` / Compose modificados | **No** (Compose no existe) |
| Código backend/frontend modificado | **No** |
| Dependencias instaladas | **Ninguna** (solo junction a las existentes) |
| DeepSeek llamado | **No** |
| Commit realizado | **No** |
| Volumen experimental eliminado | **No** |
| Respaldo T14 modificado | **No** |
| Documentos protegidos modificados | **No** |

### 12.4 Estado final de Docker

```text
techstore-t16-dynamodb | amazon/dynamodb-local:3.3.2 | Up | 127.0.0.1:9397->8000/tcp
objective_benz         | aws-emulator                 | Up | 127.0.0.1:9297->9297/tcp
Volumen techstore-t16-dynamodb-data | local | presente
```

Tablas en DynamoDB Local:

```text
TechStoreProductsT16
TechStoreProductsT16Restore
```

Las tablas probe `T16BatchProbe` y `T16IndexProbe` se crearon y eliminaron durante las pruebas funcionales.

---

## 13. Archivos creados

### 13.1 Dentro del repositorio

```text
docs/T16_INFORME_DYNAMODB_LOCAL_AISLADO.md
```

Es el **único** archivo nuevo dentro del repositorio.

### 13.2 Fuera del repositorio

```text
G:\misproyectos\techstore-ai-backups\T16\2026-12-04T03-03-00Z\
  items.ndjson
  table-metadata.json
  manifest.json
  SHA256SUMS.txt

C:\Users\Alex\AppData\Local\Temp\opencode\t16\
  arnés de pruebas y salidas JSON (fuera de Git)
```

### 13.3 Artefactos Docker

| Artefacto | Nombre | Estado |
|---|---|---|
| Imagen | `amazon/dynamodb-local:3.3.2` | Descargada y fijada por digest |
| Volumen | `techstore-t16-dynamodb-data` | Creado, conservado, no eliminado |
| Contenedor | `techstore-t16-dynamodb` | Recreado una vez; activo |
| Tabla | `TechStoreProductsT16` | 24 registros |
| Tabla | `TechStoreProductsT16Restore` | 24 registros restaurados |

### 13.4 Archivos no modificados

- `backend/**` y `frontend/**`: sin cambios.
- `.env`, `.env.example`: sin cambios.
- `Dockerfile`: sin cambios.
- `docs/ARCHITECTURE.md`, `docs/GUIA_ESTUDIANTES.md`: sin cambios.
- Certificado local: sin cambios.
- Respaldo T14: sin cambios.

---

## 14. Inventario Git antes y después

### 14.1 Antes de T16

```text
git status --porcelain -uall  →  57 archivos = 16 modificados + 41 nuevos
git status --short            →  49 entradas colapsadas
git log --oneline             →  12665a2 (único commit)
```

### 14.2 Después de T16

```text
git status --porcelain -uall  →  58 archivos = 16 modificados + 42 nuevos
git status --short            →  50 entradas colapsadas
git log --oneline             →  12665a2 (único commit)
```

Único archivo nuevo:

```text
docs/T16_INFORME_DYNAMODB_LOCAL_AISLADO.md
```

Archivos modificados (16, sin cambios en T16):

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
- El arnés de pruebas y los respaldos viven fuera del repositorio.
- `backend/dist` y `frontend/dist` siguen ignorados.

### 14.3 Archivos protegidos (final)

| Archivo | SHA-256 | Estado |
|---|---|---|
| `docs/ARCHITECTURE.md` | `E978F081F076D2D92C3C0C1BCC76C1742ABEC5A7A58ABB58C61A2A8910E3D0AC` | Intacto |
| `docs/GUIA_ESTUDIANTES.md` | `A4A44FB739A42AD820BD86D8CA5B377C3DBBE3BA9476D32D534DBF45E80C76BA` | Intacto |
| `Dockerfile` | `DC1B4E40AA156820A5DC7F8B7D7B763057F6996DC6CA96A9140E1E26C6E05AB8` | Intacto |
| Certificado `.crt` | `B1C286EBF31E3CC325E802D1039425DC103600A7790E4F7413A4D00A99583F1B` | Intacto |

---

## 15. Riesgos y limitaciones

| ID | Riesgo / limitación | Nivel | Estado |
|---|---|---|---|
| R-01 | La imagen arranca en `-inMemory` por defecto; un operador podría omitir `-dbPath` y perder datos | **Alto** | Mitigado en T16; documentado |
| R-02 | El volumen es persistencia, no respaldo; si se borra, se pierden los datos | **Crítico** | Documentado; volumen conservado |
| R-03 | `docker compose down -v` o `docker volume prune -a` destruirían el volumen | **Crítico** | No ejecutados; prohibidos |
| R-04 | El respaldo T16 está en el mismo equipo (`G:`), no cumple 3-2-1 | **Medio** | Documentado |
| R-05 | DynamoDB Local sirve HTTP sin TLS; solo debe escuchar en loopback | **Medio** | Mitigado con `127.0.0.1` |
| R-06 | No se probó la pérdida/recuperación borrando el volumen (prohibido) | **Medio** | NO DETERMINABLE |
| R-07 | El hash canónico histórico de T14 no es reproducible | **Bajo** | Documentado; T16 define su propio algoritmo |
| R-08 | Diferencias de paginación: página extra con `LastEvaluatedKey` | **Bajo** | Observado; el bucle del repositorio lo tolera |
| R-09 | No se observó `CREATING` en la creación de índices | **Bajo** | Reportado; el índice quedó `ACTIVE` |
| R-10 | No se probó la migración real del backend ni las herramientas de DeepSeek | **Medio** | Fuera del alcance de T16; requiere T17 |
| R-11 | Memoria: emulador 1,315 GiB + DynamoDB Local 178 MiB conviven en 3,99 GB | **Bajo** | Observado sin presión |
| R-12 | DynamoDB Local no soporta tagging, PITR, parallel scan ni TLS nativo | **Bajo** | No usado por la aplicación |
| R-13 | Nombres de tabla sin distinción de mayúsculas | **Bajo** | No afecta al nombre único actual |

### 15.1 Limitaciones del dictamen

- T16 valida **persistencia y restauración**, no la migración del entorno principal.
- No se ejecutaron pruebas de chat ni de DeepSeek; eso corresponde a una orden posterior.
- No se probó el borrado del volumen porque la orden lo prohíbe expresamente.
- El respaldo externo está en el mismo host; para producción se necesitaría una copia fuera del equipo.

---

## 16. Dictamen final

### DICTAMEN: **APTO**

Se cumplen todos los criterios de cierre de T16:

| Criterio | Resultado | Clasificación |
|---|---|---|
| DynamoDB Local almacena en disco | `shared-local-instance.db` de 80.896 B en el volumen | DEMOSTRADO |
| Supervivencia a `docker stop` + `docker start` | 24/24, hash idéntico, 6/6 checks | DEMOSTRADO |
| Supervivencia a recreación conservando el volumen | 24/24, hash idéntico, 6/6 checks | DEMOSTRADO |
| Importación del catálogo de 24 productos | 24/24, únicos, esquema válido, GSI 8 laptops | DEMOSTRADO |
| Operaciones usadas por TechStore AI | 19/19 pruebas funcionales | DEMOSTRADO |
| Respaldo externo y restauración | 24/24, hash idéntico, GSI `ACTIVE` | DEMOSTRADO |
| Entorno principal intacto | Contenedor `Up`, mismo `StartedAt`, sin acceso a su tabla | DEMOSTRADO |
| Respaldo T14 intacto | Hashes recalculados y coincidentes | DEMOSTRADO |

**No se declara persistencia por el simple uso de un volumen.** Se declara porque el dato sobrevivió a un ciclo real de `stop`/`start` y a la eliminación y recreación del contenedor, con el mismo hash canónico y las mismas comprobaciones funcionales en las tres fases.

### 16.1 Lo que T16 demuestra

- DynamoDB Local 3.3.2 es capaz de persistir el catálogo en disco.
- El volumen nombrado es la pieza que conserva los datos entre contenedores.
- El catálogo de TechStore AI se importa sin pérdida ni alteración.
- Las operaciones del backend funcionan contra DynamoDB Local.
- El respaldo externo es restaurable en una tabla independiente.
- La configuración `-Xmx512m -sharedDb -dbPath ./data` es estable y suficiente para 24 productos.

### 16.2 Lo que T16 NO autoriza

- Migrar el entorno principal.
- Cambiar el endpoint o el `.env` del backend.
- Sustituir `objective_benz`.
- Modificar las herramientas, DeepSeek, el frontend o el backend.
- Eliminar el volumen experimental.
- Declarar validada la integración de chat en vivo.

Cualquier migración requerirá una orden nueva (T17) y autorización expresa de Alex Salvatierra.

---

## Control de cierre

- Informe creado: `docs/T16_INFORME_DYNAMODB_LOCAL_AISLADO.md`.
- Imagen `amazon/dynamodb-local:3.3.2` verificada por digest y fijada.
- Contenedor aislado `techstore-t16-dynamodb` funcionando en `127.0.0.1:9397`.
- Volumen `techstore-t16-dynamodb-data` conservado, **no eliminado**.
- Tabla `TechStoreProductsT16`: 24 registros, hash `9892d2…4a8f`.
- Tabla `TechStoreProductsT16Restore`: 24 registros, mismo hash.
- Persistencia stop/start y recreación: **DEMOSTRADAS**.
- Restauración externa: **DEMOSTRADA**.
- Entorno principal `objective_benz`: intacto, mismo `StartedAt`, sin reinicios.
- Respaldo T14: intacto.
- Sin cambios de código, `.env`, Dockerfile, dependencias ni documentos protegidos.
- Sin llamadas a DeepSeek, sin commits, sin despliegue.
- Sin secretos expuestos.

**ESTADO: T16 COMPLETADO — DICTAMEN APTO — STOP ABSOLUTO.**
