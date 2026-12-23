# TECHSTORE-UNIVERSAL-CATALOG-04-R2 — Informe de auditoría documental independiente

**Proyecto:** TechStore AI — `G:\misproyectos\techstore-ai`  
**Paquete auditado:** `04-R2` (`E1-R2`, `E2/E3/E4-R2`, `E5-R2`)  
**Fecha:** 17/12/2026  
**Naturaleza:** auditoría documental independiente de solo lectura. No aprueba arquitectura, no autoriza implementación ni fases M0–M7.  
**Veredicto:** **C. REQUIERE CORRECCIONES**

---

## 1. Alcance y metodología

### 1.1 Alcance

La auditoría cubrió exclusivamente los tres documentos del paquete documental 04-R2:

1. `TECHSTORE-UNIVERSAL-CATALOG-04-ARCHITECTURE-FINAL.md` (E1-R2).
2. `TECHSTORE-UNIVERSAL-CATALOG-04-CORRECTION-REGISTER.md` (E2/E3/E4-R2).
3. `TECHSTORE-UNIVERSAL-CATALOG-04-R2-EXECUTOR-REPORT.md` (E5-R2).

Se contrastó su contenido con los contratos preservados del documento base `TECHSTORE-UNIVERSAL-CATALOG-03-ARCHITECTURE-FINAL.md` únicamente como referencia de contraste. No se auditó código fuente, pruebas, infraestructura, datos ni despliegues.

La revisión se concentró en:

- las áreas A01–A05: canonicalización y colisión de huellas SHA-256, reserva global de `attributeId`, fencing `leaseId`/`leaseEpoch`, límites de tamaño y transacciones, y contabilidad E/P con reintentos;
- los criterios de aceptación AC-01 a AC-56;
- la coherencia interna de E1, E2/E3/E4 y E5 y la trazabilidad entre ellos;
- la preservación de decisiones, contratos y restricciones del documento 03.

### 1.2 Metodología

- Lectura completa y contrastada de los tres documentos R2.
- Revisión manual sección por sección de los contratos citados, las condiciones transaccionales, los límites y los criterios de aceptación.
- Comprobaciones automáticas de solo lectura sobre estructura, encabezados, referencias `§`, filas AC, estados finales y huellas SHA-256.
- Contraste de las afirmaciones de E5-R2 contra el contenido real de E1-R2 y del registro, sin aceptar como válida ninguna declaración por sí sola.
- Registro de evidencia únicamente documental. Los hechos de código mencionados en 03 son tratados como **REPORTADOS**; en esta sesión no se releyó código ni se ejecutaron pruebas.

### 1.3 Límites de la auditoría y de la evidencia

- No se modificó E1, el registro, E5, el documento 03, código, pruebas, datos, configuración, `.env`, infraestructura ni Git.
- No se ejecutaron pruebas, suites, migraciones, backfills, escrituras, consultas de escritura, despliegues ni operaciones de fase M0–M7.
- El único archivo creado por esta auditoría es este informe.
- La conformidad indicada en este informe es **documental**: significa que el requisito existe y es coherente en los documentos, no que esté implementado o ejecutado.
- Esta auditoría no constituye aprobación arquitectónica ni autorización de implementación.

---

## 2. Documentos y versiones

### 2.1 Documentos auditados

Todos los documentos declaran de forma consistente el estado **DOCUMENTO 04-R2 — CORREGIDO DOCUMENTALMENTE, PENDIENTE DE REVISIÓN Y APROBACIÓN DEL DIRECTOR**.

| Documento | Rol | Revisión / estado | Líneas | SHA-256 al inicio y al cierre de la auditoría |
|---|---|---|---:|---|
| `TECHSTORE-UNIVERSAL-CATALOG-04-ARCHITECTURE-FINAL.md` | E1 | 04-R2; estado final R2 | 1.579 | `96F7E6B4DDEB7C6724900DDED34C5787FD60D9E5E39ED16D97195ACF98F343DD` |
| `TECHSTORE-UNIVERSAL-CATALOG-04-CORRECTION-REGISTER.md` | E2/E3/E4 | 04-R2; estado final R2 | 186 | `9A6CBC0A289FC91ECEE9717AE3FBC6ED2DA48AACFBA4498993B0426DF37C4401` |
| `TECHSTORE-UNIVERSAL-CATALOG-04-R2-EXECUTOR-REPORT.md` | E5-R2 | 04-R2; estado final R2 | 159 | `D530956DA45A0426E27964D81B37129FFCF8AE32AB4EE5335847D30EAA1C4E25` |

Las huellas se verificaron antes de crear este informe y se reverificaron al cierre; no hubo cambios en los documentos auditados.

### 2.2 Documentos de contraste

| Documento | Uso en esta auditoría |
|---|---|
| `TECHSTORE-UNIVERSAL-CATALOG-03-ARCHITECTURE-FINAL.md` | Base de contraste para contratos preservados, clave de la tabla de atributos, autoridad de la asociación, cuatro tipos/prefijos, `specs`, `category-price-index` y decisiones P1–P12. |
| `TECHSTORE-UNIVERSAL-CATALOG-04-R1-EXECUTOR-REPORT.md` | Referencia histórica de E5-R1; no modificado. |

---

## 3. Veredicto ejecutivo

**El paquete 04-R2 no está listo para solicitar aprobación del Director.** Su contenido es real, está en revisión R2 y corrige de forma sustancial los defectos anteriores; sin embargo, quedan **4 hallazgos de severidad ALTO**, **4 de severidad MEDIO** y **2 de severidad BAJO** que deben corregirse documentalmente antes de una nueva revisión y aprobación.

No se identificaron hallazgos de severidad **CRÍTICO**. Los parámetros no determinables se registran separadamente en la sección 8 y no se convierten en aprobaciones implícitas.

| Severidad | Cantidad | Hallazgos |
|---|---:|---|
| CRÍTICO | 0 | — |
| ALTO | 4 | H-01, H-02, H-03, H-04 |
| MEDIO | 4 | H-05, H-06, H-07, H-08 |
| BAJO | 2 | H-09, H-10 |
| **Total** | **10** | — |

Los bloqueos principales son:

1. **H-01:** la condición de reserva global de `attributeId` no vincula la categoría ni el payload; el mismo `operationId` podría reutilizarse en otra categoría.
2. **H-02:** la recuperación de una reserva `reserved` no define condiciones CAS completas ni protección atómica frente a la segunda transacción de importación; la carrera y el reloj de cliente quedan abiertos.
3. **H-03:** el esquema del head del MANIFEST no contiene `leaseEpoch`, aunque las condiciones de fencing exigen `leaseEpoch = :epoch` y afirman que el head lo guarda.
4. **H-04:** AC-37 se contradice textualmente al exigir «agota fuente y presupuesto» y, en la misma fila, «presupuesto agotado nunca completa».

En el área A05 (contabilidad E/P y reintentos) no se detectó defecto documental; la definición es clara y el ejemplo de reintentos es consistente. Las áreas A01–A04 requieren correcciones en los términos detallados en las secciones 4 y 7.

---

## 4. Resultados por área A01–A05

| Área | Foco de auditoría | Resultado documental | Hallazgos | Motivo breve |
|---|---|---|---|---|
| A01 | Canonicalización y colisión de huellas SHA-256 | **NO CONFORME** | H-05 (MEDIO) | La canonicalización queda diferida a un contrato no fijado; no se exige comparar `valueRaw` exacto tras recuperar candidatos por huella; la colisión SHA-256 no tiene tratamiento de verificación. |
| A02 | Reserva global de `attributeId` | **NO CONFORME** | H-01, H-02 (ALTO); H-06 (MEDIO) | La condición de reserva no vincula categoría; la recuperación de reserva `reserved` es incompleta; el esquema de claves de la tabla de atributos es incoherente con 03 y §4.2.1. |
| A03 | Fencing `leaseId`/`leaseEpoch` | **NO CONFORME** | H-03 (ALTO) | El head del MANIFEST no incluye `leaseEpoch`, aunque las condiciones de §9.3.2 y AC-32/AC-45 lo exigen. |
| A04 | Límites de tamaño y transacciones | **NO CONFORME** | H-07, H-08 (MEDIO); H-09 (BAJO) | El límite de 231 bytes se basa en caracteres y no en bytes; no se analiza el límite agregado de 4 MB por transacción; la cota de 2,4 MB no está ajustada. |
| A05 | Contabilidad E/P y reintentos | **CONFORME** | — | La definición única de E/P, el tope de 3 reintentos, el presupuesto común y la prohibición de página/snapshot parcial son coherentes. |

### 4.1 Aspectos verificados que no constituyen defecto

- **A01:** la huella SHA-256 se usa para igualdad e `in`, no para orden, rangos ni prefijos sobre texto/opción; las opciones conservan `{ value, label, isActive }`; las opciones inactivas no son filtrables y se conservan para lectura; `valueRaw` existe en la entrada de valor. El defecto es la falta de canonicalización fijada y de verificación exacta, no el uso de la huella para igualdad.
- **A02:** el alta normal se plantea atómica en 3 acciones; la reserva `retired` no se reutiliza; el reintento idempotente por `operationId` está definido; la migración M4a exige reservas para todos los atributos existentes. Los defectos son H-01, H-02 y H-06.
- **A03:** se distingue correctamente la expiración temporal del lease (reloj de cliente) de la revocación efectiva por `leaseId`/`leaseEpoch`; no se atribuye a DynamoDB una hora de servidor; §9.2 exige que toda escritura/borrado de entradas pase por §9.3.2; §9.3.2 describe la ventana entre vencimiento y reclaim. El defecto es H-03 en el esquema del head.
- **A04:** los tamaños individuales declarados son manejables (head y chunks por debajo de 300 KB; producto 350 KB frente a 400 KB); el overflow de MANIFEST no trunca y se repara con lock; se exige validación por bytes serializados. Los defectos son H-07, H-08 y H-09.

### 4.2 Verificación A05: ejemplo de contabilidad E/P

La definición de §9.5 y AC-34 se verificó con el siguiente recorrido, tomado de §12.10:

1. `BatchGetItem` de 100 claves: **1 P / 100 E**.
2. Reintento tras `UnprocessedKeys` con 30 claves no procesadas: **+1 P / +30 E**; acumulado **2 P / 130 E**.
3. Si quedan 5 claves no procesadas, siguiente reintento: **+1 P / +5 E**; acumulado **3 P / 135 E**.
4. Si quedan 2 claves no procesadas, tercer reintento: **+1 P / +2 E**; acumulado **4 P / 137 E**.
5. Si tras los 3 reintentos aún quedan claves sin procesar, no existe un cuarto intento: se devuelve **`FILTER_TOO_EXPENSIVE`**, sin página parcial ni snapshot parcial.

También es correcto el agotamiento por E o P: si el presupuesto se agota antes de completar el recorrido, se detiene la operación y se devuelve `FILTER_TOO_EXPENSIVE`; no se reinicia el presupuesto por subconsulta ni por reintento. **A05: CONFORME.**

---

## 5. Resultados individuales AC-01–AC-56

Criterios de lectura de la tabla:

- **CONFORME:** el criterio existe y es coherente documentalmente; no implica prueba ejecutada.
- **CONFORME CON OBSERVACIÓN:** el criterio existe, pero depende de una corrección, de un parámetro pendiente o de una precisión de trazabilidad.
- **NO CONFORME:** el criterio tiene una contradicción, una omisión o una condición que no puede cumplirse con el esquema documentado.

| AC | Resultado documental | Observación / evidencia | Hallazgo |
|---|---|---|---|
| AC-01 | CONFORME | Categorías CRUD; `uncategorized` protegida; con productos no se borra (§4.1, §15). | — |
| AC-02 | CONFORME CON OBSERVACIÓN | Atributos con key/semanticId/tipo/required/opciones/unidad/orden/grupo/validaciones. La unicidad de `custom:<attributeId>` depende de la reserva global, afectada por H-01 y H-02. | H-01, H-02 |
| AC-03 | CONFORME | Key/label duplicados y reorder no permutacional rechazados (§4.2, §12). | — |
| AC-04 | CONFORME | `schemaRevision` en toda escritura; `schemaVersion` según §4.6. | — |
| AC-05 | CONFORME CON OBSERVACIÓN | Atributo en uso no admite destructivos; deprecación sí; la eliminación segura queda condicionada a P7. | — |
| AC-06 | CONFORME | Formulario generado; cero ramas por categoría (§6, §7, §12). | — |
| AC-07 | CONFORME | Controles de validación/persistencia y booleano tri-estado (§4.4, §6). | — |
| AC-08 | CONFORME | Cambio de categoría en edición no pierde datos; borradores por categoría (§6.4). | — |
| AC-09 | CONFORME | Heredado se abre y guarda sin requeridos nuevos (§5.2, §12). | — |
| AC-10 | CONFORME | Promoción `legacy → dynamic` conserva todo y es atómica (§4.3). | — |
| AC-11 | CONFORME | Editar metadatos no valida atributos ni falla por ellos; la barrera de mantenimiento es distinta (§4.5). | — |
| AC-12 | CONFORME | Recategorización no cambia id, tipo técnico, imágenes, garantía, stock ni precio (§4.3, §5.3). | — |
| AC-13 | CONFORME | Cuatro tipos técnicos, prefijos y GSI se preservan (§1, 03). | — |
| AC-14 | CONFORME | `specs` no se elimina ni sobrescribe en `dynamic` (§4.3). | — |
| AC-15 | CONFORME | Asociación como autoridad; proyección converge; contadores (§8.5, §9.4). | — |
| AC-16 | CONFORME | Recat sin pérdida; `discard` explícito; verificación posterior y 202/estado (§5.3, §8.4). | — |
| AC-17 | NO CONFORME | Límites de 100 acciones y 400 KB por ítem presentes, pero no se analiza el límite agregado de 4 MB por transacción; el backfill puede acercarse a él. | H-08 |
| AC-18 | CONFORME | Reorder en 1 escritura; orden coincide con `attributeOrder` (§9.4). | — |
| AC-19 | CONFORME | Codec numérico total en dominio; pruebas de negativos, cero, decimales, límites, equivalencias y fuera de dominio (§9.8, §12). | — |
| AC-20 | CONFORME | Índice converge; `pending` visible; cobertura eventual declarada; sin SLA inventado (§8.5, §9.3). | — |
| AC-21 | CONFORME | Filtros ejecutan e informan; el coste no devuelve parcial como completo (§9.5). | — |
| AC-22 | CONFORME | Chat usa categorías/atributos reales mediante tools; sin referencias fijas (§8). | — |
| AC-23 | CONFORME | Comparación por `semanticId`, tipo, unidad/dimensión, opciones, precisión y tri-estado (§8.2, §12.5). | — |
| AC-24 | CONFORME | Datos admin no ejecutan instrucciones ni cambian tools; modelo sin DB/escritura; tools read-only; campos públicos; validación server-side; escape cliente (§8.3). | — |
| AC-25 | CONFORME | Presupuesto de contexto con reducción determinista (§8.3, §12.5). | — |
| AC-26 | CONFORME | CT-01 a CT-14 con esquemas reales; V0 rechaza datos nuevos; V1 preserva desconocidos (§10, §12.2). | — |
| AC-27 | CONFORME | Rollback V1 y V0 diferenciados; V1 preserva; V0 solo con frontera total; round-trip de desconocidos (§10.5, §12.8). | — |
| AC-28 | CONFORME | Setup verifica esquema existente; no declara éxito por «ya existe»; dos ejecuciones (§9.7, §12.7). | — |
| AC-29 | CONFORME CON OBSERVACIÓN | Suite segura sin regresión y builds definidos; no ejecutada en esta auditoría ni verificable sin fase autorizada. | — |
| AC-30 | CONFORME | Informe de cierre por fase y evidencia (§16). | — |
| AC-31 | CONFORME CON OBSERVACIÓN | SYNC durable por transacción, chunks de MANIFEST recuperables y overflow sin truncar; el head del MANIFEST no incluye `leaseEpoch` necesario para el fencing. | H-03 |
| AC-32 | NO CONFORME | Exige que el worker anterior falle por `leaseId`/`leaseEpoch` tras el reclamo y que la ventana temporal se declare; el head del MANIFEST no tiene `leaseEpoch` para satisfacer la condición. | H-03 |
| AC-33 | CONFORME | Cursor HMAC con `kid`, expiración, contexto, snapshot por páginas y stream; manipulación y página faltante rechazadas (§9.6). | — |
| AC-34 | CONFORME | E/P definidos; BatchGet 100 claves = 1P/100E; reintento con 30 claves = +1P/+30E; tope de 3 reintentos; sin doble conteo dentro de una llamada; sin página ni snapshot parcial (§9.5, §12.10). | — |
| AC-35 | CONFORME CON OBSERVACIÓN | `exists=true` usa presencia; `false`/`neq` no se deducen de valores; `contains` exacto; la igualdad por huella requiere la verificación exacta de H-05. | H-05 |
| AC-36 | CONFORME CON OBSERVACIÓN | Límites de §4.2 y fan-out 500 con errores admin; la cota de clave de 231 bytes se basa en caracteres y no en bytes. | H-07 |
| AC-37 | NO CONFORME | Contradicción: «Fase A completa solo si agota fuente y presupuesto» y «presupuesto agotado nunca completa»; §12.4 y §9.5 usan la regla correcta. | H-04 |
| AC-38 | CONFORME CON OBSERVACIÓN | Eliminación no se basa en índice; barrera completa, lecturas consistentes, lock con lease y recuperación si P7; P7 sigue pendiente. | — |
| AC-39 | CONFORME | Verificación posterior de recat no se reporta como rollback; 202 y reconciliación (§5.3, §8.4). | — |
| AC-40 | CONFORME | ETag/revisión no sirven esquema obsoleto; select histórico y borradores por categoría (§5.1, §6.1–6.4). | — |
| AC-41 | CONFORME | Contrato de validación compartido y evaluadores contrastados; backend autoridad (§6.5). | — |
| AC-42 | CONFORME CON OBSERVACIÓN | Aprovisionamiento no confunde TTL con PITR; permisos, Scan y GSI sharded verificados; entorno/P8 no determinable. | — |
| AC-43 | NO CONFORME | La reserva global no vincula categoría en la condición; la recuperación de `reserved` es incompleta; el esquema de la tabla de atributos difiere entre §4.2.1/03 y §4.2.2. | H-01, H-02, H-06 |
| AC-44 | CONFORME | `schemaVersion` de entrada es histórico; consulta usa definición actual; cambios compatibles/breaking según reglas (§4.6, §9.2). | — |
| AC-45 | NO CONFORME | Exige fencing de todas las entradas y MANIFEST por `leaseId`/`leaseEpoch`; el head del MANIFEST no contiene `leaseEpoch`. La ventana temporal sí está declarada correctamente. | H-03 |
| AC-46 | CONFORME CON OBSERVACIÓN | GSI de pendientes sharded con `S` configurable; workers consultan todos; re-shard seguro; valor de `S` y leases quedan para M6/P11. | — |
| AC-47 | CONFORME | SYNC expirado se recrea/verifica desde producto y MANIFEST; nunca se asume sincronizado (§9.3.4). | — |
| AC-48 | NO CONFORME | Distingue 500/1.000/2.000 y define overflow/reparación; la clave ≤231 bytes se basa en caracteres, la cota de 2,4 MB no está ajustada y el head del MANIFEST carece de `leaseEpoch`. | H-03, H-07, H-09 |
| AC-49 | CONFORME | Snapshot completo paginado por head/página, TTL, datos cambiantes, revalidación y sin duplicados (§9.6). | — |
| AC-50 | CONFORME CON OBSERVACIÓN | Rotación HMAC con convivencia, revocación por `kid`, fallo cerrado y keyring ausente; fuente del keyring y operadores no determinables (§17.14). | — |
| AC-51 | CONFORME | Fronteras admin/chat/modelo/tools/datos/cliente; sin escritura del modelo; pruebas adversariales (§8.3, §12.5). | — |
| AC-52 | CONFORME | Entradas de presencia separadas con `entryType`; booleano `false`, multiselect vacío/ausente; `exists` correcto (§9.2, §12.4). | — |
| AC-53 | CONFORME CON OBSERVACIÓN | Flag solo se enciende/apaga con writers detenidos, drenado y re-baseline; estado mixto falla; mecanismo de coordinación no determinable (§17.15). | — |
| AC-54 | NO CONFORME | Espacios de nombres sin colisión, `#`, prefijos/base64 y huella SHA-256 de 43 caracteres; faltan canonicalización fijada y verificación de `valueRaw` tras recuperar por huella, y la cota de 231 bytes se basa en caracteres. | H-05, H-07 |
| AC-55 | CONFORME CON OBSERVACIÓN | Método, componentes y criterios de accesibilidad en §12.6; set exacto de herramientas/reglas y trazabilidad de fase pendientes (M4b); no ejecutado. | H-10 |
| AC-56 | CONFORME CON OBSERVACIÓN | Bundle medido por chunk en build contra umbral versionado; umbral numérico pendiente en M4b; 503,40 kB no se aprueba; trazabilidad de fase pendiente. | H-10 |

**Resumen:** 7 AC no conformes (AC-17, AC-32, AC-37, AC-43, AC-45, AC-48, AC-54); 13 conformes con observación (AC-02, AC-05, AC-29, AC-31, AC-35, AC-36, AC-38, AC-42, AC-46, AC-50, AC-53, AC-55, AC-56); 36 conformes documentalmente. Ninguna conformidad implica prueba ejecutada.

---

## 6. Coherencia E1–E5

### 6.1 Versiones, estados y restricciones preservadas

- Los tres documentos declaran revisión 04-R2 y estado final «CORREGIDO DOCUMENTALMENTE, PENDIENTE DE REVISIÓN Y APROBACIÓN DEL DIRECTOR».
- E1 no contiene la expresión `04-R1` ni la afirmación obsoleta «80 bytes».
- Se preservan: autoridad bilateral de la asociación; `category-price-index`; ausencia de GSI nuevo en `PRODUCTS_TABLE`; cuatro tipos técnicos y prefijos; `specs`; P1–P12 sin resolver (incluidos P5a/P5b/P5c separados); PD-01/PD-02 pendientes de ratificación; y la prohibición de considerar autorizado M0–M7.
- E5-R2 no afirma haber ejecutado pruebas ni haber modificado código, datos o infraestructura.

### 6.2 Integridad estructural y referencias

Comprobaciones automáticas de solo lectura sobre E1:

- 83 encabezados numerados.
- 23 referencias `§` únicas; **0 referencias rotas**.
- AC-01 a AC-56 presentes, continuas y sin duplicados.
- Todas las AC citadas por el registro y E5 existen en E1.
- Las únicas referencias a secciones no presentes en E1 son `§6.9`, `§8.7` y `§8.8` en la tabla A del registro y en E5; son referencias históricas a secciones del documento 03, no referencias a 04-R2.

### 6.3 Trazabilidad E2/E3/E4

- La matriz E4 contiene filas para R1 y R2 y enlaza los hallazgos con AC existentes. Las correcciones de referencias de R2-03 en C6, C16 y C17 son coherentes: C6 apunta a AC-33/AC-40/AC-49/AC-50; C16 a AC-38/AC-05; C17 a AC-17/AC-31/AC-45.
- La tabla A.2 del registro documenta R2-01 a R2-05 como PROPUESTOS, sin declararlos implementados.
- **Defecto de trazabilidad (H-10):** el registro y E5 afirman que AC-55/AC-56 fueron respaldados en «pruebas §12.6/§12.10»; sin embargo, §12.10 solo contiene una nota de que R2-03 no describe prueba ejecutable y no incluye fila R2-03. Además, E4 asigna a F6 la fase `M4b/M5`, mientras AC-55/AC-56 y §16 asignan `M4b`.

### 6.4 Contraste de E5-R2 con el contenido real

| Hallazgo E5 | Estado declarado por E5 | Resultado de esta auditoría |
|---|---|---|
| R2-01 | CONFIRMADO Y CORREGIDO | **Parcial.** Existe la reserva y el alta atómica, pero quedan H-01 (condición no vincula categoría), H-02 (recuperación incompleta) y H-06 (esquema de clave incoherente). |
| R2-02 | CONFIRMADO Y CORREGIDO | **Parcial.** La separación entre expiración temporal y revocación por epoch es correcta, pero H-03: el head del MANIFEST no guarda `leaseEpoch` exigido por las condiciones. |
| R2-03 | CONFIRMADO Y CORREGIDO | **Parcial.** AC-55/AC-56 existen y §12.6 contiene criterios; H-10: afirmación inexacta sobre §12.10 y discrepancia de fase F6. |
| R2-04 | CONFIRMADO Y CORREGIDO | **Parcial.** Se distinguen 500/1.000/2.000 y se acota la huella, pero H-05 (canonicalización/colisión), H-07 (231 bytes basados en caracteres) y H-09 (cota de 2,4 MB no ajustada). |
| R2-05 | CONFIRMADO Y CORREGIDO | **Confirmado.** La definición E/P y el ejemplo de reintentos son coherentes con §9.5, §12.3 y §12.10. |

### 6.5 Coherencia global

La estructura de E1 es internamente coherente en la mayoría de los contratos, y la mayor parte de las correcciones R1/R2 son verificables en el texto. Los defectos que impiden la aprobación son locales y corregibles documentalmente: afectan condiciones de reserva, el esquema del head del MANIFEST, la redacción de AC-37, la semántica de igualdad de texto/opción y la contabilidad de límites de tamaño. La declaración de E5 de que los hashes/AC están íntegros se confirma en los aspectos estructurales, pero no en la afirmación de que todos los hallazgos R2 estén completamente resueltos.

---

## 7. Hallazgos por severidad

### 7.1 Resumen de hallazgos

| ID | Severidad | Título | Documento / sección principal | ¿Afecta decisión pendiente del Director? |
|---|---|---|---|---|
| H-01 | ALTO | Condición de reserva no vincula categoría ni payload | E1 §4.2.2 (226–228), AC-43 | No (técnico; P7 sigue pendiente) |
| H-02 | ALTO | Recuperación de reserva `reserved` incompleta | E1 §4.2.2 (229–232), §9.3.1–9.3.2 | No (técnico) |
| H-03 | ALTO | `leaseEpoch` ausente del head del MANIFEST | E1 §9.3.2 (708, 710), §9.3.3 (733–746) | No (técnico; P6) |
| H-04 | ALTO | Contradicción textual en AC-37 | E1 §15 (1462), §12.4 (1260), §9.5 (847, 851) | No (técnico; P6) |
| H-05 | MEDIO | Canonicalización y colisión SHA-256 sin verificación exacta | E1 §9.2 (605, 621), AC-54, §17.20 | No (contrato de filtros; no PD-01/PD-02) |
| H-06 | MEDIO | Esquema de claves de tabla de atributos incoherente | E1 §4.2.1 (202), §4.2.2 (226); 03 línea 201 | No (técnico) |
| H-07 | MEDIO | Límite de 231 bytes basado en caracteres | E1 §4.2 (254, 256), §9.2 (606), §9.3.3 (759) | No (técnico) |
| H-08 | MEDIO | No se analiza el límite agregado de 4 MB por transacción | E1 §9.4 (820–827), AC-17 | No (técnico) |
| H-09 | BAJO | Cota de 2,4 MB no ajustada a la dimensión real | E1 §4.2 (260), §9.3.3 (757–760), AC-48 | No (técnico) |
| H-10 | BAJO | Trazabilidad R2-03/§12.10 y fase F6 | E2 A.2 (83); E4 F6 (138); E1 §12.10, §15, §16 | No (precisión documental) |

### 7.2 Hallazgos CRÍTICOS

No se identificaron hallazgos de severidad CRÍTICO.

### 7.3 Hallazgos ALTOS

#### H-01 — La condición de reserva no vincula categoría ni payload

- **ID:** H-01.
- **Severidad:** ALTO.
- **Documento / sección exacta:** E1 §4.2.2, líneas 226–228; AC-43, línea 1468; matriz §9.4, línea 800.
- **Cita breve / regla:** «(2) crea la reserva `state='committed'` con condición `attribute_not_exists(PK) OR (operationId = :op AND state = 'committed')`»; «El mismo `operationId` es idempotente»; «si otra transacción creó la reserva, la condición de la reserva falla y la operación se rechaza con `409 ATTRIBUTE_ID_TAKEN`».
- **Problema:** la condición de la reserva solo verifica `operationId` y `state`, pero no exige `categoryId = :categoryId` ni vincula el contenido de la solicitud. Si el mismo `operationId` se reutiliza en otra categoría con una reserva ya `committed`, la condición puede pasar y la transacción puede crear una definición en la categoría nueva con el mismo `attributeId` global. El texto de reintento tampoco exige que la categoría o el payload coincidan.
- **Consecuencia técnica:** pueden coexistir dos definiciones con el mismo `attributeId` en categorías distintas; `custom:<attributeId>` deja de ser inequívoco; la consulta o comparación semántica puede resolver contra la definición equivocada; `ATTRIBUTE_ID_TAKEN` no se garantiza; un reintento con payload alterado puede devolver un resultado incorrecto.
- **Corrección recomendada:** introducir en la condición y en la actualización de la reserva la vinculación a `categoryId` y a una huella del payload de la solicitud (o a los campos que definen la identidad del alta); exigir `categoryId = :categoryId` y `operationId = :op`; si el `operationId` existe con otra categoría o payload, rechazar el conflicto (`409`/error de idempotencia) sin escribir. Añadir pruebas con dos categorías y con el mismo `operationId` dirigido a categorías distintas.
- **¿Afecta una decisión pendiente del Director?:** No. Es una corrección técnica de la transacción condicional. La reutilización de un `attributeId` `retired` sigue requiriendo decisión expresa en P7 y no se infiere de esta corrección.

#### H-02 — Recuperación de reserva `reserved` incompleta y con carrera abierta

- **ID:** H-02.
- **Severidad:** ALTO.
- **Documento / sección exacta:** E1 §4.2.2, líneas 229–232; esquema de reserva en líneas 213–223; comparación con §9.3.1–§9.3.2, líneas 689–717; AC-43, línea 1468; §12.10, línea 1344.
- **Cita breve / regla:** «si la definición no existe y la reserva venció, se libera con una actualización condicional sobre `operationId` (o se elimina la reserva)»; «si la definición existe, la reserva se marca `committed`; no se libera»; «el vencimiento se evalúa con reloj de cliente; la garantía efectiva es el cambio de `operationId`».
- **Problema:** no se especifican las condiciones CAS exactas de la segunda transacción de importación ni de la recuperación. La liberación solo se describe como actualización condicional sobre `operationId` (o borrado), sin exigir `state='reserved'`, `categoryId`, `reservationExpiresAt` ni la ausencia atómica de la definición. El esquema no define un estado «liberada». Una recuperación puede competir con la segunda transacción de importación que confirma definición y reserva `committed` con el mismo `operationId`: si la recuperación aún puede borrar o modificar la reserva, se pierde la reserva comprometida. Además, con reloj de cliente una reserva puede considerarse vencida antes de tiempo.
- **Consecuencia técnica:** reserva eliminada o degradada con definición existente; definición huérfana o duplicada; reutilización de un `attributeId` que sigue teniendo definición; estado `reserved`/`committed` ambiguo; corrupción bajo concurrencia entre importación y recuperación.
- **Corrección recomendada:** definir transacciones condicionales completas para (a) la segunda transacción de importación: `ConditionCheck` de reserva `state='reserved'`, `operationId`, `categoryId` y vigencia, `Put` de definición con `attribute_not_exists`, y actualización de reserva a `committed` condicionada a los mismos campos; y (b) la recuperación: `ConditionCheck` de reserva `state='reserved'`, `operationId`, `categoryId`, `reservationExpiresAt` vencido y `attribute_not_exists` de la definición, seguida de la liberación o borrado en la misma transacción. Añadir un estado explícito o semántica inequívoca de liberación y prohibir tocar `committed`/`retired`. Probar interleavings y desfase de reloj.
- **¿Afecta una decisión pendiente del Director?:** No. Es una corrección técnica de protocolo; se implementaría bajo P6/P7 cuando se autoricen.

#### H-03 — `leaseEpoch` ausente en el esquema del head del MANIFEST

- **ID:** H-03.
- **Severidad:** ALTO.
- **Documento / sección exacta:** E1 §9.3.2, líneas 708 y 710; §9.3.3, esquema del head en líneas 733–746 y lectura en línea 761; AC-32, línea 1457; AC-45, línea 1470.
- **Cita breve / regla:** el `ConditionCheck` del head exige `targetIndexVersion = :N`, `leaseId = :lease`, `leaseEpoch = :epoch`; el texto afirma que «El head guarda el `leaseId` y el `leaseEpoch` del objetivo». El esquema del head solo contiene `appliedIndexVersion`, `targetIndexVersion`, `leaseId`, `knownCount`, `desiredCount`, `desiredEntries`, `chunkCount`, `chunkRefs` y `updatedAt`: no tiene `leaseEpoch`.
- **Problema:** la condición referencia un atributo inexistente en el head. La planificación, mutación de chunks, finalización y reconciliación que lean o condicionen `leaseEpoch` del head no pueden satisfacer el contrato tal como está esquematizado. La afirmación de que el head guarda `leaseEpoch` es falsa frente al propio esquema.
- **Consecuencia técnica:** todo `ConditionCheck` sobre el head falla por ausencia del atributo o queda sin efecto si se omite; el fencing del MANIFEST no puede implementarse como se describe; un worker antiguo podría no quedar bloqueado por epoch en la mutación del MANIFEST; AC-32 y AC-45 no son verificables.
- **Corrección recomendada:** añadir `leaseEpoch` al esquema del head y a todas las escrituras/actualizaciones condicionales del head (planificación, finalización, reclamo, reparación y reconciliación); documentar su actualización junto con `leaseId`; incluir la lectura de ambos campos en la doble verificación de versión; añadir pruebas de worker antiguo tras reclaim y de mutación de chunks con epoch obsoleto.
- **¿Afecta una decisión pendiente del Director?:** No. Es una corrección técnica de esquema y condiciones, dentro de P6/M6.

#### H-04 — Contradicción textual en AC-37 sobre la completitud de Fase A

- **ID:** H-04.
- **Severidad:** ALTO.
- **Documento / sección exacta:** E1 §15, línea 1462 (AC-37); contraste con §12.4, línea 1260; §9.5, líneas 847 y 851; §8.5, línea 546.
- **Cita breve / regla:** AC-37: «Fase A completa solo si agota fuente y presupuesto» y, en la misma fila, «presupuesto agotado nunca completa». §12.4: «Fase A declara `complete=true` solo si recorrió completamente su fuente dentro del presupuesto y no quedó trabajo pendiente»; «Si el presupuesto se agota antes de recorrer la fuente, ninguna fase declara completa». §9.5: «si antes de completar el recorrido se agota E o P ... se detiene y se devuelve `FILTER_TOO_EXPENSIVE`».
- **Problema:** la conjunción «agota fuente y presupuesto» es incompatible con «presupuesto agotado nunca completa». Si se agota el presupuesto antes de terminar la fuente, no se completó; si se agota la fuente dentro del presupuesto, el presupuesto no se agota necesariamente. La condición de AC-37 no describe ningún caso válido de completitud.
- **Consecuencia técnica:** criterio de aceptación ambiguo o imposible de satisfacer; un implementador podría declarar completa una Fase A con presupuesto agotado (falso positivo) o rechazar siempre la completitud (falso negativo); no se puede verificar AC-37 ni la regla de cobertura.
- **Corrección recomendada:** sustituir la redacción por: «Fase A declara completa solo si agota la fuente dentro del presupuesto, sin que E/P se agoten antes de terminar el recorrido; si el presupuesto se agota antes de recorrer la fuente, no declara completa y devuelve `FILTER_TOO_EXPENSIVE`; Fase B nunca declara completa porque su cobertura es eventual». Alinear AC-37 con §12.4 y §9.5 y añadir la prueba A17 con los dos casos (fuente agotada dentro del presupuesto y presupuesto agotado antes de la fuente).
- **¿Afecta una decisión pendiente del Director?:** No. Es una corrección de redacción y criterio; la aprobación de Fase B sigue dependiendo de P6.

### 7.4 Hallazgos MEDIOS

#### H-05 — Canonicalización no fijada y colisión SHA-256 sin verificación exacta

- **ID:** H-05.
- **Severidad:** MEDIO.
- **Documento / sección exacta:** E1 §9.2, líneas 605 y 621; §12.4, líneas 1250–1260; AC-54, línea 1479; §17.20, línea 1552; §4.2, línea 252.
- **Cita breve / regla:** «La canonicalización (normalización Unicode y recorte que fije el contrato de filtros) se aplica antes de calcularla»; «La probabilidad de colisión ... es despreciable, pero no se presenta como igualdad matemáticamente exacta»; `valueRaw` es el «valor canónico de lectura»; §17.20 solo reconoce la probabilidad de colisión, no un procedimiento de verificación.
- **Problema:** la canonicalización no está fijada en el contrato: no se define forma Unicode (NFC/NFD), recorte, colapso de espacios, mayúsculas/minúsculas ni si escritura y consulta usan la misma función. Aunque `valueRaw` se almacena, no se exige comparar el valor original o canónico tras recuperar candidatos por huella; una colisión SHA-256 (no nula) o dos formas canónicas distintas podrían devolver un candidato equivocado o perder una coincidencia. AC-54 solo comprueba espacios de nombres, formato de 43 caracteres y 231 bytes, no equivalencias Unicode ni colisión forzada.
- **Consecuencia técnica:** igualdad y `in` semánticamente inconsistentes entre escritura y consulta; falsos positivos con colisión de huella; falsos negativos con texto Unicode equivalente; imposibilidad de probar la regla de igualdad exacta; la salvedad «no es igualdad matemáticamente exacta» no define qué hacer con la colisión.
- **Corrección recomendada:** fijar una función de canonicalización única (forma Unicode, recorte y política de mayúsculas) en el contrato de filtros y aplicarla en escritura y consulta; almacenar `valueRaw` canónico; tras consultar por `valueCode`, verificar la igualdad exacta de `valueRaw` antes de devolver el candidato y definir el tratamiento de colisión (descartar el falso candidato y, si procede, resolver por otra vía). Añadir pruebas de equivalencias Unicode (NFC/NFD, recorte, mayúsculas) y de colisión forzada.
- **¿Afecta una decisión pendiente del Director?:** No. Es una precisión técnica del contrato de filtros; no modifica P1–P12 ni PD-01/PD-02.

#### H-06 — Esquema de claves de la tabla de atributos incoherente entre §4.2.1/03 y §4.2.2

- **ID:** H-06.
- **Severidad:** MEDIO.
- **Documento / sección exacta:** E1 §4.2.1, línea 202; §4.2.2, línea 226; §9.1, línea 557; `TECHSTORE-UNIVERSAL-CATALOG-03-ARCHITECTURE-FINAL.md`, línea 201; §9.4, línea 800; AC-43, línea 1468.
- **Cita breve / regla:** E1 línea 202: «La clave de la tabla de atributos sigue siendo `(categoryId, attributeId)`». E1 línea 226: «crea la definición `PK=CAT#<categoryId>`, `SK=ATTR#<attributeId>`». 03 línea 201: «Tabla `CATALOG_CATEGORY_ATTRIBUTES_TABLE`: PK = `categoryId`, SK = `attributeId`». §9.1 declara que se conservan las tablas de 03.
- **Problema:** el documento afirma simultáneamente que la clave sigue siendo `(categoryId, attributeId)` y que la definición se escribe con `PK=CAT#<categoryId>`, `SK=ATTR#<attributeId>`. No se define si es la misma tabla con otro formato de clave, una tabla nueva o una migración. Las condiciones de escritura, la lectura y la migración M4a dependen de esa clave.
- **Consecuencia técnica:** una implementación podría escribir/leer con la clave antigua y otra con la nueva; definiciones duplicadas o no encontradas; condiciones de alta y migración de reservas inconsistentes; imposibilidad de verificar el esquema real de la tabla.
- **Corrección recomendada:** fijar un único esquema y actualizar todas las referencias: mantener `(categoryId, attributeId)` con la reserva en otra partición, o declarar expresamente el cambio a `PK=CAT#...`/`SK=ATTR#...` con su migración y compatibilidad con las tablas de 03. Reflejarlo en §4.2.1, §4.2.2, §9.1, §9.4, §12 y AC-43.
- **¿Afecta una decisión pendiente del Director?:** No. Es una corrección técnica de esquema; el alcance de la migración M4a deberá reflejarse cuando se autorice la fase.

#### H-07 — Límite de 231 bytes basado en caracteres y no en bytes

- **ID:** H-07.
- **Severidad:** MEDIO.
- **Documento / sección exacta:** E1 §4.2, líneas 254 y 256; §9.2, línea 606; §9.3.3, línea 759; AC-48, línea 1473; AC-54, línea 1479; §17.22, línea 1554.
- **Cita breve / regla:** «`categoryId` y `productId` | 64 caracteres; sin `#`»; «con `categoryId`/`productId` ≤64, `attributeKey` ≤40 y `valueCode` ≤43, una clave de índice ... no supera **231 bytes**»; «El head ... y los chunks ... cada clave del MANIFEST mide ≤231 bytes»; existe rechazo de runtime `INDEX_KEY_TOO_LARGE`.
- **Problema:** la cota de 64 se expresa en caracteres, no en bytes, y el cálculo de 231 bytes presupone ASCII (PK de 118 bytes + separador + SK de 112 bytes). Un `categoryId` o `productId` no ASCII de 64 caracteres UTF-8 puede superar 64 bytes y hacer que la clave exceda 231 bytes. El rechazo de runtime existe, pero la cota declarada y el dimensionado del MANIFEST no quedan garantizados por contrato.
- **Consecuencia técnica:** IDs aceptados por el límite de caracteres pueden fallar al indexar o al planificar el MANIFEST; chunks o head pueden superar los tamaños esperados si no se valida por bytes; comportamientos distintos entre entornos/importaciones; la afirmación «≤231 bytes» no se sostiene para todos los IDs admitidos.
- **Corrección recomendada:** definir límites en bytes UTF-8 o restringir `categoryId` y `productId` a ASCII seguro (`[A-Za-z0-9._:-]` o gramática equivalente) y expresar el límite como bytes; recalcular y documentar la fórmula de 231 bytes; validar el tamaño en bytes antes de cualquier mutación y en la importación; añadir pruebas con IDs multibyte.
- **¿Afecta una decisión pendiente del Director?:** No. Es una corrección técnica de límites y validación.

#### H-08 — No se analiza el límite agregado de 4 MB por transacción

- **ID:** H-08.
- **Severidad:** MEDIO.
- **Documento / sección exacta:** E1 §9.4, líneas 820–827; AC-17, línea 1442; §12.3, línea 1246; §9.4, línea 804; §4.2, línea 258.
- **Cita breve / regla:** «Ninguna `TransactWriteItems` supera 100 acciones ni ningún ítem los 400 KB»; el backfill se define como «10 Updates de producto/transacción | +10 Updates SYNC | +1 ConditionCheck ... | 20 + C»; el tamaño del ítem de producto es «350 KB (deja margen frente a 400 KB)».
- **Problema:** la matriz solo comprueba número de acciones (100) y tamaño por ítem (400 KB), pero no el límite agregado de DynamoDB para una transacción (4 MB). Un backfill de 10 productos cercanos a 350 KB (3,5 MB solo de productos) más 10 registros SYNC y los `ConditionCheck` puede acercarse o superar el agregado; tampoco se evalúa el agregado en finalización/planificación. La afirmación de AC-17 «lotes recalculados» no incluye una fórmula de bytes agregados.
- **Consecuencia técnica:** la transacción puede ser rechazada en runtime por tamaño agregado aunque cada ítem y el número de acciones cumplan; el backfill falla o requiere reintentos imprevistos; la aceptación AC-17 no queda demostrada; el margen de seguridad de 350 KB no es suficiente por sí solo.
- **Corrección recomendada:** añadir a §9.4 y AC-17 el presupuesto de bytes agregados por transacción (suma de ítems serializados más overhead, con margen de seguridad); recalcular el lote máximo de backfill y de finalización en función de ese presupuesto; documentar la fórmula y probar transacciones cerca del límite.
- **¿Afecta una decisión pendiente del Director?:** No. Es una corrección técnica de capacidad; puede ajustar el tamaño de lote operativo, no una decisión P.

### 7.5 Hallazgos BAJOS

#### H-09 — Cota de 2,4 MB no ajustada a la dimensión real

- **ID:** H-09.
- **Severidad:** BAJO.
- **Documento / sección exacta:** E1 §4.2, línea 260; §9.3.3, líneas 757–760; AC-48, línea 1473.
- **Cita breve / regla:** «2.000 claves y 2,4 MB (8 chunks × 300 KB)»; «El límite duro es doble: 2.000 claves y 2,4 MB serializados»; cada chunk ≤250 claves y ≤300 KB; cada clave ≤231 bytes.
- **Problema:** con 2.000 claves de ≤231 bytes, el máximo bruto es 462.000 bytes (muy inferior a 2,4 MB), y un chunk de 250 claves ronda 57,75 KB (muy inferior a 300 KB). La cifra de 2,4 MB y el límite de 300 KB son cotas conservadoras, no dimensionadas a partir del máximo real; pueden inducir a error sobre el margen efectivo.
- **Consecuencia técnica:** no hay un defecto de seguridad, pero el dimensionado y las alertas pueden ser engañosos; los umbrales de overflow podrían no alcanzarse con el máximo de claves o dispararse antes de lo esperado; la documentación sugiere una precisión que no tiene.
- **Corrección recomendada:** rotular expresamente 2,4 MB y 300 KB como cotas conservadoras, o sustituirlas por el máximo calculado más overhead de serialización; unificar unidades (MB decimal/MiB) y mantener la validación por bytes serializados; añadir prueba con el máximo real de claves y bytes.
- **¿Afecta una decisión pendiente del Director?:** No. Es una precisión documental y de dimensionado.

#### H-10 — Trazabilidad de R2-03/§12.10 y fase de F6

- **ID:** H-10.
- **Severidad:** BAJO.
- **Documento / sección exacta:** E2 (registro) A.2, línea 83; E4 F6, línea 138; E5-R2, líneas 32, 61–63; E1 §12.10, líneas 1338–1349; §15, líneas 1480–1481; §16, línea 1527.
- **Cita breve / regla:** el registro afirma que AC-55/AC-56 «se añaden en E1 §15 y en pruebas §12.6/§12.10»; E1 §12.10 solo contiene la nota «R2-03 es una corrección documental ... no describe una prueba ejecutable» y no tiene fila R2-03; E4 asigna F6 a «M4b/M5», mientras AC-55/AC-56 y §16 lo asignan a M4b.
- **Problema:** se atribuye a §12.10 un respaldo de pruebas que no existe y la fase de F6 no coincide entre la matriz E4 y los criterios de aceptación/§16.
- **Consecuencia técnica:** confusión de trazabilidad y de puerta de fase para accesibilidad/bundle; no hay defecto funcional en AC-55/AC-56, pero la evidencia documental queda imprecisa.
- **Corrección recomendada:** corregir la afirmación para indicar que AC-55/AC-56 se respaldan en §12.6 y en §15; si se quiere mantener R2-03 en §12.10, añadir una fila documental que indique expresamente que no es una prueba ejecutable, o retirar la referencia a §12.10. Unificar la fase F6/AC-55/AC-56 y §16 en M4b (o en el rango que se decida) y reflejarlo en E4 y E5.
- **¿Afecta una decisión pendiente del Director?:** No. Es una corrección de trazabilidad; si el Director usa la fase para planificación, conviene que la asignación sea uniforme.

---

## 8. NO DETERMINABLES

Los siguientes elementos no pueden resolverse con la documentación disponible y no se convierten en hallazgos ni en aprobaciones. Se mantienen como pendientes de evidencia, medición o decisión en las fases que correspondan.

| Elemento no determinable | Motivo / fase | Tratamiento en el paquete |
|---|---|---|
| Volumen, calidad de `specs` y categorías custom reales (N1/N2/N3) | Requiere M0 | Umbrales de Fase A/B son propuestas; no se asumen datos reales. |
| Estado real de `attributeId` legados, duplicados y atributos sin reserva | Requiere M0/migración M4a | §17.17; no se puede afirmar que la migración de reservas esté completa. |
| Entorno real, backups y PITR (N4/P8) | Requiere verificación de infraestructura | No determinable; no se confunde TTL con PITR. |
| Flags reales de chat en despliegue (N5) | Requiere entorno/despliegue | No determinable; no se afirma cobertura. |
| Latencia de sincronización y coste real de snapshots (N7/P11) | Requiere medición | No hay SLA aprobado. |
| Desfase de reloj entre workers y latencia de reclamo | Requiere medición M6/P11 | La ventana de lease se declara; no se promete exclusión en tiempo real. |
| Tamaño real de claves e IDs importados | Requiere datos reales/M0 | La cota de 231 bytes es derivada; no se inspeccionaron datos. |
| `S` (shards), duración/renovación de leases y tamaño de lotes | Requiere volumen/medición M6/P11 | Valores configurables; no determinables. |
| Fuente del keyring HMAC, identidad de operadores y procedimiento de despliegue | Requiere decisión operativa/seguridad | No determinable; el keyring no está en tablas ni scripts. |
| Fuente común del flag del índice y mecanismo para impedir estado mixto | Requiere decisión operativa | No determinable; sin ello no se enciende. |
| Coste y ventana de mantenimiento de la reparación del MANIFEST | Requiere inventario/medición | No determinable; el paquete exige lock y reparación. |
| Umbral numérico de bundle y set exacto de herramientas/reglas de accesibilidad | Requiere M4b | No determinable; 503,40 kB no es umbral aprobado. |
| Desglose exacto de acciones de purga de producto | Requiere enumerar el lifecycle vigente al implementar | Hoy NO DETERMINABLE documentalmente (§9.4). |
| Funcionamiento real en producción, ejecución de pruebas/migraciones | No ejecutado en esta auditoría | No se afirma que la arquitectura funcione en producción. |

---

## 9. Decisiones bajo autoridad del Director

Las siguientes decisiones siguen reservadas al Director y no se han resuelto ni inferido en esta auditoría:

1. **Aprobación del paquete 04-R2:** no procede mientras no se corrijan H-01 a H-10 y se realice una nueva revisión. La auditoría no aprueba la arquitectura.
2. **P1–P12:** todas siguen pendientes en los términos de E1 §14, incluidos:
   - P1/P9/P10: modelo de tipo técnico, autoridad y prefijos de ID.
   - P2: publicación.
   - P3: estrictez de atributos en productos heredados.
   - P4: visibilidad de categorías inactivas.
   - P5a/P5b/P5c: backfill de atributos, proyección `categoryId` y carga del índice, por separado.
   - P6: Fase B, SYNC, GSI sparse sharded, MANIFEST en chunks, snapshots por páginas y fencing.
   - P7: eliminación segura de atributos con barrera, lock con lease y recuperación.
   - P8: entorno, backups y PITR.
   - P11: consistencia, `S` y leases.
   - P12: retirada futura de la asociación.
3. **PD-01/PD-02:** pendientes de ratificación expresa.
4. **Reutilización de un `attributeId` retirado:** exigiría decisión expresa del Director en el marco de P7 y una migración de comparaciones; no se asume por la existencia de la reserva `retired`.
5. **Umbral numérico de bundle y reglas exactas de accesibilidad:** deben fijarse en M4b; la cifra histórica de 503,40 kB no se considera umbral aprobado.
6. **Restricciones de alcance:** la auditoría no autoriza M0–M7, no inicia implementación y no autoriza migraciones, escrituras ni pruebas de fase.

Las propuestas técnicas de §4.2.2 (reserva global), `leaseEpoch`, huella SHA-256 y límites por bytes son mecanismos técnicos propuestos; no son decisiones del Director ni equivalen a aprobación. La corrección de H-01 a H-10 debe ser realizada por el autor documental y someterse a nueva revisión antes de solicitar aprobación.

---

## 10. Recomendación final

Se recomienda **no aprobar** el paquete 04-R2 en su estado actual y solicitar una corrección documental que resuelva, por este orden:

1. **Bloqueos ALTOS:** H-01 (condición de reserva vinculada a categoría/payload), H-02 (recuperación de reserva `reserved` con CAS completos y sin carrera), H-03 (`leaseEpoch` en el head del MANIFEST y en sus escrituras) y H-04 (redacción de AC-37).
2. **Hallazgos MEDIOS:** H-05 (canonicalización fijada y verificación exacta de `valueRaw`), H-06 (esquema único de la tabla de atributos), H-07 (límites de 64 bytes/231 bytes en bytes) y H-08 (presupuesto agregado de 4 MB por transacción).
3. **Hallazgos BAJOS:** H-09 (ajustar o rotular la cota de 2,4 MB) y H-10 (trazabilidad R2-03/§12.10 y fase de F6).

La corrección debe mantener el alcance documental, no implementar código ni ejecutar pruebas, y volver a auditarse de forma focalizada en los hallazgos y en los AC afectados (AC-02, AC-17, AC-31, AC-32, AC-35, AC-36, AC-37, AC-43, AC-45, AC-48, AC-54, AC-55 y AC-56). Hasta entonces no debe solicitarse aprobación del Director ni autorizarse ninguna fase M0–M7.

**C. REQUIERE CORRECCIONES**