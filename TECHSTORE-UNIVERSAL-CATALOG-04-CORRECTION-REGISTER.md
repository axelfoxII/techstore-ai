# TECHSTORE-UNIVERSAL-CATALOG-04-R2 — Registro de correcciones y trazabilidad

**Documento normativo asociado:** `TECHSTORE-UNIVERSAL-CATALOG-04-ARCHITECTURE-FINAL.md`  
**Documento base:** `TECHSTORE-UNIVERSAL-CATALOG-03-ARCHITECTURE-FINAL.md`  
**Revisión:** 04-R2, corrección documental de A01–A18 (R1) y de los hallazgos R2-01–R2-05.  
**Estado:** DOCUMENTO 04-R2 — CORREGIDO DOCUMENTALMENTE, PENDIENTE DE REVISIÓN Y APROBACIÓN DEL DIRECTOR.  
**Naturaleza:** documental. No implementa ni autoriza fases.

---

## A. Registro de correcciones (E2)

La columna «Decisión» solo puede contener una decisión existente del Director; una necesidad técnica no se convierte en aprobación.

**Alcance:** todas las soluciones, campos, protocolos, límites y pruebas de estas tablas son **PROPUESTOS**. Las verificaciones de código pertenecen al documento 03 y se tratan como **REPORTADAS** en esta sesión documental. Las secciones A.1 y A.2 registran las correcciones de las auditorías A01–A18 (R1) y R2-01–R2-05 (R2); no se ha ejecutado código ni prueba.

| ID | Hallazgo / sección 03 | Corrección incorporada en 04 | Solución elegida | Alternativas descartadas y motivo | Decisión pendiente |
|---|---|---|---|---|---|
| **C1** | `SYNC` podía no existir si el proceso se interrumpía; §9.2–9.4 | §9.3: producto + SYNC en la misma transacción; MANIFEST en chunks; GSI sparse sharded; reintentos y reconciliación | SYNC atómico con producto, MANIFEST en tabla de índice, GSI para descubrimiento | Marcar `pending` sin outbox: pierde trabajo. TTL en pendientes: puede perder trabajo. Scan global de pendientes: coste no acotado | P6 para habilitar índice/SYNC/GSI; P11 para objetivo |
| **C2** | Concurrencia entre workers no definida; §9.4 | §9.3: lease, condición por `indexVersion`, finalización condicional, fencing SYNC/MANIFEST, MANIFEST con unión de claves; §9.2 campos de versión | Workers con lease y escrituras condicionales; el antiguo no puede finalizar ni pisar versión nueva | Un lock global por producto no persistente: no sobrevive a fallos. Escrituras sin condición: pisan versiones | P6 |
| **C3** | Entradas sin versión/estado completos; `isActive` mezclaba estados; §9.2 | §9.2: campos `indexVersion`, `schemaVersion`, `productStatus`, `attributeStatus`, `entryState`; separación de los cuatro estados; entradas solo de productos activos | Estado separado por entidad; `schemaRevision` en categoría, no en entrada; cambios index-compatible no reescriben entradas | Un único `isActive`: confunde producto, atributo, categoría y entrada. Reindexar por cualquier cambio de label: coste innecesario | P6; política de limpieza de deprecados vía P7 |
| **C4** | `FilterExpression` sobre `isActive` no reduce capacidad; §9.2/9.5 | §9.2 y §9.5: índice solo de activos; baja lógica elimina entradas; validación contra producto real; no se usa el filtro como optimización | Eliminación física de entradas derivadas al desactivar; validación de candidatos | Mantener entradas inactivas y filtrar: capacidad y datos históricos. Retención auditiva en el índice: el índice no es fuente de auditoría | P6 |
| **C5** | Codificación signo/exponente/mantisa insuficiente; §9.2/AC-19 | §9.8: dominio decimal ±1e6, 0..6 decimales, escalado entero, `OFFSET=1e15`, hex fijo 16, sin redondeo | Código entero escalado de orden total, con BigInt y validación decimal estricta | Mantisa flotante: orden total difícil de demostrar. Redondeo a décimas fijas: cambia valores. Signo/exponente sin dominio: no verificable | No nueva; el dominio es propuesta técnica sujeta a revisión |
| **C6** | Cursor multiparte incompleto; `ctxHash` no era firma; §9.6 | §9.6: modos stream/snapshot, snapshot por head/páginas, HMAC-SHA-256 con `kid`, contexto completo, expiración, invalidación por esquema | HMAC + snapshot paginado respaldado por índice; deduplicación de IDs; orden global tras materialización acotada | SHA-256 como firma: no autentica. Cursor con lista de IDs: excede URL. Paginar en memoria: no reproducible. Reordenar cada subconsulta sin merge: no mantiene orden global | P6 para snapshots; keyring HMAC es requisito del cursor, fuente NO DETERMINABLE |
| **C7** | Fase A sin definición de evaluados/devueltos/páginas; §9.5 | §9.5: E≤2.000, P≤20, Query/Scan≤10, BatchGet 100, UnprocessedKeys, acumulación, error sin parcial | Presupuesto común por petición y por modo; cursor solo con conjunto completo o stream autorizado | Devolver lo encontrado al agotar budget: página incompleta. Paginar en memoria: coste y memoria no acotados | P6 para Fase B; P11 para medición |
| **C8** | `neq`/`exists`/`contains`/`in` sin universo ni semántica exacta; §8.2/9.5 | §8.1: presencia explícita, universo de categoría, `contains` exacto, `in` multi-consulta deduplicada, rechazo de incompatibles | `exists=true` con presencia; `exists=false`/`neq`/conjunto exacto en Fase A o rechazo; `contains` por opción | `exists` inferido de valores: confunde ausencia. `contains` por substring: falsos positivos. `neq` sin universo: resultados inventados | P6 y presupuesto; no crea decisión nueva |
| **C9** | Sin límites de fan-out/tamaño; 100 atributos ≠ 100 entradas; §4.2 | §4.2: 100 atributos, 50 opciones, 20 multiselect, 500 entradas/producto, límites de texto y 350 KB; fórmula de fan-out y errores | Contadores derivados verificados en servicio; rechazo con error específico; no truncar | Asumir 100 entradas por producto: subestima fan-out. Truncar valores: pérdida. Aceptar 400 KB sin margen: fallo de escritura | No nueva; los límites son propuesta técnica |
| **C10** | Asociación autoridad pero sin validar resultados ni evitar omisiones; §8.8/9.1 | §8.5: índice sincronizado desde asociación; validación de producto/asociación/versión; cobertura eventual; no se afirma completitud | Autoridad de asociación, validación por candidato, cobertura explícita y reconciliación | Confiar en `categoryId`: proyección. Confiar en el índice: pending/obsoleto. Ocultar resultados incompletos: falsa completitud | P6; P11 para umbral/medición |
| **C11** | `compatKey` producía equivalencias falsas por nombre; §8.3 | §8.2: `semanticId`, tipo, dimensión/unidad, opciones, precisión y conversión; `key` ya no identifica semántica | Identidad semántica explícita y comparación conservadora | `key / type / unit`: falsea conceptos. Comparar por label: cambia con i18n. Convertir con redondeo implícito: falsa igualdad | No nueva; semanticId debe ratificarse en revisión |
| **C12** | Saneamiento por patrones presentado como defensa suficiente; §8.4 | §8.3: datos separados, no interpolar admin en sistema, tools acotadas, validación estructural/server-side, escape contextual y registro; no borrar contenido legítimo | Separación de instrucciones/datos y autoridad server-side; saneamiento como complemento | Eliminar `{{ }}`/`ignore previous` en escritura: borra contenido legítimo y no protege. Confiar en el prompt: no es control de seguridad | No nueva |
| **C13** | V1 «ignora» desconocidos y puede eliminarlos al reescribir; §10.2/10.5/12.2 | §10.1: V1 `.passthrough()`, raw/merge, preservación en PATCH/jobs/round-trip y rollback; CT-08/09/11/13 | Preservación explícita de campos desconocidos en todos los caminos de reescritura | Solo `.passthrough()` en lectura: se pierde al escribir. `strip` y reserializar: pérdida. Fixtures parciales: no cubren jobs | No nueva |
| **C14** | Frontera V0 limitada a `attributesOwner`; §10.5 | §10.2: lista completa de campos de producto/categoría, `category:null`, estados y formatos; verificación de productos y categorías con V0 | Comprobación total con esquemas V0 versionados; no un campo centinela | Comprobar solo `attributesOwner`: permite rollback con datos ilegibles. Comprobar solo tablas: no detecta campos. Comprobar solo producto: omite categorías | No nueva |
| **C15** | Productos `pending` desaparecían del catálogo público; §9.4/12.7 | §8.5 y §9.5: visibilidad global por producto/estado, no por índice; cobertura eventual en filtros; comparación directa; admin visible | Separar visibilidad, disponibilidad para filtros, comparación y estado de sync | Ocultar globalmente: pérdida innecesaria. Mostrar filtros como completos: falso negativo. Bloquear toda lectura: degradación innecesaria | P6/P11 para cobertura y SLA |
| **C16** | Eliminación de atributo se basaba en índice eventual; §6/9/R13 | §9.9: solo P7; barrera total, lock con lease, barrido consistente autoritativo de productos/legacy/specs, recuperación, liberación | Lock + scan completo de la asociación; índice no decide; si hay valor, no se borra | `Limit 1` o consulta al índice: falso negativo. Borrar sin lock: carrera con escrituras. Cascada: pérdida | P7 |
| **C17** | Recuentos sin enumerar acciones reales; §9.3/12.3/AC-17 | §9.4: matriz con Put/Update/Delete/ConditionCheck, SYNC, contadores, asociación, backfill, fencing, barrera y lock; límite 100 y no duplicar ítems | Contabilidad por operación y separación de transacciones de sync | Mantener cifras narrativas sin desglose: no verificable. Incluir índice en transacción base: supera límites | P6/P7 para las acciones condicionadas |
| **C18** | Verificación posterior con 500 parecía revertir; §8.7/11 | §8.4 y §5.3: estado `recatVerification`, 202, reconciliación, transacción de verificación separada | Registrar estado post-commit; no devolver 500 como rollback; reconciliación posterior | Devolver 500: induce reintento. Revertir con compensación: riesgo de pisar. Ignorar discrepancia: silencio | No nueva; reconciliación en M4b/M6 |
| **F1** | ETag/caché no reflejaban toda revisión; §6.2–6.6 | §5.1/§6.1: ETag con `schemaVersion`+`schemaRevision`, caché por revisión, 304, revalidación | Revisión obligatoria en toda escritura y ETag compuesto | ETag solo con schemaVersion: label antiguo. TTL sin revalidación: obsoleto. Solo invalidación local: otros clientes | No nueva |
| **F2** | Select no podía mostrar valor histórico si la opción se desactivaba; §6.4 | §4.2/§5.1/§6.2: schema devuelve todas las opciones con `isActive`; valor actual es opción histórica read-only | Incluir opciones inactivas en el contrato; no seleccionables salvo valor actual | Depender de opción no devuelta: pierde valor. Etiquetar por value: no muestra label legible | No nueva |
| **F3** | `SCHEMA_CHANGED` sin protocolo de conciliación; §6.6 | §5.2/§6.3: expected version/revision; diff por atributo/opción/unidad/required/deprecated/order; conservación sin auto-save | Preservar entrada y exigir confirmación; no reenviar datos incompatibles | Descartar entrada: pérdida. Reintentar automáticamente: guarda contra esquema no visto | No nueva |
| **F4** | Cambio de categoría descartaba borrador de alta; §6.5 | §6.4: borradores por categoría en memoria/localStorage; descarte explícito | Conservación por categoría y restauración | Descartar inmediatamente: pérdida. Un único borrador: colisión entre categorías | No nueva |
| **F5** | «Una sola tabla de textos» podía ser dos implementaciones manuales; §6.4/12.4 | §6.5: contrato JSON versionado de reglas y mensajes; backend y frontend con evaluadores genéricos y corpus común; backend autoridad | Fuente compartida de reglas/mensajes; dos evaluadores expresamente declarados | Afirmar una sola implementación: falso. Compartir solo tests: no evita deriva. Backend solo en cada pulsación: UX degradada | No nueva |
| **F6** | Accesibilidad/bundle como promesa; §6.9 | §6.6/§12.6: pruebas de teclado/foco/aria-live y presupuesto medido; lazy loading | Criterios verificables y cifra de build, no promesa | Mantener solo afirmación: no medible. Cargar todo eager: riesgo de presupuesto | No nueva |
| **Infra** | Setup podía reportar éxito por recurso existente; PITR/TTL confundidos; §9.7 | §9.7: Describe/compare, fallo por tabla incompatible, GSI/TTL/PITR separados, permisos mínimos, Scan acotado, SYNC sin TTL | Verificación activa de esquema y configuración; scripts idempotentes pero no complacientes | CreateTable exitoso sin verificar: falso éxito. `UpdateTimeToLive` como PITR: error de concepto. Scan sin límite: coste | P8 para entorno/PITR; P6 para tablas/GSI |
| **Pruebas** | CT/AC no cubrían durabilidad, concurrencia, round-trip, snapshots, límites, V0 total; §12/15 | §12: CT-01..CT-14, pruebas de sync, concurrencia, cursores, filtros, límites, infraestructura y E2E 9–16; AC-31..AC-54 | Suite contractual y pruebas de propiedad; cifras históricas no reejecutadas | Mantener CT-01..07 con mocks: no prueba preservación. Declarar verde sin ejecución: prohibido | Autorización de fase futura |

---

## A.1 Auditoría R1 — Hallazgos A01–A18 (E2)

Cada fila indica ubicación en 04-R1, problema, corrección, justificación y estado. El estado es documental; ninguna corrección se presenta como implementada.

| ID | Ubicación | Problema | Corrección | Justificación | Estado |
|---|---|---|---|---|---|
| **A01** | §4.2, §4.2.1 | Regex no admitía `custom:<attributeId>`; el prefijo podía colisionar o no ser inequívoco | Gramática `namespace:term`; `custom:<attributeId>` exige `attributeId` válido y globalmente único; errores `INVALID_SEMANTIC_ID`/`SEMANTIC_ID_COLLISION` | Hace válida la gramática y evita identidades ambiguas sin truncar ni hashear en silencio | Corregido documentalmente; PROPUESTO |
| **A02** | §4.6, §9.2 | `schemaVersion` de entrada podía leerse como versión vigente o puerta de igualdad | Se define como valor histórico; la consulta usa definición actual; cambios compatibles no invalidan; cambios breaking con valores se bloquean | Evita reinterpretar valores y falsos rechazos por una versión histórica | Corregido documentalmente; PROPUESTO |
| **A03** | §9.3.2 | La condición por `indexVersion` no impedía resucitar una entrada ausente | Toda entrada se cerca con `ConditionCheck` de SYNC y MANIFEST; lease, `indexVersion` y condiciones; batches 98+2 | La ausencia de entrada no tiene versión; hace falta una barrera externa | Corregido documentalmente; PROPUESTO |
| **A04** | §9.3.2, §9.3.3 | Las mutaciones del MANIFEST no estaban cercadas en cada operación | Toda mutación de head/chunks se cerca con `ConditionCheck` de SYNC o con la actualización condicional del SYNC; head guarda `leaseId`; planificación atómica | Un worker antiguo no puede cambiar el objetivo ni dejar chunks incoherentes | Corregido documentalmente; PROPUESTO |
| **A05** | §9.1, §9.3.1 | GSI de pendientes con una única partición `PENDING` | Hash por `productId` con `S` shards; workers consultan todos; `S` configurable y re-shard controlado | Evita partición caliente y permite escalar sin asumir volumen | Corregido documentalmente; PROPUESTO; `S` NO DETERMINABLE |
| **A06** | §9.3.4 | No había conducta definida ante SYNC expirado/ausente | Reconciliación que verifica MANIFEST o recrea SYNC; TTL solo para synced; no se infiere sincronizado | Un SYNC de retención no es fuente de verdad; evita trabajo perdido | Corregido documentalmente; PROPUESTO |
| **A07** | §9.3.3, §9.9.3 | MANIFEST en una lista podía superar 400 KB o crecer sin límite | Head + 8 chunks × 250 = 2.000 claves; exceso = `MANIFEST_OVERFLOW`, sin truncar; reparación con lock | Acota el ítem y evita truncamiento o corrupción silenciosa | Corregido documentalmente; PROPUESTO |
| **A08** | §9.5 | Presupuesto ambiguo sobre BatchGet, reintentos y consultas | E≤2.000, P≤20, Query/Scan≤10; BatchGet 100 claves=1P/100E; reintentos y GetItem contabilizados; shared | Un presupuesto coherente que no confunde páginas con claves | Corregido documentalmente; PROPUESTO |
| **A09** | §9.9 | Barrera limitada a atributos, sin lecturas consistentes ni recuperación del lock | Barrera de todas las escrituras de producto, lecturas consistentes, lock con lease, takeover y fencing; 409 si hay valores | Evita falsos negativos y carreras; un lock abandonado no libera escrituras | Corregido documentalmente; PROPUESTO; P7 |
| **A10** | §9.6 | Snapshot como lista única de 2.000 IDs y paginación incierta | Head + páginas de 200, máximo 10; cursor page/offset; TTL; revalidación; sin datos nuevos | Acota tamaño y define paginación, fin y cambios de datos | Corregido documentalmente; PROPUESTO |
| **A11** | §9.3.1, §9.3.2 | Un worker con lease vencido podía seguir ejecutando | `leaseId`, `leaseExpiresAt > now`, renovación y ConditionCheck en cada lote; reclaim con token nuevo | El lease vencido no confirma aunque no haya sido reclamado | Corregido documentalmente; PROPUESTO |
| **A12** | §10.5 | Rollback V1 y V0 podían confundirse operativamente | Tablas y pasos separados; V1 preserva, V0 exige frontera y puede requerir migración | Son destinos con prerrequisitos y efectos distintos | Corregido documentalmente; PROPUESTO |
| **A13** | §9.10, §9.6.2 | Rotación/revocación HMAC no tenía procedimiento | Keyring con `kid`, convivencia ≥24h, revocación por `kid`, fail closed, sin secretos en logs | Evita tokens eternos y define el compromiso de clave | Corregido documentalmente; PROPUESTO; keyring NO DETERMINABLE |
| **A14** | §8.3 | La defensa se quedaba en saneamiento textual | Fronteras admin/modelo/tools/datos/cliente; sin DB/escritura en modelo; tools read-only; campos públicos; pruebas adversariales | El control es de privilegios, no de detectar texto malicioso | Corregido documentalmente; PROPUESTO |
| **A15** | §9.2, §8.1 | `valueType` incluía `presence` y los campos no eran inequívocos | `entryType`, sin `valueType/valueRaw/valueCode` en presencia; una presencia por atributo con valor; presence PK/SK separados | Separa semántica y evita inferencias erróneas de `exists` | Corregido documentalmente; PROPUESTO |
| **A16** | §10.4 | Reactivación del flag sin re-baseline; transición en caliente | Apagado con drenado, encendido con re-baseline, escritores detenidos, estado mixto falla cerrado | Evita cambios con SYNC omitido y pérdida de deuda | Corregido documentalmente; PROPUESTO; mecanismo de coordinación NO DETERMINABLE |
| **A17** | §12.4 | Condición de cobertura invertida (`si el presupuesto no se agotó`) | Fase A completa solo si agota fuente; Fase B nunca completa; presupuesto agotado no completa | Corrige la lógica de completitud | Corregido documentalmente; PROPUESTO |
| **A18** | §9.2, §9.8 | Valores y presencia compartían partición y podían colisionar | PK `#VAL`/`#PRESENCE`; SK `V#<tag>#...#productId` / `P#<productId>`; `valueCode` sin `#` y base64url para texto/opción | Espacio de nombres inequívoco y pruebas de colisión | Corregido documentalmente; PROPUESTO |

---

## A.2 Auditoría R2 — Hallazgos R2-01–R2-05 (E2)

Estados posibles: **CONFIRMADO Y CORREGIDO**, **YA RESUELTO EN R1**, **NO CONFIRMADO**, **NO DETERMINABLE**. Todas las soluciones son PROPUESTAS documentales; ninguna se presenta como implementada.

| ID | Estado | Ubicación en 04-R2 | Problema confirmado | Corrección documental | Alternativas descartadas y motivo | Decisión pendiente |
|---|---|---|---|---|---|---|
| **R2-01** | **CONFIRMADO Y CORREGIDO** | §4.2, §4.2.1, §4.2.2, §12.10, §15 AC-43, §16 | La unicidad global de `attributeId` era solo una comprobación de servicio; dos altas concurrentes en categorías distintas podían crear el mismo ID y hacer ambiguo `custom:<attributeId>` | Reserva global `PK=ATTRID#<attributeId>`, `SK=RESERVE` en la tabla de atributos; alta atómica (definición `attribute_not_exists(PK)` + reserva `committed` condicionada + categoría) con `operationId`; colisión concurrente → `409 ATTRIBUTE_ID_TAKEN`; reintento idempotente por `operationId` (se lee la reserva tras fallo); reserva `reserved` (solo importación) con recuperación condicional según exista o no la definición; ID `retired` no se reutiliza; migración M4a crea reservas antes de habilitar altas | Solo comprobación de servicio: carrera perdida. GSI único: DynamoDB no impone unicidad en GSI. Bloqueo global: añade contención y un segundo lock. Tabla nueva: no es necesaria | No requiere decisión nueva; reutilizar un ID retirado exigiría decisión expresa (afecta P7) |
| **R2-02** | **CONFIRMADO Y CORREGIDO** | §4.1, §9.3.1, §9.3.2, §9.9.1, §9.9.3, §12.10, §15 AC-45 | Se afirmaba que un worker con lease vencido «no puede escribir»; `leaseExpiresAt > :now` usa reloj de cliente y DynamoDB no expone hora de servidor, por lo que no demuestra exclusión en el instante exacto de expiración | Se añade `leaseEpoch`; el reclamo cambia `leaseId`, incrementa `leaseEpoch` y renueva `leaseExpiresAt`; todas las entradas/MANIFEST/renovación/finalización exigen `leaseId` y `leaseEpoch`; se declara que la expiración temporal es autocomprobación cooperativa y que la garantía es la revocación efectiva tras el cambio de token; se describe la transacción retrasada que cruza el vencimiento (antes del reclaim la limpia la unión del MANIFEST; después falla por epoch); el lock de mantenimiento sigue la misma regla con `operationId`/`leaseEpoch` | Hora de servidor: no existe en DynamoDB. TTL: no expresa condiciones de escritura. Confiar en la comparación temporal: no cubre reloj atrasado. Bloquear por tiempo en servidor: no disponible | No |
| **R2-03** | **CONFIRMADO Y CORREGIDO** | §12.6, §15 AC-55/AC-56, esta sección C y C.2 | E4 tenía referencias AC que no acreditaban el riesgo: AC-27 (rollback) en C6; AC-52 (presencia) en C16; AC-28 (setup) en C17; F6 usaba AC-41/AC-29 (validación compartida/regresión) sin AC propio de accesibilidad y bundle | C6 → AC-33, AC-40, AC-49, AC-50; C16 → AC-38, AC-05; C17 → AC-17, AC-31, AC-45; F6 → AC-55 (accesibilidad) y AC-56 (bundle). AC-55/AC-56 se añaden en E1 §15 y en pruebas §12.6/§12.10 | Mantener referencias amplias: no acreditan el riesgo. Usar AC-29/AC-41 como sustituto de a11y: no miden accesibilidad | Umbral numérico de bundle se fija en M4b |
| **R2-04** | **CONFIRMADO Y CORREGIDO** | §4.2 (límites y párrafo R2-04), §9.2, §9.3.3, §9.4, §12.3, §12.10, §15 AC-48/AC-54 | 500/2.000 se relacionaban de forma laxa y se afirmaba que «2.000 claves de hasta 80 bytes» cabían; la afirmación era falsa: `valueCode` de texto podía ser base64url de hasta ~2.667 caracteres, haciendo que 250 claves superaran el límite de ítem | Se distinguen 500 (versión vigente), 1.000 (unión de dos versiones) y 2.000 claves/2,4 MB (capacidad física del MANIFEST, alcanzable por acumulación de versiones fallidas); `valueCode` de texto/opción pasa a huella `base64url(SHA-256)` de 43 caracteres (sin orden, sin rangos/prefix); clave ≤231 bytes; chunk ≤250 claves y ≤300 KB validado por bytes; head ≤500 claves; exceso de claves/chunks/bytes → `MANIFEST_OVERFLOW` sin truncar y reparación con lock que reconstruye el deseado ≤500 claves; clave >231 bytes → `INDEX_KEY_TOO_LARGE` | Solo limitar chunks por bytes sin acotar la clave: una sola versión con textos largos podría no caber ni tras reparar. Truncar textos/claves: pérdida. Reducir el máximo de texto: cambio de producto no pedido. Mantener base64url literal: no cabe | No; el codec por huella es propuesta técnica |
| **R2-05** | **CONFIRMADO Y CORREGIDO** | §9.5, §12.3, §12.10, §15 AC-34 | La contabilidad de E/P con BatchGet, `UnprocessedKeys` y reintentos era ambigua y AC-34 no reproducía la definición; sin tope de reintentos un reintento podía consumir sin límite | Definición única: E = evaluaciones de ítem (cada clave re-solicitada en un reintento suma E); P = llamadas/páginas y reemisiones; una clave no se cuenta dos veces dentro de la misma llamada; 100 claves = 1P/100E; 30 no procesadas en reintento = +1P/+30E; tope de 3 reintentos; presupuesto común no reiniciable; agotamiento → `FILTER_TOO_EXPENSIVE` sin página ni snapshot parcial; AC-34 actualizado con la misma definición | Contar solo claves únicas: los reintentos no consumirían presupuesto. No contar el reintento como E: se superaría el presupuesto. Presupuesto por subconsulta: ya rechazado en C7 | No |

---

## B. Decisiones pendientes (E3)

La tabla P1–P12 y PD-01/PD-02 está en el documento 04-R2, §14. No se reproduce aquí para evitar dos fuentes divergentes.

Resumen de estado:

- **P1, P9, P10:** siguen definiendo el modelo de tipo técnico, su autoridad y prefijos.
- **P2, P3, P4:** publicación, estrictez de heredados y visibilidad de categorías.
- **P5:** separado en P5a (backfill de atributos), P5b (proyección `categoryId`) y P5c (índice). Ninguno se autoriza implícitamente.
- **P6:** índice Fase B, SYNC, GSI sparse sharded, MANIFEST en chunks, snapshots por páginas y fencing; si se rechaza, se deben aceptar las limitaciones de Fase A. El keyring HMAC es requisito del cursor, no solo de P6.
- **P7:** eliminación segura de atributos con barrera completa, lock con lease y recuperación; si se rechaza, solo deprecación.
- **P8:** entorno y backups/PITR; **NO DETERMINABLE**.
- **P11:** consistencia y medición; **NO DETERMINABLE** sin instrumentación.
- **P12:** retirada futura de la asociación.
- **PD-01/PD-02:** pendientes de ratificación.

Ninguna se marca aprobada por este registro.

**Nota R2:** la reserva global de `attributeId` (§4.2.2), el `leaseEpoch` de fencing, la huella de texto/opción y los límites por bytes son consecuencias técnicas propuestas, no decisiones del Director. Si el Director quisiera reutilizar un `attributeId` retirado, o fijar un umbral numérico de bundle distinto, eso se decide en P7/M4b y no se infiere aquí.

---

## C. Matriz de trazabilidad (E4)

| Hallazgo | Secciones 04-R2 | Contratos afectados | Riesgo mitigado | Pruebas | AC | Fase |
|---|---|---|---|---|---|---|
| C1 | §9.3, §9.4, §9.6, §10.3 | Producto, SYNC, MANIFEST, índice | SYNC no durable; trabajo perdido | SYNC durable, fallo antes/después de MANIFEST, reintentos, reconciliación | AC-31, AC-32, AC-17, AC-20 | M6 |
| C2 | §9.3.1–§9.3.5 | SYNC, MANIFEST, entradas | Worker antiguo pisa/resucita; lease vencido | Lease, fencing, dos workers, versión superior, reclaim, finalización condicional | AC-32, AC-45, AC-17 | M6 |
| C3 | §4.2, §9.2 | Entrada de índice, atributo, categoría | Estados/versiones ambiguos | Estados separados, versión histórica, label-only, deprecación | AC-20, AC-21, AC-04, AC-44 | M4a/M6 |
| C4 | §9.2, §9.5 | Índice, consulta | Baja lógica oculta/falsa | Baja lógica elimina entradas; no FilterExpression como optimización; cobertura | AC-20, AC-37, AC-21 | M6 |
| C5 | §9.8 | Codec numérico, atributo | Orden numérico incorrecto | Propiedad de orden total, negativos, cero, decimales, límites, fuera de dominio | AC-19 | M6 |
| C6 | §9.6, §9.10 | Cursor, snapshot, HMAC | Cursor manipulado; snapshot >400 KB | HMAC/kid, páginas, manipulación, expiración, contexto, 304 de esquema | AC-33, AC-40, AC-49, AC-50 | M5/M6 |
| C7 | §9.5 | Query/Fase A/B | Presupuesto incoherente; página parcial | E/P 2.000/20, Query/Scan 10, BatchGet/reintentos, parcial | AC-34, AC-21 | M6 |
| C8 | §8.1, §9.2 | Tool args, filtros, índice | exists/neq falsos; colisión de claves | Presencia y valor, universo, incompatibilidades, dedupe, namespace | AC-35, AC-52, AC-54 | M5/M6 |
| C9 | §4.2, §5.4 | Atributo, producto, índice | Fan-out/400 KB | Límites, fórmula de fan-out, errores admin, tamaño | AC-36, AC-17 | M4a/M4b |
| C10 | §8.5, §9.5 | Producto, asociación, índice, respuesta | Categoría obsoleta/omisión | Asociación vs proyección, pending, cobertura, categoría obsoleta | AC-37, AC-15, AC-20 | M5/M6 |
| C11 | §8.2, §4.2.1 | semanticId, unidad/dimension, opciones | Equivalencia falsa | Gramática semanticId, tipo/unidad, opciones, precisión, booleano, ausente | AC-23, AC-43 | M5 |
| C12 | §8.3 | Prompt, tools, validación | Inyección/fuga | Fronteras de privilegios, inyección, no borrar legítimo, server-side | AC-24, AC-51 | M5 |
| C13 | §10.1 | Producto/categoría V1, repositorios, jobs | Pérdida de desconocidos | Round-trip V2→V1, PATCH, read-modify-write, rollback | AC-26, AC-27 | M1/M4b |
| C14 | §10.2, §10.5 | Esquemas V0/V1/V2, producto/categoría | Rollback V0 inválido | Frontera total, categoría nueva, category null, cualquier campo | AC-27, AC-26 | M1/M4b |
| C15 | §8.5, §9.5 | Producto, índice, API | Desaparición global/falsa completitud | Pending visible globalmente, cobertura eventual, comparación directa | AC-37, AC-20 | M5/M6 |
| C16 | §9.9 | Atributo, categoría, producto, specs | Falso negativo al borrar | Barrera, lecturas consistentes, lock, scan autoritativo, legacy specs, recuperación | AC-38, AC-05 | M4a/M6 |
| C17 | §9.4 | Todos los transaccionales | Transacción >100/ítem >400 KB | Matriz por operación, fencing, barrera, no duplicar ítems, backfill | AC-17, AC-31, AC-45 | M4a/M4b/M6 |
| C18 | §8.4, §5.3 | Producto, recatVerification, API | Rollback ficticio/reintento | 202, postcommit failure, reconciliación, no rollback ficticio | AC-16, AC-39 | M4b/M6 |
| F1 | §5.1, §6.1 | Schema endpoint, caché frontend | Esquema obsoleto | ETag revisión, 304, invalidación, label-only | AC-40, AC-04 | M4a/M4b |
| F2 | §4.2, §5.1, §6.2 | Schema, select | Valor histórico perdido | Opción inactiva actual read-only, no pérdida | AC-40, AC-07 | M4b |
| F3 | §5.2, §6.3 | Formulario, API 409 | Datos perdidos al conciliar | Todos los cambios de esquema, sin auto-save, sin pérdida | AC-40, AC-08 | M4b |
| F4 | §6.4 | Borradores frontend | Pérdida de borrador | Alta, cambio de categoría, retorno, descarte | AC-40, AC-08 | M4b |
| F5 | §6.5 | Contrato JSON de validación | Dos fuentes divergentes | Corpus común, backend autoridad, dos evaluadores | AC-41, AC-07 | M4b |
| F6 | §6.6, §12.6 | Frontend, build | Promesa no medible | Teclado, foco, aria-live/aria-invalid, resumen de errores, prueba automatizada de accesibilidad; bundle por chunk medido contra umbral versionado | AC-55, AC-56 | M4b/M5 |
| Infra | §9.1, §9.7 | Scripts, IAM, tablas, GSI | Falso éxito; GSI caliente; PITR/TTL | Describe/compare, GSI sharded/TTL/PITR, permisos, Scan acotado | AC-28, AC-42, AC-46 | M1/M6 |
| Pruebas | §12, §15 | Contratos, fixtures, suite | Suite insuficiente | CT-01..14, sync, cursores, límites, V0, round-trip, E2E 9–16, A01–A18 | AC-26..AC-54 | M1–M6 |

### C.1 Trazabilidad A01–A18 (R1)

| Hallazgo | Secciones 04-R2 | Riesgo mitigado | Pruebas | AC | Fase |
|---|---|---|---|---|---|
| A01 | §4.2, §4.2.1, §4.2.2, §8.2 | Colisión/falsedad semántica | Semántica, `custom` y reserva concurrente | AC-43, AC-23 | M4a/M5 |
| A02 | §4.6, §9.2 | Reinterpretación de `schemaVersion` | Versión histórica | AC-44, AC-20 | M6 |
| A03 | §9.3.2 | Resurrección de entrada | Fencing de entradas | AC-45, AC-32 | M6 |
| A04 | §9.3.2, §9.3.3 | Mutación antigua del MANIFEST | Fencing y chunks | AC-45, AC-48 | M6 |
| A05 | §9.1, §9.3.1 | GSI caliente | Sharding y re-shard | AC-46, AC-31 | M6 |
| A06 | §9.3.4 | SYNC expirado/ausente | Reconciliación | AC-47, AC-31 | M6 |
| A07 | §9.2, §9.3.3, §9.4, §9.9.3 | MANIFEST >400 KB/truncado; claves largas | Chunks, huella de texto/opción, límites por bytes y overflow | AC-48, AC-54, AC-17 | M6 |
| A08 | §9.5 | Presupuesto incoherente | E/P, BatchGet, reintentos | AC-34, AC-21 | M6 |
| A09 | §9.9 | Falso negativo/carrera al borrar | Barrera, consistencia, lock | AC-38, AC-05 | M4a/M6 |
| A10 | §9.6 | Snapshot no paginable/datos cambiantes | Páginas, revalidación | AC-49, AC-33 | M6 |
| A11 | §9.3.1, §9.3.2 | Worker con lease vencido | Lease, renovación, fencing | AC-45, AC-32 | M6 |
| A12 | §10.5 | Rollback V1/V0 confundido | Separación operativa | AC-27 | M1/M4b |
| A13 | §9.10 | Clave HMAC indefinida | Keyring, rotación, revocación | AC-50 | M5/M6 |
| A14 | §8.3 | Inyección/fuga | Fronteras admin/chat | AC-51, AC-24 | M5 |
| A15 | §9.2, §8.1 | Presencia inferida/colisión | `entryType`, PK/SK | AC-52, AC-35 | M6 |
| A16 | §10.4 | Flag cambiado con escritores activos | Drenado, re-baseline, mezcla | AC-53 | M6 |
| A17 | §12.4 | Falsa completitud | Condición de cobertura | AC-37 | M5/M6 |
| A18 | §9.2, §9.8 | Colisión valor/presencia | Namespaces | AC-54, AC-35 | M6 |

### C.2 Trazabilidad R2-01–R2-05 (R2)

| Hallazgo | Secciones 04-R2 | Riesgo mitigado | Pruebas | AC | Fase |
|---|---|---|---|---|---|
| R2-01 | §4.2, §4.2.1, §4.2.2, §12.10 | Alta concurrente con el mismo `attributeId`; `custom:` ambiguo; reintento duplicado; reserva huérfana | Reserva condicional, concurrencia, idempotencia, reserva abandonada, migración | AC-43, AC-02 | M4a |
| R2-02 | §4.1, §9.3.1, §9.3.2, §9.9.1, §9.9.3, §12.10 | Confiar en expiración por reloj de cliente; escritura tardía | Epoch, revocación por token, ventana declarada, transacción retrasada, lock con epoch | AC-45, AC-32, AC-38 | M6 |
| R2-03 | §12.6, §12.10, §15 | AC que no acreditan el riesgo; a11y/bundle sin AC propio | Existencia y contenido de AC-55/AC-56; auditoría de referencias E4 | AC-55, AC-56 | M4b |
| R2-04 | §4.2, §9.2, §9.3.3, §9.4, §12.3, §12.10 | 500/2.000 confundidos; ítem de MANIFEST >400 KB con textos largos; truncamiento | Semántica de límites, huella de texto/opción, clave ≤231 bytes, chunk ≤300 KB, overflow y reparación | AC-48, AC-54, AC-36 | M6 |
| R2-05 | §9.5, §12.3, §12.10 | Doble conteo ambiguo; reintentos ilimitados; parcial como completo | BatchGet 100, UnprocessedKeys, tope de 3 reintentos, agotamiento sin parcial | AC-34, AC-21 | M6 |

---

## D. Evidencia y estado

- **DEMOSTRADO en 03:** los hechos D1–D18 de la base documental. En esta sesión no se releyó código.
- **REPORTADO:** línea base de pruebas y estado previo. No se reejecutó.
- **PROPUESTO:** todas las soluciones A/C/F/infra, R2-01–R2-05 y los nuevos contratos; no existe implementación.
- **NO DETERMINABLE:** entorno real, PITR, volúmenes, rendimiento, latencia, `S`, duración de leases, desfase de reloj y ventana de reclamo, fuente HMAC, coordinación del flag, flags de producción, disponibilidad de snapshots/PITR, umbral de bundle, estado real de `attributeId` legados y tamaño real de claves.
- **R2-03** es una corrección de referencias y de criterios documentales; no cambia comportamiento.
- No se modificó código, tabla, índice, configuración ni dato. No se ejecutaron pruebas, migraciones, scripts, Git ni despliegues. No se inició M0–M7.

**Estado final:** DOCUMENTO 04-R2 — CORREGIDO DOCUMENTALMENTE, PENDIENTE DE REVISIÓN Y APROBACIÓN DEL DIRECTOR.
