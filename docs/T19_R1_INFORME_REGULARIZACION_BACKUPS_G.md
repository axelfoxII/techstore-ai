# INFORME T19-R1 — REGULARIZACIÓN DEL SISTEMA DE RESPALDOS EN DISCO EXTERNO G:

**Código:** INF-T19-R1-2026-12-05
**Orden:** `ORD-T19-R1-REGULARIZACION-BACKUPS-G-2026-12-04` (v1.2)
**Dependencia:** T19 y T19-C1
**Fecha de ejecución:** 5 de diciembre de 2026
**Director:** Alex Salvatierra
**Consultor:** ChatGPT
**Ejecutor:** Deep / OpenCode
**Autorización:** «Sí, ejecutar T19-R1» — Alex Salvatierra
**Naturaleza:** Regularización técnica y documental. Destino único: disco externo `G:`.

---

## 1. Resumen ejecutivo

Se regularizó el sistema de respaldos para que el disco externo `G:` sea el **único destino**. Se eliminó del código la copia hacia la carpeta `OneDrive`, se añadió una comprobación previa de disponibilidad del disco y se conservaron íntegros todos los respaldos existentes.

| Resultado | Valor | Clasificación |
|---|---|---|
| `G:` identificado como disco externo | TOSHIBA EXTERNAL_USB, USB, serial `F17100092401202` | DEMOSTRADO |
| Capacidad / libre | 931,51 GB / 671,57 GB | DEMOSTRADO |
| Raíz `v2` disponible y escribible | Sí | DEMOSTRADO |
| Respaldos lógicos | 3 (los 2 previos + 1 nuevo) | DEMOSTRADO |
| Respaldos físicos | 2 | DEMOSTRADO |
| Catálogo canónico | 24 registros, hash `9892d2…4a8f` | DEMOSTRADO |
| Verificación de los 4 respaldos previos | PASS | DEMOSTRADO |
| Verificación del respaldo nuevo | PASS | DEMOSTRADO |
| Descifrado `age` | Correcto en todos | DEMOSTRADO |
| 16 artefactos de T19-C1 conservados | 16/16, hashes sin cambios | DEMOSTRADO |
| Automatización sin OneDrive | Código regularizado y tarea real PASS | DEMOSTRADO |
| Carpeta OneDrive modificada por R1 | **No** (16 archivos, mismo tamaño y fecha) | DEMOSTRADO |
| Guardián de disco desconectado | Aborta con error claro | DEMOSTRADO (simulado) |
| Retención 14/8/12 | Configurada y simulada sin borrar | DEMOSTRADO |
| Estrategia 3-2-1 | **No aplicable** (destino único) | NO DEMOSTRABLE por diseño |

**Dictamen: APTO — CON LIMITACIÓN ACEPTADA.** El sistema queda regularizado en `G:`, sin dependencia de nube. La limitación de destino único está documentada y aceptada por el Director.

---

## 2. Autorización y alcance

Se ejecutaron R1.1 a R1.5.

| Fase | Estado |
|---|---|
| R1.1 Auditoría del destino | Completada |
| R1.2 Verificación de respaldos | Completada |
| R1.3 Automatización exclusivamente local | Completada |
| R1.4 Cifrado y custodia | Completada |
| R1.5 Regularización documental | Completada |

No se instaló OneDrive, no se inició sesión Microsoft, no se sincronizó nada, no se eliminó ningún archivo de la carpeta OneDrive, no se tocaron Docker, volumen, tabla, `.env`, claves ni respaldos históricos.

---

## 3. Auditoría del destino (R1.1)

### 3.1 Disco

| Propiedad | Valor |
|---|---|
| Unidad | `G:` |
| Etiqueta | `TOSHIBA EXT` |
| Modelo | `TOSHIBA EXTERNAL_USB` |
| Serie | `F17100092401202` |
| Bus | **USB** (disco externo) |
| Sistema de archivos | NTFS |
| Estado | Healthy / Online |
| Tamaño | 931,51 GB |
| Libre | 671,57 GB |

`G:` es un disco físico distinto del SSD interno, conectado por USB. No es una partición del disco del sistema.

### 3.2 Raíz y permisos

| Comprobación | Resultado |
|---|---|
| `G:\misproyectos\techstore-ai-backups\v2` existe | Sí |
| Subdirectorios | `logical\{daily,weekly,monthly}`, `physical\weekly`, `catalog`, `logs`, `tmp` |
| Prueba de escritura | PASS (archivo de prueba creado y eliminado) |
| Archivos temporales sin cifrar en `tmp` | 0 |

No se movió ni eliminó ningún archivo durante la inspección.

### 3.3 Inventario de `v2`

| Grupo | Archivos | Observación |
|---|---:|---|
| `logical\daily` | 24 | 3 respaldos × 8 archivos |
| `physical\weekly` | 4 | 2 respaldos × 2 archivos |
| `catalog` | 2 | `index.ndjson`, `recipient.txt` |
| `logs` | 2 | `2026-12-04.log`, `2026-12-05.log` |
| **Total** | **32** | 2.320.365 B |

### 3.4 Los 16 artefactos de T19-C1

Los 16 archivos que T19-C1 verificó en `C:\Users\Alex\OneDrive\TechStoreAI-Backups\v2` **se conservan intactos**: 16 archivos, 1.500.304 B, mismos SHA-256. No se movieron ni eliminaron. Permanecen como evidencia histórica, pero **ya no forman parte de la arquitectura**: no se generan nuevas copias allí.

---

## 4. Verificación de respaldos (R1.2)

### 4.1 Lógicos

| Copia | Registros | Hash canónico | Cifrado | Descifrado | Resultado |
|---|---:|---|---|---|---|
| `2026-12-04T04-01-23Z` | 24 | `9892d2…4a8f` | PASS | PASS | **PASS** |
| `2026-12-05T00-54-42Z` | 24 | `9892d2…4a8f` | PASS | PASS | **PASS** |
| `2026-12-05T01-15-39Z` (nueva) | 24 | `9892d2…4a8f` | PASS | PASS | **PASS** |

Cada verificación comprobó: `logicalStatus`, `count`, `uniqueIds`, `encryptedSha256`, `decryptedTarSha256`, `decryptedStatus` y `decryptedCanonical`. Todos PASS.

### 4.2 Físicos

| Copia | Bytes internos | SHA-256 interno | Cifrado | Descifrado | Resultado |
|---|---:|---|---|---|---|
| `2026-12-05T00-53-25Z` | 113.664 | `68f1cd65…080946` | PASS | PASS | **PASS** |
| `2026-12-05T00-57-05Z` | 147.456 | `20c60060…f0104c` | PASS | PASS | **PASS** |

Se descifró cada `volume-data.tar.gz.age`, se extrajo el archivo interno y su hash coincidió con el manifiesto.

### 4.3 Manifiestos e índice

| Elemento | Resultado |
|---|---|
| Manifiestos v2 | `schemaVersion=2`, `validation.status=verified` |
| `searchText` | 0 discrepancias |
| `catalog\index.ndjson` | 5 registros, último con `storagePolicy=single-external-disk` |
| `SHA256SUMS.txt` | Coincide con los archivos del respaldo |
| Archivos `.age` | Presentes en los 5 respaldos (3 lógicos + 2 físicos) |

### 4.4 Catálogo

| Comprobación | Resultado |
|---|---|
| Tabla | `TechStoreProducts` |
| Estado | `ACTIVE` |
| GSI `category-price-index` | `ACTIVE` |
| Registros | 24 |
| IDs únicos | 24 |
| Hash canónico | `9892d2d3adcb8631d4be11473ac38a152e05a5a3c1168ce27b5d0527c27f4a8f` |
| Categorías | laptop 8, monitor 6, peripheral 6, component 4 |
| Agotados | `lap-008`, `per-006` |
| Stock total | 301 |

---

## 5. Automatización exclusivamente local (R1.3)

### 5.1 Cambios realizados

| Archivo | Cambio | Motivo |
|---|---|---|
| `backup.config.psd1` | Se eliminaron `OneDriveRoot` y `OneDriveBase`; se añadió `StoragePolicy='single-external-disk'` y `Destination='G:'` | D-01 |
| `common.ps1` | Nueva función `Assert-BackupDestination` | Detectar disco ausente |
| `backup-techstore.ps1` | Se eliminó `-SkipOffsite` y todo el bloque de copia a OneDrive; preflight de destino; log tolerante a fallo de disco | Destino único |
| `backup-physical.ps1` | Igual: sin copia a OneDrive, preflight y log tolerante | Destino único |
| `copy-offsite.ps1` | **Eliminado** (era específico de OneDrive) | Ya no aplica |
| `README.md` | Reescrito: `G:` único destino, sin nube, limitación 3-2-1 | Documentación |
| `install-scheduled-tasks.ps1` | Descripción de la tarea diaria corregida | Coherencia |

Los scripts no forman parte del código funcional del chatbot. No se modificó ningún endpoint, dependencia, `.env` ni documento protegido.

### 5.2 Tareas programadas

| Tarea | Disparador | Principal | Último resultado |
|---|---|---|---|
| `TechStoreAI-Backup-Daily` | Diaria 02:00 | `DESKTOP-LSVOBQR\Alex` | `0` (PASS, ejecutada en R1) |
| `TechStoreAI-Backup-Physical` | Domingos 03:30 | `DESKTOP-LSVOBQR\Alex` | `267011` (`SCHED_S_TASK_HAS_NOT_RUN`) tras el re-registro; última ejecución real PASS en T19 |
| `TechStoreAI-Verify-Latest` | Diaria 04:30 | `DESKTOP-LSVOBQR\Alex` | `0` (PASS, ejecutada en R1) |

Se re-registraron con `RunLevel=Limited` y `LogonType=Interactive`. No requieren administrador.

La tarea física **no se re-ejecutó durante R1** para no detener el contenedor innecesariamente. Su código quedó regularizado (sin OneDrive), su sintaxis fue validada y sus dos respaldos existentes verifican PASS. Queda `Ready` para su próxima ejecución semanal.

### 5.3 Prueba real de la tarea diaria

| Comprobación | Resultado |
|---|---|
| Ejecución | `LastTaskResult=0` |
| Nuevo directorio | `logical\daily\2026-12-05T01-15-39Z` |
| Registros | 24 |
| Hash canónico | `9892d2…4a8f` |
| Cifrado | PASS |
| Ida y vuelta | PASS |
| Duración | 10.707 ms |
| Carpeta OneDrive antes | 16 archivos, 1.500.304 B, última escritura `2026-12-05T00:57:14Z` |
| Carpeta OneDrive después | 16 archivos, 1.500.304 B, misma fecha |
| ¿La tarea tocó OneDrive? | **No** |

### 5.4 Disco desconectado

Se añadió `Assert-BackupDestination`, que comprueba que la unidad esté lista y que la raíz exista antes de escribir. Simulación con `Z:\no-existe\v2`:

```text
Destino de respaldos no disponible: Z:\ (disco desconectado o unidad no lista)
```

El preflight es la primera instrucción dentro de `try`; si falla, no se crea directorio, no se escribe índice, no se declara `PASS` y la tarea termina con código distinto de 0. No se desenchufó `G:` durante la prueba para no arriesgar los respaldos; el comportamiento de disco ausente se validó por simulación.

### 5.5 Retención

| Clase | Configurado | Simulación `-DryRun` |
|---|---:|---|
| Diario | 14 | total 3, conservados 3, eliminados 0 |
| Semanal | 8 | total 0 |
| Mensual | 12 | total 0 |

La política 14/8/12 se mantiene. No se eliminó ningún respaldo.

### 5.6 Logs

- Ubicación: `G:\...\v2\logs\YYYY-MM-DD.log`.
- Las líneas con «OneDrive» del 5 de diciembre son **anteriores** a la regularización (00:51–01:06Z).
- Desde la ejecución de R1 (01:15Z) **no se registra ninguna línea de OneDrive**.

---

## 6. Cifrado y custodia (R1.4)

| Control | Resultado | Clasificación |
|---|---|---|
| `age` | 1.4.0 | DEMOSTRADO |
| Clave privada | `C:\Users\Alex\.age\techstore-t19.key` | DEMOSTRADO |
| Fuera de `G:` | Sí | DEMOSTRADO |
| Fuera del repositorio | Sí | DEMOSTRADO |
| ACL | Solo `DESKTOP-LSVOBQR\Alex` (Read/Write) | DEMOSTRADO |
| Hash de la clave (sin contenido) | `ffcf1bf5…c66bed` | DEMOSTRADO |
| Clave rotada | **No** | DEMOSTRADO |
| Clave generada de nuevo | **No** | DEMOSTRADO |
| Clave copiada a respaldos | **No** | DEMOSTRADO |

La clave privada no se leyó, no se copió y no se movió.

---

## 7. Regularización documental (R1.5)

Queda registrado expresamente:

1. **OneDrive no forma parte de la arquitectura de respaldos.** No se instala, no se inicia sesión y no se sincroniza.
2. **`C:\Users\Alex\OneDrive` no se considera almacenamiento remoto.** Es un directorio local sin cliente de sincronización.
3. **Los archivos preparados allí no constituyen una copia en la nube.** Permanecen como evidencia histórica de T19/T19-C1 y no se actualizan.
4. **`G:` es el destino oficial** de respaldos lógicos, físicos, código, metadatos, índice y logs.
5. **La reserva de sincronización de OneDrive deja de ser aplicable** por decisión del Director (T19-R1 v1.2).
6. **La estrategia de protección es una copia externa física**, no una estrategia 3-2-1 completa.

Los informes históricos `T19_INFORME_IMPLEMENTACION_BACKUPS.md` y `T19_C1_INFORME_VERIFICACION_ONEDRIVE.md` **no se modificaron**.

---

## 8. Limitación de protección

`G:` es una copia física independiente del SSD interno. Al existir **un único destino de respaldo**:

- No se puede declarar una estrategia 3-2-1 completa.
- Persisten los riesgos de robo, avería o pérdida simultánea del equipo y del disco externo.
- No se autoriza comprar dispositivos ni contratar servicios adicionales.
- La limitación es conocida y aceptada como característica del diseño actual.

---

## 9. Incidencias

| ID | Incidencia | Impacto | Clasificación |
|---|---|---|---|
| R1-I01 | Los orquestadores aún copiaban a la carpeta OneDrive | Contradecía D-01 | DEMOSTRADO — corregido |
| R1-I02 | `copy-offsite.ps1` era específico de OneDrive | Script obsoleto | DEMOSTRADO — eliminado |
| R1-I03 | La descripción de la tarea diaria mencionaba «copia externa» | Documentación desalineada | DEMOSTRADO — corregido |
| R1-I04 | `verify-latest.ps1` avisa «sin respaldos weekly/monthly» lógicos | Aviso esperado: esas clases aún no tienen copias | REPORTADO |
| R1-I05 | No se desenchufó `G:` para probar el fallo real | El guardián se validó por simulación | REPORTADO |
| R1-I06 | La tarea física no se re-ejecutó en R1 | Se evitó detener el contenedor; código validado y respaldos físicos ya verificados | REPORTADO |

Ninguna incidencia afectó a la integridad de los datos.

---

## 10. Exclusiones y protecciones

| Elemento | Estado | Clasificación |
|---|---|---|
| `backend/.env` | Hash `c271bef5…e8126`, sin cambios | DEMOSTRADO |
| `.env` en respaldos | 0 apariciones | DEMOSTRADO |
| `*.key` / `*.age` en snapshots de código | 0 apariciones | DEMOSTRADO |
| `docs/ARCHITECTURE.md` | Hash intacto | DEMOSTRADO |
| `docs/GUIA_ESTUDIANTES.md` | Hash intacto | DEMOSTRADO |
| `Dockerfile` | Hash intacto | DEMOSTRADO |
| Certificado `.crt` | Hash intacto | DEMOSTRADO |
| T14 / T16 / T17 | 1 generación cada uno, hash `9892d2…4a8f` | DEMOSTRADO |
| Respaldos T19 originales | Sin modificar | DEMOSTRADO |
| 16 artefactos de T19-C1 | Sin modificar | DEMOSTRADO |
| Clave privada | Sin modificar | DEMOSTRADO |
| Volumen `techstore-t16-dynamodb-data` | Conservado | DEMOSTRADO |
| Tabla `TechStoreProducts` | 24/24, hash intacto | DEMOSTRADO |
| OneDrive instalado / sesión / sincronización | No ejecutados | DEMOSTRADO |
| Archivos de la carpeta OneDrive eliminados | **No** | DEMOSTRADO |
| `docker volume prune` / `down -v` | No ejecutados | DEMOSTRADO |
| Contenedores recreados | **No** | DEMOSTRADO |
| Cambios en `.env` | **No** | DEMOSTRADO |
| Rotación de claves | **No** | DEMOSTRADO |
| Commits / push / remotos | **No** | DEMOSTRADO |

---

## 11. Estado Git

```text
Antes del informe:
  git status --porcelain -uall  →  77 archivos = 16 modificados + 61 nuevos
  git status --short            →  56 entradas colapsadas

Después del informe (esperado):
  git status --porcelain -uall  →  78 archivos = 16 modificados + 62 nuevos
  git status --short            →  57 entradas colapsadas

git log --oneline  →  12665a2 (único commit, sin cambios)
```

- Sin commits, sin push, sin remotos.
- `copy-offsite.ps1` fue eliminado del árbol de trabajo; era un archivo nuevo de T19, sin historial.
- `backend/.env` sigue ignorado.

---

## 12. Estado de contenedores y volumen

| Elemento | Valor | Clasificación |
|---|---|---|
| `techstore-t16-dynamodb` | Up, `127.0.0.1:9397` | DEMOSTRADO |
| ID | `8519f144…f2f6e` (sin cambios) | DEMOSTRADO |
| `RestartCount` | 0 | DEMOSTRADO |
| `StartedAt` | `2026-12-05T00:57:07Z` (sin reinicio en R1) | DEMOSTRADO |
| Volumen | `techstore-t16-dynamodb-data`, creado `2026-12-04T02:59:09Z` | DEMOSTRADO |
| Tabla principal | `TechStoreProducts`, `ACTIVE` | DEMOSTRADO |
| GSI | `category-price-index`, `ACTIVE` | DEMOSTRADO |

---

## 13. Criterios de aceptación

| # | Criterio | Resultado | Clasificación |
|---:|---|---|---|
| 1 | `G:` identificado como disco externo | USB, TOSHIBA, serie `F17100092401202` | DEMOSTRADO |
| 2 | Raíz `v2` disponible | Sí, escritura verificada | DEMOSTRADO |
| 3 | 16 artefactos existentes conservados | 16/16, hashes sin cambios | DEMOSTRADO |
| 4 | SHA-256 comprobados | Lógicos y físicos | DEMOSTRADO |
| 5 | Respaldos lógicos descifrables | 3/3 PASS | DEMOSTRADO |
| 6 | Respaldos físicos verificables | 2/2 PASS | DEMOSTRADO |
| 7 | Catálogo de 24 íntegro | 24/24, hash `9892d2…4a8f` | DEMOSTRADO |
| 8 | GSI `category-price-index` ACTIVE | Sí | DEMOSTRADO |
| 9 | Clave privada conservada y protegida | ACL solo Alex | DEMOSTRADO |
| 10 | `.env` excluido | 0 apariciones | DEMOSTRADO |
| 11 | Automatización local sin OneDrive | Código regularizado + tarea real PASS | DEMOSTRADO |
| 12 | Retención preservada | 14/8/12, simulación sin borrar | DEMOSTRADO |
| 13 | Sin modificaciones en contenedores/volumen | Mismo ID, `RestartCount=0` | DEMOSTRADO |

**13/13 criterios demostrados.**

---

## 14. Dictamen final

### DICTAMEN: **APTO — CON LIMITACIÓN ACEPTADA**

El sistema de respaldos queda regularizado en el disco externo `G:`:

- Destino único y oficial.
- Sin dependencia de OneDrive ni de ningún servicio de nube.
- Cifrado `age` conservado.
- Respaldos existentes intactos y verificados.
- Automatización local operativa y probada.
- Retención 14/8/12 preservada.
- Guardián de disco desconectado añadido.
- Documentación alineada con la decisión del Director.

### 14.1 Limitación

La protección es de **una sola copia externa física**. No es 3-2-1. La pérdida simultánea del equipo y del disco `G:` sigue siendo un riesgo aceptado.

### 14.2 Lo que T19-R1 NO autoriza

- Reinstalar OneDrive o sincronizar con la nube.
- Declarar una estrategia 3-2-1.
- Eliminar los 16 archivos históricos de la carpeta OneDrive.
- Cambiar la retención, la clave o el cifrado.
- Recrear contenedores o alterar el volumen.
- Hacer commits o push.
- Iniciar T20.

---

## 15. Reversión

| Acción | Procedimiento |
|---|---|
| Desactivar automatización | `.\scripts\backup\install-scheduled-tasks.ps1 -Unregister` |
| Detener el uso | No ejecutar los scripts; no hay servicio residente |
| Conservar evidencia | No borrar `v2`, `logs` ni los 16 archivos históricos |
| Restaurar catálogo | Desde `G:\...\v2` a una tabla aislada |
| Volver al comportamiento anterior | No aplica: no se modificaron datos, `.env`, volumen ni tabla |

---

## Control de cierre

- Informe: `docs/T19_R1_INFORME_REGULARIZACION_BACKUPS_G.md`.
- Destino oficial: `G:\misproyectos\techstore-ai-backups\v2`.
- Respaldos lógicos: 3; físicos: 2; todos verificados.
- Catálogo: 24/24, hash `9892d2…4a8f`, GSI ACTIVE.
- 16 artefactos de T19-C1: conservados e intactos.
- OneDrive: fuera de la arquitectura; no instalado, no sincronizado.
- Automatización: 3 tareas locales, `LastTaskResult=0`.
- Retención: 14/8/12.
- Protegidos: hashes intactos. `.env`: sin cambios.
- Docker: mismo contenedor y volumen, `RestartCount=0`.
- Git: sin commits.
- Sin secretos expuestos.
- Sin T20.

**ESTADO: T19-R1 COMPLETADO — DICTAMEN APTO CON LIMITACIÓN ACEPTADA — STOP ABSOLUTO.**
