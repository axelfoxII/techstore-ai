# TECHSTORE-UNIVERSAL-CATALOG-FAST-TRACK-PROPOSAL-01

**Proyecto:** `G:\misproyectos\techstore-ai`  
**Director:** Alex Salvatierra  
**Ejecutor:** Deep / DeepSeek Harness  
**Tipo:** Propuesta de plan de avance rápido; documento de análisis, no normativo.  
**Base documental:** E1–E6, `TECHSTORE-UNIVERSAL-CATALOG-DECISION-PACKAGE-01.md` y `TECHSTORE-UNIVERSAL-CATALOG-04-R8-REVIEW-BRIEF.md`.  
**Estado al emitirse (histórico):** **PROPUESTA FORMALIZADA — PENDIENTE DE APROBACIÓN Y RESOLUCIÓN DEL DIRECTOR.**  
**Límite fundamental:** este documento no resuelve P1–P12, no ratifica PD-01/PD-02, no autoriza M0–M7 y no reemplaza ningún acto de gobernanza.  
**Actualización de estado (2026-12-21) — trazabilidad:** la ruta propuesta y el análisis se conservan como antecedente. Resoluciones registradas en `TECHSTORE-UNIVERSAL-CATALOG-DIRECTOR-DECISIONS-REVIEW-01.md` §7: **P1, P2, P3, P4, P8, P9 y P10 APROBADAS**; **PD-01 y PD-02 RATIFICADAS** el 2026-12-21 conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md`; **R8 PENDIENTE** de verificación independiente y aprobación; **P5a, P5b, P5c, P6, P7, P11 y P12 PENDIENTES**; **M0–M7 NO AUTORIZADAS**. Las menciones de «pendiente» en el cuerpo describen el estado al redactar la propuesta y no el estado vigente. M0 continúa requiriendo autorización expresa e independiente.

---

## 0. Propósito y reglas

Esta propuesta define una ruta de avance rápido que **no salta controles**. El objetivo es reducir el tiempo de espera concentrando decisiones y acotando el primer alcance, no declarar aprobaciones que el Director todavía no ha formalizado.

Reglas que se preservan:

- El **Director** resuelve P1–P12, ratifica PD-01/PD-02 y autoriza cada fase.
- Un revisor independiente verifica R8; la revisión de coherencia del ejecutor no sustituye esa verificación.
- **M0–M7 no quedan autorizadas** por esta propuesta. Cada fase exige acto expreso e independiente.
- No se modifica E1–E6, código, pruebas, datos, tablas, índices, infraestructura, configuración ni `.env`.
- No se ejecutan pruebas, scripts, migraciones, operaciones Git ni fases M0–M7.
- Las opciones recomendadas que se citan provienen del paquete de decisiones y de E1/E3; se presentan como **opciones propuestas**, no como decisiones resueltas.

---

## 1. Diagnóstico

El retraso principal no es técnico, sino de **secuencia de gobernanza pendiente**:

1. R8 está pendiente de verificación independiente y aprobación del Director (E1 §18; E3 §F; E6 §E).
2. El paquete mínimo previo a M0/M1 está pendiente: **P1, P9, P10, P2, P3, P4, P8** y ratificación de **PD-01/PD-02** (E1 §16).
3. **M0–M7 no están autorizadas** (E3 §F; E6 §E).
4. Las decisiones dependientes de M0 (**P5a, P5b, P5c, P6, P11**) no pueden cerrarse sin datos reales (E1 §16, §17; E3 §E).
5. R8 tiene un riesgo técnico abierto: el mecanismo concreto de revocación de credenciales/tokens y la disponibilidad del proveedor de identidad son **NO DETERMINABLES** con la documentación actual (E1 §17.26).
6. El entorno real, backups y PITR son **NO DETERMINABLES** (E1 §17.2; E3 §E), y P8 exige decisión antes de M1/M6.

La ruta rápida propuesta: **dos sesiones de Dirección + un M0 de solo lectura bien enfocado + primer alcance limitado a Fase A**.

---

## 2. Estrategia de avance rápido

### Idea central

- **Sesión 1:** verificación independiente R8 → aprobación R8 → resolución en bloque del paquete mínimo → ratificación PD-01/PD-02 → autorización expresa de M0.
- **M0:** dry-run de solo lectura para obtener N1/N2/N3 y datos complementarios que hoy son NO DETERMINABLES.
- **Sesión 2:** con el informe M0, resolver P5a/P5b/P5c/P6/P11 y autorizar M1.
- **Implementación por olas:** M1–M3 como base compatible; M4a/M4b/M5 con alcance Fase A como primer incremento funcional; M6–M7 y Fase B en ola posterior condicionada a datos y decisiones.

### Por qué esto acelera sin romper el gobierno

- Evita tres o cuatro ciclos separados de Dirección para decisiones que pueden resolverse en una sesión documentada.
- Evita que Fase B, P6, P11, P7 y P12 frenen el primer entregable.
- Reduce el riesgo de que M4a o M6 se bloqueen por inventario incompleto, incluyendo desde M0 los datos de proyección `categoryId`, reservas/atributos legados y volumen indexable.
- Mantiene intactos los gates duros: R8, PD-01/PD-02, P8, AC-43, gate V0, P5c/P6/P11 y copia verificada.

---

## 3. Secuencia fast-track

### 3.1. Secuencia de gobernanza comprimida

| Paso | Acto | Responsable | Salida | Condición |
|---|---|---|---|---|
| **0** | Verificación independiente de R8 | Revisor independiente | Informe de verificación | Previa a la aprobación del Director; la revisión del ejecutor no cuenta como independiente |
| **1** | **Sesión 1 de Dirección:** aprobar R8; resolver P1/P9/P10/P2/P3/P4/P8; ratificar PD-01/PD-02; autorizar M0 | Director | Acta/registro de decisiones y autorizaciones | Cada acto debe quedar registrado; la aprobación de R8 no autoriza por sí sola M0–M7 |
| **2** | Ejecutar **M0 dry-run de solo lectura** | Ejecutor autorizado | Informe M0 con N1/N2/N3 y datos ampliados del §5 | Solo tras autorización expresa de M0 |
| **3** | **Sesión 2 de Dirección:** resolver P5a/P5b/P5c/P6/P11; decidir P7 antes de M4a si se quiere eliminación física; autorizar M1 | Director; P11 con operación | Decisiones registradas y autorización de M1 | Con el informe M0; P6/P11 requieren datos y medición |
| **4** | Autorización de M1 y fases posteriores en el orden de la arquitectura | Director | Autorización fase por fase | Nunca se presume por la decisión anterior; M2–M7 requieren acto expreso |

**Pendientes que no bloquean el primer tramo:**

- **P7:** puede diferirse hasta antes de M4a; sin aprobación solo se permite deprecación, no eliminación física (E1 §17.7).
- **P12:** se reevalúa tras M6; no bloquea M0/M1 (E3 §B).
- **P11:** se fija con medición en M6/P11; no se promete SLA antes de medir (E1 §16, §17; E3 §E).

### 3.2. Olas de implementación

| Ola | Fases / contenido | Resultado esperado | Condiciones de entrada |
|---|---|---|---|
| **Ola 0 — Habilitación** | Verificación R8, Sesión 1, M0 read-only | Gobernanza desbloqueada e inventario real disponible | Verificación independiente R8 realizada |
| **Ola 1 — Núcleo compatible** | M1 lector V1 + tablas + contratos CT; M2 semilla; M3 lectura dual sin escritura | Base compatible V0/V1 con preservación de desconocidos y lectura dual | Paquete mínimo resuelto; PD-01/PD-02 ratificados; M0 ejecutado; cada fase autorizada |
| **Ola 2 — Administración y escritura** | M4a administración de atributos; M4b escritura dinámica + SYNC durable + gate V0 | Primer incremento operativo de administración y edición de atributos | R8 verificado técnicamente; migración de reservas globales completa y verificada (0 sin reserva, 0 duplicados, AC-43); AC-26/AC-27; gate V0; P7 si se habilita eliminación |
| **Ola 3 — Funcionalidad Fase A** | M5 chatbot/filtros/comparación/orden/cursor con límites de Fase A | Primer entregable funcional con limitaciones declaradas | M4b estable; no se declara M5 completo sin resolver P6 (E1 §16) |
| **Ola 4 — Escala y cierre** | M6 backfill/índice/MANIFEST/GSI/snapshots/fencing/lock/reconciliación/flag; M7 limpieza | Escala y cierre | P8, P5c/P6, dry-run y copia verificada para M6; P11; dos versiones estables posteriores a M5 y orden expresa para M7 |

**Decisión de alcance propuesta:** no incluir Fase B en el primer entregable. Si M0 no justifica P6 o el Director decide posponerlo, M5 puede avanzar con limitaciones de Fase A sin presentarse como completo. Esto evita que Fase B retrase M1–M4b.

---

## 4. Opciones propuestas para la Sesión 1

**Estas opciones no están resueltas por este documento.** Se listan para que el Director pueda resolverlas en bloque si las acepta. Todas son recomendaciones documentadas del ejecutor en E1/E3 y en el paquete de decisiones.

| Decisión | Opción propuesta | Justificación documental |
|---|---|---|
| **P1** | Alternativa **A**: tipo técnico propio del producto, nullable | Permite categorías libres sin fabricar `specs`; condicionada a V1 y a P9/P10 (E1 §14; 03 §14) |
| **P9** | Verdad del tipo técnico **en el producto** | Coherente con P1 alternativa A; permite categorías libres (E1 §14; 03 §14) |
| **P10** | **`gen` por defecto**, editable antes del primer producto | Menor fricción; coherente con categorías nuevas; IDs existentes inmutables (E1 §14; 03 §14) |
| **P2** | Publicación **inmediata** con revisión y versión | Ya prevista con `schemaRevision`/`schemaVersion`; evita la superficie adicional de borrador/publicación (E1 §4.6, §14) |
| **P3** | Requeridos **solo al editar atributos o recategorizar** | Preserva edición de metadatos e imágenes conforme a AC-11 y AC-09 (E1 §4.5, §15) |
| **P4** | Categorías inactivas **ocultas en catálogo y alta**, visibles en admin y fichas | Recomendación documentada; minimiza impacto en navegación y fichas existentes (03 §14) |
| **P8** | **Scripts idempotentes + PITR** | Opción reproducible; PITR se verifica por su API propia y su activación queda supeditada a P8 (E1 §9.7, §14) |
| **PD-01** | Ratificar claves de tabla propuestas | Desbloquea creación/verificación de tablas en M1 (E1 §16; `infra/scripts/README.md`) |
| **PD-02** | Ratificar formato propuesto de `specs` | Desbloquea lector V1, semilla y convivencia `specs`/`attributes` (E1 §16, §17.8; `infra/scripts/README.md`) |

**No incluidas en la Sesión 1:**

- **P5a/P5b/P5c, P6, P11:** esperan a M0 y, para P11/P6, a medición en M6 (E1 §16).
- **P7:** puede diferirse hasta antes de M4a; sin aprobación solo se permite deprecación.
- **P12:** se reevalúa tras M6.
- **P5/P6/P11 no quedan autorizadas** por aprobar P1/P9/P10/P2/P3/P4/P8 ni por autorizar M0.

---

## 5. Inventario M0 ampliado propuesto

M0 es dry-run de **solo lectura**. Además de N1/N2/N3, se propone que su informe incluya:

1. **N1:** volumen real de productos por categoría y distribución.
2. **N2:** calidad real de `specs`: incompletos, nulos, valores fuera de rango e inconsistencias.
3. **N3:** categorías personalizadas ya existentes y asignaciones mixtas.
4. **Proyección `categoryId`:** productos sin proyección o con discrepancia frente a la asociación bilateral, por categoría (insumo para P5b).
5. **Identidades de atributos:** estado de `attributeId` legados, duplicados y atributos sin reserva (E1 §17.17), para planificar la migración previa a M4a.
6. **Índice:** número y distribución de atributos indexables y tamaño/coste estimado de entradas (insumo para P5c/P6).
7. **Entorno y copias:** limitaciones encontradas en el entorno real, backups y PITR (insumo para P8 y M6).

Este inventario ampliado no cambia el carácter read-only de M0 y busca evitar una segunda vuelta de datos antes de M4a/M6.

---

## 6. Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación propuesta |
|---|---|---|
| Hallazgos en la verificación independiente R8 | Retrasa la secuencia | Ejecutarla de inmediato; el Director puede preleer el paquete en paralelo, pero las resoluciones se formalizan después |
| Mecanismo real de revocación R8 **NO DETERMINABLE** | Bloquea implementación de M4a e importación | Verificación técnica temprana con operación/seguridad durante M1–M3; no rebajar el contrato; no inventar mecanismo (E1 §17.26) |
| Migración de reservas globales antes de M4a | Bloquea altas de atributos | Inventariar en M0; migrar y verificar antes de M4a: 0 atributos sin reserva, 0 duplicados, AC-43 (E1 §16) |
| Entorno real, backups y PITR **NO DETERMINABLES** | Bloquea M6 | Resolver P8 en Sesión 1 y verificar implementación/copias antes de M6 (E1 §17.2) |
| P6/Fase B sin datos | No se puede cerrar ni prometer paginación global | Posponer Fase B a Ola 4; entregar M5 con alcance Fase A y limitaciones declaradas (E1 §16) |
| Cambio de alcance durante la implementación | Frena el avance | Congelar primer alcance en M1–M5 Fase A; P7/P11/P12 fuera del primer bloque |
| Falta de aprobación de P7 | No hay eliminación física de atributos | Avanzar con deprecación; decidir P7 antes de M4a solo si se quiere habilitar borrado (E1 §17.7) |

---

## 7. Agenda propuesta para la Sesión 1

1. **Constancia de verificación independiente de R8.**
2. **Aprobación de R8 por el Director** (si la verificación es favorable).
3. **Resolución del paquete mínimo:** P1, P9, P10, P2, P3, P4, P8, una por una, con registro en el registro de decisiones.
4. **Ratificación de PD-01/PD-02.**
5. **Autorización expresa de M0** (dry-run de solo lectura).
6. **Instrucción para el informe M0 ampliado** del §5.
7. **Fijación de fecha y datos de entrada de la Sesión 2**, sin resolver aún P5a/P5b/P5c/P6/P11.

**Resultado mínimo de la Sesión 1:** acta con R8 aprobada, paquete mínimo resuelto, PD-01/PD-02 ratificados y M0 autorizada expresamente. Ningún otro acto se presume.

---

## 8. Acciones que requieren acto expreso del Director

- Aprobar R8 tras la verificación independiente.
- Resolver cada decisión del paquete mínimo y dejar constancia en `TECHSTORE-UNIVERSAL-CATALOG-DECISION-PACKAGE-01.md` §F o en el registro que el Director determine.
- Ratificar PD-01/PD-02.
- Autorizar M0.
- Tras M0, resolver P5a/P5b/P5c/P6/P11 y autorizar M1.
- Autorizar cada fase posterior (M2–M7) en el orden de la arquitectura.
- Autorizar o exigir la verificación del mecanismo concreto de revocación y disponibilidad del proveedor de identidad antes de implementar R8 en M4a/importación.

---

## 9. Límites y constancia

- Esta propuesta **no modifica** E1–E6, el paquete de decisiones, el brief R8 ni ningún documento existente.
- **No resuelve** P1–P12 ni ratifica PD-01/PD-02.
- **No autoriza** M0–M7 ni inicia implementación.
- No se ejecutaron pruebas, scripts, migraciones, operaciones Git ni fases.
- Se mantiene la distribución verificada de AC: **56 AC únicas, 45 CONFORME / 11 CONFORME CON OBSERVACIÓN / 0 NO CONFORME** (E4; E5 §3).
- La arquitectura sigue en **PROPUESTA — CORRECCIÓN DOCUMENTAL COMPLETADA, PENDIENTE DE VERIFICACIÓN INDEPENDIENTE Y APROBACIÓN DEL DIRECTOR** (E1 §18; E6 §E).

**Estado al emitirse (histórico):** PROPUESTA FORMALIZADA — PENDIENTE DE APROBACIÓN Y RESOLUCIÓN DEL DIRECTOR.  
**Estado vigente (2026-12-21):** **PD-01 Y PD-02: RATIFICADAS POR DIRECCIÓN Y FORMALIZADAS DOCUMENTALMENTE.** / **R8: PENDIENTE DE VERIFICACIÓN INDEPENDIENTE Y APROBACIÓN.** / **M0–M7: NO AUTORIZADAS.** P1/P2/P3/P4/P8/P9/P10 aprobadas; P5a/P5b/P5c, P6, P7, P11 y P12 pendientes.
