# INFORME T19-C1 — VERIFICACIÓN DE SINCRONIZACIÓN EXTERNA

**Código:** INF-T19-C1-2026-12-05
**Orden:** `ORD-T19-C1-VERIFICACION-ONEDRIVE-2026-12-04`
**Dependencia:** T19 — APTO CON RESERVAS
**Fecha de ejecución:** 5 de diciembre de 2026
**Director:** Alex Salvatierra
**Consultor:** ChatGPT
**Ejecutor:** Deep / OpenCode
**Autorización:** «Sí, ejecutar T19-C1» — Alex Salvatierra
**Naturaleza:** Verificación de solo lectura. Sin sincronización forzada, sin cambios de configuración.

---

## 1. Resumen ejecutivo

La verificación externa **no pudo demostrarse**. La causa es concluyente: **el cliente de OneDrive fue desinstalado por el usuario** (`UserInitiatedUninstall=1`), no existe binario, no existe servicio, no hay cuenta registrada y no hay ningún proveedor de sincronización configurado en Windows.

La carpeta `C:\Users\Alex\OneDrive` es un **directorio local ordinario**, no un punto de sincronización. Los archivos que T19 copió allí están intactos y son idénticos a los originales de `G:` (16/16 archivos, SHA-256 coincidente), pero **nunca salieron del equipo**.

| Resultado | Valor | Clasificación |
|---|---|---|
| Cliente OneDrive instalado | **No** (desinstalado por el usuario) | DEMOSTRADO |
| Cliente OneDrive en ejecución | No | DEMOSTRADO |
| Proveedor de sincronización registrado | 0 | DEMOSTRADO |
| Carpeta destino | `C:\Users\Alex\OneDrive\TechStoreAI-Backups\v2` | DEMOSTRADO |
| La carpeta es punto de sincronización | **No** (directorio local) | DEMOSTRADO |
| Archivos cifrados en la carpeta | 16 | DEMOSTRADO |
| Tamaño total | 1.500.304 B | DEMOSTRADO |
| SHA-256 local vs carpeta | 16/16 idénticos | DEMOSTRADO |
| Integridad de la copia preparada | PASS (descifrado y hashes) | DEMOSTRADO |
| Archivos `.env` / claves en la carpeta | 0 | DEMOSTRADO |
| **Llegada al almacenamiento remoto** | **Sin evidencia** | **NO DEMOSTRADO** |
| Sincronización con la nube | Imposible sin cliente | NO DETERMINABLE |

**Dictamen: NO DEMOSTRADO.** La reserva de T19 sobre la sincronización externa **no queda resuelta**. Se requiere intervención del Director (reinstalar e iniciar sesión en OneDrive) y volver a ejecutar esta verificación.

---

## 2. Alcance ejecutado

Se ejecutaron C1.1 (inspección del cliente) y C1.2 (comparación de archivos). C1.3 (verificación desde OneDrive remoto) **no era aplicable**: la sincronización no está confirmada y no existe acceso remoto independiente.

| Fase | Estado |
|---|---|
| C1.1 Inspección de OneDrive | Completada — cliente desinstalado |
| C1.2 Verificación de archivos local↔carpeta | Completada — 16/16 idénticos |
| C1.3 Verificación desde OneDrive remoto | **No aplicable / NO DEMOSTRADO** |

No se inició ninguna sincronización forzada. No se modificó configuración. No se movió ni eliminó ningún archivo. No se tocaron respaldos, claves, Docker ni la tabla principal.

---

## 3. Estado del cliente OneDrive (C1.1)

### 3.1 Procesos

| Proceso | Resultado |
|---|---|
| `OneDrive.exe` | No en ejecución |
| `FileCoAuth.exe` | No en ejecución |
| `FileSyncHelper.exe` | No en ejecución |

### 3.2 Instalación

| Comprobación | Resultado |
|---|---|
| `%LOCALAPPDATA%\Microsoft\OneDrive\OneDrive.exe` | No existe |
| `C:\Program Files\Microsoft OneDrive\OneDrive.exe` | No existe |
| `C:\Program Files (x86)\Microsoft OneDrive\OneDrive.exe` | No existe |
| Paquete en winget | No encontrado |
| Servicio `*OneDrive*` | No existe |
| `Get-AppxPackage` | No disponible en esta plataforma; no concluyente, sustituido por las comprobaciones anteriores |

### 3.3 Registro de Windows

| Valor | Resultado | Interpretación |
|---|---|---|
| `UserInitiatedUninstall` | **1** | El usuario desinstaló OneDrive |
| `ClientNotSignedInBalloonState` | 2 | Estado de no sesión |
| `InstallerType` | Standard | Instalación estándar previa |
| `CurrentVersion` / `Version` | Vacíos | Sin cliente instalado |

### 3.4 Proveedores de sincronización

```text
HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer\SyncRootManager
  → 0 entradas
```

Windows no tiene registrado **ningún** proveedor de sincronización. No hay motor capaz de subir archivos a la nube.

### 3.5 Naturaleza de la carpeta destino

| Comprobación | Resultado |
|---|---|
| Ruta | `C:\Users\Alex\OneDrive` |
| Atributos | `ReadOnly, Directory` |
| Punto de reanálisis | **No** |
| Archivo de respaldo: atributo | `Archive` |
| Archivo de respaldo: marcador en la nube | **No** |

Un archivo sincronizado por OneDrive tendría atributos de marcador (`Offline`, `RecallOnDataAccess`) o un punto de reanálisis. El archivo tiene atributo `Archive` simple: es un archivo local normal.

### 3.6 Acceso web

Se abrió `https://onedrive.live.com/` en el navegador. El sitio redirigió a la página de marketing de Microsoft OneDrive con el botón «Iniciar sesión», **sin sesión activa**. No fue posible listar archivos remotos ni verificar su existencia en la nube.

### 3.7 Conclusión de C1.1

**OneDrive no está operativo.** No es un problema de sincronización pendiente ni de error de subida: el cliente no está instalado y no existe proveedor de sincronización. La carpeta «OneDrive» es un directorio local creado manualmente por T19.

---

## 4. Verificación de archivos (C1.2)

### 4.1 Conjunto esperado

| Grupo | Archivos esperados |
|---|---:|
| Lógico `2026-12-04T04-01-23Z` | 6 |
| Lógico `2026-12-05T00-54-42Z` | 6 |
| Físico `2026-12-05T00-53-25Z` | 2 |
| Físico `2026-12-05T00-57-05Z` | 2 |
| **Total** | **16** |

### 4.2 Comparación local (`G:`) ↔ carpeta OneDrive

| Grupo | Archivo | Bytes | SHA-256 | ¿Igual? |
|---|---|---:|---|---|
| `2026-12-04T04-01-23Z` | `backup.tar.age` | 372.939 | `c305898d…4fdc29` | Sí |
| | `code-manifest.json` | 18.799 | `3195bc33…75d883` | Sí |
| | `code-snapshot.zip` | 331.619 | `98f158b9…5414c4` | Sí |
| | `encryption.json` | 600 | `db482498…a548e9` | Sí |
| | `manifest.json` | 1.976 | `921e5750…1f446` | Sí |
| | `SHA256SUMS.txt` | 245 | `5b036290…bf181` | Sí |
| `2026-12-05T00-54-42Z` | `backup.tar.age` | 377.547 | `87feda21…47d7` | Sí |
| | `code-manifest.json` | 19.324 | `0ea2a82f…a40a` | Sí |
| | `code-snapshot.zip` | 335.488 | `f49404b6…cd9b1f` | Sí |
| | `encryption.json` | 600 | `1a23a26c…ae026b` | Sí |
| | `manifest.json` | 1.976 | `78f07800…99c9de` | Sí |
| | `SHA256SUMS.txt` | 245 | `30ff65ef…48d6c6` | Sí |
| `2026-12-05T00-53-25Z` | `physical-manifest.json` | 876 | `a5bfdd9c…618f09` | Sí |
| | `volume-data.tar.gz.age` | 16.483 | `21932ead…bdfd04` | Sí |
| `2026-12-05T00-57-05Z` | `physical-manifest.json` | 876 | `78782427…3072de` | Sí |
| | `volume-data.tar.gz.age` | 20.711 | `6651a7df…bd51f` | Sí |

**Resultado: 16/16 archivos coinciden en nombre, tamaño y SHA-256. 0 discrepancias.**

### 4.3 Totales

| Grupo | Archivos | Bytes |
|---|---:|---:|
| Lógico #1 | 6 | 726.178 |
| Lógico #2 | 6 | 735.180 |
| Físico #1 | 2 | 17.359 |
| Físico #2 | 2 | 21.587 |
| **Total** | **16** | **1.500.304** |

### 4.4 Archivos prohibidos

| Búsqueda | Resultado |
|---|---|
| `.env` | 0 |
| `*.key` | 0 |
| `items.ndjson` | 0 |
| `table-metadata.json` | 0 |
| `backup.tar` sin cifrar | 0 |
| `volume-data.tar.gz` sin cifrar | 0 |

La carpeta contiene **solo** artefactos cifrados, manifiestos y metadatos. No hay secretos ni texto plano del catálogo.

---

## 5. Verificación independiente de la copia preparada (C1.3 parcial)

Aunque no hay acceso remoto, se verificó la copia tal como está en la carpeta, tratándola como origen independiente de `G:`.

### 5.1 Lógicos

| Copia | `encryptedSha256` | `decryptedTarSha256` | `decryptedCanonical` | Registros | Resultado |
|---|---|---|---|---:|---|
| `2026-12-04T04-01-23Z` | PASS | PASS | PASS | 24 | PASS |
| `2026-12-05T00-54-42Z` | PASS | PASS | PASS | 24 | PASS |

Hash canónico verificado tras descifrar: `9892d2d3adcb8631d4be11473ac38a152e05a5a3c1168ce27b5d0527c27f4a8f`.

### 5.2 Físicos

Se descifró cada `volume-data.tar.gz.age`, se extrajo el archivo interno y se comparó su SHA-256 con el manifiesto.

| Copia | Cifrado coincide | Bytes internos | SHA-256 interno | Manifiesto | Resultado |
|---|---|---|---|---|---|
| `2026-12-05T00-53-25Z` | Sí | 113.664 / 113.664 | `68f1cd65…080946` | `68f1cd65…080946` | PASS |
| `2026-12-05T00-57-05Z` | Sí | 147.456 / 147.456 | `20c60060…f0104c` | `20c60060…f0104c` | PASS |

### 5.3 Alcance de esta verificación

Esta prueba demuestra que **los archivos preparados para la nube son íntegros y descifrables**. **No** demuestra que existan en el almacenamiento remoto de OneDrive, porque no hay cliente ni acceso remoto. Conforme al punto 2 de la orden: si no se puede demostrar acceso remoto independiente, la verificación se declara **NO DEMOSTRADA**.

---

## 6. Evidencia de sincronización

| Evidencia buscada | Resultado |
|---|---|
| Proceso de sincronización activo | No |
| Proveedor `SyncRootManager` | 0 |
| Registro de cuenta OneDrive | No |
| Logs de OneDrive | No existen |
| Marcadores de archivo en la nube | No |
| Sesión web de OneDrive | No |
| Confirmación de subida | **Ninguna** |

**No existe evidencia de que ningún archivo haya llegado a la nube.** La afirmación «copia externa con sincronización no verificada» de T19 se confirma y se eleva a «sincronización inexistente por cliente desinstalado».

---

## 7. Incidencias

| ID | Incidencia | Impacto | Clasificación |
|---|---|---|---|
| C1-I01 | OneDrive desinstalado por el usuario (`UserInitiatedUninstall=1`) | No hay sincronización posible | DEMOSTRADO |
| C1-I02 | Sin binario, servicio ni cuenta registrada | La carpeta es local | DEMOSTRADO |
| C1-I03 | `SyncRootManager` sin entradas | Ningún motor de sincronización | DEMOSTRADO |
| C1-I04 | Archivos con atributo `Archive`, sin punto de reanálisis | No son marcadores en la nube | DEMOSTRADO |
| C1-I05 | `Get-AppxPackage` no disponible en la plataforma | Comprobación sustituida por registro y binarios | REPORTADO |
| C1-I06 | Sitio web sin sesión | No se pudo listar el contenido remoto | DEMOSTRADO |

Ninguna incidencia fue causada por T19-C1. Todas son condiciones previas del entorno.

---

## 8. Intervención necesaria del Director

Para cerrar la reserva se requiere, en este orden:

1. **Reinstalar OneDrive** (winget o instalador oficial de Microsoft).
2. **Iniciar sesión** con la cuenta de Microsoft destinada a los respaldos.
3. **Confirmar** que `C:\Users\Alex\OneDrive` es la carpeta raíz de sincronización.
4. **Esperar** a que la carpeta `TechStoreAI-Backups\v2` aparezca como «Sincronizado».
5. **Volver a ejecutar T19-C1** para comparar contra el contenido remoto real.

No se ejecutó ninguno de estos pasos: la orden prohíbe modificar la configuración de OneDrive e iniciar sincronizaciones forzadas sin autorización adicional.

---

## 9. Exclusiones y protecciones

| Elemento | Estado | Clasificación |
|---|---|---|
| `backend/.env` | Sin cambios, hash `c271bef5…e8126` | DEMOSTRADO |
| Código fuente | Sin cambios | DEMOSTRADO |
| `docs/ARCHITECTURE.md` | Hash intacto | DEMOSTRADO |
| `docs/GUIA_ESTUDIANTES.md` | Hash intacto | DEMOSTRADO |
| `Dockerfile` | Hash intacto | DEMOSTRADO |
| Certificado `.crt` | Hash intacto | DEMOSTRADO |
| T14 / T16 / T17 | 1 generación cada uno, `items.ndjson` con hash `9892d2…4a8f` | DEMOSTRADO |
| Respaldos originales T19 | Sin modificar | DEMOSTRADO |
| Clave privada | Sin leer, sin copiar, sin mover | DEMOSTRADO |
| Volumen `techstore-t16-dynamodb-data` | Conservado | DEMOSTRADO |
| Tabla `TechStoreProducts` | 24/24, hash intacto | DEMOSTRADO |
| `docker stop` / `rm` / `prune` / `down -v` | No ejecutados | DEMOSTRADO |
| Eliminación de respaldos | No ejecutada | DEMOSTRADO |
| Rotación de claves | No ejecutada | DEMOSTRADO |
| Cifrado o sobrescritura de originales | No ejecutado | DEMOSTRADO |
| Commits / push / remotos Git | No realizados | DEMOSTRADO |
| Secretos mostrados o copiados | Ninguno | DEMOSTRADO |

---

## 10. Estado Git

```text
git status --porcelain -uall  →  77 archivos = 16 modificados + 61 nuevos
git status --short            →  55 entradas colapsadas
git log --oneline             →  12665a2 (único commit, sin cambios)
```

Tras crear este informe se espera: 78 archivos = 16 modificados + 62 nuevos; 56 entradas colapsadas.

- Sin commits, sin push, sin remotos.
- `backend/.env` sigue ignorado y con hash `c271bef5…e8126`.

---

## 11. Estado de contenedores y volumen

| Elemento | Valor | Clasificación |
|---|---|---|
| `techstore-t16-dynamodb` | Up, `127.0.0.1:9397` | DEMOSTRADO |
| ID del contenedor | `8519f144…f2f6e` (sin cambios) | DEMOSTRADO |
| `RestartCount` | 0 | DEMOSTRADO |
| Volumen | `techstore-t16-dynamodb-data`, creado `2026-12-04T02:59:09Z` | DEMOSTRADO |
| Tabla principal | `TechStoreProducts`, `ACTIVE` | DEMOSTRADO |
| GSI | `category-price-index`, `ACTIVE` | DEMOSTRADO |
| Catálogo | 24 registros, hash `9892d2…4a8f` | DEMOSTRADO |
| `objective_benz` | No existe (hallazgo previo de T19, no tocado) | DEMOSTRADO |

No se detuvo, reinició ni recreó ningún contenedor durante T19-C1.

---

## 12. Criterios de aceptación

| # | Criterio | Resultado | Clasificación |
|---:|---|---|---|
| 1 | OneDrive operativo | **No** — desinstalado | **NO DEMOSTRADO** |
| 2 | Respaldos presentes en almacenamiento remoto | Sin evidencia | **NO DEMOSTRADO** |
| 3 | Cantidad de archivos coincide | 16/16 en carpeta local | DEMOSTRADO (local) |
| 4 | Tamaños coinciden | 16/16 | DEMOSTRADO (local) |
| 5 | SHA-256 coinciden | 16/16 | DEMOSTRADO (local) |
| 6 | Verificación independiente desde descarga remota | No realizada | **NO DEMOSTRADO** |
| 7 | Sin `.env`, claves ni secretos en OneDrive | 0 detecciones | DEMOSTRADO |
| 8 | Respaldos originales intactos | Sin cambios | DEMOSTRADO |

**Criterios 1, 2 y 6 no se cumplen.** El resultado global no puede ser APTO.

---

## 13. Dictamen final

### DICTAMEN: **NO DEMOSTRADO**

La sincronización externa de los respaldos **no existe**. No es una sincronización pendiente ni fallida: **OneDrive fue desinstalado del equipo**, no hay proveedor de sincronización y la carpeta utilizada es un directorio local ordinario. Los 16 archivos copiados por T19 son íntegros y coinciden exactamente con los originales de `G:`, pero permanecen en el disco local.

### 13.1 Lo demostrado

- El cliente OneDrive está desinstalado (`UserInitiatedUninstall=1`).
- No hay binario, servicio, cuenta ni proveedor de sincronización.
- La carpeta destino no es un punto de sincronización.
- La copia preparada es íntegra: 16/16 hashes, lógicos y físicos descifrables.
- No hay secretos ni archivos sin cifrar en la carpeta.
- Los respaldos originales, históricos, tabla y volumen están intactos.

### 13.2 Lo no demostrado

- Que los archivos existan en el almacenamiento remoto de OneDrive.
- Que la nube conserve la integridad de los archivos.
- Cualquier acceso remoto independiente.

### 13.3 Consecuencia

La reserva de T19 sobre la copia externa **sigue abierta**. El sistema de respaldos local y cifrado está operativo, pero **no dispone de una segunda copia fuera del equipo**. Mientras OneDrive no esté instalado y sincronizando, la protección ante pérdida total del equipo es insuficiente.

---

## Control de cierre

- Informe: `docs/T19_C1_INFORME_VERIFICACION_ONEDRIVE.md`.
- Cliente OneDrive: desinstalado, sin sincronización.
- Carpeta: directorio local, 16 archivos, 1.500.304 B.
- Hashes: 16/16 coincidentes; copia íntegra y descifrable.
- Evidencia remota: ninguna.
- Protegidos: hashes intactos.
- Git: 77 archivos antes del informe, sin commits.
- Contenedor T16: operativo, mismo ID. Volumen y tabla intactos.
- Sin secretos expuestos.
- Sin T20, sin acciones correctivas, sin cambios de configuración.

**ESTADO: T19-C1 COMPLETADO — DICTAMEN NO DEMOSTRADO — STOP ABSOLUTO.**

Se requiere autorización del Director para reinstalar OneDrive y repetir la verificación.
