# INFORME T18 — AUDITORÍA Y DISEÑO DE RESPALDOS

**Código:** INF-T18-2026-12-04
**Fecha:** 4 de diciembre de 2026
**Director:** Alex Salvatierra
**Consultor:** ChatGPT
**Ejecutor:** Deep / OpenCode
**Naturaleza:** Auditoría de solo lectura y diseño técnico
**Estado:** Diseño listo para aprobación; **no se implementó nada**

---

## 1. Resumen ejecutivo

TechStore AI opera actualmente contra DynamoDB Local 3.3.2 con persistencia real en el volumen `techstore-t16-dynamodb-data`. El catálogo está íntegro: 24 productos, hash canónico `9892d2d3…27f4a8f`, índice `category-price-index` activo.

Existen tres respaldos lógicos (T14, T16 y T17) con el mismo contenido, correctamente verificados por SHA-256. Están almacenados en `G:`, un disco externo USB Toshiba de 931,51 GB, distinto del SSD interno que aloja el sistema y Docker. Esa separación física es valiosa, pero **no constituye una estrategia 3-2-1 completa**: falta una copia fuera del sitio, no hay cifrado, no hay automatización, no hay retención formal, no hay respaldo físico del volumen y la restauración del respaldo T17 aún no se ha probado.

El diseño propuesto establece tres capas —lógica diaria, física semanal y copia externa cifrada—, con verificación automática, retención generacional, objetivos RPO/RTO y un plan de prueba de recuperación para T20.

**Dictamen T18: AUDITORÍA COMPLETA — DISEÑO LISTO PARA APROBACIÓN CON DECISIONES PENDIENTES.**

---

## 2. Alcance, método y límites

### 2.1 Alcance

| Incluido | Excluido |
|---|---|
| Inventario de repositorio, configuración, contenedores, volúmenes y respaldos | Implementación de scripts o tareas programadas |
| Verificación de integridad de los respaldos existentes | Modificación de `.env`, código o contenedores |
| Análisis de brechas y riesgos | Instalación de herramientas |
| Diseño de la solución de respaldos y recuperación | Restauración real (corresponde a T20) |
| Plan de implementación T19 y criterios de aceptación | Migración, despliegue o commits |

### 2.2 Método

Se ejecutaron únicamente operaciones de lectura: `git status`, inspección de archivos, `docker inspect`, `docker ps`, `docker volume inspect`, `docker exec stat`, lectura de manifiestos, cálculo de SHA-256, consultas `DescribeTable`/`GetItem`/`Scan` y consultas de hardware del sistema.

No se creó, modificó ni eliminó ningún archivo del repositorio, contenedor, volumen, tabla, tarea programada o configuración durante la auditoría. El presente informe es el único artefacto nuevo.

### 2.3 Límites

| Límite | Efecto | Clasificación |
|---|---|---|
| La sesión no tiene privilegios de administrador | No se pudo consultar BitLocker ni crear tareas desatendidas | DEMOSTRADO |
| No hay acceso a la consola de Docker Desktop/WSL para ubicar el `.vhdx` | La ruta física exacta del almacenamiento Docker no se determinó | NO DETERMINABLE |
| OneDrive no está en ejecución y su carpeta está vacía | No se puede usar como destino externo actual | DEMOSTRADO |
| No hay una segunda unidad externa conectada | El destino fuera del sitio queda pendiente de decisión | DEMOSTRADO |
| El respaldo T17 no se ha restaurado todavía | Su recuperabilidad real se probará en T20 | NO DETERMINABLE |

---

## 3. Inventario del entorno

### 3.1 Repositorio y control de versiones

| Elemento | Valor | Clasificación |
|---|---|---|
| Ruta | `G:\misproyectos\techstore-ai` | DEMOSTRADO |
| Rama | `main` | DEMOSTRADO |
| Commit único | `12665a2` | DEMOSTRADO |
| Remotos Git | **Ninguno** | DEMOSTRADO |
| Stash | Ninguno | DEMOSTRADO |
| Archivos con cambios | 59 = 16 modificados + 43 nuevos | DEMOSTRADO |
| Entradas colapsadas | 51 | DEMOSTRADO |
| Tamaño del árbol sin `node_modules`, `dist`, `.git` | 96 archivos, 963.566 B (0,92 MB) | DEMOSTRADO |
| Archivos nuevos de código | 26 en `backend/src`, `backend/tests`, `frontend/src` | DEMOSTRADO |
| Archivos nuevos documentales | 12 informes T06–T17 | DEMOSTRADO |

**Hallazgo relevante:** el trabajo real del proyecto (59 archivos, incluidos 26 de código) **no está respaldado en ningún remoto Git**. Un fallo del disco C: o del repositorio local perdería el trabajo no confirmado. El árbol es pequeño (0,92 MB), por lo que incluirlo en el respaldo es viable y barato.

### 3.2 Versiones

| Componente | Versión | Clasificación |
|---|---|---|
| Node.js | 24.21.0 | DEMOSTRADO |
| npm | 11.19.0 | DEMOSTRADO |
| Docker Engine | 29.9.3 | DEMOSTRADO |
| Docker Compose | 5.7.1 | DEMOSTRADO |
| Angular | 20.3.x | DEMOSTRADO |
| Express | 5.3.x | DEMOSTRADO |
| AWS SDK JS v3 | 3.1184.x | DEMOSTRADO |
| TypeScript | 7.0.2 | DEMOSTRADO |
| Vitest | 5.1.2 | DEMOSTRADO |
| PowerShell | 7.7.0 | DEMOSTRADO |
| Windows | 10 Pro | DEMOSTRADO |

### 3.3 Contenedores

| Contenedor | Imagen | Estado | Puerto | Clasificación |
|---|---|---|---|---|
| `techstore-t16-dynamodb` | `amazon/dynamodb-local:3.3.2` | Up | `127.0.0.1:9397 -> 8000` | DEMOSTRADO |
| `objective_benz` | `aws-emulator:latest` | Up | `127.0.0.1:9297 -> 9297` | DEMOSTRADO |
| `leaflet-t12-restore` | `mariadb:10.4.32` | Exited (0) | — | DEMOSTRADO |
| `rea-funcional` | `node:24-slim` | Exited (137) | — | DEMOSTRADO |
| `rea-smoke-test` | `node:24-slim` | Exited (137) | — | DEMOSTRADO |
| `rea-isolation-test` | `node:24-slim` | Exited (137) | — | DEMOSTRADO |

Los contenedores `leaflet-*` y `rea-*` son ajenos a TechStore AI y no forman parte del alcance.

### 3.4 Volúmenes

| Volumen | Driver | Uso | Clasificación |
|---|---|---|---|
| `techstore-t16-dynamodb-data` | local | Datos de DynamoDB Local | DEMOSTRADO |
| `leaflet_t12_data` | local | Ajeno a TechStore AI | DEMOSTRADO |
| `shadowbroker_backend_data` | local | Ajeno a TechStore AI | DEMOSTRADO |

### 3.5 Almacenamiento físico

| Disco | Modelo | Tipo | Tamaño | Salud | Volúmenes | Clasificación |
|---|---|---|---:|---|---|---|
| 0 | XSTAR SSD 256GB | SSD SATA | 238,47 GB | Healthy | C:, D: | DEMOSTRADO |
| 1 | TOSHIBA EXTERNAL_USB | USB | 931,51 GB | Healthy | G: | DEMOSTRADO |

| Volumen | Libre | Total | Tipo | Clasificación |
|---|---:|---:|---|---|
| C: | 14,06 GB | 119,45 GB | Fijo (SSD interno) | DEMOSTRADO |
| D: | 27,49 GB | 118,39 GB | Fijo (SSD interno) | DEMOSTRADO |
| G: | 671,57 GB | 931,51 GB | Externo USB | DEMOSTRADO |
| E: | 0 GB | 0 GB | CD-ROM | DEMOSTRADO |

**Hallazgo positivo:** los respaldos actuales en `G:` están en un dispositivo físico distinto del disco que aloja el sistema, Docker y el repositorio. Eso protege frente al fallo del SSD interno.

**Hallazgo negativo:** `G:` es una única unidad USB, permanentemente conectada y sin copia fuera del sitio. No protege frente a robo, incendio, ransomware o fallo de la propia unidad.

### 3.6 Herramientas disponibles

| Herramienta | Estado | Uso potencial | Clasificación |
|---|---|---|---|
| PowerShell 7.7 | Disponible | Automatización | DEMOSTRADO |
| `robocopy` | Disponible | Copia y espejo | DEMOSTRADO |
| `tar` (Windows) | Disponible | Archivado físico | DEMOSTRADO |
| `certutil` | Disponible | SHA-256 | DEMOSTRADO |
| `Compress-Archive` | Disponible | ZIP sin cifrado | DEMOSTRADO |
| `winget` | Disponible | Instalación de herramientas | DEMOSTRADO |
| AWS CLI v2 | Instalado, **sin perfiles** | S3-compatible futuro | DEMOSTRADO |
| `age` / `age-keygen` | **No disponible** | Cifrado moderno | DEMOSTRADO |
| `7z` | **No disponible** | AES-256 | DEMOSTRADO |
| `gpg` / `openssl` | **No disponible** | Cifrado | DEMOSTRADO |
| `restic` / `borg` / `rclone` | **No disponible** | Respaldos avanzados | DEMOSTRADO |
| `sqlite3` | **No disponible** | Copia consistente de SQLite | DEMOSTRADO |
| BitLocker | **No determinable** | Cifrado de volumen | NO DETERMINABLE |
| OneDrive | Instalado, **no ejecutándose**; carpeta vacía | Destino externo | DEMOSTRADO |
| Tareas programadas de TechStore | **Ninguna** | Automatización | DEMOSTRADO |

No hay scripts de respaldo en el repositorio ni tareas programadas propias del proyecto.

---

## 4. Estado del catálogo y de los motores

### 4.1 DynamoDB Local (entorno activo)

| Elemento | Valor | Clasificación |
|---|---|---|
| Endpoint | `http://127.0.0.1:9397` | DEMOSTRADO |
| Tabla | `TechStoreProducts` | DEMOSTRADO |
| Registros | 24 | DEMOSTRADO |
| IDs únicos | 24 | DEMOSTRADO |
| Hash canónico | `9892d2d3adcb8631d4be11473ac38a152e05a5a3c1168ce27b5d0527c27f4a8f` | DEMOSTRADO |
| Categorías | laptop 8, monitor 6, peripheral 6, component 4 | DEMOSTRADO |
| Agotados | `lap-008`, `per-006` | DEMOSTRADO |
| Stock total | 301 | DEMOSTRADO |
| Precio mínimo / máximo | 29 / 1299 USD | DEMOSTRADO |
| GSI | `category-price-index` (`ACTIVE`) | DEMOSTRADO |
| `ItemCount` | 24 | DEMOSTRADO |
| `TableSizeBytes` | 9.449 | DEMOSTRADO |
| Tablas adicionales | `TechStoreProductsT16`, `TechStoreProductsT16Restore` | DEMOSTRADO |

### 4.2 Volumen y archivo de datos

| Elemento | Valor | Clasificación |
|---|---|---|
| Volumen | `techstore-t16-dynamodb-data` | DEMOSTRADO |
| Mountpoint | `/var/lib/docker/volumes/techstore-t16-dynamodb-data/_data` | DEMOSTRADO |
| Archivo | `shared-local-instance.db` | DEMOSTRADO |
| Tamaño | 113.664 B | DEMOSTRADO |
| Propietario | `dynamodblocal:dynamodblocal` (uid/gid 1000) | DEMOSTRADO |
| Mtime | `2026-12-04 03:15:53 UTC` | DEMOSTRADO |
| `SharedDb` | `true` | DEMOSTRADO |
| `InMemory` | `false` | DEMOSTRADO |

### 4.3 Entorno anterior (AWS Emulator)

| Elemento | Valor | Clasificación |
|---|---|---|
| Contenedor | `objective_benz` | DEMOSTRADO |
| Endpoint | `https://127.0.0.1:9297` | DEMOSTRADO |
| Estado | Up | DEMOSTRADO |
| `StartedAt` | `2026-12-03T23:36:42.893754006Z` | DEMOSTRADO |
| `RestartCount` | 0 | DEMOSTRADO |
| Tabla | `TechStoreProducts`, `ACTIVE` | DEMOSTRADO |
| `lap-002` | TechBook Pro 14, 899 USD, stock 8 | DEMOSTRADO |

El entorno anterior sigue disponible como destino de reversión.

---

## 5. Inventario de respaldos existentes

### 5.1 Estructura

```text
G:\misproyectos\techstore-ai-backups\
  T14\2026-12-04T02-27-46Z\
    items.ndjson          11.786 B
    table-metadata.json    1.009 B
    manifest.json            605 B
    SHA256SUMS.txt           165 B
  T16\2026-12-04T03-03-00Z\
    items.ndjson          11.786 B
    table-metadata.json    1.012 B
    manifest.json            683 B
    SHA256SUMS.txt           165 B
  T17\2026-12-04T03-15-23Z\
    items.ndjson          11.786 B
    table-metadata.json    1.210 B
    manifest.json            914 B
    SHA256SUMS.txt           165 B
```

### 5.2 Contenido y hashes

| Respaldo | `items.ndjson` SHA-256 | `table-metadata.json` SHA-256 | Registros | Clasificación |
|---|---|---|---:|---|
| T14 | `9892d2d3…27f4a8f` | `5d5b1354…7b65a2` | 24 | DEMOSTRADO |
| T16 | `9892d2d3…27f4a8f` | `2aefdc7d…ace22b` | 24 | DEMOSTRADO |
| T17 | `9892d2d3…27f4a8f` | `c6f38bba…b1a18d` | 24 | DEMOSTRADO |

Los tres `items.ndjson` son idénticos. Los metadatos difieren porque describen tablas/endpoints distintos (T14 y T17: AWS Emulator; T16: DynamoDB Local; T17 añade estado y métricas).

### 5.3 Verificación realizada

| Comprobación | Resultado | Clasificación |
|---|---|---|
| Relectura de los tres `items.ndjson` | 24 registros en cada uno | DEMOSTRADO |
| SHA-256 recalculado | Coincide con `SHA256SUMS.txt` en los tres | DEMOSTRADO |
| Hash canónico | `9892d2…4a8f` en los tres | DEMOSTRADO |
| Manifiestos legibles | Sí | DEMOSTRADO |
| Metadatos legibles | Sí | DEMOSTRADO |
| Respaldos restaurados | T14 y T16 sí; **T17 no** | DEMOSTRADO / NO DETERMINABLE |
| Respaldos cifrados | No | DEMOSTRADO |
| Copia fuera del sitio | No | DEMOSTRADO |
| Automatización | No | DEMOSTRADO |
| Retención formal | No | DEMOSTRADO |

### 5.4 Limitaciones de los respaldos actuales

1. **Tres copias, un solo contenido.** No representan versiones históricas distintas; sirven como evidencia de distintas fases, no como rotación.
2. **Mismo destino.** Las tres viven en `G:`.
3. **Sin cifrado.** Cualquiera con acceso a `G:` puede leer el catálogo y los metadatos.
4. **Sin respaldo físico.** No existe una copia del archivo `shared-local-instance.db` ni del volumen completo.
5. **Sin automatización ni monitoreo.** Dependen de ejecución manual.
6. **Sin retención.** No hay política de borrado; tampoco se garantiza conservar la última copia verificada.
7. **T17 sin restauración probada.** La evidencia de recuperación de T17 es la importación original, no una restauración desde el archivo externo.
8. **El código no está incluido.** El respaldo cubre datos, no el árbol de trabajo ni la configuración.

---

## 6. Cobertura actual: qué está protegido y qué no

| Activo | ¿Respaldado? | Medio | Riesgo si se pierde | Clasificación |
|---|---|---|---|---|
| Catálogo (24 productos) | Sí, lógico | `G:` | Recuperable desde NDJSON | DEMOSTRADO |
| Esquema/GSI | Sí, metadatos | `G:` | Recuperable | DEMOSTRADO |
| Volumen completo / SQLite | No | — | Requiere reconstrucción | DEMOSTRADO |
| Código backend/frontend | No | Solo disco local | Pérdida del trabajo no confirmado | DEMOSTRADO |
| Documentos e informes | No | Solo disco local | Pérdida de evidencia | DEMOSTRADO |
| `.env` y secretos | No | Solo local | Recreación manual; no hay copia | DEMOSTRADO |
| Imágenes Docker | No | Registro/local | Re-descargables | DEMOSTRADO |
| Configuración de contenedores | Parcial (documentada) | Informes | Reconstruible | DEMOSTRADO |
| Copia fuera del sitio | No | — | Pérdida total ante incendio/robo | DEMOSTRADO |

---

## 7. Brechas identificadas

| ID | Brecha | Severidad | Evidencia | Clasificación |
|---|---|---|---|---|
| G-01 | No existe copia fuera del sitio (3-2-1 incompleto) | **Crítica** | Todos los respaldos en `G:` | DEMOSTRADO |
| G-02 | Respaldos sin cifrado | **Alta** | NDJSON y metadatos en claro | DEMOSTRADO |
| G-03 | Sin automatización ni programación | **Alta** | Sin scripts ni tareas TechStore | DEMOSTRADO |
| G-04 | Sin verificación automática periódica | **Alta** | Verificación manual en T14/T16/T17 | DEMOSTRADO |
| G-05 | T17 no restaurado desde copia externa | **Alta** | Solo se probó la importación inicial | NO DETERMINABLE |
| G-06 | Sin respaldo físico del volumen | **Media** | No hay tar del volumen | DEMOSTRADO |
| G-07 | Sin política de retención/rotación | **Media** | Tres carpetas sin ciclo de vida | DEMOSTRADO |
| G-08 | Sin monitoreo ni alertas de fallo | **Media** | Sin logs ni eventos | DEMOSTRADO |
| G-09 | Código y documentos sin respaldo ni remoto Git | **Alta** | 59 archivos, 0 remotos | DEMOSTRADO |
| G-10 | Un solo dispositivo externo, siempre conectado | **Media** | `G:` USB permanente | DEMOSTRADO |
| G-11 | Sin formato de manifiesto estandarizado | **Baja** | T14/T16/T17 difieren | DEMOSTRADO |
| G-12 | Sin procedimiento documentado de restauración único | **Media** | Procedimientos dispersos en informes | DEMOSTRADO |
| G-13 | Estado de cifrado del disco G: desconocido | **Media** | BitLocker no consultable sin admin | NO DETERMINABLE |
| G-14 | Sin prueba de recuperación ante corrupción parcial | **Media** | No realizada | NO DETERMINABLE |
| G-15 | Secretos de `.env` sin estrategia de recuperación | **Media** | No respaldados | DEMOSTRADO |

---

## 8. Riesgos consolidados

| ID | Riesgo | Probabilidad | Impacto | Nivel | Mitigación propuesta |
|---|---|---|---|---|---|
| R-01 | Fallo del SSD interno (C:) | Media | Pérdida de datos y código | **Crítico** | Respaldo lógico en G: + copia externa + código en remoto |
| R-02 | Robo/incendio del equipo y de `G:` | Baja | Pérdida total | **Crítico** | Copia fuera del sitio |
| R-03 | Ransomware cifra C: y G: | Media | Pérdida total | **Crítico** | Copia offline/immutable + cifrado + mínimo privilegio |
| R-04 | Borrado accidental del volumen o `volume prune` | Media | Pérdida del catálogo vivo | **Crítico** | Respaldo verificado + runbook + prohibición operativa |
| R-05 | Corrupción silenciosa del respaldo | Baja | Restauración inválida | **Alto** | Hash + validación de esquema + restauración periódica |
| R-06 | Pérdida del trabajo no confirmado | Media | Pérdida de 59 archivos | **Alto** | Remoto Git privado o snapshot del árbol |
| R-07 | Fuga de datos por respaldo sin cifrar | Baja | Exposición del catálogo | **Medio** | Cifrado AES-256/age |
| R-08 | Fallo de la unidad USB G: | Media | Pérdida de copias locales | **Alto** | Segunda copia y reemplazo periódico |
| R-09 | Restauración más lenta que el objetivo | Media | Parada prolongada | **Medio** | Medir RTO en T20 |
| R-10 | Deriva de configuración/secretos | Media | Imposibilidad de reconstruir | **Medio** | Documentar y respaldar configuración sin secretos |

---

## 9. Requisitos de diseño

### 9.1 Funcionales

| ID | Requisito | Valor propuesto |
|---|---|---|
| F-01 | Respaldo lógico del catálogo | Diario y antes de cambios |
| F-02 | Respaldo físico del volumen | Semanal |
| F-03 | Copia fuera del sitio | Diaria o semanal, cifrada |
| F-04 | Verificación de integridad | En cada ejecución |
| F-05 | Restauración automatizada | A tabla temporal aislada |
| F-06 | Retención generacional | 14 diarios + 8 semanales + 12 mensuales |
| F-07 | Catálogo/index de respaldos | `index.ndjson` |
| F-08 | Ejecución manual e idempotente | `-Trigger manual` |
| F-09 | Modo simulación | `-DryRun` |
| F-10 | Registro de auditoría | Log + Event Log + exit code |

### 9.2 No funcionales

| ID | Requisito | Valor propuesto |
|---|---|---|
| N-01 | RPO rutinario | ≤ 24 h |
| N-02 | RPO ante cambio | 0 (respaldo previo obligatorio) |
| N-03 | RTO lógico | ≤ 30 min |
| N-04 | RTO físico | ≤ 60 min |
| N-05 | Integridad | SHA-256 por archivo + hash canónico |
| N-06 | Confidencialidad | Cifrado en reposo para copias externas |
| N-07 | Disponibilidad | Sin afectar al servicio salvo ventana semanal breve |
| N-08 | Portabilidad | Restaurable en DynamoDB Local o AWS-compatible |
| N-09 | Trazabilidad | Backup ID, operador, host, trigger, resultado |
| N-10 | Seguridad | Sin secretos en repositorio ni en manifiestos |

### 9.3 Restricciones

- No usar AWS real.
- No eliminar `objective_benz` ni el volumen T16.
- No ejecutar `docker volume prune` ni `docker compose down -v`.
- No modificar documentos protegidos.
- No realizar commits en T18.
- No desplegar en producción.
- La copia externa no puede depender del mismo equipo.

---

## 10. Opciones tecnológicas evaluadas

### 10.1 Destino fuera del sitio

| Opción | Aislamiento | Coste | Complejidad | Automatización | Veredicto |
|---|---|---|---|---|---|
| Segunda unidad USB rotada | Alto | Bajo | Baja | Media (requiere conexión) | **Recomendada** |
| OneDrive | Medio | Bajo | Baja | Alta | No disponible hoy; requiere activación |
| S3-compatible (R2/B2/MinIO) | Alto | Bajo/medio | Media | Alta | Buena opción futura; requiere cuenta y credenciales |
| AWS S3 real | Alto | Medio | Media | Alta | **Prohibido** por la orden |

**Recomendación:** segunda unidad USB dedicada, rotada semanalmente y guardada fuera del domicilio. Como alternativa inmediata, OneDrive si el Director lo activa y acepta el riesgo de sincronización. S3-compatible queda como evolución.

### 10.2 Cifrado

| Opción | Fortaleza | Complejidad | Gestión de claves | Veredicto |
|---|---|---|---|---|
| `age` (X25519) | Alta | Baja | Clave pública en script; privada offline | **Recomendada** |
| 7-Zip AES-256 | Alta | Baja | Contraseña en gestor de credenciales | Alternativa válida |
| BitLocker To Go | Media/alta | Media | Sistema operativo; requiere admin | Complemento, no sustituye cifrado por archivo |
| AES custom en PowerShell | Baja (riesgo de implementación) | Alta | Manual | **No recomendada** |

**Recomendación:** `age` para cifrar cada archivo/archivo comprimido. La clave pública puede residir en el script; la privada se guarda offline (papel + medio extraíble) y nunca en el repositorio. Si se prefiere no instalar `age`, usar 7-Zip AES-256 con contraseña en el Gestor de Credenciales de Windows.

### 10.3 Formato lógico

| Opción | Ventajas | Desventajas | Veredicto |
|---|---|---|---|
| NDJSON canónico + metadatos + manifiesto | Portable, verificable, legible, independiente del motor | Requiere script de importación | **Recomendada** |
| Export nativo de DynamoDB | No disponible en DynamoDB Local | — | No aplica |
| Volcado SQLite | Rápido, completo | Depende del esquema interno; menos portable | Complemento físico |

---

## 11. Arquitectura propuesta

### 11.1 Capas

```text
┌─────────────────────────────────────────────────────────────┐
│ 1. ORIGEN                                                   │
│    DynamoDB Local 3.3.2 · TechStoreProducts · 24 ítems      │
└───────────────────────┬─────────────────────────────────────┘
                        │
        ┌───────────────┴────────────────┐
        │                                │
┌───────▼──────────────┐        ┌────────▼───────────────────┐
│ 2. RESPALDO LÓGICO   │        │ 3. RESPALDO FÍSICO         │
│ Diario + pre-cambio  │        │ Semanal                    │
│ NDJSON + metadata +  │        │ Stop breve + tar del       │
│ manifest + SHA-256   │        │ volumen + SHA-256          │
└───────┬──────────────┘        └────────┬───────────────────┘
        │                                │
        └───────────────┬────────────────┘
                        │
              ┌─────────▼──────────┐
              │ 4. CIFRADO         │
              │ age / AES-256      │
              └─────────┬──────────┘
                        │
        ┌───────────────┴────────────────┐
        │                                │
┌───────▼──────────────┐        ┌────────▼───────────────────┐
│ 5. COPIA LOCAL       │        │ 6. COPIA FUERA DEL SITIO   │
│ G: (USB externo)     │        │ USB rotada / nube / S3     │
└───────┬──────────────┘        └────────┬───────────────────┘
        │                                │
        └───────────────┬────────────────┘
                        │
              ┌─────────▼──────────┐
              │ 7. VERIFICACIÓN    │
              │ Hash + esquema +   │
              │ restauración       │
              └────────────────────┘
```

### 11.2 Flujo diario (lógico)

1. Adquirir bloqueo (`backup.lock`); si existe, abortar con código 2.
2. Leer `DescribeTable` y hacer `Scan` paginado de la tabla.
3. Validar 24/24, IDs únicos, esquema, `searchText`, categorías, stock y GSI.
4. Escribir `items.ndjson` canónico y `table-metadata.json`.
5. Calcular SHA-256 de cada archivo y el hash canónico.
6. Escribir `manifest.json` con estado `verified`.
7. Escribir `SHA256SUMS.txt`.
8. Cifrar el conjunto (`.age` o `.7z`).
9. Copiar a `G:` y, si está configurado, al destino externo.
10. Releer la copia, descifrarla y verificar hashes.
11. Actualizar `index.ndjson`, log y Event Log.
12. Liberar bloqueo y devolver código 0/1.

### 11.3 Flujo semanal (físico)

1. Verificar que no hay operaciones en curso.
2. Detener `techstore-t16-dynamodb` (ventana estimada < 15 s).
3. Crear `volume-YYYYWW.tar.gz` desde el volumen con un contenedor auxiliar de solo lectura.
4. Reiniciar el contenedor y esperar a que `DescribeTable` responda `ACTIVE`.
5. Verificar que la tabla sigue con 24 ítems y el mismo hash.
6. Cifrar y copiar el archivo físico.
7. Registrar en el índice y el log.

La parada es necesaria para obtener una copia consistente del archivo SQLite. No se debe copiar el volumen en caliente sin aceptar riesgo de inconsistencia.

### 11.4 Flujo de copia externa

1. Verificar que el destino está montado y tiene espacio.
2. Copiar el archivo cifrado con nombre único.
3. Verificar SHA-256 del archivo copiado.
4. Registrar el destino y la fecha.
5. Si el destino no está disponible, marcar `offsite_pending` y alertar; no borrar la copia local.

### 11.5 Estructura propuesta

```text
G:\misproyectos\techstore-ai-backups\v2\
  logical\
    2026\12\04\2026-12-04T03-15-23Z\
      items.ndjson
      table-metadata.json
      manifest.json
      SHA256SUMS.txt
      backup.tar.age
  physical\
    2026\W49\volume-2026W49.tar.gz.age
  catalog\
    index.ndjson
  logs\
    2026-12-04.log
  README.md
```

Las carpetas T14, T16 y T17 se conservan intactas y no se migran ni se borran.

---

## 12. Artefactos y manifiesto v2

### 12.1 Archivos por respaldo lógico

| Archivo | Obligatorio | Descripción |
|---|---|---|
| `items.ndjson` | Sí | 24 productos canónicos, ordenados por `id` |
| `table-metadata.json` | Sí | Esquema, clave, GSI, proyección, facturación |
| `manifest.json` | Sí | Identidad, métricas, hashes, verificación |
| `SHA256SUMS.txt` | Sí | Hash de cada archivo |
| `backup.tar.age` | Sí para externo | Conjunto cifrado |
| `index.ndjson` | Global | Catálogo de todos los respaldos |

### 12.2 Esquema de `manifest.json` v2

```json
{
  "schemaVersion": 2,
  "backupId": "tsai-local-2026-12-04T03-15-23Z",
  "createdAt": "2026-12-04T03:15:25.512Z",
  "type": "logical",
  "trigger": "scheduled",
  "source": {
    "engine": "DynamoDB Local 3.3.2",
    "endpoint": "http://127.0.0.1:9397",
    "region": "us-east-1",
    "table": "TechStoreProducts"
  },
  "table": {
    "keySchema": [{ "AttributeName": "id", "KeyType": "HASH" }],
    "gsi": ["category-price-index"],
    "billingMode": "PAY_PER_REQUEST"
  },
  "counts": {
    "records": 24,
    "uniqueIds": 24,
    "categories": { "laptop": 8, "monitor": 6, "peripheral": 6, "component": 4 },
    "outOfStock": ["lap-008", "per-006"],
    "totalStock": 301
  },
  "hashes": {
    "canonicalSha256": "9892d2d3…27f4a8f",
    "itemsSha256": "9892d2d3…27f4a8f",
    "metadataSha256": "…"
  },
  "validation": {
    "schemaValid": 24,
    "schemaInvalid": 0,
    "searchTextMismatches": 0,
    "status": "verified"
  },
  "files": [
    { "name": "items.ndjson", "bytes": 11786, "sha256": "…" },
    { "name": "table-metadata.json", "bytes": 1210, "sha256": "…" }
  ],
  "encryption": {
    "algorithm": "age-x25519",
    "recipient": "age1…",
    "encrypted": true
  },
  "retention": { "class": "daily", "expiresAt": "2027-01-03T00:00:00Z" },
  "operator": "Alex Salvatierra",
  "host": "DESKTOP-…",
  "tool": { "name": "backup-techstore", "version": "1.0.0" },
  "notes": ""
}
```

No se incluyen secretos, rutas de credenciales ni contenido de `.env`.

---

## 13. Automatización y programación

### 13.1 Componentes

| Componente | Responsabilidad |
|---|---|
| `scripts/backup/backup-techstore.ps1` | Orquesta respaldo lógico/físico, cifrado y copia |
| `scripts/backup/verify-backup.ps1` | Verifica hashes, esquema y manifiesto |
| `scripts/backup/restore-techstore.ps1` | Restaura a tabla aislada |
| `scripts/backup/lib/` | Funciones comunes (hash, cifrado, log, bloqueo) |
| `scripts/backup/config.example.json` | Configuración sin secretos |
| `scripts/backup/README.md` | Runbook |

Los scripts se implementarán en T19, no en T18.

### 13.2 Programación propuesta

| Tarea | Frecuencia | Hora | Modo |
|---|---|---|---|
| Respaldo lógico | Diario | 02:00 | Automático |
| Verificación de integridad | Diario tras el respaldo | 02:10 | Automático |
| Respaldo físico | Semanal (domingo) | 03:00 | Automático con parada breve |
| Copia externa | Diaria/semanal según medio | 02:30 | Automático si el destino está montado |
| Restauración de prueba | Semanal | 04:00 | Automático a tabla temporal |
| Simulacro completo | Mensual | Primer domingo | Manual documentado |
| Respaldo pre-cambio | Antes de migraciones | Manual | Obligatorio |

### 13.3 Consideración de privilegios

La sesión actual no es administrador. Una tarea programada de usuario puede ejecutarse cuando el usuario ha iniciado sesión. Para ejecución desatendida con la sesión cerrada se requiere:

- crear la tarea con credenciales (`schtasks /RU`), o
- ejecutarla como SYSTEM con privilegios de administrador.

T19 debe decidir si se acepta la limitación de “solo con sesión iniciada” o se solicita elevación. No se asumirá elevación sin autorización.

### 13.4 Códigos de salida

| Código | Significado |
|---:|---|
| 0 | Respaldo y verificación correctos |
| 1 | Error recuperable (destino ausente, copia externa pendiente) |
| 2 | Error crítico (tabla inaccesible, hash inválido, bloqueo activo) |
| 3 | Configuración inválida |

---

## 14. Retención y ciclo de vida

### 14.1 Política propuesta

| Clase | Cantidad | Criterio | Borrado |
|---|---:|---|---|
| Diario | 14 | Últimos 14 días | Solo tras verificar el más reciente |
| Semanal | 8 | Últimas 8 semanas | Solo tras verificar |
| Mensual | 12 | Últimos 12 meses | Solo tras verificar |
| Pre-cambio | Hasta siguiente verificación | Manual | Nunca antes de un respaldo válido |
| Físico | 8 | Últimas 8 semanas | Solo tras verificar |

### 14.2 Reglas de seguridad

1. Nunca borrar la última copia verificada.
2. Nunca borrar la copia previa a un cambio hasta que el cambio esté validado.
3. El borrado debe ser explícito y registrado; no usar `Remove-Item -Recurse` sin lista calculada.
4. Las carpetas T14, T16 y T17 son inmutables y quedan fuera de la política.
5. La copia externa se conserva al menos tanto como la local.

### 14.3 Capacidad

El respaldo lógico actual pesa 11.786 B; con metadatos y manifiesto, menos de 20 KB. Incluso con cifrado y 34 generaciones, el consumo es inferior a 1 MB. El respaldo físico del volumen (113.664 B comprimido) es igualmente pequeño. **La capacidad no es una restricción.**

---

## 15. Seguridad y gestión de claves

| Control | Diseño |
|---|---|
| Cifrado en tránsito | Copia local por USB; si se usa nube, TLS obligatorio |
| Cifrado en reposo | `age` o AES-256 por archivo |
| Clave privada | Offline, fuera del equipo y del repositorio |
| Clave pública | En el script de configuración |
| Secretos de aplicación | No se incluyen en el respaldo lógico |
| `.env` | Se documenta su reconstrucción; opcionalmente se respalda cifrado y separado |
| Permisos | ACL restringida al usuario en `G:\...\v2` |
| Integridad | SHA-256 + manifiesto firmado por hash |
| Auditoría | Log append-only + índice |
| Borrado seguro | No se promete borrado criptográfico en USB; rotación física |

**Regla:** ningún secreto (API key de DeepSeek, credenciales AWS locales) se escribirá en manifiestos, logs, repositorio ni nombres de archivo.

---

## 16. Restauración y validación

### 16.1 Restauración lógica

1. Seleccionar el `backupId` desde `index.ndjson`.
2. Verificar `SHA256SUMS.txt` y el hash canónico.
3. Descifrar el archivo.
4. Crear una tabla destino **nueva** con el esquema de `table-metadata.json`.
5. Importar por `BatchWriteItem` en lotes de 25, con reintentos.
6. Verificar 24/24, IDs únicos, esquema, `searchText`, categorías, stock, GSI y hash canónico.
7. Ejecutar consultas de humo (`GetItem`, `Query` GSI, `Scan` de agotados).
8. Solo entonces, si se autoriza, cambiar el backend a la tabla restaurada.

### 16.2 Restauración física

1. Detener el contenedor de destino (nunca el de origen si se está recuperando en paralelo).
2. Crear un volumen nuevo y vacío.
3. Extraer el archivo del tar en el volumen nuevo.
4. Arrancar un contenedor temporal con ese volumen.
5. Verificar tablas, recuentos y hash.
6. Cambiar el puerto o el nombre para no colisionar con el entorno vivo.
7. Confirmar y luego promover.

### 16.3 Validaciones mínimas

| Validación | Umbral |
|---|---|
| Registros | 24 |
| IDs únicos | 24 |
| Esquema | 24/24 válidos |
| `searchText` | 0 discrepancias |
| Hash canónico | Igual al origen |
| GSI | `ACTIVE`, 8 laptops |
| Consultas | `lap-002`, `mon-002`, `per-006` correctas |
| Herramientas | 4/4 responden con datos reales |

### 16.4 Pruebas negativas

| Caso | Resultado esperado |
|---|---|
| Archivo truncado | Hash inválido, restauración abortada |
| Hash alterado | Detección y aborto |
| Clave incorrecta | Descifrado fallido, sin escritura |
| Falta un archivo | Manifiesto inválido, aborto |
| Tabla destino existente | Aborto salvo `-Force` explícito |
| Disco lleno | Error controlado, sin corrupción |

---

## 17. Plan de implementación T19

### 17.1 Fases

| Fase | Entregable | Requisito |
|---|---|---|
| T19.0 | Aprobación del diseño y decisiones D-01…D-10 | Director |
| T19.1 | Instalación de `age` o 7-Zip | Autorización de instalación |
| T19.2 | Scripts de respaldo/verificación/restauración | Código nuevo en `scripts/backup/` |
| T19.3 | Configuración y runbook | Sin secretos |
| T19.4 | Primer respaldo lógico y verificación | 24/24, hash |
| T19.5 | Copia externa cifrada | Destino disponible |
| T19.6 | Respaldo físico del volumen | Parada breve controlada |
| T19.7 | Prueba de retención en sandbox | No borrar última copia |
| T19.8 | Restauración a tabla temporal | Hash idéntico |
| T19.9 | Informe T19 | Evidencia y dictamen |

### 17.2 Criterios de aceptación de T19

1. El respaldo lógico se genera, cifra, copia y verifica sin intervención manual.
2. El manifiesto v2 valida contra un esquema definido.
3. La restauración a una tabla nueva reproduce 24/24 y el hash `9892d2…4a8f`.
4. La copia externa se verifica por hash.
5. La retención no elimina la última copia válida.
6. Los fallos producen código de salida distinto de 0 y registro.
7. No se modifican la tabla viva ni el contenedor principal.
8. No se exponen secretos.
9. El runbook permite a otra persona restaurar sin conocimiento tácito.
10. Git conserva el estado esperado y no se hacen commits sin autorización.

### 17.3 Fuera de alcance de T19

- Producción.
- AWS real.
- Cambios de arquitectura del MVP.
- Rotación automática de secretos.
- Copia inmutable tipo object lock (se evaluará después).

---

## 18. Plan de prueba de recuperación T20

### 18.1 Objetivo

Demostrar que una copia **externa** permite reconstruir el catálogo completo en un entorno limpio, sin depender de la copia local ni del volumen vivo.

### 18.2 Escenario principal

1. Tomar el respaldo más reciente del destino externo (no de `G:`).
2. Verificar hashes y descifrar.
3. Crear un contenedor y volumen **nuevos** (`techstore-t20-restore`) en un puerto libre.
4. Crear la tabla `TechStoreProducts` con el esquema del manifiesto.
5. Importar los 24 productos.
6. Verificar 24/24, IDs únicos, esquema, hash canónico, GSI y consultas.
7. Ejecutar las cuatro herramientas contra el entorno restaurado.
8. Ejecutar una consulta real de chat si DeepSeek está disponible.
9. Medir RTO desde el inicio hasta la validación completa.
10. Documentar y destruir solo el entorno temporal T20 (nunca el volumen T16).

### 18.3 Pruebas negativas

- Archivo corrupto.
- Hash alterado.
- Clave incorrecta.
- Manifiesto incompleto.
- Disco lleno simulado.
- Tabla destino ya existente.

### 18.4 Criterios de aceptación de T20

| Criterio | Umbral |
|---|---|
| Restauración desde copia externa | 24/24 |
| Hash canónico | Idéntico |
| Esquema | 24/24 |
| GSI | `ACTIVE` |
| Herramientas | 4/4 |
| RTO | ≤ 30 min |
| Entorno vivo afectado | No |
| Evidencia | Hashes, logs, capturas, informe |

---

## 19. Decisiones pendientes de aprobación

| ID | Decisión | Opciones | Recomendación |
|---|---|---|---|
| D-01 | Destino fuera del sitio | USB rotada / OneDrive / S3-compatible | USB rotada; OneDrive como interino |
| D-02 | Herramienta de cifrado | `age` / 7-Zip / BitLocker | `age` |
| D-03 | Horario y privilegios | Solo con sesión / desatendido con admin | Desatendido si se autoriza elevación |
| D-04 | Retención | 14/8/12 u otra | 14 diarios, 8 semanales, 12 mensuales |
| D-05 | RPO/RTO | 24 h / 30 min | Aceptar propuesta |
| D-06 | Incluir código y documentos | Sí / No | Sí, snapshot cifrado o remoto Git privado |
| D-07 | Respaldo de `.env` | No / cifrado separado | No incluir secretos; documentar reconstrucción |
| D-08 | Frecuencia física | Semanal / quincenal | Semanal con parada breve |
| D-09 | Raíz de respaldos v2 | `G:\...\backups\v2` u otra | `G:\misproyectos\techstore-ai-backups\v2` |
| D-10 | Autorización de instalación | `winget install age` u otra | Autorizar en T19 |

Sin estas decisiones, T19 puede implementar la base lógica y la verificación, pero no puede cerrar la copia externa ni el cifrado conforme al diseño.

---

## 20. Dictamen T18 y control de cierre

### 20.1 Dictamen

**AUDITORÍA COMPLETA — DISEÑO LISTO PARA APROBACIÓN CON DECISIONES PENDIENTES.**

| Aspecto | Resultado | Clasificación |
|---|---|---|
| Inventario técnico | Completo | DEMOSTRADO |
| Estado del catálogo | 24/24, hash íntegro | DEMOSTRADO |
| Respaldos existentes | 3 generaciones verificadas | DEMOSTRADO |
| Cobertura 3-2-1 | 2-1-1; falta fuera del sitio | DEMOSTRADO |
| Cifrado | Ausente | DEMOSTRADO |
| Automatización | Ausente | DEMOSTRADO |
| Retención | Ausente | DEMOSTRADO |
| Respaldo físico | Ausente | DEMOSTRADO |
| Código respaldado | No; sin remoto Git | DEMOSTRADO |
| Restauración T17 | Pendiente | NO DETERMINABLE |
| BitLocker / cifrado de G: | No consultable sin admin | NO DETERMINABLE |
| Diseño propuesto | Tres capas, verificable y reversible | DEMOSTRADO |

### 20.2 Lo que T18 demuestra

- El catálogo actual es íntegro y coincide con los respaldos.
- Los respaldos existentes son legibles y sus hashes son correctos.
- `G:` es un dispositivo físico distinto del SSD interno, lo que aporta resiliencia parcial.
- Existen brechas claras y cuantificables en cifrado, automatización, retención, copia externa, respaldo físico y código.
- El diseño propuesto es viable con las herramientas disponibles, tras instalar un cifrador.

### 20.3 Lo que T18 NO autoriza

- Implementar scripts, tareas o cifrado.
- Instalar herramientas.
- Modificar `.env`, contenedores, volúmenes o tablas.
- Restaurar o borrar respaldos.
- Realizar commits.
- Iniciar T19 sin aprobación del diseño.

### 20.4 Control de cierre

- Informe creado: `docs/T18_INFORME_AUDITORIA_DISENO_RESPALDOS.md`.
- No se modificó ningún archivo del repositorio durante la auditoría.
- No se creó ni modificó ningún contenedor, volumen, tabla o tarea.
- No se expusieron secretos.
- No se realizaron commits.
- Estado de Git antes del informe: 59 archivos = 16 modificados + 43 nuevos; 51 entradas colapsadas.
- Estado esperado después del informe: 60 archivos = 16 modificados + 44 nuevos; 52 entradas colapsadas.

**ESTADO: T18 COMPLETADO — DISEÑO PENDIENTE DE APROBACIÓN — STOP ABSOLUTO.**
