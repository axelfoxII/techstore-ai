# INFORME T14 — PERSISTENCIA Y RESPALDO DYNAMODB

**Código:** INF-T14-2026-12-03
**Fecha:** 3 de diciembre de 2026
**Director:** Alex Salvatierra
**Ejecutor:** Deep / OpenCode
**Orden:** `ORD-T14-PERSISTENCIA-BACKUP-DYNAMODB-2026-12-03`
**Naturaleza:** Implementación con compuerta de persistencia
**Autorización:** otorgada por el Director antes de ejecutar.

---

## 1. Estado inicial

| Elemento | Valor | Clasificación |
|---|---|---|
| Repositorio | `G:\misproyectos\techstore-ai` | DEMOSTRADO |
| Commit único | `12665a2` | DEMOSTRADO |
| Git inicial | 55 archivos = 16 modificados + 39 nuevos; 47 entradas colapsadas | DEMOSTRADO |
| Docker | `29.9.3` | DEMOSTRADO |
| Docker Compose | `v5.7.1` | DEMOSTRADO |
| Contenedor | `objective_benz` / imagen `aws-emulator` / `Up` | DEMOSTRADO |
| Endpoint | `https://127.0.0.1:9297` | DEMOSTRADO |
| Versión del emulador | `1.0.1036`, release `2026.12.03` | DEMOSTRADO |
| Tabla | `TechStoreProducts`, estado `ACTIVE` | DEMOSTRADO |
| GSI | `category-price-index`, estado `ACTIVE` | DEMOSTRADO |
| Registros reales | **24** | DEMOSTRADO |
| Stock total | **301** | DEMOSTRADO |
| Agotados | `lap-008`, `per-006` | DEMOSTRADO |
| `db:verify` inicial | **6/6** | DEMOSTRADO |
| Respaldo previo | **No existía** | DEMOSTRADO |
| Política del contenedor | `AutoRemove=true`, `RestartPolicy=no`, `RestartCount=0` | DEMOSTRADO |
| Montaje | bind `C:\Users\Alex\.aws\emulator` → `/home/emulator/.aws/emulator` | DEMOSTRADO |

Archivos protegidos verificados al inicio, sin cambios:

| Archivo | SHA-256 |
|---|---|
| `docs/ARCHITECTURE.md` | `E978F081F076D2D92C3C0C1BCC76C1742ABEC5A7A58ABB58C61A2A8910E3D0AC` |
| `docs/GUIA_ESTUDIANTES.md` | `A4A44FB739A42AD820BD86D8CA5B377C3DBBE3BA9476D32D534DBF45E80C76BA` |
| `Dockerfile` | `DC1B4E40AA156820A5DC7F8B7D7B763057F6996DC6CA96A9140E1E26C6E05AB8` |
| Certificado `.crt` | `B1C286EBF31E3CC325E802D1039425DC103600A7790E4F7413A4D00A99583F1B` |

No se encontró ningún mecanismo de respaldo, carpeta `backup/`, script de exportación ni copia del catálogo fuera del emulador.

---

## 2. Respaldo original y verificación

### 2.1 Ejecución

La Fase 1 se ejecutó **antes de modificar Docker**, detener el contenedor o tocar el emulador.

Procedimiento:

1. `DescribeTable` de `TechStoreProducts`.
2. `Scan` paginado con `LastEvaluatedKey` hasta agotar la tabla.
3. Ordenación por `id`.
4. Serialización canónica (claves ordenadas) a `items.ndjson`.
5. Extracción de metadatos de tabla e índice a `table-metadata.json`.
6. Manifiesto con fecha, endpoint, región, versión del emulador, conteo y categorías.
7. SHA-256 por archivo y archivo `SHA256SUMS.txt`.
8. Relectura completa desde disco y comparación independiente.

### 2.2 Ubicación

Fuera del contenedor, fuera de Docker y fuera del repositorio Git:

```text
G:\misproyectos\techstore-ai-backups\T14\2026-12-04T02-27-46Z\
```

### 2.3 Contenido

| Archivo | Tamaño | SHA-256 |
|---|---:|---|
| `items.ndjson` | 11.786 B | `9892d2d3adcb8631d4be11473ac38a152e05a5a3c1168ce27b5d0527c27f4a8f` |
| `table-metadata.json` | 1.009 B | `5d5b13540f0b2a19c725cce44c4b7b80794118e329253d72e5a2fe98827b65a2` |
| `manifest.json` | 605 B | — |
| `SHA256SUMS.txt` | 165 B | — |

Total: **13.565 B**.

`table-metadata.json` conserva:

- `TableName`
- `KeySchema` (`id:HASH`)
- `AttributeDefinitions` (`category:S`, `id:S`, `price:N`)
- `GlobalSecondaryIndexes` (`category-price-index`: `category` HASH, `price` RANGE, proyección `ALL`)
- `BillingModeSummary` (`PAY_PER_REQUEST`)
- `DeletionProtectionEnabled` (`false`)

`items.ndjson` conserva **todos** los atributos almacenados, incluido `searchText`, para que la restauración sea idéntica.

### 2.4 Verificación

| Comprobación | Resultado | Clasificación |
|---|---|---|
| Registros exportados | 24 | DEMOSTRADO |
| Relectura desde disco | 24 | DEMOSTRADO |
| IDs únicos releídos | 24 | DEMOSTRADO |
| `manifest.recordCount` | 24 | DEMOSTRADO |
| Hash de `items.ndjson` releído | coincide (`9892d2…4a8f`) | DEMOSTRADO |
| Hash de `table-metadata.json` releído | coincide (`5d5b13…65a2`) | DEMOSTRADO |
| Esquema de producto | 24/24 válidos | DEMOSTRADO |
| Categorías | laptop 8, monitor 6, peripheral 6, component 4 | DEMOSTRADO |

IDs respaldados:

```text
com-001 com-002 com-003 com-004
lap-001 lap-002 lap-003 lap-004 lap-005 lap-006 lap-007 lap-008
mon-001 mon-002 mon-003 mon-004 mon-005 mon-006
per-001 per-002 per-003 per-004 per-005 per-006
```

El respaldo **no contiene credenciales ni secretos**: solo datos de producto y metadatos estructurales.

**Clasificación de la Fase 1: DEMOSTRADO.**

---

## 3. Configuración de persistencia implementada

### 3.1 Resultado

**No se implementó ninguna configuración de persistencia.** La investigación demostró que la versión instalada del AWS Emulator no ofrece almacenamiento persistente para DynamoDB.

Esto activa la condición de la orden:

> «Si la versión del emulador no admite persistencia de forma fiable, DETENER y presentar alternativas al Director.»

Se detuvo la implementación **antes de detener, recrear o modificar el contenedor principal**.

### 3.2 Evidencia de ausencia de soporte nativo

| Comprobación | Resultado | Clasificación |
|---|---|---|
| `aws-emulator --help` | Solo `--bind`, `--port`, `--telemetry`, `--auth`, `--idle-timeout`, `--help`, `--version` | DEMOSTRADO |
| Opción de directorio de datos | **No existe** | DEMOSTRADO |
| Opción de snapshot/export/import | **No existe** | DEMOSTRADO |
| Variables de entorno del emulador | `EMULATOR_BIND_ADDRESS`, `EMULATOR_DATA_PORT`, `EMULATOR_LISTENER_PORT_RANGE`, `EMULATOR_STACK_BYTES`, `EMULATOR_TELEMETRY`; ninguna de almacenamiento | DEMOSTRADO |
| Rutas administrativas | Solo `GET /__admin/health` | DEMOSTRADO |
| Contenido del RPM | Solo binario, licencias y enlace simbólico; sin documentación ni configuración | DEMOSTRADO |
| Volumen Docker montado | **Ninguno** | DEMOSTRADO |
| Bind mount | Solo certificados, configuración y telemetría (633 KB); **sin archivos de tabla** | DEMOSTRADO |
| `docker diff objective_benz` | Solo el punto de montaje; **cero archivos de datos** | DEMOSTRADO |
| Descriptores abiertos de PID 1 | Solo sockets y `telemetry/outbox.sqlite*`; **ningún archivo de DynamoDB** | DEMOSTRADO |
| Archivos mapeados en memoria | Solo `outbox.sqlite-shm`; ningún archivo de datos | DEMOSTRADO |
| Creación de la tabla | 80 minutos después del arranque del contenedor | DEMOSTRADO |
| `ItemCount` / `TableSizeBytes` | `0` / `0` con 24 elementos reales | DEMOSTRADO (metadatos no fiables) |
| Docker checkpoint | No disponible: funciones experimentales deshabilitadas | DEMOSTRADO |

### 3.3 Prueba empírica en contenedor aislado

Para no basarse solo en la inspección, se creó un contenedor de prueba independiente:

```text
nombre:   t14-probe
imagen:   aws-emulator
puerto:   127.0.0.1:9397
bind:     C:\Users\Alex\.aws\emulator-t14 → /home/emulator/.aws/emulator
```

Secuencia:

1. Crear tabla `T14Probe` con GSI `category-price-index`.
2. Escribir el elemento `probe-001`.
3. Verificar: `Scan` → **1 registro**, tabla `ACTIVE`, GSI `ACTIVE`.
4. `docker stop t14-probe` y `docker start t14-probe`.
5. Esperar health `ok`.
6. Verificar de nuevo.

Resultado:

```text
ANTES:  tables=["T14Probe"], exists=true, count=1, item=probe-001
DESPUÉS: tables=[], exists=false
         ResourceNotFoundException: Table: T14Probe not found
```

**La tabla y el registro se perdieron.** El bind mount no conservó los datos.

### 3.4 Conclusión de la Fase 3

| Afirmación | Clasificación |
|---|---|
| El emulador no escribe datos de DynamoDB en disco | DEMOSTRADO |
| El bind mount no contiene el catálogo | DEMOSTRADO |
| Montar un volumen adicional no resolvería la persistencia | DEMOSTRADO por la prueba empírica |
| Los datos viven en memoria del proceso | DEMOSTRADO |
| La persistencia nativa no está disponible en la versión `1.0.1036` | DEMOSTRADO |

No se modificó el contenedor principal, no se detuvo y no se recreó.

---

## 4. Archivos modificados

| Categoría | Resultado |
|---|---|
| Código de aplicación | **Sin cambios** |
| Configuración | **Sin cambios** |
| Catálogo y semillas | **Sin cambios** |
| Dependencias | **Sin cambios** |
| `Dockerfile` / Compose | **Sin cambios** |
| `.env` | **Sin cambios** |
| Certificados | **Sin cambios** |
| Documentación protegida | **Sin cambios** |
| Infraestructura | **Sin cambios** |

Scripts temporales creados durante la verificación y eliminados al finalizar:

```text
backend/t14-backup.ts
backend/t14-probe.ts
backend/t14-restore-test.ts
backend/t14-count.ts
```

Único archivo entregado:

```text
docs/T14_INFORME_PERSISTENCIA_BACKUP.md
```

No se añadieron scripts permanentes de exportación/restauración porque la compuerta de persistencia detuvo la implementación. Esos scripts quedan propuestos en §15.

---

## 5. Volumen y ruta física utilizados

| Elemento | Valor | Clasificación |
|---|---|---|
| Volumen Docker persistente | **Ninguno** | DEMOSTRADO |
| Bind mount del contenedor principal | `C:\Users\Alex\.aws\emulator` → `/home/emulator/.aws/emulator` | DEMOSTRADO |
| Contenido del bind | Certificados, configuración, credenciales y telemetría | DEMOSTRADO |
| Datos de DynamoDB en el bind | **Ninguno** | DEMOSTRADO |
| Datos de DynamoDB en la capa del contenedor | **Ninguno** | DEMOSTRADO |
| Almacenamiento real del catálogo | Memoria del proceso `aws-emulator` | DEMOSTRADO |
| Respaldo independiente | `G:\misproyectos\techstore-ai-backups\T14\2026-12-04T02-27-46Z` | DEMOSTRADO |
| Directorio de prueba | `C:\Users\Alex\.aws\emulator-t14` (creado y eliminado) | DEMOSTRADO |

El bind mount existente da una apariencia de persistencia, pero solo conserva material criptográfico y telemetría. **No es un almacén de datos.**

---

## 6. Pruebas de reinicio

### 6.1 Contenedor principal

**No se reinició.** La compuerta de la Fase 3 lo impide: no hay persistencia que probar y reiniciarlo destruiría el estado en memoria. El contenedor sigue:

```text
objective_benz | Up | 127.0.0.1:9297->9297/tcp
StartedAt=2026-12-03T23:36:42.893754006Z
RestartCount=0
AutoRemove=true
RestartPolicy=no
```

### 6.2 Contenedor de prueba

| Paso | Resultado | Clasificación |
|---|---|---|
| Tabla creada | `T14Probe` `ACTIVE` | DEMOSTRADO |
| GSI creado | `category-price-index` `ACTIVE` | DEMOSTRADO |
| Elemento escrito | `probe-001` | DEMOSTRADO |
| Lectura previa | 1 registro | DEMOSTRADO |
| `docker stop` + `docker start` | Contenedor reiniciado, health `ok` | DEMOSTRADO |
| Tabla tras reinicio | **No existe** | DEMOSTRADO |
| Elemento tras reinicio | **Perdido** | DEMOSTRADO |

**Clasificación: DEMOSTRADO — el reinicio elimina todos los datos.**

### 6.3 Integridad del contenedor principal tras las pruebas

| Comprobación | Resultado | Clasificación |
|---|---|---|
| Contenedor sigue `Up` | Sí, mismo `StartedAt` | DEMOSTRADO |
| `RestartCount` | 0 | DEMOSTRADO |
| `Scan` de `TechStoreProducts` | 24 registros | DEMOSTRADO |
| `db:verify` | **6/6** | DEMOSTRADO |
| Escrituras en la tabla principal | Ninguna | DEMOSTRADO |

---

## 7. Pruebas de recreación

**No ejecutadas.** La orden permite la recreación «únicamente si la persistencia ya está demostrada y el respaldo está verificado». La persistencia no está demostrada; además, un reinicio simple ya destruyó tabla y registro en el contenedor de prueba.

| Prueba | Estado | Motivo |
|---|---|---|
| Recrear el contenedor principal | **NO EJECUTADA** | La persistencia no está demostrada; recrear destruiría el estado actual sin aportar información nueva |
| Recrear el contenedor de prueba | **NO DETERMINABLE** | No se ejecutó; el reinicio ya demostró la pérdida total |

La inferencia técnica es que una recreación produce el mismo estado vacío que un reinicio, porque no existe almacenamiento en disco que recuperar.

---

## 8. Prueba de restauración aislada

Aunque la persistencia no es viable, se comprobó que **el respaldo sí es restaurable**. La prueba se hizo en el contenedor de prueba, sobre una tabla aislada, sin tocar `TechStoreProducts`.

### 8.1 Procedimiento

1. Leer `table-metadata.json`.
2. Crear `TechStoreProductsRestore` con la misma clave, atributos, GSI y modo de facturación.
3. Esperar `TableStatus=ACTIVE` y `IndexStatus=ACTIVE`.
4. Leer `items.ndjson`.
5. Validar cada elemento con el esquema.
6. Escribir con `BatchWriteItem` en lotes de 25, reintentando `UnprocessedItems`.
7. Releer la tabla con `Scan` paginado.
8. Comparar conteo, IDs, esquema y hash canónico.

### 8.2 Resultado

```text
table:                    TechStoreProductsRestore
status:                   ACTIVE
gsiStatus:                ACTIVE
backupRecords:            24
restoredRecords:          24
uniqueIds:                24
schemaValid:              24
invalidIds:               []
gsiLaptopCount:           8
gsiLaptopIds:             lap-001 … lap-008
backupCanonicalHash:      79f02f86348fd362c98aecc258abd9a829265d5be18e2b0f2a2fcb5f644d1551
restoredCanonicalHash:    79f02f86348fd362c98aecc258abd9a829265d5be18e2b0f2a2fcb5f644d1551
hashesMatch:              true
```

| Comprobación | Resultado | Clasificación |
|---|---|---|
| Tabla recreada con estructura | `ACTIVE` | DEMOSTRADO |
| GSI recreado | `ACTIVE`, 8 laptops | DEMOSTRADO |
| Registros restaurados | 24 | DEMOSTRADO |
| IDs únicos | 24 | DEMOSTRADO |
| Esquema | 24/24 | DEMOSTRADO |
| Hash canónico | Idéntico al respaldo | DEMOSTRADO |
| Tabla principal afectada | **No** | DEMOSTRADO |

La tabla de prueba y el contenedor `t14-probe` se eliminaron después de la verificación; el directorio `C:\Users\Alex\.aws\emulator-t14` también se eliminó.

**Clasificación: DEMOSTRADO — el respaldo es íntegro y restaurable.**

---

## 9. Integridad de los 24 productos

### 9.1 Tabla principal (sin cambios)

| Métrica | Valor | Clasificación |
|---|---|---|
| Registros | **24** | DEMOSTRADO |
| IDs únicos | **24** | DEMOSTRADO |
| Duplicados | **0** | DEMOSTRADO |
| Esquema | **24/24** | DEMOSTRADO |
| Stock total | **301** | DEMOSTRADO |
| Precio mínimo | 29 USD | DEMOSTRADO |
| Precio máximo | 1.299 USD | DEMOSTRADO |
| Categorías | laptop 8, monitor 6, peripheral 6, component 4 | DEMOSTRADO |
| Agotados | `lap-008`, `per-006` | DEMOSTRADO |

### 9.2 Respaldo

| Métrica | Valor | Clasificación |
|---|---|---|
| Registros exportados | 24 | DEMOSTRADO |
| IDs únicos | 24 | DEMOSTRADO |
| Esquema | 24/24 | DEMOSTRADO |
| Hash de archivo | `9892d2…4a8f` | DEMOSTRADO |
| Hash canónico del conjunto | `79f02f…1551` | DEMOSTRADO |

El hash canónico del respaldo coincide con el de la restauración aislada. **No hay pérdida ni alteración de datos.**

---

## 10. Resultados de `db:verify`

Ejecutado contra la tabla principal después de todas las pruebas:

```text
PASS | ListTables             | HTTP 200, 1 tabla(s)
PASS | DescribeTable          | estado=ACTIVE
PASS | GetItem lap-002        | name=TechBook Pro 14 price=899
PASS | Query laptops <= 700   | 3 resultados
PASS | Scan periféricos agotados | 1 resultado
PASS | BatchGetItem 2 IDs     | 2 productos

[db:verify] 6/6 comprobaciones correctas.
```

**Clasificación: DEMOSTRADO.**

---

## 11. Estado del chatbot y DeepSeek

| Elemento | Estado | Clasificación |
|---|---|---|
| Contenedor principal | No detenido, no recreado | DEMOSTRADO |
| Código del chatbot | Sin cambios | DEMOSTRADO |
| Integración DeepSeek | Sin cambios | DEMOSTRADO |
| Catálogo accesible | 24 registros, `db:verify` 6/6 | DEMOSTRADO |
| Escenarios T09 | 7/7 documentados previamente | REPORTADO |
| Repetición en vivo durante T14 | **No ejecutada** | NO DETERMINABLE |

No se repitieron los siete escenarios porque no se modificó ni reinició el componente que los soporta. La evidencia válida es la de T09: DeepSeek real, Tool Calling y 7/7 escenarios con fidelidad comercial del 100 %. Si el Director elige una alternativa de persistencia, esos escenarios deben repetirse tras la migración.

---

## 12. Inventario Git

### 12.1 Inicial

```text
git status --porcelain -uall  →  55 archivos = 16 modificados + 39 nuevos
git status --short            →  47 entradas colapsadas
git log --oneline             →  12665a2 (único commit)
```

### 12.2 Final

```text
git status --porcelain -uall  →  56 archivos = 16 modificados + 40 nuevos
git status --short            →  48 entradas colapsadas
git log --oneline             →  12665a2 (único commit)
```

Único archivo nuevo de T14:

```text
docs/T14_INFORME_PERSISTENCIA_BACKUP.md
```

Archivos modificados (16, sin cambios en T14):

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
- Scripts temporales `t14-*.ts` eliminados.
- El respaldo está fuera del repositorio: no aparece en Git.
- `backend/dist` y `frontend/dist` siguen ignorados.

### 12.3 Archivos protegidos (final)

| Archivo | SHA-256 | Estado |
|---|---|---|
| `docs/ARCHITECTURE.md` | `E978F081F076D2D92C3C0C1BCC76C1742ABEC5A7A58ABB58C61A2A8910E3D0AC` | Intacto |
| `docs/GUIA_ESTUDIANTES.md` | `A4A44FB739A42AD820BD86D8CA5B377C3DBBE3BA9476D32D534DBF45E80C76BA` | Intacto |
| `Dockerfile` | `DC1B4E40AA156820A5DC7F8B7D7B763057F6996DC6CA96A9140E1E26C6E05AB8` | Intacto e ignorado |
| Certificado `.crt` | `B1C286EBF31E3CC325E802D1039425DC103600A7790E4F7413A4D00A99583F1B` | Intacto e ignorado |

---

## 13. Riesgos pendientes

| ID | Riesgo | Nivel | Estado |
|---|---|---|---|
| R-01 | Detener o reiniciar Docker destruye todos los datos del emulador. | **CRÍTICO** | DEMOSTRADO |
| R-02 | `AutoRemove=true` elimina el contenedor al detenerse, no solo lo apaga. | **ALTO** | DEMOSTRADO |
| R-03 | No hay persistencia automática: el respaldo es un punto en el tiempo y requiere ejecución manual. | **ALTO** | DEMOSTRADO |
| R-04 | El bind mount existente puede dar una falsa sensación de seguridad; no contiene el catálogo. | **MEDIO** | DEMOSTRADO |
| R-05 | `DeletionProtection=false` en la tabla. | **MEDIO** | DEMOSTRADO |
| R-06 | El respaldo está en el mismo equipo (`G:`), no en un medio externo. No cumple 3-2-1. | **MEDIO** | DEMOSTRADO |
| R-07 | No se ha probado una restauración sobre la tabla principal, solo en una tabla aislada. | **MEDIO** | DEMOSTRADO |
| R-08 | `ItemCount` y `TableSizeBytes` del emulador no son fiables. | **BAJO** | DEMOSTRADO |
| R-09 | No se ejecutó una prueba de recreación del contenedor. | **BAJO** | NO DETERMINABLE |
| R-10 | El chatbot y DeepSeek no se repitieron en T14. | **BAJO** | REPORTADO (T09) |

El riesgo crítico original («pérdida sin respaldo recuperable») queda **parcialmente mitigado**: existe un respaldo verificado y una restauración aislada demostrada. La pérdida de datos entre el último respaldo y el reinicio sigue siendo posible.

---

## 14. Evidencias y comandos ejecutados

### 14.1 Inspección Docker (solo lectura)

```text
docker --version
docker compose version
docker ps -a
docker inspect objective_benz
docker volume ls
docker network ls
docker info
docker image inspect aws-emulator
docker image history aws-emulator --no-trunc
docker diff objective_benz
docker logs --tail 40 objective_benz
docker exec objective_benz aws-emulator --help
docker exec objective_benz aws-emulator --version
docker exec objective_benz sh -c 'ls -l /proc/1/fd'
docker exec objective_benz sh -c 'grep -E "/home|/tmp|/var|deleted|memfd" /proc/1/maps'
docker exec objective_benz sh -c 'rpm -ql aws-emulator'
docker checkpoint --help
```

### 14.2 Respaldo (Fase 1)

```text
npx tsx t14-backup.ts G:\misproyectos\techstore-ai-backups\T14\2026-12-04T02-27-46Z
```

Resultado: 24 exportados, 24 releídos, 24 IDs únicos, hashes coincidentes, 24/24 válidos.

### 14.3 Prueba de persistencia (contenedor aislado)

```text
docker run -d --name t14-probe -p 127.0.0.1:9397:9397 \
  -v C:\Users\Alex\.aws\emulator-t14:/home/emulator/.aws/emulator \
  aws-emulator -p 9397

npx tsx t14-probe.ts setup   # crea T14Probe + GSI
npx tsx t14-probe.ts put     # escribe probe-001
npx tsx t14-probe.ts check   # 1 registro

docker stop t14-probe
docker start t14-probe

npx tsx t14-probe.ts check   # tables=[], exists=false
npx tsx t14-probe.ts describe # ResourceNotFoundException
```

### 14.4 Restauración aislada

```text
npx tsx t14-restore-test.ts G:\misproyectos\techstore-ai-backups\T14\2026-12-04T02-27-46Z
```

Resultado: 24/24 restaurados, 24 IDs únicos, 24/24 válidos, GSI 8 laptops, hash canónico idéntico.

### 14.5 Verificación final

```text
npx tsx src/scripts/verify-emulator.ts   # 6/6
npx tsx t14-count.ts                     # count=24, scanned=24
Get-FileHash items.ndjson, table-metadata.json
```

### 14.6 Limpieza

```text
docker rm -f t14-probe
Remove-Item C:\Users\Alex\.aws\emulator-t14 -Recurse -Force
Remove-Item backend/t14-*.ts
```

No se imprimieron claves, credenciales ni contenido de `.env`.

---

## 15. Dictamen técnico

### DICTAMEN: **NO APTO PARA PERSISTENCIA — RESPALDO Y RESTAURACIÓN DEMOSTRADOS**

Este dictamen se refiere al objetivo principal de T14: **persistencia automática de DynamoDB**. No se declara persistencia demostrada porque el emulador no escribe los datos en ningún almacenamiento persistente, y la prueba empírica confirmó que un reinicio destruye tabla y registros.

No se usa la categoría **APTO CON RESERVAS** porque esa categoría exige «persistencia demostrada», y aquí la persistencia nativa no existe. El respaldo y la restauración sí están demostrados, pero son un mecanismo de recuperación, no de persistencia automática.

### 15.1 Desglose por criterio

| Criterio | Resultado | Clasificación |
|---|---|---|
| Datos actuales protegidos antes de tocar Docker | 24 registros exportados y verificados | **DEMOSTRADO** |
| Integridad del respaldo | Hashes y relectura coincidentes | **DEMOSTRADO** |
| Restauración aislada | 24/24, GSI 8 laptops, hash idéntico | **DEMOSTRADO** |
| Persistencia nativa del emulador | No existe | **NO DEMOSTRADO** |
| Supervivencia a reinicio | El probe perdió tabla y registro | **NO DEMOSTRADO** |
| Supervivencia a recreación | No ejecutada | **NO DETERMINABLE** |
| Tabla principal intacta | 24 registros, `db:verify` 6/6 | **DEMOSTRADO** |
| Chatbot y DeepSeek | Sin cambios; evidencia T09 | **REPORTADO** |
| Riesgo de pérdida | Crítico sin respaldo; mitigado parcialmente por respaldo verificado | **DEMOSTRADO** |

### 15.2 Alternativas para decisión del Director

#### Alternativa A — Ciclo operativo de exportación/restauración

- Mantener el emulador actual.
- Antes de detener Docker: ejecutar exportación.
- Después de arrancar: ejecutar restauración.
- Ventaja: no requiere cambios de infraestructura ni nuevas imágenes.
- Desventaja: depende de disciplina manual; RPO = último respaldo; no evita pérdidas si se olvida.
- Complejidad: **baja**.
- Cambios: scripts `db:export` / `db:restore` y documentación.

#### Alternativa B — Agente automático de snapshot/restauración

- Mantener el emulador actual.
- Un proceso supervisor exporta la tabla periódicamente a un directorio del host y, al detectar un emulador vacío, restaura automáticamente el último snapshot.
- Ventaja: recuperación automática; RPO de segundos o minutos; no cambia el endpoint.
- Desventaja: no es persistencia nativa; hay ventana de pérdida; añade un proceso que debe estar vivo; requiere scripts y un supervisor (tarea programada o sidecar).
- Complejidad: **media**.
- Cambios: scripts de exportación/restauración, supervisor y documentación.

#### Alternativa C — Sustituir el emulador por DynamoDB Local con volumen persistente

- Usar `amazon/dynamodb-local` con `-dbPath` sobre un volumen Docker persistente.
- Ventaja: **persistencia real**; los datos sobreviven a reinicios y recreaciones; mecanismo estándar.
- Desventaja: nueva imagen y Java; el endpoint actual es HTTPS con CA local y DynamoDB Local escucha HTTP, por lo que habría que cambiar `.env` o poner un proxy TLS; migración de los 24 registros; validar compatibilidad de la API y del GSI.
- Complejidad: **alta**.
- Cambios: infraestructura, `.env`, migración y pruebas completas.
- Requiere una orden nueva por afectar configuración y endpoint.

#### Alternativa D — Esperar una versión del emulador con persistencia

- La versión `1.0.1036` no ofrece la función.
- No hay evidencia de una opción de almacenamiento en `--help`, RPM ni rutas administrativas.
- Complejidad: **nula ahora**, pero no resuelve el riesgo actual.

#### Alternativa E — Docker checkpoint

- **No disponible:** Docker Desktop tiene las funciones experimentales deshabilitadas.
- No es una solución viable en este entorno.

### 15.3 Recomendación

Para una demostración controlada y sin cambios de infraestructura, la **Alternativa A** es la mitigación inmediata: el respaldo ya existe y la restauración está probada. Para una solución real de persistencia, la **Alternativa C** es la única que cumple el objetivo de forma nativa; requiere una orden específica por el cambio de endpoint/TLS y la migración.

La **Alternativa B** es un compromiso pragmático si se quiere automatizar la recuperación sin sustituir el emulador, pero no debe presentarse como persistencia nativa.

### 15.4 Estado final

- Tabla principal: **24 registros intactos**.
- Respaldo: **verificado y restaurable**.
- Contenedor principal: **no detenido, no recreado, mismo `StartedAt`**.
- Scripts temporales: **eliminados**.
- Cambios de código/configuración: **ninguno**.
- Commits: **ninguno**.
- Persistencia automática: **no implementada**.

Cualquier implementación de las alternativas A, B o C requiere una nueva autorización del Director.

---

## Control de cierre

- Informe creado: `docs/T14_INFORME_PERSISTENCIA_BACKUP.md`.
- Fase 1 completada: respaldo de 24 registros verificado y fuera del repositorio.
- Fase 3 detenida conforme a la orden: el emulador no admite persistencia fiable.
- Contenedor principal no detenido, no recreado ni modificado.
- Tabla principal intacta: 24 registros, `db:verify` 6/6.
- Restauración aislada demostrada.
- Sin cambios de código, configuración, catálogo, dependencias ni archivos protegidos.
- Sin commits ni operaciones Git de escritura.
- Sin secretos expuestos.
- Artefactos de prueba eliminados.

**ESTADO: T14 COMPLETADO CON DICTAMEN NO APTO PARA PERSISTENCIA — STOP ABSOLUTO.**
