# INFORME T13 — AUDITORÍA DE PERSISTENCIA Y RESPALDO DYNAMODB

**Código:** INF-T13-2026-12-03
**Fecha:** 3 de diciembre de 2026
**Director:** Alex Salvatierra
**Ejecutor:** Deep / OpenCode
**Orden:** `ORD-T13-AUDITORIA-PERSISTENCIA-DYNAMODB-2026-12-03`
**Naturaleza:** Auditoría READ-ONLY
**Autorización:** otorgada por el Director antes de ejecutar.

---

## 1. Estado actual de Docker

| Elemento | Valor | Clasificación |
|---|---|---|
| Docker Engine | `29.9.3` | DEMOSTRADO |
| Docker Compose | `v5.7.1` | DEMOSTRADO |
| Backend de Docker | Docker Desktop sobre WSL2 (`docker-desktop`, Running) | DEMOSTRADO |
| `DockerRootDir` | `/var/lib/docker` | DEMOSTRADO |
| Driver de almacenamiento | `overlayfs` | DEMOSTRADO |

Contenedores:

```text
objective_benz     | aws-emulator     | Up 3 hours | 127.0.0.1:9297->9297/tcp
leaflet-t12-restore| mariadb:10.4.32  | Exited (0) 13 days ago
rea-funcional      | node:24-slim     | Exited (137) 6 weeks ago
rea-smoke-test     | node:24-slim     | Exited (137) 6 weeks ago
rea-isolation-test | node:24-slim     | Exited (137) 6 weeks ago
```

Solo `objective_benz` está en ejecución y es el emulador de TechStore AI. Los demás contenedores pertenecen a otros proyectos y están detenidos.

### 1.1 Docker Compose

**No existe archivo `docker-compose.yml` ni `compose.yaml` en el repositorio.** La búsqueda `**/*compose*.{yml,yaml}` no devolvió resultados.

El contenedor tampoco fue creado por Compose:

```text
com.docker.compose.project      = (vacío)
com.docker.compose.service      = (vacío)
com.docker.compose.config-hash  = (vacío)
```

Se creó manualmente con `docker run`. Configuración efectiva:

| Propiedad | Valor |
|---|---|
| Nombre | `objective_benz` |
| Imagen | `aws-emulator:latest` (`sha256:d12e44dc…cbda5`, 2.391.782.276 B) |
| Entrypoint | `aws-emulator -b 0.0.0.0` |
| Cmd | `-p 9297` |
| Versión del emulador | `1.0.1036`, release `2026.12.03`, commit `30f4cb83…` |
| Estado | `running`, `RestartCount=0` |
| Política de reinicio | **`no`** |
| `AutoRemove` | **`true`** |
| `ReadonlyRootfs` | `false` |
| `Privileged` | `false` |
| Puerto | `127.0.0.1:9297 → 9297/tcp` |

`AutoRemove=true` implica que el contenedor se elimina al detenerse, no solo se apaga. No se ejecutó ninguna parada para confirmarlo empíricamente (§10).

### 1.2 Volúmenes

```text
leaflet_t12_data         | local | local
shadowbroker_backend_data| local | local
```

**Ninguno de esos volúmenes está montado en `objective_benz`.** Pertenecen a otros proyectos. El emulador de TechStore AI **no usa volúmenes Docker**.

---

## 2. Configuración de AWS Emulator

| Elemento | Valor | Clasificación |
|---|---|---|
| Endpoint | `https://127.0.0.1:9297` | DEMOSTRADO |
| Región | `us-east-1` | DEMOSTRADO |
| Autenticación | Habilitada (SigV4) | DEMOSTRADO |
| Archivo de configuración | `/home/emulator/.aws/emulator/9297/config` | DEMOSTRADO |
| CA local | `/home/emulator/.aws/emulator/9297/ca.pem` | DEMOSTRADO |
| Credenciales | `/home/emulator/.aws/emulator/9297/emulator_credentials` | DEMOSTRADO (ruta, sin contenido) |
| Telemetría | Habilitada | DEMOSTRADO |
| Health administrativo | `GET /__admin/health` → `ok` | DEMOSTRADO |

Salida de `aws-emulator --help`: las únicas opciones son `--bind`, `--port`, `--telemetry`, `--auth`, `--idle-timeout`, `--help` y `--version`.

**No existe ninguna opción de directorio de datos, persistencia, snapshot o almacenamiento.** El emulador no ofrece un mecanismo nativo de persistencia en esta versión.

El `README` de infraestructura lo declara explícitamente:

> «los recursos viven en memoria y se pierden al detener el emulador»
> «Si el emulador se reinicia, repetir `db:setup` y `db:seed`».

Esa frase es **REPORTADO** por la documentación; la inspección de §3 la respalda con evidencia directa.

---

## 3. Tipo de almacenamiento utilizado

### 3.1 Montajes del contenedor

```text
bind | source=C:\Users\Alex\.aws\emulator | dest=/home/emulator/.aws/emulator | rw=true
```

Es el **único montaje**. No hay volúmenes nombrados, `tmpfs` ni montajes adicionales.

### 3.2 Contenido real del bind mount

```text
C:\Users\Alex\.aws\emulator\
├── 9297\
│   ├── ca.pem                 566 B
│   ├── config                 152 B
│   ├── emulator_credentials   116 B
│   └── truststore.p12         550 B
└── telemetry\
    ├── installation-id         37 B
    ├── outbox.sqlite           20.480 B
    ├── outbox.sqlite-shm       32.768 B
    ├── outbox.sqlite-wal      547.992 B
    ├── server-config.json      378 B
    └── server-config.lock        0 B
```

Tamaño total: **633 KB**. No existe ningún archivo de tabla, partición, índice ni catálogo.

### 3.3 Capa escribible del contenedor

`docker diff objective_benz` devuelve solo cuatro líneas:

```text
C /home
C /home/emulator
A /home/emulator/.aws
A /home/emulator/.aws/emulator
```

Es decir, **la única escritura del contenedor es el punto de montaje**. No se creó ningún archivo de datos en `/opt`, `/var`, `/tmp` ni en el resto del sistema de archivos.

### 3.4 Descriptores abiertos del proceso

El proceso `aws-emulator` (PID 1) mantiene abiertos únicamente:

- sockets de escucha y eventos;
- `telemetry/outbox.sqlite`, `outbox.sqlite-wal`, `outbox.sqlite-shm`.

**No mantiene abierto ningún archivo de base de datos de DynamoDB.**

### 3.5 Evidencia temporal

| Evento | Marca temporal (UTC) |
|---|---|
| Inicio del contenedor | `2026-12-03T23:36:42.893Z` |
| Creación de la tabla | `2026-12-04T00:56:57.532Z` |

La tabla se creó **80 minutos después** de arrancar el contenedor, lo que confirma que se aprovisionó en tiempo de ejecución y no se restauró desde disco.

Además, `DescribeTable` informa `ItemCount=0` y `TableSizeBytes=0` aunque el `Scan` devuelve 24 elementos: el emulador no mantiene métricas de almacenamiento persistente.

### 3.6 Conclusión sobre el tipo de almacenamiento

| Afirmación | Clasificación |
|---|---|
| El catálogo no está en un volumen Docker | DEMOSTRADO |
| El catálogo no está en el bind mount del host | DEMOSTRADO |
| El catálogo no está en archivos de la capa del contenedor | DEMOSTRADO |
| El emulador no ofrece opciones de persistencia | DEMOSTRADO |
| Los datos residen en memoria del proceso | **DEMOSTRADO** por ausencia de cualquier almacenamiento en disco y por la documentación del propio emulador |
| Supervivencia real tras un reinicio | **NO DETERMINABLE** — no se reinició el contenedor (restricción §3) |

---

## 4. Rutas físicas de persistencia

| Ruta | Contenido | Persistencia |
|---|---|---|
| `C:\Users\Alex\.aws\emulator` | Certificados, configuración, credenciales, telemetría | **Persistente** en el host; sobrevive al contenedor |
| `C:\Users\Alex\.aws\emulator\9297` | Configuración y material criptográfico | Persistente; **no contiene catálogo** |
| `C:\Users\Alex\.aws\emulator\telemetry` | SQLite de telemetría | Persistente; **no contiene catálogo** |
| `/var/lib/docker` (WSL2) | Capas de imagen y capa escribible del contenedor | Efímera para este contenedor (`AutoRemove=true`) |
| VHDX de Docker Desktop | Almacén interno de WSL2 | **NO DETERMINABLE** — no se localizó la ruta exacta del VHDX |

**No existe una ruta física que contenga el catálogo de DynamoDB.** El bind mount da una falsa apariencia de persistencia: conserva certificados y telemetría, no los datos.

---

## 5. Estado de DynamoDB

| Propiedad | Valor | Clasificación |
|---|---|---|
| Tabla | `TechStoreProducts` | DEMOSTRADO |
| Estado | `ACTIVE` | DEMOSTRADO |
| Modo de facturación | `PAY_PER_REQUEST` | DEMOSTRADO |
| Clave primaria | `id` (String, HASH) | DEMOSTRADO |
| Atributos definidos | `category:S`, `id:S`, `price:N` | DEMOSTRADO |
| GSI | `category-price-index` (`category` HASH, `price` RANGE) | DEMOSTRADO |
| Proyección del GSI | `ALL` | DEMOSTRADO |
| Estado del GSI | `ACTIVE` | DEMOSTRADO |
| Protección de borrado | **`false`** | DEMOSTRADO |
| `ItemCount` (metadato) | `0` | DEMOSTRADO (no fiable) |
| `TableSizeBytes` (metadato) | `0` | DEMOSTRADO (no fiable) |
| Capacidad provisionada | 0/0 (por ser `PAY_PER_REQUEST`) | DEMOSTRADO |

El GSI es funcional: `GET /api/products?category=laptop` (que consulta el índice) devolvió `200` con 8 laptops.

```text
PASS | ListTables        | HTTP 200, 1 tabla
PASS | DescribeTable     | estado=ACTIVE
PASS | GetItem lap-002   | TechBook Pro 14, 899
PASS | Query laptops<=700| 3 resultados
PASS | Scan agotados     | 1 resultado
PASS | BatchGetItem      | 2 productos
```

`npm run db:verify` → **6/6**.

---

## 6. Cantidad de registros comprobados

`Scan` completo con paginación:

| Métrica | Valor | Clasificación |
|---|---|---|
| Registros reales | **24** | DEMOSTRADO |
| IDs únicos | **24** | DEMOSTRADO |
| Duplicados | **0** | DEMOSTRADO |
| Válidos según esquema | **24/24** | DEMOSTRADO |
| Stock total | **301** | DEMOSTRADO |
| Precio mínimo | 29 USD | DEMOSTRADO |
| Precio máximo | 1.299 USD | DEMOSTRADO |
| Agotados | `lap-008`, `per-006` | DEMOSTRADO |

Distribución:

```text
laptop     8
monitor    6
component  4
peripheral 6
```

La integridad es correcta en el momento de la auditoría. **No se modificó ningún registro ni estructura.**

---

## 7. Riesgos de pérdida de datos

### 7.1 Matriz de escenarios

| Escenario | Efecto sobre el contenedor | Efecto sobre el catálogo | Riesgo |
|---|---|---|---|
| Detener Docker Desktop | El contenedor se detiene; `AutoRemove=true` lo elimina | Memoria liberada; catálogo perdido | **CRÍTICO** |
| Reiniciar Windows | Igual que detener Docker Desktop | Catálogo perdido | **CRÍTICO** |
| `docker stop objective_benz` | Parada; el contenedor se elimina | Catálogo perdido | **CRÍTICO** |
| `docker restart` | Reinicia el proceso del emulador | Memoria reinicializada; catálogo perdido | **ALTO** (comportamiento exacto de `--rm` no probado) |
| Recrear el contenedor | Nuevo contenedor, memoria vacía | Tabla inexistente; requiere `db:setup` + `db:seed` | **ALTO** |
| Eliminar el contenedor accidentalmente | Se pierde la capa efímera | Catálogo perdido | **ALTO** |
| Eliminar volúmenes Docker | No afecta al emulador (no usa volúmenes) | Catálogo ya perdido si el contenedor se detuvo; si sigue vivo, intacto | **MEDIO** (por otros proyectos) |
| `docker compose down -v` | No aplica: no hay Compose | No aplica | **NO DETERMINABLE / N/A** |
| Borrar `C:\Users\Alex\.aws\emulator` | Se pierden certificados y credenciales del emulador | No contiene catálogo, pero el emulador deja de autenticar correctamente | **MEDIO** |

### 7.2 Riesgo específico del proyecto

- **No existe ningún respaldo.** No hay carpeta `backup/`, script de exportación ni copia del catálogo fuera del emulador.
- La única recuperación disponible es **re-ejecutar `db:setup` y `db:seed`**, que reconstruye los 24 productos iniciales desde `backend/src/data/products.ts`.
- Eso recupera el catálogo de demostración, pero **no recupera datos creados en tiempo de ejecución** (por ejemplo, futuros pedidos, carritos o modificaciones de stock). Para esos datos, la pérdida sería **definitiva**.
- `DeletionProtection=false` y `AutoRemove=true` eliminan cualquier barrera de seguridad.

### 7.3 Calificación global

> **RIESGO CRÍTICO:** existe posibilidad real de pérdida de datos sin respaldo recuperable. La única mitigación actual es regenerar el catálogo desde las semillas, no restaurar el estado real.

No se declara persistencia por la mera existencia del bind mount: ese montaje **no contiene el catálogo**.

---

## 8. Procedimiento recomendado de respaldo

> **Diseño únicamente. No se ejecutó ni se creó ningún respaldo en T13.**

### 8.1 Principios

1. Exportar **datos + metadatos** de la tabla.
2. Guardar la copia **fuera de Docker y fuera del repositorio Git**.
3. Verificar integridad con conteos y hash.
4. Mantener varias copias y probar la restauración periódicamente.
5. No depender del bind mount ni de la capa del contenedor.

### 8.2 Contenido del respaldo

Para cada ejecución, un directorio con marca temporal:

```text
TechStoreProducts_2026-12-04T02-30-00Z/
├── items.ndjson          # un producto por línea, todos los atributos
├── table-metadata.json   # clave, atributos, GSI, billing mode, nombre
├── manifest.json         # fecha, endpoint, versión del emulador, total
└── SHA256SUMS.txt        # hash de cada archivo
```

`table-metadata.json` debe incluir:

- `TableName`
- `KeySchema`
- `AttributeDefinitions`
- `GlobalSecondaryIndexes` (nombre, claves, proyección)
- `BillingMode`
- `DeletionProtectionEnabled`

`items.ndjson` debe conservar **todos** los atributos almacenados, incluido `searchText`, para que la restauración sea idéntica.

### 8.3 Exportación propuesta

1. Confirmar `DescribeTable` en `ACTIVE`.
2. Recorrer la tabla con `Scan` paginado usando `LastEvaluatedKey`.
3. Escribir cada elemento como una línea JSON canónica (claves ordenadas).
4. Calcular SHA-256 por archivo y un hash agregado del conjunto.
5. Comparar `total_exportado` con un `Scan Select=COUNT` independiente.
6. Guardar en una ruta externa, por ejemplo:

```text
G:\misproyectos\techstore-ai-backups\2026-12-04T02-30-00Z\
```

o en una unidad externa. **Nunca dentro del repositorio**, para no versionar datos ni inflar Git.

### 8.4 Verificación del respaldo

| Comprobación | Criterio |
|---|---|
| Conteo | 24 elementos exportados = 24 contados |
| IDs | Conjunto de IDs idéntico, sin duplicados |
| Esquema | 24/24 válidos |
| Hash | `SHA256SUMS.txt` coincide |
| Metadatos | Clave y GSI presentes |
| Muestreo | `lap-002`, `mon-002`, `per-006` con precio/stock/specs esperados |

### 8.5 Frecuencia y retención

- Antes y después de cada cambio relevante del catálogo.
- Antes de una demo o entrega.
- Retención sugerida: 3 copias, 2 medios, 1 fuera del equipo (3-2-1 simplificado).
- Prueba de restauración al menos una vez al mes en una tabla temporal.

### 8.6 Implementación futura

Requiere una orden nueva. Opciones:

- Script `backend/src/scripts/export-products.ts` + comando `db:export`.
- Script `backend/src/scripts/restore-products.ts` + comando `db:restore`.
- Sin dependencias nuevas: `node:fs`, AWS SDK ya presente.

T13 **no** crea estos scripts.

---

## 9. Procedimiento propuesto de restauración

> **Diseño únicamente. No se restauró nada en T13.**

### 9.1 Preparación

1. Confirmar que el emulador está en ejecución y accesible.
2. Verificar `SHA256SUMS.txt` del respaldo.
3. Comprobar que la tabla no existe o está vacía. Si existe con datos, exigir un flag explícito `--replace`; nunca sobrescribir por defecto.

### 9.2 Recreación de estructura

1. `npm run db:setup` — idempotente; crea la tabla solo si no existe.
2. Confirmar `TableStatus=ACTIVE`.
3. Confirmar que el GSI `category-price-index` está `ACTIVE`.

### 9.3 Carga de datos

1. Leer `items.ndjson`.
2. Validar cada elemento con el esquema antes de escribir.
3. Escribir con `BatchWriteItem` en lotes de 25.
4. Reintentar `UnprocessedItems` hasta agotarlos (hoy no está implementado; ver §10).
5. No regenerar `searchText`: viene en el respaldo; si se opta por recalcularlo, debe hacerse con `toStoredProduct` y verificarse.

### 9.4 Verificación posterior

| Comprobación | Criterio |
|---|---|
| Conteo | 24 |
| IDs | Idénticos al respaldo |
| Hash canónico | Idéntico al del respaldo |
| Esquema | 24/24 |
| GSI | `GET /api/products?category=laptop` → 8 |
| Productos clave | `lap-002` 899/8; `mon-002` 249/14; `per-006` 0 |
| Pruebas | `npm run db:verify` 6/6 y smoke de API |

### 9.5 Reversión

- Conservar el respaldo anterior y no borrarlo hasta que la verificación termine.
- Si la restauración falla, volver a ejecutar desde el respaldo íntegro.
- No usar `docker volume prune` ni `docker system prune` como parte de la recuperación.

---

## 10. Limitaciones y riesgos pendientes

| ID | Limitación | Clasificación |
|---|---|---|
| L-01 | No se detuvo ni reinició el contenedor: la pérdida real no se observó, solo se infiere de la ausencia de almacenamiento y de la documentación. | **NO DETERMINABLE** (prueba destructiva prohibida) |
| L-02 | No se probó el comportamiento exacto de `docker restart` con `AutoRemove=true`. | **NO DETERMINABLE** |
| L-03 | No se localizó la ruta física del VHDX de Docker Desktop en el host. | **NO DETERMINABLE** |
| L-04 | No existe respaldo hoy; el riesgo es actual, no hipotético. | DEMOSTRADO |
| L-05 | No se verificó soporte nativo de export/import del emulador; la propuesta es a nivel de aplicación. | **NO DETERMINABLE** |
| L-06 | `seed-products.ts` no reintenta `UnprocessedItems`; una restauración futura debe añadirlo o verificar cada lote. | DEMOSTRADO (código) |
| L-07 | Hay volúmenes de otros proyectos; un `docker volume prune` global podría afectarlos. | DEMOSTRADO (existencia) |
| L-08 | La telemetría SQLite no es un respaldo del catálogo. | DEMOSTRADO |

---

## 11. Evidencias y comandos ejecutados

Todos los comandos fueron de solo lectura.

### 11.1 Docker

```text
docker --version
docker compose version
docker ps -a
docker inspect objective_benz
docker volume ls
docker network ls
docker info
docker image inspect aws-emulator
docker diff objective_benz
docker logs --tail 40 objective_benz
docker exec objective_benz sh -c 'ls -la /home/emulator/.aws/emulator'
docker exec objective_benz sh -c 'du -sh /home/emulator/.aws/emulator'
docker exec objective_benz sh -c 'for p in /proc/[0-9]*; ...'
docker exec objective_benz aws-emulator --help
docker exec objective_benz aws-emulator --version
docker exec objective_benz sh -c 'curl -sk https://127.0.0.1:9297/__admin/health'
```

### 11.2 Host

```text
Get-ChildItem C:\Users\Alex\.aws\emulator -Recurse
Get-FileHash docs\ARCHITECTURE.md, docs\GUIA_ESTUDIANTES.md, Dockerfile, *.crt
```

No se imprimió el contenido de `emulator_credentials` ni de `.env`.

### 11.3 DynamoDB

```text
npx tsx t13-dynamo.ts      # DescribeTable + Scan + validación (temporal, eliminado)
npx tsx src/scripts/verify-emulator.ts   # 6/6
```

Resultados clave:

```text
TableStatus=ACTIVE
ItemCount=0 (metadato del emulador)
TableSizeBytes=0 (metadato del emulador)
GSI=category-price-index ACTIVE
Scan=24, únicos=24, válidos=24, stock=301
```

### 11.4 Verificación de la capa del contenedor

```text
docker diff objective_benz
C /home
C /home/emulator
A /home/emulator/.aws
A /home/emulator/.aws/emulator
```

Sin archivos de datos de DynamoDB.

---

## 12. Inventario Git inicial y final

### 12.1 Inicial (antes de este informe)

```text
git status --porcelain -uall  →  54 archivos = 16 modificados + 38 nuevos
git status --short            →  46 entradas colapsadas
git log --oneline             →  12665a2 (único commit)
```

### 12.2 Final (con este informe)

```text
git status --porcelain -uall  →  55 archivos = 16 modificados + 39 nuevos
git status --short            →  47 entradas colapsadas
git log --oneline             →  12665a2 (único commit)
```

- **Sin commits nuevos.**
- **Sin operaciones Git de escritura.**
- Único archivo creado en T13: `docs/T13_INFORME_PERSISTENCIA_DYNAMODB.md`.
- Script temporal `t13-dynamo.ts` eliminado.
- Sin respaldos creados.

### 12.3 Archivos protegidos

| Archivo | SHA-256 | Estado |
|---|---|---|
| `docs/ARCHITECTURE.md` | `E978F081F076D2D92C3C0C1BCC76C1742ABEC5A7A58ABB58C61A2A8910E3D0AC` | Intacto |
| `docs/GUIA_ESTUDIANTES.md` | `A4A44FB739A42AD820BD86D8CA5B377C3DBBE3BA9476D32D534DBF45E80C76BA` | Intacto |
| `Dockerfile` | `DC1B4E40AA156820A5DC7F8B7D7B763057F6996DC6CA96A9140E1E26C6E05AB8` | Intacto e ignorado |
| Certificado `.crt` | `B1C286EBF31E3CC325E802D1039425DC103600A7790E4F7413A4D00A99583F1B` | Intacto e ignorado |

No se modificaron Docker Compose, Dockerfile, `.env`, catálogo, semillas, dependencias ni documentación protegida.

---

## 13. Dictamen técnico

### DICTAMEN: **PERSISTENCIA NO DEMOSTRADA — RIESGO CRÍTICO**

**No se declara persistencia demostrada.** El bind mount existente contiene certificados, configuración y telemetría, **no el catálogo**.

Fundamentos:

1. **Sin almacenamiento persistente para datos:** no hay volumen Docker, no hay archivos de tabla en el bind mount y `docker diff` no muestra escrituras de datos en la capa del contenedor.
2. **Emulador sin opciones de persistencia:** `--help` no ofrece directorio de datos, snapshots ni exportación.
3. **Evidencia temporal:** la tabla se creó 80 minutos después del arranque del contenedor.
4. **Metadatos incoherentes con persistencia:** `ItemCount=0` y `TableSizeBytes=0` con 24 elementos reales.
5. **Configuración de alto riesgo:** `AutoRemove=true`, `RestartPolicy=no`, `DeletionProtection=false`.
6. **Sin respaldo:** no existe copia del catálogo fuera del emulador; la única recuperación es `db:setup` + `db:seed`.

El catálogo actual de 24 productos es reconstruible desde la semilla, por lo que la demo puede recuperarse. **Cualquier dato generado en tiempo de ejecución se perdería de forma definitiva.**

### Acción recomendada

Antes de T10 o de cualquier demostración:

1. Autorizar una orden específica para implementar el respaldo descrito en §8.
2. Ejecutar una exportación real y verificarla.
3. Probar una restauración en una tabla temporal, nunca sobre la tabla principal.
4. Documentar el procedimiento y la ubicación de las copias.
5. Evaluar si el contenedor debe dejar de ejecutarse con `--rm` para reducir recreaciones accidentales.

Hasta entonces, **la persistencia no está garantizada**.

---

## Control de cierre

- Informe creado: `docs/T13_INFORME_PERSISTENCIA_DYNAMODB.md`.
- Sin cambios de código, configuración ni datos.
- Sin detener, reiniciar, recrear ni eliminar contenedores.
- Sin crear, modificar ni eliminar volúmenes.
- Sin operaciones de escritura en DynamoDB.
- Sin respaldos creados ni restauraciones ejecutadas.
- Sin commits ni secretos expuestos.

**ESTADO: T13 COMPLETADO — STOP ABSOLUTO.**
