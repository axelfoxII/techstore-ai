# INFORME T20 — PRUEBA INTEGRAL DE RECUPERACIÓN DESDE G:

**Código:** INF-T20-2026-12-05
**Orden:** `ORD-T20-PRUEBA-RECUPERACION-G-2026-12-04`
**Destino oficial:** `G:\misproyectos\techstore-ai-backups\v2\`
**Fecha de ejecución:** 5 de diciembre de 2026
**Director:** Alex Salvatierra
**Consultor:** ChatGPT
**Ejecutor:** Deep / OpenCode
**Autorización:** Orden firmada por el Director — AUTORIZADA
**Naturaleza:** Recuperación y validación a nivel de archivos. Sin DynamoDB, sin Docker, sin tocar originales.

---

## 1. Resumen ejecutivo

Se recuperaron y validaron **los tres respaldos lógicos y los dos respaldos físicos** existentes en `G:`. Todos descifraron, todos los SHA-256 coincidieron con sus manifiestos y el catálogo recuperado es idéntico al de origen: **24 productos, hash canónico `9892d2…4a8f`**.

| Resultado | Valor | Clasificación |
|---|---|---|
| Respaldos lógicos recuperados | 3/3 | DEMOSTRADO |
| Respaldos físicos recuperados | 2/2 | DEMOSTRADO |
| Descifrado `age` | 5/5 correcto | DEMOSTRADO |
| SHA-256 de cifrados | 5/5 coinciden | DEMOSTRADO |
| SHA-256 de contenido interno | 5/5 coinciden | DEMOSTRADO |
| Catálogo lógico | 24/24, 24 IDs, esquema válido | DEMOSTRADO |
| Hash canónico | `9892d2d3…4a8f` en los 3 | DEMOSTRADO |
| Código fuente recuperado | 108/111/113 archivos, 0 discrepancias | DEMOSTRADO |
| Base física SQLite | `integrity_check=ok`, 24 filas | DEMOSTRADO |
| Respaldos originales | 32 archivos, 0 cambios | DEMOSTRADO |
| Restauración operativa en DynamoDB | **No ejecutada** (prohibida) | NO DETERMINABLE |
| Temporales T20 | Eliminados | DEMOSTRADO |

**Dictamen: APTO.** La recuperación desde `G:` funciona y los artefactos son íntegros. La única comprobación no realizada es la restauración operativa sobre DynamoDB, expresamente excluida por la orden.

---

## 2. Autorización, alcance y restricciones

La orden fue firmada por Alex Salvatierra y declara el estado **AUTORIZADA**. Se ejecutó exactamente el alcance descrito: recuperación a archivos temporales, verificación de hashes y validación de contenido.

| Restricción | Cumplimiento |
|---|---|
| No instalar software ni dependencias | Cumplido |
| No usar OneDrive ni nube | Cumplido |
| No modificar/mover/eliminar respaldos originales | Cumplido (0 cambios) |
| No modificar Docker, contenedores, imágenes ni volúmenes | Cumplido (solo lectura) |
| No iniciar/detener/recrear/eliminar contenedores | Cumplido |
| No escribir en DynamoDB ni en `TechStoreProducts` | Cumplido (solo `Scan` de lectura) |
| No modificar `.env`, código, scripts, docs protegidos ni configuración | Cumplido |
| No modificar/rotar/exportar/revelar claves | Cumplido (solo se pasó la ruta a `age`) |
| No ejecutar commits ni operaciones Git | Cumplido: sin commits, push ni cambios; solo consulta de estado en modo lectura |
| No desplegar ni iniciar servidores | Cumplido |
| No recuperar sobre la instalación activa ni la BD principal | Cumplido |
| No pruebas destructivas ni desconectar `G:` | Cumplido |

---

## 3. Respaldos examinados

### 3.1 Lógicos

| # | Directorio | Registros | Cifrado (bytes) |
|---|---|---:|---:|
| L1 | `logical\daily\2026-12-04T04-01-23Z` | 24 | 372.939 |
| L2 | `logical\daily\2026-12-05T00-54-42Z` | 24 | 377.547 |
| L3 | `logical\daily\2026-12-05T01-15-39Z` | 24 | 393.419 |

### 3.2 Físicos

| # | Directorio | DB (bytes) | Filas |
|---|---|---:|---:|
| F1 | `physical\weekly\2026-12-05T00-53-25Z` | 113.664 | 24 |
| F2 | `physical\weekly\2026-12-05T00-57-05Z` | 147.456 | 24 |

---

## 4. Metodología

1. Se calculó un snapshot SHA-256 de **todos** los archivos de `v2` antes de empezar.
2. Para cada respaldo lógico:
   - `age --decrypt --identity <clave> --output <temp>\backup.tar <original>\backup.tar.age`
   - `tar -xf` a un directorio temporal aislado.
   - Comparación de hashes contra `encryption.json`, `manifest.json`, `SHA256SUMS.txt` y los archivos originales.
   - Validación con `backend/scripts/backup/verify-logical.mjs --dir <temp>` (solo lectura).
   - Validación del catálogo y del código fuente recuperado.
3. Para cada respaldo físico:
   - `age --decrypt` → `volume-data.tar.gz` → `tar -xzf`.
   - Comparación de tamaño y SHA-256 del `shared-local-instance.db` contra `physical-manifest.json`.
   - Apertura **solo lectura** con `node:sqlite` (`DatabaseSync({ readOnly: true })`) y `PRAGMA integrity_check`.
4. Se repitió el snapshot de `v2` y se comparó con el inicial.
5. Se eliminaron los directorios temporales y se verificó su ausencia.

Los directorios temporales se crearon bajo `%TEMP%\t20-recovery-<guid>` y `%TEMP%\t20-*`, **fuera** de `G:` y de los respaldos originales.

### 4.1 Comandos representativos

```powershell
age --decrypt --identity C:\Users\Alex\.age\techstore-t19.key `
    --output $tmp\backup.tar $backup\backup.tar.age

tar -xf $tmp\backup.tar -C $tmp\content

node backend\scripts\backup\verify-logical.mjs --dir $tmp\content

node -e "const {DatabaseSync}=require('node:sqlite');
         const db=new DatabaseSync(process.env.T20DB,{readOnly:true});
         console.log(db.prepare('pragma integrity_check').get());"
```

La clave privada nunca se mostró, copió ni incluyó en ningún artefacto. Solo se usó como ruta de entrada para `age`.

---

## 5. Resultados lógicos

### 5.1 Descifrado y hashes

| Copia | SHA-256 cifrado | Coincide manifiesto | SHA-256 `backup.tar` | Coincide `encryption.json` |
|---|---|---|---|---|
| L1 | `c305898d…4fdc29` | Sí | `6ae150ba…8bbe8` | Sí |
| L2 | `87feda21…3a47d7` | Sí | `76fcee95…a2e8a9` | Sí |
| L3 | `4403721e…21ab8bd` | Sí | `ac1d08c0…a1a4e37` | Sí |

### 5.2 Contenido interno

| Copia | `items.ndjson` | Igual a original | Igual a manifiesto | `table-metadata.json` | `SHA256SUMS` |
|---|---|---|---|---|---|
| L1 | `9892d2…4a8f` | Sí | Sí | `12d6ab…fa461d` | 3/3 PASS |
| L2 | `9892d2…4a8f` | Sí | Sí | `12d6ab…fa461d` | 3/3 PASS |
| L3 | `9892d2…4a8f` | Sí | Sí | `12d6ab…fa461d` | 3/3 PASS |

También se compararon los artefactos internos del tar: `manifest.json`, `SHA256SUMS.txt`, `code-manifest.json` y `code-snapshot.zip` resultaron **idénticos** a los originales en las tres copias.

### 5.3 Validación del catálogo

| Copia | `verify-logical` | Registros | IDs únicos | Esquema | `searchText` | Hash canónico |
|---|---|---|---:|---|---|---|
| L1 | **PASS** | 24 | 24 | 24 válidos / 0 inválidos | 0 discrepancias | `9892d2…4a8f` |
| L2 | **PASS** | 24 | 24 | 24 válidos / 0 inválidos | 0 discrepancias | `9892d2…4a8f` |
| L3 | **PASS** | 24 | 24 | 24 válidos / 0 inválidos | 0 discrepancias | `9892d2…4a8f` |

| Métrica | L1 | L2 | L3 |
|---|---:|---:|---:|
| Categorías | component 4, laptop 8, monitor 6, peripheral 6 | igual | igual |
| Agotados | `lap-008`, `per-006` | igual | igual |
| Stock total | 301 | 301 | 301 |
| Precio mínimo | 29 USD | 29 | 29 |
| Precio máximo | 1.299 USD | 1.299 | 1.299 |

El hash canónico coincide con la línea base `9892d2d3adcb8631d4be11473ac38a152e05a5a3c1168ce27b5d0527c27f4a8f` en los tres casos.

### 5.4 Código fuente

| Copia | Archivos | Discrepancias de hash | `.env` / `*.key` / `*.age` | ZIP idéntico al original |
|---|---:|---:|---:|---|
| L1 | 108 | 0 | 0 | Sí |
| L2 | 111 | 0 | 0 | Sí |
| L3 | 113 | 0 | 0 | Sí |

Se extrajo cada `code-snapshot.zip` y se comparó **cada archivo** contra `code-manifest.json`. Cero discrepancias y cero secretos.

---

## 6. Resultados físicos

| Copia | SHA-256 cifrado | Coincide manifiesto | SHA-256 `volume-data.tar.gz` | DB bytes | Coincide | SHA-256 DB | Coincide |
|---|---|---|---:|---:|---|---|---|
| F1 | `21932ead…bdfd04` | Sí | `caf35569…4b6e53cc` | 113.664 | Sí | `68f1cd65…080946` | Sí |
| F2 | `6651a7df…bd51f` | Sí | `28a139b6…2649d5c3` | 147.456 | Sí | `20c60060…f0104c` | Sí |

### 6.1 Validación de la base recuperada

| Copia | Cabecera | Tabla `TechStoreProducts` | Filas | Manifiesto | `integrity_check` |
|---|---|---|---:|---:|---|
| F1 | `SQLite format 3` | Presente | 24 | 24 | `ok` |
| F2 | `SQLite format 3` | Presente | 24 | 24 | `ok` |

La base se abrió **solo lectura** con `node:sqlite`. No se montó, no se copió al volumen de Docker y no se usó para restaurar la instalación activa.

### 6.2 Comparación con el manifiesto

- `dataBytes` coincide en ambos.
- `dataSha256` coincide en ambos.
- `counts.records = 24` coincide con las filas leídas.
- `canonicalSha256` del manifiesto es `9892d2…4a8f` en ambos.

El hash canónico del manifiesto físico es un dato **REPORTADO** por el respaldo original; en T20 se verificó de forma independiente el archivo SQLite (integridad y 24 filas), pero no se decodificaron los atributos de cada ítem desde la base física.

---

## 7. Comparación origen ↔ recuperación

| Artefacto | Resultado |
|---|---|
| `backup.tar.age` | SHA-256 idéntico al manifiesto |
| `backup.tar` descifrado | SHA-256 idéntico a `encryption.json` |
| `items.ndjson` | Idéntico al original y al manifiesto |
| `table-metadata.json` | Idéntico al original y al manifiesto |
| `manifest.json` | Idéntico al original |
| `SHA256SUMS.txt` | Idéntico al original |
| `code-manifest.json` | Idéntico al original |
| `code-snapshot.zip` | Idéntico al original |
| `volume-data.tar.gz.age` | SHA-256 idéntico al manifiesto |
| `volume-data.tar.gz` | Descifrado sin error; hash calculado |
| `shared-local-instance.db` | Bytes y SHA-256 idénticos al manifiesto |

No se detectó ninguna diferencia entre origen y recuperación.

---

## 8. Integridad de los originales

| Comprobación | Resultado |
|---|---|
| Archivos en `v2` antes | 32 |
| Archivos en `v2` después | 32 |
| Archivos modificados | **0** |
| Tamaños y SHA-256 | Idénticos |
| Respaldos lógicos originales | Sin cambios |
| Respaldos físicos originales | Sin cambios |
| Logs | Sin cambios durante T20 |

El snapshot se tomó sobre todos los archivos de `v2` (lógicos, físicos, catálogo y logs) y se comparó al finalizar. El resultado fue **0 diferencias**.

---

## 9. Limpieza de temporales

| Comprobación | Resultado |
|---|---|
| Directorio raíz temporal | `%TEMP%\t20-recovery-<guid>` |
| Eliminado tras la prueba | Sí |
| Directorios `t20-*` restantes | 0 |
| Artefactos temporales en `G:` | 0 |
| Respaldos originales afectados | 0 |

Solo se eliminaron los directorios y archivos creados por T20. No se borró ningún respaldo, log, clave ni artefacto histórico.

---

## 10. Recursos protegidos

| Elemento | Estado | Clasificación |
|---|---|---|
| `backend/.env` | Hash `c271bef5…e8126`, sin cambios | DEMOSTRADO |
| `.env` en artefactos recuperados | 0 apariciones | DEMOSTRADO |
| `docs/ARCHITECTURE.md` | Hash intacto | DEMOSTRADO |
| `docs/GUIA_ESTUDIANTES.md` | Hash intacto | DEMOSTRADO |
| `Dockerfile` | Hash intacto | DEMOSTRADO |
| Certificado `.crt` | Hash intacto | DEMOSTRADO |
| T14 / T16 / T17 | 1 generación cada uno, hash `9892d2…4a8f` | DEMOSTRADO |
| Clave privada | Hash `ffcf1bf5…c66bed`, ACL solo Alex | DEMOSTRADO |
| Contenedor `techstore-t16-dynamodb` | Mismo ID `8519f144…`, `RestartCount=0`, `StartedAt` sin cambios | DEMOSTRADO |
| Volumen `techstore-t16-dynamodb-data` | Creado `2026-12-04T02:59:09Z`, sin cambios | DEMOSTRADO |
| Tabla `TechStoreProducts` | 24/24, `ACTIVE`, GSI `ACTIVE` (Scan de lectura) | DEMOSTRADO |
| Git | Sin commits, sin push, sin remotos | DEMOSTRADO |

No se modificó ningún recurso protegido.

---

## 11. Incidencias

| ID | Incidencia | Impacto | Clasificación |
|---|---|---|---|
| T20-I01 | El primer intento de inspección SQLite usó un archivo `.mjs` con `require`, lo que falló por ESM | Solo afectó al script auxiliar temporal; se corrigió a `.cjs` y ambos físicos pasaron | DEMOSTRADO — corregido |
| T20-I02 | El objeto `validation` de `verify-logical.mjs` usa `validItems`/`invalidItems`, no `schemaValid` | Se documentaron ambos campos: recuperación y manifiesto | REPORTADO |
| T20-I03 | La restauración operativa sobre DynamoDB no se ejecutó | Excluida expresamente por la orden | NO DETERMINABLE |
| T20-I04 | No se decodificaron los atributos de cada ítem desde la base física | Solo se validó integridad, tabla y 24 filas | NO DETERMINABLE |

Ninguna incidencia afectó a los datos, a los originales ni a los recursos protegidos.

---

## 12. Limitaciones

1. **Restauración operativa:** T20 valida recuperación de archivos, no una restauración funcional sobre DynamoDB. Esa prueba queda fuera de alcance y requeriría una orden específica.
2. **Base física:** se verificó que el archivo SQLite es íntegro, que contiene la tabla `TechStoreProducts` y 24 filas. No se decodificó el contenido de cada atributo ni se ejecutó la aplicación contra ella.
3. **RPO/RTO:** T20 no mide objetivos de recuperación; se limita a demostrar que los artefactos son recuperables e íntegros.
4. **Nube:** no aplica. El destino oficial es `G:` y no se usó ningún servicio externo.

---

## 13. Criterios de aceptación

| # | Criterio | Resultado | Clasificación |
|---:|---|---|---|
| 1 | Identificación exacta de los respaldos examinados | 3 lógicos + 2 físicos | DEMOSTRADO |
| 2 | Resultado del descifrado de cada artefacto | 5/5 correcto | DEMOSTRADO |
| 3 | Resultado de las verificaciones SHA-256 | 5/5 cifrados + contenido interno | DEMOSTRADO |
| 4 | Recuperación lógica y validación del catálogo | 24/24, esquema, categorías, stock, hash | DEMOSTRADO |
| 5 | Recuperación física y validación de archivos | SQLite `ok`, 24 filas, hashes | DEMOSTRADO |
| 6 | Comparación de hashes origen/recuperación | Sin diferencias | DEMOSTRADO |
| 7 | Incidencias y limitaciones documentadas | Sí | DEMOSTRADO |
| 8 | Originales y protegidos intactos | 0 cambios, hashes intactos | DEMOSTRADO |

**8/8 criterios demostrados.** Las comprobaciones no realizadas quedan declaradas como NO DETERMINABLE y no afectan a la recuperación de archivos.

---

## 14. Dictamen final

### DICTAMEN: **APTO**

Los respaldos lógicos y físicos almacenados en `G:` se recuperan correctamente:

- Los cinco artefactos descifran con la clave existente.
- Todos los SHA-256 coinciden con sus manifiestos.
- El catálogo lógico recuperado es idéntico al original: 24 productos, hash `9892d2…4a8f`.
- El código fuente se recupera completo y sin secretos.
- Las bases físicas son SQLite íntegras, con la tabla `TechStoreProducts` y 24 filas.
- Los respaldos originales y los recursos protegidos permanecen intactos.

### 14.1 Lo que T20 NO autoriza

- Restaurar sobre DynamoDB o sobre la tabla principal.
- Modificar Docker, contenedores, volúmenes o imágenes.
- Modificar `.env`, claves, scripts o documentos protegidos.
- Eliminar respaldos originales.
- Hacer commits o push.
- Iniciar T21.

---

## 15. Estado final

```text
Respaldos lógicos recuperados     3/3 PASS
Respaldos físicos recuperados     2/2 PASS
Descifrado age                    5/5 PASS
SHA-256                           5/5 PASS
Catálogo                          24/24 · hash 9892d2…4a8f
Código                            108/111/113 archivos · 0 discrepancias
SQLite físico                     integrity_check=ok · 24 filas
Originales                        32 archivos · 0 cambios
Temporales T20                    eliminados
Contenedor                        techstore-t16-dynamodb Up · mismo ID · RestartCount=0
Volumen                           techstore-t16-dynamodb-data · sin cambios
Tabla                             TechStoreProducts 24/24 · ACTIVE · GSI ACTIVE
Git                               sin commits
```

**ESTADO: T20 COMPLETADO — DICTAMEN APTO — STOP ABSOLUTO.**
