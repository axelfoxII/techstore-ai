# TECHSTORE-UNIVERSAL-CATALOG-04-R2 — Informe final del ejecutor (E5-R2)

**Proyecto:** TechStore AI — `G:\misproyectos\techstore-ai`  
**Director:** Alex Salvatierra  
**Documento base:** paquete documental `TECHSTORE-UNIVERSAL-CATALOG-04-R1`  
**Revisión:** 04-R2  
**Naturaleza:** documental. No implementa, no prueba, no despliega, no autoriza fases.  
**Estado:** DOCUMENTO 04-R2 — CORREGIDO DOCUMENTALMENTE, PENDIENTE DE REVISIÓN Y APROBACIÓN DEL DIRECTOR.

---

## 1. Documentos revisados y versiones

Al iniciar la revisión se comprobó que los tres archivos existían y estaban en la revisión R1 (encabezados y estado «04-R1»; fechados 17/12/2026):

| Documento | Versión al inicio | Rol |
|---|---|---|
| `TECHSTORE-UNIVERSAL-CATALOG-04-ARCHITECTURE-FINAL.md` | 04-R1 | E1 |
| `TECHSTORE-UNIVERSAL-CATALOG-04-CORRECTION-REGISTER.md` | 04-R1 | E2/E3/E4 |
| `TECHSTORE-UNIVERSAL-CATALOG-04-R1-EXECUTOR-REPORT.md` | E5-R1 | Informe anterior (referencia histórica, no modificado) |

No se releyó código fuente en esta sesión. Los hechos de código se tratan como REPORTADOS en el documento 03, tal como establece la convención de evidencia. No se modificó el informe E5-R1 ni el documento 03.

---

## 2. Resultado individual R2-01–R2-05

| Hallazgo | Estado | Justificación breve |
|---|---|---|
| **R2-01** | **CONFIRMADO Y CORREGIDO** | R1 remitía la unicidad global de `attributeId` a una comprobación de servicio y reconocía que la clave `(categoryId, attributeId)` no la garantiza. Se añadió §4.2.2: reserva global `PK=ATTRID#<attributeId>`, `SK=RESERVE` en la tabla de atributos, alta atómica de 3 acciones con escritura condicional, error `409 ATTRIBUTE_ID_TAKEN`, reintento idempotente por `operationId`, recuperación de reserva `reserved` de importación y reserva `retired` no reutilizable; gate de migración en M4a. Todo PROPUESTO; no implementado. |
| **R2-02** | **CONFIRMADO Y CORREGIDO** | R1 presentaba `leaseExpiresAt > :now` como si impidiera escribir tras el vencimiento; `:now` es reloj de cliente y DynamoDB no da hora de servidor. Se añadió `leaseEpoch` a SYNC y al lock de mantenimiento; el reclamo cambia `leaseId` e incrementa `leaseEpoch`; todas las entradas, el MANIFEST, la renovación y la finalización exigen ambos. Se documenta expresamente que la expiración temporal es autocomprobación cooperativa y que la garantía es la revocación efectiva tras el cambio de token; se define la transacción retrasada que cruza el vencimiento. |
| **R2-03** | **CONFIRMADO Y CORREGIDO** | Se corrigieron las referencias de E4: C6 sin AC-27 (queda AC-33, AC-40, AC-49, AC-50); C16 sin AC-52 (queda AC-38, AC-05); C17 sin AC-28 (queda AC-17, AC-31, AC-45); F6 pasa a AC-55 (accesibilidad) y AC-56 (bundle), añadidos en E1 §15 y respaldados en §12.6. |
| **R2-04** | **CONFIRMADO Y CORREGIDO** | Se distinguen 500 (versión vigente), 1.000 (unión de dos versiones) y 2.000 claves/2,4 MB (capacidad física del MANIFEST). Se detectó que la afirmación «2.000 claves de hasta 80 bytes» era falsa: `valueCode` de texto podía alcanzar ~2.667 caracteres y desbordar un chunk de 250 claves. Se propone `valueCode` de texto/opción por huella SHA-256 base64url de 43 caracteres (sin orden ni rangos), clave ≤231 bytes, chunk ≤250 claves y ≤300 KB validado por bytes, head ≤500 claves, `MANIFEST_OVERFLOW` sin truncar y reparación con lock que reconstruye ≤500 claves. |
| **R2-05** | **CONFIRMADO Y CORREGIDO** | Se unificó la definición en §9.5 y AC-34: E = evaluaciones de ítem; P = llamadas/páginas y reemisiones; cada clave re-solicitada en un reintento cuenta E de nuevo y la reemisión suma 1 P; dentro de una misma llamada no hay doble conteo; tope de 3 reintentos; presupuesto común no reiniciable; agotamiento → `FILTER_TOO_EXPENSIVE` sin página ni snapshot parcial. |

---

## 3. Cambios exactos por archivo y sección

### 3.1 `TECHSTORE-UNIVERSAL-CATALOG-04-ARCHITECTURE-FINAL.md` (E1-R2)

| Sección | Cambio |
|---|---|
| Encabezado | Revisión 04-R2; estado final R2. |
| §1 | Fila `R2-01–R2-05 (R2)` en el resumen de correcciones. |
| §4.1 | `maintenance.leaseEpoch`; nota de reloj de cliente y garantía por `operationId`/`leaseEpoch`. |
| §4.2 | `attributeId` remite a §4.2.2; tabla de límites con `categoryId`/`productId`, `valueCode` de 43, clave ≤231 bytes, 500 por versión y MANIFEST (2.000/2,4 MB). |
| §4.2.1 | Se retira la afirmación de que la unicidad se comprueba en el servicio; remite a §4.2.2. |
| §4.2.2 (nueva) | Reserva global de `attributeId`: recurso, transacción, concurrencia, reintentos, reserva abandonada, retire, semántica, migración. |
| §7 | Lista de idempotencia con `schemaRevision` y `leaseEpoch`. |
| §9.2 | `valueCode` de texto/opción por huella SHA-256 base64url (43); clave ≤231 bytes; `INDEX_KEY_TOO_LARGE`; sin orden por huella. |
| §9.3.1 | Campo `leaseEpoch`; reclamo, renovación, versión y finalización condicionadas al epoch. |
| §9.3.2 | Condiciones con `leaseEpoch`; nuevo apartado «Garantía temporal y revocación efectiva (R2-02)»; consecuencias actualizadas. |
| §9.3.3 | 500/1.000/2.000 con semántica explícita; control de bytes; `MANIFEST_OVERFLOW`; recuperación que reconstruye el deseado vigente. |
| §9.4 | Alta de atributo 3 acciones; eliminación P7 3 acciones finales; regla de clave ≤231 bytes (sustituye «80 bytes»). |
| §9.5 | Definiciones E/P, reintentos, tope de 3, presupuesto común y agotamiento. |
| §9.9.1 | `leaseEpoch` en el lock; nota de reloj de cliente. |
| §9.9.3 | Recuperación con `operationId`/`leaseEpoch`; la expiración no demuestra fin del job anterior. |
| §9.9.4 | Transacción final condicionada a `operationId`/`leaseEpoch`. |
| §12.3 | Pruebas de reloj atrasado/reclaim, límites por bytes y BatchGet/reintentos. |
| §12.6 | Accesibilidad (AC-55) y bundle (AC-56) con criterios medibles. |
| §12.9 | Filas A01, A07, A08 y A11 actualizadas con reserva, bytes, reintentos y epoch. |
| §12.10 (nueva) | Tabla de pruebas contractuales R2-01, R2-02, R2-04 y R2-05; nota de que R2-03 es corrección documental. |
| §13 | Filas de riesgo nuevas: alta concurrente, exclusión en tiempo real del lease, MANIFEST dimensionado por bytes, reintentos en E/P; fila de lease actualizada. |
| §14 | Nota PD-01/PD-02 actualizada a 04-R2; P1–P12 sin resolver. |
| §15 | AC-32, AC-34, AC-43, AC-45, AC-48 y AC-54 actualizados; AC-55 y AC-56 nuevos. |
| §16 | Gate de migración de reservas en M4a; dependencias de AC-34/45/48 y AC-55/56. |
| §17 | Puntos 17, 19–22: reserva real, desfase de reloj, colisión de huella, umbral de bundle, tamaño real de claves. |
| §18 | Cierre R2 y estado final. |

### 3.2 `TECHSTORE-UNIVERSAL-CATALOG-04-CORRECTION-REGISTER.md` (E2/E3/E4-R2)

| Sección | Cambio |
|---|---|
| Encabezado | Revisión 04-R2 y estado final R2. |
| Alcance | Cita A.1 y A.2. |
| A.2 (nueva) | Registro R2-01–R2-05 con estado, ubicación, problema, corrección, alternativas descartadas y decisión pendiente. |
| B | Nota R2: mecanismos técnicos no son decisiones del Director; reutilizar ID retirado y umbral de bundle quedan sujetos a P7/M4b. |
| C (E4) | C6 → AC-33, AC-40, AC-49, AC-50; C16 → AC-38, AC-05; C17 → AC-17, AC-31, AC-45; F6 → AC-55, AC-56. Encabezados a 04-R2. |
| C.1 | A01 y A07 actualizados con reserva y bytes. |
| C.2 (nueva) | Trazabilidad R2-01–R2-05. |
| D | Evidencia y no determinables R2; estado final R2. |

### 3.3 Archivo nuevo

`TECHSTORE-UNIVERSAL-CATALOG-04-R2-EXECUTOR-REPORT.md` (este documento, E5-R2).

---

## 4. Referencias cruzadas comprobadas

- E1: 83 encabezados numerados y 23 referencias `§x.y` únicas; **0 referencias rotas**.
- E1: AC-01 a AC-56 presentes, continuos y en orden; 56 filas.
- Registro: todas las AC mencionadas existen en E1 (0 inexistentes).
- Registro: referencias `§` a 04-R2 válidas; las únicas referencias a numeración no presente en 04-R2 son `§6.9`, `§8.7`, `§8.8` en la tabla A, que son referencias históricas a secciones del documento 03 (la columna se titula «Hallazgo / sección 03») y no referencias a 04-R2.
- Trazabilidad E4: cada fila corregida apunta a AC que acreditan el riesgo correspondiente; no hay AC de rollback en cursores, de presencia en borrado de atributos ni de aprovisionamiento en contabilidad transaccional.
- Comprobado que `04-R1` no queda en E1 y que el registro solo lo conserva donde es histórico (A.1 y estado inicial).

---

## 5. AC afectados y justificación

| AC | Cambio | Motivo |
|---|---|---|
| AC-17 | Sin cambio de texto; matriz §9.4 con alta de atributo = 3 acciones y eliminación P7 = 3 finales | R2-01 (reserva) y retirada `retired` |
| AC-32 | Añade fallo por `leaseId`/`leaseEpoch` tras reclaim y ventana declarada | R2-02 |
| AC-34 | Definición E/P única, BatchGet 100=1P/100E, reintento +1P/+E, tope 3, sin parcial | R2-05 |
| AC-43 | Reserva global atómica, concurrencia `ATTRIBUTE_ID_TAKEN`, idempotencia, reserva abandonada, `retired` | R2-01 |
| AC-45 | Fencing por `leaseId`/`leaseEpoch`; expiración temporal no es garantía en tiempo real | R2-02 |
| AC-48 | 500/1.000/2.000; clave ≤231 bytes; chunk ≤300 KB; overflow por claves o bytes | R2-04 |
| AC-54 | `valueCode` de texto/opción por huella SHA-256 de 43 caracteres | R2-04 |
| AC-55 (nuevo) | Accesibilidad medible: teclado, foco, `aria-live`/`aria-invalid`, resumen, prueba automatizada y revisión manual | R2-03 / F6 |
| AC-56 (nuevo) | Bundle medido por chunk en build contra umbral versionado; fallo si se supera | R2-03 / F6 |

Ninguno se declara cumplido. AC-55/AC-56 no tienen umbral numérico fijado; el umbral se decide en M4b.

---

## 6. Decisiones que permanecen pendientes

No se resolvió ni se infirió ninguna:

- **P1–P12** siguen pendientes en E1 §14: P1/P9/P10 (tipo técnico y prefijos), P2 (publicación), P3 (requeridos en heredados), P4 (categorías inactivas), **P5a/P5b/P5c** separados (backfill de atributos, proyección `categoryId`, carga del índice), P6 (Fase B, SYNC/GSI/MANIFEST/snapshots), P7 (borrado seguro de atributos), P8 (entorno y copias), P11 (consistencia, `S`, leases), P12 (retirada de la asociación).
- **PD-01/PD-02** siguen pendientes de ratificación.
- La reserva de `attributeId` (§4.2.2), el `leaseEpoch`, la huella de texto/opción y los límites por bytes son propuestas técnicas, no decisiones del Director.
- La reutilización de un `attributeId` retirado exigiría decisión expresa en P7; no se asume.
- El umbral numérico de bundle queda para M4b; la cifra histórica reportada (503,40 kB) no se presenta como umbral aprobado.

---

## 7. Limitaciones y elementos NO DETERMINABLES

- Entorno real de producción, PITR y copias.
- Volúmenes por categoría y calidad real de `specs`.
- Estado real de `attributeId` legados, duplicados y atributos sin reserva (requiere M0/migración).
- Desfase de reloj real entre workers y latencia de reclamo; la ventana de lease no se puede acotar sin medición (M6/P11).
- Tamaño real de claves importadas; el límite de 231 bytes se deduce de los límites declarados y no de datos inspeccionados.
- Colisión de la huella SHA-256: probabilidad despreciable, no nula; no se mide ni se usa para orden.
- Valor de `S`, duración de leases, fuente y operadores del keyring HMAC, mecanismo de coordinación del flag del índice.
- Umbral de bundle y conjunto exacto de herramientas/reglas de accesibilidad (M4b).
- Disponibilidad de snapshots/PITR y valores reales de flags de chat.
- Desglose exacto de acciones de purga de producto (se mantiene NO DETERMINABLE documentalmente).

---

## 8. Confirmación de que no hubo cambios técnicos

Se confirma expresamente que en esta revisión:

- **No** se modificó código fuente, pruebas, scripts, dependencias, configuración, `.env`, credenciales ni infraestructura.
- **No** se ejecutaron pruebas, suites, migraciones, backfills, workers, scripts, consultas de escritura, operaciones de DynamoDB, operaciones Git ni despliegues.
- **No** se creó, modificó ni eliminó ninguna tabla, GSI, ítem o dato; no se activó ningún flag.
- **No** se tocó `category-price-index` ni se añadió un GSI a `PRODUCTS_TABLE`; ningún GSI nuevo en `PRODUCTS_TABLE` se propone en R2.
- **No** se inició ni implementó M0–M7.
- Los únicos archivos modificados/creados son: E1-R2, E2/E3/E4-R2 y E5-R2 (este informe). E5-R1 y el documento 03 no se modificaron.

**Estado final: DOCUMENTO 04-R2 — CORREGIDO DOCUMENTALMENTE, PENDIENTE DE REVISIÓN Y APROBACIÓN DEL DIRECTOR.**

Este estado no equivale a aprobación arquitectónica ni autorización de implementación. La siguiente decisión corresponde exclusivamente al Director.
