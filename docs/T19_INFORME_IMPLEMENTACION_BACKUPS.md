# INFORME T19 — IMPLEMENTACIÓN DEL SISTEMA DE RESPALDOS CIFRADOS

**Código:** INF-T19-2026-12-05
**Orden:** `ORD-T19-IMPLEMENTACION-BACKUPS-2026-12-04` (v1.1)
**Fecha de ejecución:** 4–5 de diciembre de 2026
**Director:** Alex Salvatierra
**Consultor:** ChatGPT
**Ejecutor:** Deep / OpenCode
**Autorización:** «Sí, autorizo T19 v1.1» — Alex Salvatierra
**Naturaleza:** Implementación técnica con verificación real

---

## 1. Resumen ejecutivo

Se implementó un sistema de respaldos en tres piezas: **respaldo lógico** del catálogo, **respaldo físico** del volumen y **copia externa cifrada**. Todo se verificó con ejecuciones reales, no con simulaciones.

| Resultado | Valor | Clasificación |
|---|---|---|
| `age` instalado | 1.4.0 vía winget | DEMOSTRADO |
| Respaldo lógico | 24/24, hash `9892d2…4a8f` | DEMOSTRADO |
| Manifiesto v2 | Válido y verificado | DEMOSTRADO |
| Cifrado `age` | Ida y vuelta correcta en 3 artefactos | DEMOSTRADO |
| Copia en carpeta OneDrive | 16 archivos, hashes coincidentes | DEMOSTRADO |
| Sincronización en la nube de OneDrive | Cliente inactivo | NO DETERMINABLE |
| Respaldo físico | 2 ejecuciones, servicio restablecido | DEMOSTRADO |
| Restauración desde copia cifrada | 24/24, hash idéntico, RTO 1,77 s | DEMOSTRADO |
| Retención 14/8/12 | Probada en arenero | DEMOSTRADO |
| Automatización | 3 tareas, resultados 0 | DEMOSTRADO |
| `.env` excluido | Confirmado en manifiesto y ZIP | DEMOSTRADO |
| Entorno AWS Emulator anterior | `objective_benz` ya no existe | DEMOSTRADO (hallazgo) |

**Dictamen: APTO CON RESERVAS.** El sistema funciona y está probado, pero la sincronización remota de OneDrive no pudo verificarse y el contenedor histórico `objective_benz` desapareció por una condición previa del entorno, no por T19.

---

## 2. Alcance ejecutado y autorización

Se ejecutaron T19.1 a T19.6 y la prueba de restauración del punto 12 de la orden.

| Fase | Estado |
|---|---|
| T19.1 Preparación y protección | Completada |
| T19.2 Respaldo lógico diario | Completada |
| T19.3 Respaldo físico semanal | Completada |
| T19.4 Cifrado y copia externa | Completada con reserva de sincronización |
| T19.5 Retención | Completada y probada |
| T19.6 Automatización | Completada sin elevación |
| Restauración aislada | Completada |

No se modificó código funcional, dependencias, arquitectura, `.env`, documentos protegidos, certificados ni respaldos históricos. No se hicieron commits.

---

## 3. Cambios realizados

### 3.1 Archivos nuevos en el repositorio (16)

```text
backend/scripts/backup/lib.mjs
backend/scripts/backup/export-logical.mjs
backend/scripts/backup/verify-logical.mjs
backend/scripts/backup/restore-logical.mjs
backend/scripts/backup/health.mjs

scripts/backup/common.ps1
scripts/backup/backup.config.psd1
scripts/backup/backup-techstore.ps1
scripts/backup/backup-physical.ps1
scripts/backup/copy-offsite.ps1
scripts/backup/verify-backup.ps1
scripts/backup/verify-latest.ps1
scripts/backup/restore-backup.ps1
scripts/backup/retention.ps1
scripts/backup/install-scheduled-tasks.ps1
scripts/backup/README.md
```

Ninguno altera el chatbot ni sus contratos: son herramientas externas de operación.

### 3.2 Cambios fuera del repositorio

| Cambio | Detalle | Clasificación |
|---|---|---|
| Instalación de `age` | winget, ámbito de usuario | DEMOSTRADO |
| Par de claves `age` | Privada en `C:\Users\Alex\.age` | DEMOSTRADO |
| Estructura `v2` | `G:\misproyectos\techstore-ai-backups\v2` | DEMOSTRADO |
| Carpeta OneDrive | `C:\Users\Alex\OneDrive\TechStoreAI-Backups\v2` | DEMOSTRADO |
| Tareas programadas | 3 tareas de usuario | DEMOSTRADO |
| Tabla de prueba | `TechStoreProductsT19Restore` | DEMOSTRADO |
| Docker Desktop | Iniciado porque el motor estaba detenido | DEMOSTRADO |
| Contenedor T16 | Arrancado tras la parada del motor | DEMOSTRADO |

---

## 4. Herramientas y versiones

| Herramienta | Versión / origen | Clasificación |
|---|---|---|
| `age` / `age-keygen` | 1.4.0, `winget` `FiloSottile.age` | DEMOSTRADO |
| Integridad del instalador | Verificada por winget | DEMOSTRADO |
| Node.js | 24.x | DEMOSTRADO |
| AWS SDK JS v3 | El del backend, sin cambios | DEMOSTRADO |
| PowerShell | 7.7.0 | DEMOSTRADO |
| Docker Engine | 29.9.3 | DEMOSTRADO |
| `tar` de Windows | Disponible | DEMOSTRADO |
| OneDrive | Instalado, cliente inactivo | DEMOSTRADO |

Ruta de binarios:

```text
C:\Users\Alex\AppData\Local\Microsoft\WinGet\Packages\
  FiloSottile.age_Microsoft.Winget.Source_8wekyb3d8bbwe\age\
```

---

## 5. Distribución y estructura

### 5.1 Destinos

| Ubicación | Función | Estado |
|---|---|---|
| SSD interno | Proyecto y operación | Activo |
| `G:` TOSHIBA EXTERNAL_USB | Respaldos locales cifrados | Activo |
| OneDrive | Segunda copia, solo cifrada | Carpeta escrita; sincronización no verificada |

`G:` se identificó como disco físico distinto: `TOSHIBA EXTERNAL_USB`, serial `F17100092401202`, 931,51 GB, 671,57 GB libres.

### 5.2 Árbol local

```text
G:\misproyectos\techstore-ai-backups\v2\
  catalog\
    index.ndjson
    recipient.txt
  logical\daily\
    2026-12-04T04-01-23Z\
    2026-12-05T00-54-42Z\
  physical\weekly\
    2026-12-05T00-53-25Z\
    2026-12-05T00-57-05Z\
  logs\
    2026-12-04.log
    2026-12-05.log
```

### 5.3 Árbol de cada respaldo lógico

```text
items.ndjson          11.786 B
table-metadata.json    1.275 B
manifest.json          1.976 B
SHA256SUMS.txt           245 B
code-manifest.json    18-19 KB
code-snapshot.zip    331-335 KB
backup.tar.age       372-377 KB
encryption.json          600 B
```

El respaldo físico contiene `volume-data.tar.gz.age` y `physical-manifest.json`.

---

## 6. Claves y custodia

| Control | Resultado | Clasificación |
|---|---|---|
| Algoritmo | `age` X25519 | DEMOSTRADO |
| Clave privada | `C:\Users\Alex\.age\techstore-t19.key` | DEMOSTRADO |
| Ubicación fuera de `G:` | Sí | DEMOSTRADO |
| Ubicación fuera de OneDrive | Sí | DEMOSTRADO |
| Ubicación fuera del repositorio | Sí | DEMOSTRADO |
| ACL | Solo `DESKTOP-LSVOBQR\Alex` (R/W) | DEMOSTRADO |
| Clave pública | `v2\catalog\recipient.txt` | DEMOSTRADO |
| Clave privada en respaldos | No | DEMOSTRADO |
| Clave privada en snapshots de código | No (`*.key` excluido) | DEMOSTRADO |
| Prueba con clave incorrecta | Rechazada por `age` | DEMOSTRADO |

**Acción pendiente para el Director:** custodiar una copia de la clave privada en papel o gestor de contraseñas, fuera del equipo. Sin ella los `.age` no son recuperables.

---

## 7. Respaldo lógico

### 7.1 Ejecuciones

| # | Directorio | Disparo | Registros | Hash canónico | Cifrado SHA-256 |
|---|---|---|---:|---|---|
| 1 | `2026-12-04T04-01-23Z` | Manual | 24 | `9892d2…4a8f` | `c305898d…4fdc29` |
| 2 | `2026-12-05T00-54-42Z` | Tarea programada | 24 | `9892d2…4a8f` | `87feda21…3a47d7` |

### 7.2 Validaciones por ejecución

| Comprobación | Resultado | Clasificación |
|---|---|---|
| Exportación solo lectura (`DescribeTable` + `Scan`) | Sin escrituras | DEMOSTRADO |
| Registros | 24 | DEMOSTRADO |
| IDs únicos | 24 | DEMOSTRADO |
| Esquema | 24/24 válidos | DEMOSTRADO |
| `searchText` | 0 discrepancias | DEMOSTRADO |
| Categorías | laptop 8, monitor 6, peripheral 6, component 4 | DEMOSTRADO |
| Agotados | `lap-008`, `per-006` | DEMOSTRADO |
| Stock total | 301 | DEMOSTRADO |
| Precios | 29–1299 USD | DEMOSTRADO |
| Relectura del NDJSON | Hash idéntico | DEMOSTRADO |
| Manifiesto v2 | `schemaVersion=2`, `validation.status=verified` | DEMOSTRADO |
| SHA-256 de los 3 archivos | Coincide con `SHA256SUMS.txt` | DEMOSTRADO |

### 7.3 Código fuente (D-06)

| Comprobación | Resultado | Clasificación |
|---|---|---|
| Archivos incluidos | 108 y 111 según ejecución | DEMOSTRADO |
| `.env` incluido | **No** | DEMOSTRADO |
| `*.key` / `*.age` incluidos | **No** | DEMOSTRADO |
| Verificación del ZIP | Extraído y re-hasheado: 0 discrepancias | DEMOSTRADO |
| `node_modules`, `dist`, `.git` | Excluidos | DEMOSTRADO |

---

## 8. Respaldo físico

| Elemento | Valor | Clasificación |
|---|---|---|
| Volumen | `techstore-t16-dynamodb-data` | DEMOSTRADO |
| Contenedor | `techstore-t16-dynamodb` (ID `8519f144…`) | DEMOSTRADO |
| Archivo | `shared-local-instance.db` | DEMOSTRADO |
| Ejecución 1 | `2026-12-05T00-53-25Z`, 113.664 B | DEMOSTRADO |
| Ejecución 2 | `2026-12-05T00-57-05Z`, 147.456 B | DEMOSTRADO |
| Parada | 796 ms y 793 ms | DEMOSTRADO |
| Servicio restablecido | 8,0 s en ambas | DEMOSTRADO |
| Tabla/GSI tras reinicio | `ACTIVE` / `ACTIVE` | DEMOSTRADO |
| Catálogo tras reinicio | 24, hash `9892d2…4a8f` | DEMOSTRADO |
| Volumen eliminado o recreado | **No** | DEMOSTRADO |
| Contenedor recreado | **No** | DEMOSTRADO |

El crecimiento de 113.664 B a 147.456 B se debe a la creación de la tabla aislada `TechStoreProductsT19Restore`, no a pérdida ni a reescritura del catálogo.

El respaldo físico se verificó descifrándolo y comparando el hash del archivo interior (`68f1cd…` en la primera ejecución, `20c600…` en la segunda).

---

## 9. Evidencias de cifrado

| Artefacto | Algoritmo | Descifrado coincide | Contenido verificado |
|---|---|---|---|
| `backup.tar.age` #1 | age 1.4.0 | Sí | 24/24, hash |
| `backup.tar.age` #2 | age 1.4.0 | Sí | 24/24, hash |
| `volume-data.tar.gz.age` #1 | age 1.4.0 | Sí | DB idéntica |
| `volume-data.tar.gz.age` #2 | age 1.4.0 | Sí | DB idéntica |

Cada `encryption.json` registra `plaintextSha256`, `encryptedSha256`, tamaño y `decryptRoundtripVerified=true`.

| Prueba negativa | Resultado | Clasificación |
|---|---|---|
| Ciphertext alterado (1 byte) | Detectado por hash; verificación FAIL | DEMOSTRADO |
| Clave privada incorrecta | `age: no identity matched` | DEMOSTRADO |
| Artefactos sin cifrar en OneDrive | 0 detectados | DEMOSTRADO |

---

## 10. Copia externa

| Comprobación | Resultado | Clasificación |
|---|---|---|
| Carpeta destino | `C:\Users\Alex\OneDrive\TechStoreAI-Backups\v2` | DEMOSTRADO |
| Archivos copiados | 16 | DEMOSTRADO |
| Tamaño total | 1.500.304 B | DEMOSTRADO |
| Hash local vs OneDrive | Idéntico (`87feda21…3a47d7`) | DEMOSTRADO |
| Archivos sin cifrar en OneDrive | 0 | DEMOSTRADO |
| Cliente OneDrive en ejecución | **No** | DEMOSTRADO |
| Sincronización con la nube | No observable | NO DETERMINABLE |

La copia existe y es verificable en la carpeta local de OneDrive. **No se declara verificada la llegada a la nube** porque el cliente no estaba activo y no se dispone de evidencia remota. Conforme a la orden, el estado correcto es «copia externa pendiente de sincronización».

---

## 11. Automatización

| Tarea | Disparador | Principal | Resultado de prueba |
|---|---|---|---|
| `TechStoreAI-Backup-Daily` | Diaria 02:00 | `DESKTOP-LSVOBQR\Alex` | `LastTaskResult=0` |
| `TechStoreAI-Backup-Physical` | Domingos 03:30 | `DESKTOP-LSVOBQR\Alex` | `LastTaskResult=0` |
| `TechStoreAI-Verify-Latest` | Diaria 04:30 | `DESKTOP-LSVOBQR\Alex` | `LastTaskResult=0` |

| Comprobación | Resultado | Clasificación |
|---|---|---|
| Elevación de privilegios | Ninguna (`RunLevel=Limited`) | DEMOSTRADO |
| Tipo de inicio de sesión | `Interactive` | DEMOSTRADO |
| Ejecución real | 3/3 ejecutadas y con código 0 | DEMOSTRADO |
| Logs | `v2\logs\YYYY-MM-DD.log` | DEMOSTRADO |
| Fallo de destino | Se registra y no declara éxito | DEMOSTRADO |

**Limitación:** al ser tareas interactivas, solo se ejecutan con la sesión del usuario iniciada. No se elevó privilegios ni se crearon tareas SYSTEM.

---

## 12. Retención

| Clase | Configurado | Aplicación |
|---|---:|---|
| Diario | 14 | `logical\daily` |
| Semanal | 8 | `logical\weekly` |
| Mensual | 12 | `logical\monthly` |

Prueba en arenero con 6 directorios simulados y `keep=3`:

| Comprobación | Resultado | Clasificación |
|---|---|---|
| Dry-run | Detectó 3 a eliminar, no borró nada | DEMOSTRADO |
| Ejecución real | Conservó las 3 más recientes | DEMOSTRADO |
| Directorio incompleto | Fuera de la ventana; no se borró la última copia válida | DEMOSTRADO |
| T14, T16, T17 | 1 generación cada uno, intactos | DEMOSTRADO |
| Respaldos v2 reales | No eliminados | DEMOSTRADO |

La retención se niega a borrar si no existe al menos una copia completa y verificada dentro de la ventana que se conserva.

---

## 13. Prueba de restauración

Origen: copia cifrada de la carpeta de OneDrive `logical\daily\2026-12-05T00-54-42Z`.
Destino: tabla aislada `TechStoreProductsT19Restore`. La tabla principal no se tocó.

| Comprobación | Resultado | Clasificación |
|---|---|---|
| Descifrado | Correcto | DEMOSTRADO |
| SHA-256 del tar | Coincide con `encryption.json` | DEMOSTRADO |
| Creación de tabla | 144 ms, `ACTIVE`/`ACTIVE` | DEMOSTRADO |
| Importación | 24 escritos, 1 intento, 0 pendientes | DEMOSTRADO |
| Registros restaurados | 24 | DEMOSTRADO |
| IDs únicos | 24 | DEMOSTRADO |
| Esquema | 24/24 | DEMOSTRADO |
| Hash canónico | `9892d2…4a8f` idéntico | DEMOSTRADO |
| GSI | `category-price-index`, 8 laptops | DEMOSTRADO |
| Consultas de humo | `lap-002` 899/8, `mon-002` 249/14, `per-006` 149/0 | DEMOSTRADO |
| Tabla principal modificada | **No** | DEMOSTRADO |
| RTO de restauración | **1,77 s** | DEMOSTRADO |

| Prueba negativa | Resultado | Clasificación |
|---|---|---|
| Restaurar sobre tabla existente | Rechazado (`TABLA_DESTINO_YA_EXISTE`) | DEMOSTRADO |
| Restaurar sobre la tabla principal | Rechazado por diseño | DEMOSTRADO |
| Archivo alterado | Rechazado antes de importar | DEMOSTRADO |

---

## 14. SHA-256 consolidado

| Elemento | SHA-256 |
|---|---|
| `items.ndjson` (todas las copias) | `9892d2d3adcb8631d4be11473ac38a152e05a5a3c1168ce27b5d0527c27f4a8f` |
| `backup.tar.age` #1 | `c305898d0de4617b47b826ffb3d3ccd8051849f2941b259eb5632ec6644fdc29` |
| `backup.tar.age` #2 | `87feda21f731ddfc555147cd4814b76e79009562f96517c5df390de5133a47d7` |
| `volume-data.tar.gz.age` #1 | `21932ead3316b82423c542388342a8484e6906a1d157f3f9b86376568abdfd04` |
| `volume-data.tar.gz.age` #2 | `6651a7df89f56ac814033863375775c8109d77d243f18b66121c214f6b2bd51f` |
| DB física #1 | `68f1cd65edb4045d23a8f0a20ff020f818a65e92344d8db12824fdfe53080946` |
| DB física #2 | `20c6006061c898a16bdf629d98f15961ad5b1d6a86eda5dd8d6dfd5f95f0104c` |
| Clave privada (solo hash) | `ffcf1bf518a8a776c310bbe3440e7f9a03c8c474d6516c2de365907f30c66bed` |
| `.env` (sin cambios) | `c271bef5311944c96915a3cb049e70cb9034569a9c6c7a8da46503b4096e8126` |
| T14 `items.ndjson` | `9892d2…4a8f` |
| T16 `items.ndjson` | `9892d2…4a8f` |
| T17 `items.ndjson` | `9892d2…4a8f` |

---

## 15. RPO y RTO medidos

| Objetivo | Valor declarado | Medición real | Clasificación |
|---|---|---|---|
| RPO rutinario | ≤ 24 h | Tarea diaria 02:00; último respaldo a 2 min de la comprobación | REPORTADO (no observado 24 h) |
| RPO ante cambio | 0 | Respaldo manual previo disponible | DEMOSTRADO por procedimiento |
| RTO restauración lógica | ≤ 30 min | **1,77 s** | DEMOSTRADO |
| RTO restablecimiento físico | ≤ 30 min | **8,0 s** (parada < 1 s) | DEMOSTRADO |
| RTO respaldo lógico | — | 10,6–10,9 s | DEMOSTRADO |

No se declara cumplido el RPO sostenido de 24 h porque no se ha observado un ciclo completo. La programación existe y la última ejecución fue correcta.

---

## 16. Exclusiones y protecciones

| Elemento | Estado | Clasificación |
|---|---|---|
| `backend/.env` | No incluido en respaldos ni ZIP | DEMOSTRADO |
| `docs/ARCHITECTURE.md` | Hash intacto | DEMOSTRADO |
| `docs/GUIA_ESTUDIANTES.md` | Hash intacto | DEMOSTRADO |
| `Dockerfile` | Hash intacto | DEMOSTRADO |
| Certificado `.crt` | Hash intacto | DEMOSTRADO |
| T14 / T16 / T17 | Presentes, hashes idénticos | DEMOSTRADO |
| Volumen T16 | Conservado | DEMOSTRADO |
| Tabla `TechStoreProducts` | 24/24, hash intacto | DEMOSTRADO |
| Código del chatbot | Sin cambios | DEMOSTRADO |
| Dependencias y arquitectura | Sin cambios | DEMOSTRADO |
| Endpoints y `.env` | Sin cambios | DEMOSTRADO |
| `docker volume prune` / `down -v` | No ejecutados | DEMOSTRADO |
| Commits / push / remoto Git | No realizados | DEMOSTRADO |

### 16.1 Reconstrucción de `.env` (D-07)

Variables necesarias, sin valores: `NODE_ENV`, `HOST`, `PORT`, `CORS_ORIGIN`, `AWS_REGION`, `AWS_ENDPOINT_URL`, `AWS_CA_PATH`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `PRODUCTS_TABLE`, `DEEPSEEK_API_KEY`, `DEEPSEEK_BASE_URL`, `DEEPSEEK_MODEL`, `DEEPSEEK_TIMEOUT_MS`.

Documentado en `scripts/backup/README.md`.

---

## 17. Incidencias y limitaciones

| ID | Incidencia | Impacto | Clasificación |
|---|---|---|---|
| I-01 | Docker Desktop estaba detenido al iniciar T19.3; el primer intento físico falló **antes** de parar nada | Ninguno sobre datos; se inició Docker | DEMOSTRADO |
| I-02 | `objective_benz` ya no existe: `AutoRemove=true` y el motor llevaba ~21 h detenido | El entorno AWS Emulator anterior no está disponible | DEMOSTRADO |
| I-03 | OneDrive no está en ejecución; la sincronización remota no se verificó | Copia externa pendiente de confirmación | NO DETERMINABLE |
| I-04 | `verify-backup` no soportaba directorios solo-cifrados | Corregido y re-probado durante T19 | DEMOSTRADO |
| I-05 | Reloj del sistema cambió de fecha durante la sesión | Solo afecta a nombres de carpeta; hashes y contenido son consistentes | DEMOSTRADO |
| L-01 | Tareas interactivas: requieren sesión iniciada | No hay ejecución desatendida con sesión cerrada | REPORTADO |
| L-02 | Respaldo físico probado como copia y verificación, no como restauración completa del volumen | Restauración física corresponde a T20 | NO DETERMINABLE |
| L-03 | RPO de 24 h no observado en un ciclo completo | Sin evidencia sostenida | NO DETERMINABLE |
| L-04 | Los respaldos lógicos locales conservan NDJSON en claro en `G:` | Riesgo físico local; las copias externas son cifradas | REPORTADO |

### 17.1 Sobre `objective_benz`

No fue detenido, recreado ni eliminado por T19. El primer script físico falló en su comprobación de salud, antes de cualquier parada. La desaparición es compatible con `AutoRemove=true`: al detenerse el motor, el contenedor se eliminó automáticamente. Su catálogo sigue disponible en T14, T16, T17 y en los respaldos v2. **No se recreó** porque T19 lo prohíbe.

---

## 18. Reversión

La implementación es aditiva y no alteró datos ni configuración funcional.

| Acción | Procedimiento |
|---|---|
| Desactivar automatización | `.\scripts\backup\install-scheduled-tasks.ps1 -Unregister` |
| Detener el uso | No ejecutar los scripts; no hay servicio residente |
| Conservar evidencia | No borrar `v2`, `logs` ni la tabla `T19Restore` |
| Restaurar entorno anterior | No aplica: `.env`, tabla principal y volumen no cambiaron |
| Eliminar tabla de prueba | Solo con autorización expresa (operación destructiva) |
| Recuperar catálogo | Restaurar desde `v2` o desde T14/T16/T17 a una tabla aislada |

No se requiere desinstalar `age` ni borrar claves para revertir la operación.

---

## 19. Estado final

### 19.1 Contenedores

| Contenedor | Estado | Observación |
|---|---|---|
| `techstore-t16-dynamodb` | Up, `127.0.0.1:9397` | Mismo ID `8519f144…`, `RestartCount=0` |
| `objective_benz` | **No existe** | Hallazgo I-02, previo a T19 |
| `leaflet-t12-restore`, `rea-*` | Sin cambios | Ajenos a TechStore AI |

### 19.2 Volumen y tabla

| Elemento | Valor | Clasificación |
|---|---|---|
| Volumen | `techstore-t16-dynamodb-data`, creado `2026-12-04T02:59:09Z` | DEMOSTRADO |
| Archivo de datos | 147.456 B | DEMOSTRADO |
| Tabla principal | `TechStoreProducts`, `ACTIVE` | DEMOSTRADO |
| Catálogo | 24, hash `9892d2…4a8f` | DEMOSTRADO |
| GSI | `category-price-index`, `ACTIVE` | DEMOSTRADO |
| Tabla de prueba | `TechStoreProductsT19Restore`, 24 | DEMOSTRADO |

### 19.3 Estado Git

```text
git status --porcelain -uall  →  76 archivos = 16 modificados + 60 nuevos
git status --short            →  54 entradas colapsadas
git log --oneline             →  12665a2 (único commit, sin cambios)
```

Tras crear este informe se espera: 77 archivos = 16 modificados + 61 nuevos; 55 entradas colapsadas.

- Sin commits, sin push, sin remotos.
- `backend/.env` sigue ignorado y con hash `c271bef5…e8126`.

---

## 20. Criterios de aceptación

| # | Criterio | Resultado | Clasificación |
|---:|---|---|---|
| 1 | `age` instalado y versión comprobada | 1.4.0 | DEMOSTRADO |
| 2 | Respaldo lógico válido | 24/24, 2 ejecuciones | DEMOSTRADO |
| 3 | Manifiesto v2 correcto | Validado | DEMOSTRADO |
| 4 | SHA-256 verificado | Antes, después y tras descifrar | DEMOSTRADO |
| 5 | Artefactos cifrados en `G:` | 2 lógicos + 2 físicos | DEMOSTRADO |
| 6 | Copia cifrada externa comprobada en OneDrive | Carpeta escrita y hasheada; nube no verificada | **PARCIAL / NO DETERMINABLE** |
| 7 | Respaldo físico semanal íntegro | 2 ejecuciones verificadas | DEMOSTRADO |
| 8 | DynamoDB Local operativo tras el procedimiento | `ACTIVE`, 8 s | DEMOSTRADO |
| 9 | Catálogo de 24 preservado | Hash idéntico | DEMOSTRADO |
| 10 | GSI `category-price-index` ACTIVE | Sí | DEMOSTRADO |
| 11 | Claves privadas separadas | Sí, ACL restringida | DEMOSTRADO |
| 12 | `.env` excluido | Confirmado | DEMOSTRADO |
| 13 | Retención sin tocar históricos | Probada | DEMOSTRADO |
| 14 | Automatización y logs funcionales | 3 tareas, resultado 0 | DEMOSTRADO |
| 15 | Fallos de destino detectados y registrados | Sí | DEMOSTRADO |

---

## 21. Dictamen

### DICTAMEN: **APTO CON RESERVAS**

El sistema de respaldos está implementado, cifrado, verificado y probado con restauración real desde la copia externa cifrada. La integridad del catálogo se mantuvo en todo momento.

### 21.1 Reservas

1. **OneDrive:** la copia existe en la carpeta y su hash coincide, pero la sincronización con la nube no se pudo verificar porque el cliente no estaba activo. El criterio 6 queda parcialmente cumplido.
2. **`objective_benz`:** desapareció por `AutoRemove` tras la parada del motor, antes de T19. No fue causado ni revertido por T19; el catálogo está a salvo en los respaldos.
3. **RPO de 24 h:** configurado y ejecutado, pero no observado durante un ciclo completo.
4. **Restauración física:** verificada como archivo, no como recuperación completa del volumen (corresponde a T20).
5. **Tareas interactivas:** requieren sesión iniciada; no hay ejecución desatendida sin elevación.
6. **NDJSON en claro en `G:`:** las copias externas son cifradas, pero la copia local conserva texto plano.

Ninguna reserva afecta a la integridad del catálogo, al cifrado de las copias externas ni a la capacidad de restaurar.

### 21.2 Lo que T19 habilita

- Respaldo diario automatizado y verificado.
- Respaldo físico semanal con RTO de 8 s.
- Copia externa cifrada preparada para sincronización.
- Restauración aislada en menos de 2 s.
- Retención controlada sin tocar respaldos históricos.

### 21.3 Lo que T19 NO autoriza

- Declarar verificada la sincronización de OneDrive.
- Recrear `objective_benz` o alterar la tabla principal.
- Eliminar el volumen, los respaldos históricos o la tabla de prueba.
- Realizar commits, push o crear remotos.
- Iniciar T20 o tareas adicionales.

---

## Control de cierre

- Informe: `docs/T19_INFORME_IMPLEMENTACION_BACKUPS.md`.
- Scripts: 5 en `backend/scripts/backup`, 11 en `scripts/backup`.
- `age`: 1.4.0, instalado por winget.
- Clave privada: `C:\Users\Alex\.age\techstore-t19.key`, ACL solo del usuario.
- Respaldos lógicos: 2, hash `9892d2…4a8f`.
- Respaldos físicos: 2, servicio restablecido en 8 s.
- Copia externa: 16 archivos cifrados en la carpeta de OneDrive; sincronización no verificada.
- Restauración: 24/24 desde copia cifrada, RTO 1,77 s.
- Retención: probada en arenero, históricos intactos.
- Automatización: 3 tareas, `LastTaskResult=0`.
- Protegidos: hashes intactos.
- Git: 76 archivos, sin commits.
- Contenedor T16: operativo. `objective_benz`: ausente por condición previa.
- Sin secretos expuestos. Sin inicio de T20.

**ESTADO: T19 COMPLETADO — DICTAMEN APTO CON RESERVAS — STOP ABSOLUTO.**
