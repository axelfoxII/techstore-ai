# TECHSTORE-UNIVERSAL-CATALOG-FAST-TRACK-EXECUTIVE-REPORT-01

**Proyecto:** `G:\misproyectos\techstore-ai`  
**Director:** Alex Salvatierra  
**Ejecutor:** Deep / DeepSeek Harness  
**Orden de origen:** ORDEN DE DIRECCIÓN — TECHSTORE FAST-TRACK — INICIO  
**Naturaleza:** Informe ejecutivo de preparación. No resuelve decisiones, no aprueba R8 y no autoriza ni ejecuta fases.  
**Estado al emitirse (histórico):** **FAST-TRACK EN MARCHA — PREPARACIÓN Y VERIFICACIÓN INDEPENDIENTE EN CURSO — PENDIENTE DE DECISIONES DEL DIRECTOR Y AUTORIZACIÓN DE M0.**  
**Actualización de estado (2026-12-21) — trazabilidad:** la preparación y el análisis se conservan como antecedente. Resoluciones registradas en `TECHSTORE-UNIVERSAL-CATALOG-DIRECTOR-DECISIONS-REVIEW-01.md` §7: **P1, P2, P3, P4, P8, P9 y P10 APROBADAS**; **PD-01 y PD-02 RATIFICADAS** el 2026-12-21 conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md`; **R8 PENDIENTE** de verificación independiente y aprobación; **P5a, P5b, P5c, P6, P7, P11 y P12 PENDIENTES**; **M0–M7 NO AUTORIZADAS**. Las menciones de «pendiente» en el cuerpo describen el estado al redactar el informe.  
**Actualización de estado (2026-12-23) — aprobación R8:** **R8 APROBADA CON OBSERVACIONES** por el Director, conforme al veredicto independiente de Qwen **CONFORME CON OBSERVACIONES (DOCUMENTAL)** registrado en `TECHSTORE-UNIVERSAL-CATALOG-04-R8-QWEN-INDEPENDENT-AUDIT-REPORT.md` y a la `ORDEN DEL DIRECTOR — FORMALIZACIÓN DE APROBACIÓN R8`. Las observaciones y riesgos **NO DETERMINABLES** permanecen pendientes de comprobación; **M0–M7 siguen NO AUTORIZADAS** y no se declaran implementados ni probados los contratos documentales.

---

## 1. Estado y disponibilidad de la verificación independiente R8

### 1.1 Estado actual

- **Verificación independiente R8:** **NO INICIADA — PENDIENTE DE REVISOR INDEPENDIENTE ASIGNADO.**
- **Paquete para el revisor:** **PREPARADO** (relación de archivos, tamaños, SHA-256 y alcance en §1.2–§1.3).
- **Entrega al revisor:** **NO REALIZADA**; no hay revisor independiente designado en este entorno.
- **Veredicto:** **PENDIENTE**. No se ha emitido veredicto independiente.
- **Autoevaluación:** no se presenta la revisión de coherencia del ejecutor como verificación independiente.

**Actualización 2026-12-23:** la verificación independiente R8 fue realizada por Qwen y su informe fue registrado en `TECHSTORE-UNIVERSAL-CATALOG-04-R8-QWEN-INDEPENDENT-AUDIT-REPORT.md`; el Director aprobó R8 como **APROBADA CON OBSERVACIONES** (`TECHSTORE-UNIVERSAL-CATALOG-04-R8-DIRECTOR-APPROVAL-REGISTER.md`). Las líneas anteriores conservan el estado histórico al emitirse el informe.

### 1.2 Paquete E1–E6 y R8 REVIEW BRIEF preparado para entrega

Ruta base: `G:\misproyectos\techstore-ai\`

| Entregable | Archivo | Bytes | SHA-256 |
|---|---|---:|---|
| E1 | `TECHSTORE-UNIVERSAL-CATALOG-04-R3-ARCHITECTURE-FINAL.md` | 242114 | `71307FFB6028DF1D6EC87D1F2330ACD8191B41D8E709A4210F5FDE004F84E77D` |
| E2 | `TECHSTORE-UNIVERSAL-CATALOG-04-R3-CORRECTION-REGISTER.md` | 85558 | `05738B1C57EDED01A08B5FEC6821AA1EDF5941FB653C605535CE101DF62A72BB` |
| E3 | `TECHSTORE-UNIVERSAL-CATALOG-04-R3-DECISIONS-PENDING.md` | 16124 | `60B4D4CD40DCAA7037F0692B8CB979C7321E9A8AEB3C825701704D6D5B4566DA` |
| E4 | `TECHSTORE-UNIVERSAL-CATALOG-04-R3-ACCEPTANCE-MATRIX.md` | 36437 | `1AABA40AEEF23256F28C6C6DF59F4C576133A75F735A7B6DE9407A8F06F2066F` |
| E5 | `TECHSTORE-UNIVERSAL-CATALOG-04-R3-FINAL-REPORT.md` | 40816 | `A6291CA1D3D848F9648B49D697B23C46FBF205E7F2BD43F84F4AC465D0ED4009` |
| E6 | `TECHSTORE-UNIVERSAL-CATALOG-04-R3-FINAL-CORRECTION-REGISTER.md` | 36087 | `CAFE6B4AC5CBB2BE4F91FC44F17A761BAFDC8D7D81CEF1F299F9F82D308B2DBA` |
| Brief | `TECHSTORE-UNIVERSAL-CATALOG-04-R8-REVIEW-BRIEF.md` | 20572 | `6208E0DE5A9DF9095D5E690AA68AE8F505C7B13B177AB183505F161468A5AB55` |

**Estado formal uniforme de E1–E6:** `PROPUESTA — CORRECCIÓN DOCUMENTAL COMPLETADA, PENDIENTE DE VERIFICACIÓN INDEPENDIENTE Y APROBACIÓN DEL DIRECTOR.`

### 1.3 Alcance de la revisión independiente R8

El revisor deberá verificar, como mínimo:

1. Correspondencia de los seis hallazgos R7 y su corrección documental R8:
   - `F-01-R7-01`: autorización global vigente en reintentos idempotentes y revocación efectiva en la siguiente solicitud.
   - `F-01-R7-02`: eliminación de la excepción de rol de worker en importación; paso 1 y paso 2 con el mismo par global.
   - `F-01-R7-03`: principal, credencial rotatoria/revocable, validación y reanudación de M4a.
   - `F-01-R7-04`: pruebas documentales y AC-43 completos (revocación, M4a, worker, comparación literal).
   - `O-01-R7-01`: nombre de `catalog.attributes.read` y envelopes literales de §5.4.
   - `O-02-R7-01`: marcado de filas históricas anteriores a R7 sin borrar historia ni alterar AC.
2. Contratos críticos:
   - par global `catalog.attributes.create` + `catalog.attributes.read`, invariante crear⇒leer;
   - validación server-side en cada solicitud antes de leer reserva o definición, sin caché de decisión;
   - revocación efectiva en la siguiente solicitud, incluidos reintentos y reanudaciones M4a;
   - importación sin excepción de rol; M4a con principal autenticado y credencial rotatoria/revocable;
   - recuperación GET de solo lectura con `401`/`403`/`409` y aislamiento uniforme;
   - envelopes literales de `400`, `403` y `409` de §5.4;
   - `409 ATTRIBUTE_ID_TAKEN` solo con autorización global vigente.
3. AC-43 y distribución documental de AC: **56 AC únicas, 45 CONFORME / 11 CONFORME CON OBSERVACIÓN / 0 NO CONFORME**; ningún AC se declara cumplido en producción.
4. Trazabilidad E1–E6 y prevalencia normativa de E1.
5. Que R8 no reabre D-01/D-03/D-04/D-05 ni altera P1–P12, PD-01/PD-02 ni el estado de no autorización de M0–M7.
6. Límites declarados: mecanismo concreto de revocación y disponibilidad del proveedor de identidad **NO DETERMINABLES** en esta revisión; entorno real, PITR, volúmenes, latencia, `S` y leases no verificados.

### 1.4 Registro del revisor independiente

| Campo | Estado / contenido |
|---|---|
| Identidad del revisor | **NO ASIGNADA** |
| Rol / entidad | Revisor independiente pendiente de designación por el Director (auditoría, arquitectura, seguridad o entidad externa sin participación en E1–E6/R8) |
| Declaración de independencia | Pendiente |
| Alcance | Verificación documental de E1–E6 + brief R8, con el alcance de §1.3 |
| Evidencias entregadas | Paquete de §1.2 preparado; entrega aún no realizada |
| Hallazgos | Ninguno registrado; revisión no iniciada |
| Veredicto | **PENDIENTE** |
| Fecha / observaciones | Pendiente |

**Constancia:** el ejecutor no ha realizado autoauditoría presentada como independiente. La revisión de coherencia anterior del ejecutor no sustituye esta verificación.

### 1.5 Bloqueo y propuesta para conseguir revisor independiente

**Bloqueo real:** no hay un revisor independiente designado/disponible en el entorno actual. Sin él, R8 no puede obtener veredicto independiente ni aprobación válida del Director.

**Acciones propuestas:**

1. Que el Director designe formalmente un revisor independiente sin autoría ni participación en E1–E6/R8.
2. Entregar el paquete de §1.2 con los hashes SHA-256 y el alcance de §1.3.
3. Exigir declaración de independencia, alcance, evidencias revisadas, hallazgos y veredicto firmado.
4. Si el Director lo autoriza, un equipo/agente separado con contexto limpio podría apoyar la revisión, pero requeriría declaración explícita de independencia y no sustituiría la aprobación del Director.
5. Registrar el veredicto en el expediente R8 antes de la aprobación del Director.

### 1.6 Resultado de la verificación independiente y aprobación R8 (2026-12-23)

- **Revisor independiente:** Qwen (auditor técnico).
- **Informe registrado:** `TECHSTORE-UNIVERSAL-CATALOG-04-R8-QWEN-INDEPENDENT-AUDIT-REPORT.md` (SHA-256 `978C9F21A578CCDE5AB730214A07BEE2167938B589F5DD388C9BB3B719EDA8C9`).
- **Veredicto:** `CONFORME CON OBSERVACIONES (DOCUMENTAL)`.
- **Aprobación del Director:** **R8 APROBADA CON OBSERVACIONES** (`TECHSTORE-UNIVERSAL-CATALOG-04-R8-DIRECTOR-APPROVAL-REGISTER.md`).
- **Observaciones y riesgos NO DETERMINABLES:** mecanismo concreto de revocación y proveedor de identidad; entorno real, backups y PITR; estado de datos legados (requiere M0); ejecución de pruebas. No se declaran implementados ni probados los contratos documentales.
- **Efecto:** R8 queda cerrada documentalmente; **M0–M7 siguen NO AUTORIZADAS**.

---

## 2. Agenda de la Sesión 1 lista para decisión

**Objetivo:** resolver P1/P9/P10, P2/P3/P4, P8 y ratificar o rechazar PD-01/PD-02.  
**Regla:** no se seleccionan ni resuelven opciones en nombre del Director. Las recomendaciones documentadas del ejecutor son **PROPUESTAS no aprobadas** y no se presentan como selección.  
**Nota:** la autorización de M0 no forma parte de esta agenda y no debe presumirse; M0 sigue **NO AUTORIZADO**.  
**Actualización de estado (2026-12-21) — trazabilidad:** el Director ya aprobó P1/P2/P3/P4/P8/P9/P10 y ratificó PD-01/PD-02 conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` (registro en `TECHSTORE-UNIVERSAL-CATALOG-DIRECTOR-DECISIONS-REVIEW-01.md` §7). La agenda y el análisis siguientes se conservan como antecedente de preparación; R8 sigue pendiente y M0–M7 no autorizadas.  
**Actualización de estado (2026-12-23):** R8 fue **APROBADA CON OBSERVACIONES** por el Director conforme al informe independiente de Qwen. P1–P10 y PD-01/PD-02 no cambian; P5a/P5b/P5c/P6/P7/P11/P12 siguen pendientes; **M0–M7 no autorizadas**.

### 2.1 Orden propuesto de la sesión

1. Constancia del estado de la verificación independiente R8 (sin aprobar R8 si aún no hay veredicto).
2. P1, P9 y P10 (bloque acoplado).
3. P2, P3 y P4.
4. P8.
5. PD-01 y PD-02.
6. Cierre de acta y registro de decisiones.

### 2.2 Decisiones del paquete mínimo

#### P1 — Relación entre categoría administrativa y tipo técnico

| Alternativa documentada | Consecuencias documentadas |
|---|---|
| **A) Tipo propio del producto, nullable** | `product.category` es `TechnicalType` o `null`; las categorías libres no fabrican `specs`; semánticamente correcta; exige frontera V1; contratos y vistas toleran `null`; un producto con `category:null` no puede ser leído por un backend anterior a M1. |
| **B) Quinto tipo `generic`** | Mantiene `category` no nulo; modifica el dominio cerrado de los cuatro tipos; rompe lectores anteriores; no evita la frontera de versión; invita a usarlo como cajón de sastre. |
| **C) Solo cuatro familias** | Toda categoría administrativa pertenece a uno de los cuatro tipos; prohíbe `technicalType:null`; «Tablets» sería imposible o tendría que declararse `laptop`; no cumple categorías configurables libres; fuerza `specs` semánticamente falsos. |

- **Dependencias / fase:** bloquea M0 y M1; acoplada a P9 y P10; modelo de dominio/datos en M1–M4b.
- **Referencias:** E1 §3, §4.3, §14, §16, §17.5; E3 §B; 03 §3.1, §14; E2 §B.

#### P9 — Verdad del tipo técnico

| Alternativa documentada | Consecuencias documentadas |
|---|---|
| **En el producto** | Permite categorías libres; coherente con la alternativa A de P1. |
| **En la categoría** | No permite `null` (03 §14). |
| **Constante de código** | La documentación no detalla consecuencias adicionales; se declara expresamente. |

- **Dependencias / fase:** bloquea M0 y M1; afecta la ubicación de `technicalType`; acoplada a P1/P10.
- **Referencias:** E1 §3, §4.1, §4.3, §14, §16, §17.5; E3 §B; 03 §14; E2 §B.

#### P10 — `idPrefix` al crear categoría

| Alternativa documentada | Consecuencias documentadas |
|---|---|
| **Obligatorio** | Mejora legibilidad de IDs. |
| **`gen` por defecto** | Reduce fricción; editable antes del primer producto; categorías mixtas no reparan IDs. |
| **Derivado del slug** | Documentado como alternativa sin consecuencias adicionales detalladas. |

- **Reglas preservadas:** el prefijo lo aporta la categoría (`idPrefix`), no el tipo técnico; semilla `lap/mon/per/com`; categorías nuevas: prefijo declarado por admin o `gen`; IDs existentes inmutables, nunca se reescriben.
- **Dependencias / fase:** bloquea M0 y M1; afecta creación de categorías y generación de IDs (M1/M2/M4a); acoplada a P1/P9.
- **Referencias:** E1 §4.1, §14, §16, §17.5; E3 §B; 03 §3.2, §14.

#### P2 — Publicación inmediata o borrador

| Alternativa documentada | Consecuencias documentadas |
|---|---|
| **Publicación inmediata** | Cada guardado publica y versiona; simple; riesgo de cambio visible a medio editar; documentada con revisión y versión; se apoya en `schemaRevision`/`schemaVersion`. |
| **Borrador + publicación** | Añade estados draft/published, endpoint de publicación y doble versión (`draftSchemaVersion`); más seguro, más superficie y más pruebas; requiere ajustar contratos de §5; «no se puede implementar sin esa decisión». E1 §4.1 incluye campos opcionales `schemaPublishedAt` y `schemaUpdatedBy` en categoría, pero P2 sigue pendiente. |

- **Dependencias / fase:** bloquea M0 y M1; afecta contrato de esquema, API y frontend (M4a/M4b).
- **Referencias:** E1 §4.1, §4.6, §14, §16; E3 §B; 03 §4.6, §14.

#### P3 — Requeridos en productos heredados

| Alternativa documentada | Consecuencias documentadas |
|---|---|
| **Solo al editar atributos o recategorizar** | Preserva edición de metadatos; E1 §4.5 y AC-11 establecen que editar metadatos o imágenes no valida atributos ni falla por requerido nuevo; AC-09: el heredado se abre y guarda sin requeridos nuevos. |
| **También al editar metadatos** | Exigir en metadatos rompe operativa (R10) y entra en conflicto con E1 §4.5/AC-11. |
| **Backfill obligatorio** | Requiere M6. |

- **Dependencias / fase:** bloquea M0 y M1; afecta M4b (AC-09/AC-11) y, si se elige backfill, M6.
- **Referencias:** E1 §4.5, §14, §15 AC-09/AC-11, §16; E3 §B; 03 §4.5, §14.

#### P4 — Visibilidad de categorías inactivas

| Alternativa documentada | Consecuencias documentadas |
|---|---|
| **Ocultas en catálogo y alta** | Documentada como opción; impacto en navegación y fichas existentes ya enlazadas (03 §14). |
| **Ocultas solo en alta** | Documentada como opción; impacto en navegación y fichas existentes ya enlazadas (03 §14). |
| **Visibles con aviso** | Documentada como opción; impacto en navegación y fichas existentes ya enlazadas (03 §14). |

*Consecuencias adicionales por alternativa no detalladas en la documentación; se declara expresamente.*

- **Dependencias / fase:** bloquea M0 y M1; impacto funcional en catálogo, alta y fichas existentes.
- **Referencias:** E1 §14, §16; E3 §B; 03 §14; E2 §B.

#### P8 — Entorno, backups y PITR

| Alternativa documentada | Consecuencias documentadas |
|---|---|
| **Scripts idempotentes + PITR** | Los scripts verifican esquema existente, GSIs, capacidad, TTL y GSI sharded; PITR se verifica por su API propia (`UpdateContinuousBackups` no es TTL) y su activación queda supeditada a P8; PITR en tablas nuevas. |
| **IaC** | Añade dependencia. |
| **Manual** | No es reproducible. |

- **Estado de insumo:** entorno real, backups y PITR **NO DETERMINABLES** (E1 §17.2; E3 §E; E4 AC-42).
- **Dependencias / fase:** bloquea M0 y M1; aprovisionamiento en M1 (AC-28/AC-42); **M6 exige copia verificada (P8)**.
- **Referencias:** E1 §9.7, §10.3, §14, §15 AC-42, §16, §17.2/§17.12; E3 §B/§E; E4 §C AC-42; 03 §14.

#### PD-01 — Ratificación de claves de tabla

> **Estado vigente (2026-12-21): PD-01 RATIFICADA** conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` §2 y §5: claves físicas `pk`/`sk` en minúsculas (`pk` HASH, `sk` RANGE); definición `pk=categoryId`, `sk=attributeId`; reserva `pk=ATTRID#<attributeId>`, `sk='RESERVE'`; `PK`/`SK` de E1/03 como etiquetas lógicas; tabla de atributos sin GSI ni TTL; tabla de índice condicionada a P6; verificación estricta en M1; M4a sin cambiar claves físicas ni IDs; PITR sujeto a P8. El texto siguiente conserva el planteamiento previo a la ratificación.

- **Decisión:** ratificar o no las claves de tabla propuestas; `infra/scripts/README.md` declara que la tabla y sus claves dependen de PD-01.
- **Alternativas documentadas:** **no hay alternativas enumeradas**; solo consta la propuesta y la opción de ratificar o rechazar. Se declara expresamente.
- **Contenido propuesto a ratificar:** `PRODUCTS_TABLE`, `CATALOG_CATEGORIES_TABLE`, `CATALOG_CATEGORY_ATTRIBUTES_TABLE` (nueva) y `CATALOG_ATTRIBUTE_INDEX_TABLE` (nueva, condicionada P6); definición `PK=categoryId`, `SK=attributeId`; reserva global `PK=ATTRID#<attributeId>`, `SK='RESERVE'` en la tabla de atributos; nota H-06: sin `PK=CAT#...`/`SK=ATTR#...` en esa tabla.
- **Dependencias / fase:** bloquea M0 y M1 según E1 §16 (junto con PD-02); 03 §14/R17/D18 exige ratificación antes de M1. Afecta creación/verificación de tablas en M1, reservas en M4a y tabla de índice si P6.
- **Referencias:** `infra/scripts/README.md` líneas 1–5; E1 §4.2.2, §9.1, §14, §16; E3 §C/§F; 03 §9.1, §14, R17/D18; E2 §B.

#### PD-02 — Ratificación del formato de `specs`

> **Estado vigente (2026-12-21): PD-02 RATIFICADA** conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` §3 y §5: `SpecValue = string | number | boolean | string[]` (sin `null`, objetos ni arrays no string; rechazo de no finitos); `AttributeValue` contrato independiente; propietario inicial por canal de alta (`dynamic` con `attributes`; `legacy` con `specs`/V0/importación); `attributeSchemaVersion` obligatorio en `dynamic` y ausente en `legacy`; ausencia = clave omitida; `false`/`0` presentes; `null` inválido; multiselect `[]` normalizado a ausencia; PATCH completo con `expectedSchemaVersion`; promoción atómica; `specs` inmutable en `dynamic`; `LEGACY_SPEC_MAP` constante sin entrada para `category: null`; compatibilidad V0/V1. El texto siguiente conserva el planteamiento previo a la ratificación.

- **Decisión:** ratificar o no el formato propuesto de `specs`; `infra/scripts/README.md` declara que el formato de `specs` depende de PD-02.
- **Alternativas documentadas:** **no hay alternativas enumeradas**; solo consta la propuesta y la opción de ratificar o rechazar. Se declara expresamente.
- **Contenido propuesto a ratificar:** `specs: Record<string, SpecValue>` en `ProductRecord`; propietario único `attributesOwner` con valores `legacy` o `dynamic`; en `dynamic`, `specs` no se consulta ni se escribe; en `legacy`, `specs` es fuente de verdad y `LEGACY_SPEC_MAP` proyecta a atributos equivalentes; ausencia de clave = «No informado»; `false` presente; prohibido `null` dentro de `attributes`; campos sin equivalente quedan históricos (E1 §17.8).
- **Dependencias / fase:** bloquea M0 y M1 según E1 §16 (junto con PD-01); 03 §14/R17/D18 exige ratificación antes de M1. Condiciona lector V1/serialización y compatibilidad de `specs` (M1), `LEGACY_SPEC_MAP` y semilla (M2; E1 §17.8) y promoción `legacy→dynamic` (M4b).
- **Referencias:** `infra/scripts/README.md` líneas 1–5; E1 §4.3, §4.4, §16, §17.8; E3 §C/§F; 03 §4.3, §4.4, §14, R17/D18; E2 §B.

### 2.3 Cierre de la Sesión 1

- Registrar cada decisión con ID, opción seleccionada, justificación, fecha y estado (`APROBADA` / `RECHAZADA` / `DIFERIDA`).
- Dejar constancia de que ninguna decisión resuelta en la Sesión 1 autoriza por sí sola M0 ni fases posteriores.
- La autorización de M0 requiere acto expreso posterior y no se somete en esta agenda.

---

## 3. Matriz de decisiones pendientes

**Ninguna opción está preseleccionada como aprobada.** Todas las decisiones permanecen **PENDIENTES**. P5 se presenta separada en P5a/P5b/P5c.

> **Actualización de estado (2026-12-21) — trazabilidad:** esta matriz conserva el estado al preparar el informe. Estado vigente registrado en `TECHSTORE-UNIVERSAL-CATALOG-DIRECTOR-DECISIONS-REVIEW-01.md` §7: **P1, P2, P3, P4, P8, P9 y P10 APROBADAS**; **PD-01 y PD-02 RATIFICADAS** conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md`; **P5a, P5b, P5c, P6, P7, P11 y P12 PENDIENTES**; **R8 PENDIENTE**; **M0–M7 NO AUTORIZADAS**.
>
> **Actualización de estado (2026-12-23):** **R8 APROBADA CON OBSERVACIONES** por el Director conforme al informe independiente de Qwen; observaciones y riesgos **NO DETERMINABLES** pendientes de comprobación; **M0–M7 NO AUTORIZADAS**.

| ID | Pregunta / decisión | Alternativas documentadas | Estado | Fase / dependencia |
|---|---|---|---|---|
| **P1** | Relación entre categoría administrativa y tipo técnico | A) tipo propio nullable; B) `generic`; C) solo cuatro familias | **PENDIENTE** | Bloquea M0/M1; acoplada P9/P10 |
| **P2** | Publicación inmediata o borrador | Inmediata / borrador + publicación | **PENDIENTE** | Bloquea M0/M1; M4a/M4b |
| **P3** | Requeridos en productos heredados | Solo al editar atributos o recategorizar / también metadatos / backfill obligatorio | **PENDIENTE** | Bloquea M0/M1; M4b y, si backfill, M6 |
| **P4** | Visibilidad de categorías inactivas | Ocultas en catálogo y alta / solo alta / visibles con aviso | **PENDIENTE** | Bloquea M0/M1; catálogo, alta y fichas |
| **P5a** | Backfill de atributos | Sin alternativas cerradas independientes en E1/E3; la formulación conjunta de 03 §14 era: no / sí tras dry-run / sí y además Fase B | **PENDIENTE** | Evaluar tras M0; backfill en M6 |
| **P5b** | Migración/proyección `categoryId` | Sin alternativas cerradas independientes en E1/E3; evaluar tras M0 | **PENDIENTE** | Evaluar tras M0; no bloquea M0/M1 |
| **P5c** | Carga del índice | Sin alternativas cerradas independientes en E1/E3; evaluar tras M0 | **PENDIENTE** | Requisito duro de M6 junto con P6 |
| **P6** | Índice Fase B | No / sí por umbral / sí siempre; incluye SYNC, GSI sparse sharded, MANIFEST en chunks, snapshots por páginas, fencing y orden global | **PENDIENTE**; insumo **NO DETERMINABLE** sin M0 | No bloquea M0/M1; requisito duro de M6; afecta completitud de M5 |
| **P7** | Borrar atributos deprecados sin valores | Sí con barrera completa, lock con lease y recuperación / solo deprecar | **PENDIENTE** | No bloquea M0/M1; condiciona eliminación segura en M4a/M6 |
| **P8** | Entorno, backups y PITR | Scripts idempotentes + PITR / IaC / manual | **PENDIENTE**; entorno real **NO DETERMINABLE** | Bloquea M0/M1; M6 exige copia verificada; aprovisionamiento M1 |
| **P9** | Verdad del tipo técnico | Producto / categoría / constante de código | **PENDIENTE** | Bloquea M0/M1; acoplada P1/P10 |
| **P10** | `idPrefix` al crear categoría | Obligatorio / `gen` por defecto / derivado del slug | **PENDIENTE** | Bloquea M0/M1; M1/M2/M4a; acoplada P1/P9 |
| **P11** | Consistencia, objetivo, `S` y leases | Sin SLA / p99 <60 s / p99 <5 s; medir antes; incluye shards, lease, snapshot, reconciliación y tamaño de lotes | **PENDIENTE**; **NO DETERMINABLE** sin medición | No bloquea M0/M1; afecta M5/M6; decide Director + operación |
| **P12** | Retirada del mecanismo de asociación | Nunca en esta línea / tras 2 versiones / auditoría | **PENDIENTE** | No bloquea M0/M1; reevaluar tras M6 |
| **PD-01** | Ratificación de claves de tabla | No hay alternativas documentadas; ratificar o rechazar la propuesta | **PENDIENTE de ratificación** | Bloquea M0/M1; afecta M1/M4a/P6 |
| **PD-02** | Ratificación del formato de `specs` | No hay alternativas documentadas; ratificar o rechazar la propuesta | **PENDIENTE de ratificación** | Bloquea M0/M1; afecta M1/M2/M4b |

**Referencias de matriz:** E1 §14, §16; E3 §B/§C/§F; E2 §B; 03 §14; `infra/scripts/README.md` líneas 1–5.

**Estado de no aprobación al emitir el informe (histórico):** P1–P12 todas pendientes; PD-01/PD-02 pendientes de ratificación; M0–M7 no autorizadas; arquitectura en PROPUESTA, pendiente de verificación independiente R8 y aprobación del Director (E1 §18; E3 §F; E6 §E).

**Estado vigente (2026-12-23):** **P1, P2, P3, P4, P8, P9 y P10: APROBADAS.** **PD-01 Y PD-02: RATIFICADAS POR DIRECCIÓN Y FORMALIZADAS DOCUMENTALMENTE.** **R8: APROBADA CON OBSERVACIONES POR EL DIRECTOR (VEREDICTO INDEPENDIENTE DE QWEN: CONFORME CON OBSERVACIONES, DOCUMENTAL).** **M0–M7: NO AUTORIZADAS.** P5a/P5b/P5c, P6, P7, P11 y P12 siguen pendientes.

---

## 4. Alcance M0 preparado — NO EJECUTADO

### 4.1 Naturaleza y autorización

- **M0 es un dry-run de solo lectura.** Su objetivo es obtener datos reales para N1/N2/N3 y para las decisiones dependientes de M0.
- **M0 NO ESTÁ AUTORIZADO.** Este informe únicamente prepara su alcance; no ejecuta consultas, no accede a datos reales, no crea tablas ni modifica nada.
- Requiere **autorización expresa e independiente del Director** y no se presume por la Estrategia Fast-Track aprobada ni por este informe (E1 §16; E3 §F; E6 §E).

### 4.2 Inventario y verificaciones propuestas

| Bloque | Qué debe obtener / verificar | Insumo para | Límites |
|---|---|---|---|
| **N1 — Volumen** | Número y distribución real de productos por categoría | P5a/P5b/P5c, P6, P11 | NO DETERMINABLE sin M0 (E3 §E) |
| **N2 — Calidad de `specs`** | Productos con `specs` incompletos, nulos, valores fuera de rango e inconsistencias | P5a, P3, calidad de datos | NO DETERMINABLE sin M0 |
| **N3 — Categorías personalizadas** | Categorías personalizadas existentes y asignaciones mixtas | P5a/P5b, P6, P11 | NO DETERMINABLE sin M0 |
| **Proyección `categoryId`** | Productos sin `categoryId` o con discrepancia frente a la asociación bilateral, por categoría | P5b | Dato no enumerado en N1–N3; se incorpora como propuesta de inventario |
| **Identidades de atributos** | `attributeId` legados, duplicados, atributos sin reserva y estado de reservas globales | M4a, AC-43, planificación de migración de reservas | E1 §17.17: requiere M0/migración |
| **Atributos indexables** | Número y distribución de atributos indexables por categoría/producto y estimación de tamaño/coste de entradas | P5c, P6 | Estimación sujeta a datos reales y medición en M6/P11 |
| **Entorno, copias y PITR** | Entorno real (AWS/emulador), existencia y estado de backups y PITR mediante consulta de solo lectura; sin activar ni modificar nada | P8, M6 | E1 §17.2: entorno real, backups y PITR NO DETERMINABLES; no confundir TTL con PITR |
| **Autenticación y revocación** | Capacidades reales de autenticación, catálogo de permisos `catalog.attributes.create`/`catalog.attributes.read`, revocación efectiva en siguiente solicitud, credencial rotatoria/revocable e identidad del proveedor | R8, M4a e importación | E1 §17.26: mecanismo concreto y disponibilidad del proveedor de identidad NO DETERMINABLES; no inventar mecanismo |

### 4.3 Reglas operativas propuestas para M0

- Solo consultas de lectura; **cero escrituras** en tablas, índices, datos, configuración, credenciales o infraestructura.
- No crear tablas, GSIs, TTL, backups ni activar PITR; solo observar estado.
- No ejecutar scripts de escritura, migraciones, despliegues ni operaciones Git.
- No exponer secretos, tokens ni datos personales en el informe; solo métricas, conteos y hallazgos agregados.
- No corregir datos ni implementar mecanismos durante M0; los hallazgos se informan para decisión posterior.
- Si un dato no puede obtenerse por falta de acceso o permisos, registrarlo como bloqueo y no inferirlo.

### 4.4 Entregable de M0 (cuando sea autorizado y ejecutado)

Un informe único con:

1. Resultados N1/N2/N3.
2. Discrepancias de proyección `categoryId`.
3. Estado de `attributeId` legados, duplicados y reservas.
4. Distribución y tamaño estimado de atributos indexables.
5. Estado del entorno, backups y PITR.
6. Capacidades reales de autenticación y revocación.
7. Bloqueos, limitaciones y datos no determinables.
8. Correspondencia de cada resultado con las decisiones P5a/P5b/P5c/P6/P11 y con M4a/M6.

**M0 no produce cambios ni aprobaciones por sí mismo.** Sus resultados alimentan la Sesión 2 y las decisiones del Director.

---

## 5. Bloqueos reales y acciones necesarias

| Bloqueo | Estado | Acción necesaria |
|---|---|---|
| **Revisor independiente R8** | **Completado documentalmente (2026-12-23):** revisión independiente realizada por Qwen | Informe registrado en `TECHSTORE-UNIVERSAL-CATALOG-04-R8-QWEN-INDEPENDENT-AUDIT-REPORT.md` |
| **R8** | **APROBADA CON OBSERVACIONES (2026-12-23)**; observaciones y riesgos NO DETERMINABLES pendientes de comprobación | Registro en `TECHSTORE-UNIVERSAL-CATALOG-04-R8-DIRECTOR-APPROVAL-REGISTER.md`; no autoriza M0–M7 |
| **Decisiones del paquete mínimo** | **Resueltas documentalmente:** P1/P2/P3/P4/P8/P9/P10 aprobadas; PD-01/PD-02 ratificadas | Registro en `TECHSTORE-UNIVERSAL-CATALOG-DIRECTOR-DECISIONS-REVIEW-01.md` §7.1–§7.2 |
| **M0 no autorizado** | No se puede ejecutar el dry-run | Solicitar autorización expresa e independiente de M0; no se presume por R8 ni por las decisiones ya registradas |
| **Mecanismo de revocación R8 y proveedor de identidad NO DETERMINABLES** | Puede bloquear M4a e importación | Verificación técnica temprana con operación/seguridad; no rebajar el contrato ni inventar mecanismo (E1 §17.26) |
| **Entorno real, backups y PITR NO DETERMINABLES** | Bloquea M6 y condiciona P8 | Verificar capacidades reales y decidir P8; M6 exige copia verificada |
| **Acceso/insumos para M0 ampliado** | Pendiente de confirmar | Confirmar entorno autorizado, permisos de solo lectura y responsables de datos para cada bloque de §4.2 |
| **P6/P11/P5a-P5c esperan datos** | Pendientes | Ejecutar M0 autorizado y, para P11, medir en M6/P11 |
| **P7/P12 no bloquean el primer tramo** | Pendientes | P7: decidir antes de M4a si se quiere eliminación física; P12: reevaluar tras M6 |
| **Dependencias de M4a (reservas globales, AC-43, R8)** | Pendientes | Inventariar en M0, planificar migración y verificar 0 atributos sin reserva / 0 duplicados antes de M4a |

> **Actualización 2026-12-23:** los bloqueos de revisor independiente y aprobación R8, así como las decisiones del paquete mínimo P1–P10/PD-01/PD-02, quedan resueltos documentalmente conforme a `TECHSTORE-UNIVERSAL-CATALOG-DIRECTOR-DECISIONS-REVIEW-01.md` §7. **M0 sigue NO AUTORIZADO**; los riesgos técnicos **NO DETERMINABLES** (revocación, entorno real, backups, PITR, datos legados y pruebas) permanecen pendientes de comprobación en fases expresamente autorizadas. La aprobación de R8 no autoriza M0–M7.

---

## 6. Confirmación explícita de límites

- **No se ejecutó M0 ni ninguna fase M1–M7.**
- **No se resolvieron** P1–P12 ni se ratificaron o rechazaron PD-01/PD-02.
- **No se aprobó R8** por cuenta propia ni se emitió veredicto independiente.
- **No se modificó** E1–E6, el R8 REVIEW BRIEF, el paquete de decisiones, código, pruebas, datos, tablas, índices, infraestructura, configuración, credenciales ni `.env`.
- **No se ejecutaron** pruebas, scripts, migraciones, despliegues ni operaciones Git.
- El único archivo nuevo de esta tarea es este informe ejecutivo.
- La verificación independiente R8 y la Sesión 1 quedan **preparadas pero no ejecutadas**; M0 queda **preparado pero no autorizado ni ejecutado**.

**Estado al emitirse (histórico):** FAST-TRACK EN MARCHA — PREPARACIÓN Y VERIFICACIÓN INDEPENDIENTE EN CURSO — PENDIENTE DE DECISIONES DEL DIRECTOR Y AUTORIZACIÓN DE M0.  
**Estado vigente (2026-12-23):** **PD-01 Y PD-02: RATIFICADAS POR DIRECCIÓN Y FORMALIZADAS DOCUMENTALMENTE.** / **R8: APROBADA CON OBSERVACIONES POR EL DIRECTOR (VEREDICTO INDEPENDIENTE DE QWEN: CONFORME CON OBSERVACIONES, DOCUMENTAL).** / **M0–M7: NO AUTORIZADAS.** P1/P2/P3/P4/P8/P9/P10 aprobadas; P5a/P5b/P5c, P6, P7, P11 y P12 pendientes.
