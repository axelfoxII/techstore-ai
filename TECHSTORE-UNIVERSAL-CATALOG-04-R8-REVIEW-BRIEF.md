# TECHSTORE-UNIVERSAL-CATALOG-04-R8 — Resumen ejecutivo para verificación independiente

**Proyecto:** `G:\misproyectos\techstore-ai`  
**Objeto:** corrección documental R8 de los seis archivos `TECHSTORE-UNIVERSAL-CATALOG-04-R3-*.md`  
**Naturaleza:** informe de lectura para un revisor externo. No implementa, no ejecuta pruebas y no autoriza fases.

---

## 1. Identificación

### 1.1 Archivos que componen la entrega R8

| Entregable | Nombre exacto | Función |
|---|---|---|
| E1 | `TECHSTORE-UNIVERSAL-CATALOG-04-R3-ARCHITECTURE-FINAL.md` | Documento normativo; contiene §4.2.2, §5.4, §12.10, §13, §15 AC-43, §16, §17 y §18. |
| E2 | `TECHSTORE-UNIVERSAL-CATALOG-04-R3-CORRECTION-REGISTER.md` | Registro de correcciones, trazabilidad y filas históricas. |
| E3 | `TECHSTORE-UNIVERSAL-CATALOG-04-R3-DECISIONS-PENDING.md` | Decisiones P1–P12, PD-01/PD-02 y dependencias no decisionales. |
| E4 | `TECHSTORE-UNIVERSAL-CATALOG-04-R3-ACCEPTANCE-MATRIX.md` | Matriz documental AC-01–AC-56. |
| E5 | `TECHSTORE-UNIVERSAL-CATALOG-04-R3-FINAL-REPORT.md` | Informe final del ejecutor, matrices de cierre e historial de auditorías. |
| E6 | `TECHSTORE-UNIVERSAL-CATALOG-04-R3-FINAL-CORRECTION-REGISTER.md` | Registro de trazabilidad del ciclo final D-01–D-05 y de las correcciones R5–R8. |

**Revisión literal uniforme en los seis archivos:**

`04-R3 con cierre focalizado R4, corrección documental R5, corrección focalizada R6 (F-01/O-01; F-01-R5-01, F-01-R5-02, O-01-R5-01), corrección focalizada R7 (F-01-R6-01) y corrección focalizada R8 (F-01-R7-01, F-01-R7-02, F-01-R7-03, F-01-R7-04, O-01-R7-01, O-02-R7-01)`

**Estado formal uniforme en los seis archivos:**

`PROPUESTA — CORRECCIÓN DOCUMENTAL COMPLETADA, PENDIENTE DE VERIFICACIÓN INDEPENDIENTE Y APROBACIÓN DEL DIRECTOR.`

La entrega R8 es documental y se apoya en la arquitectura en estado **PROPUESTA**.

---

## 2. Hallazgos R7 corregidos en R8

La verificación independiente R7 emitió, según consta en E5 §4, el veredicto `C. REQUIERE CORRECCIONES` con los seis hallazgos siguientes. R8 declara cada uno como corregido documentalmente.

| ID | Severidad | Hallazgo | Corrección R8 | Dónde |
|---|---|---|---|---|
| **F-01-R7-01** | ALTA | El reintento idempotente no exigía autorización global vigente; tras revocar el permiso podía devolver el resultado confirmado. | Exige el par global `catalog.attributes.create` + `catalog.attributes.read` validado server-side en cada solicitud antes de leer la reserva o la definición, sin caché de decisión. La revocación es efectiva en la siguiente solicitud; con permiso revocado el reintento recibe `403 ATTRIBUTE_CREATE_FORBIDDEN` uniforme, no devuelve el resultado confirmado y no escribe. Añade prueba de revocación entre solicitudes. | E1 §4.2.2, §5.4, §12.10, §13, §15 AC-43, §17 puntos 25–26, §18; E2 A.5/C.5/C.7; E3 §A/§D; E4 §B/§B.1/§C/§D; E5 §1/§2.2/§3/§5; E6 A.4 |
| **F-01-R7-02** | ALTA | El paso 2 de importación admitía un rol de worker no definido como excepción al permiso global. | Elimina la excepción de rol: paso 1 y paso 2 exigen el mismo par global vigente; un worker o importador es un principal autenticado que debe portarlo. Sin el par recibe `403` uniforme antes de leer la reserva; la revocación entre paso 1 y paso 2 rechaza el paso 2, deja la reserva `reserved` y no crea definición. | E1 §4.2.2 (autorización y escenarios de importación), §12.10, §13, §15 AC-43; E2 A.5/C.7; E3 §A/§D; E4 §B/§B.1/§C/§D; E5; E6 A.3/A.4 |
| **F-01-R7-03** | MEDIA | M4a no definía principal, credencial ni punto de validación, y no cubría interrupciones y reanudaciones. | M4a exige principal de migración autenticado, credencial rotatoria y revocable, y el par global; validación server-side al inicio de cada unidad y de cada reanudación antes de leer o escribir; sin bootstrap, CLI, script, credencial elevada ni escritura directa que omita la validación; interrupción sin escrituras parciales; reanudación que revalida permisos, relee estado, respeta D-01 y no duplica reservas ni definiciones; fallo de autorización = cero escrituras y alerta. | E1 §4.2.2 (migración M4a), §12.10, §13, §15 AC-43, §17 punto 26, §18; E2 A.5/C.7; E3 §D/§E; E4 §B/§B.1/§C/§D; E5; E6 A.4 |
| **F-01-R7-04** | MEDIA | Faltaban pruebas y AC-43 para revocación, M4a, rol de worker y comparación literal; E2 C.6 y E6 solo mencionaban el paso 2. | Añade pruebas documentales y AC-43 para: autorización previa a lectura; paso 1 y paso 2; M4a; reintento legítimo; revocación antes de nueva operación y de reintento; worker sin permiso; comparación literal de `403`/`409`; y corrige las menciones que omitían el paso 1. | E1 §12.10, §15 AC-43; E2 A.5/C.5/C.6/C.7; E4 §A/§B/§B.1/§C/§D; E5; E6 A.4/§D |
| **O-01-R7-01** | BAJA | No se nombraba el permiso de lectura global ni el envelope exacto de error. | Nombra `catalog.attributes.read` con alcance global como pareja de `catalog.attributes.create` y fija el envelope literal `{"error":{"code":"...","message":"..."}}` para los seis códigos de §5.4, sin campos adicionales. | E1 §4.2.2, §5.4, §12.10, §15 AC-43; E2 A.5/C.7; E3 §D; E4 §B/§B.1/§C/§D; E5; E6 A.4 |
| **O-02-R7-01** | BAJA | Filas históricas anteriores a R7 redactaban `409 ATTRIBUTE_ID_TAKEN` sin la autorización global. | Marca como históricas/condicionadas a la autorización global R7/R8 las filas anteriores a R7 que redactaban ese comportamiento sin el permiso global, sin borrar historia ni alterar veredictos. Filas afectadas: E1 §12.9 A01 y §12.10 R2-01; E2 R2-01/H-01 y C.6; E6 A.1 (F-01-R5-01), A.3 (F-01-R6-01) y la fila histórica correspondiente. | E1 §12.9/§12.10; E2 A.2/A.3/C.6/C.7; E6 A.1/A.3/A.4; E5 §2.2/§3 |

---

## 3. Contratos críticos

### 3.1 Permisos `catalog.attributes.create` y `catalog.attributes.read`

- Crear una identidad global de `attributeId` —alta normal, paso 1 y paso 2 de importación y migración M4a— consume la clave global `ATTRID#<attributeId>` y exige el par de permisos **`catalog.attributes.create` + `catalog.attributes.read`**, ambos de **alcance global**.
- **Invariante crear⇒leer:** no existe autorización de creación global sin autorización de lectura global del mismo espacio de identidades. El proveedor de identidad concede y revoca ambos permisos juntos; el servidor verifica el par en cada solicitud.
- `catalog.attributes.write` (ámbito de categoría) autoriza editar, deprecar y reordenar atributos existentes, pero **no** crear identificadores nuevos.
- Un administrador de ámbito limitado no puede crear identidades globales; recibiría `403 ATTRIBUTE_CREATE_FORBIDDEN` uniforme. Habilitarlo exigiría una asignación de identificadores ligada al ámbito y una decisión expresa del Director, fuera de R7/R8 y sin modificar P1–P12.
- La lectura de recuperación `GET .../attributes/{attributeId}/reservation` tiene su propia autorización y su propio `403` uniforme (`ATTRIBUTE_RESERVATION_FORBIDDEN`); no depende de `catalog.attributes.create`.

### 3.2 Momento de validación y comportamiento ante revocación

- La autorización se valida **server-side en cada solicitud**, antes de leer la reserva, la definición o cualquier otro dato, y antes de clasificar conflictos.
- Se valida contra la fuente autoritativa de identidad y permisos (revocación comprobada o introspección), **sin caché de la decisión de autorización**.
- La revocación es efectiva en la **siguiente solicitud**, incluidos los reintentos idempotentes y las reanudaciones de M4a.
- Si falta o fue revocado el par: `403 ATTRIBUTE_CREATE_FORBIDDEN` uniforme, sin leer la reserva, sin devolver un resultado confirmado y sin escribir. La respuesta es idéntica para un `attributeId` libre, ocupado en el ámbito u ocupado en otro ámbito.

### 3.3 Alta normal, worker importador y M4a

- **Alta normal:** es atómica en una `TransactWriteItems` sobre tres ítems distintos: definición `PK=categoryId`/`SK=attributeId` con procedencia, reserva global `PK=ATTRID#<attributeId>`/`SK='RESERVE'` en estado `committed`, y actualización de la categoría. Antes de operar se exige el par global vigente.
- **Importación (worker/importador):** el paso 1 crea la reserva en `reserved`; el paso 2 promueve condicionalmente a `committed`, crea la definición con `creationSource='import'` y actualiza la categoría. **No existe excepción de rol de worker:** ambos pasos exigen el mismo par global vigente y la validación ocurre antes de leer la reserva. Si el permiso se revoca entre pasos, el paso 2 se rechaza con `403`, la reserva permanece `reserved` y no se crea definición.
- **M4a:** exige principal de migración autenticado, credencial rotatoria y revocable, y el par global; la autorización se valida al inicio de cada unidad de trabajo y de cada reanudación, antes de leer o escribir. No admite bootstrap, CLI, script, credencial elevada ni escritura directa que omita la validación. La transacción en curso confirma o falla completa (sin escrituras parciales). Al reanudar se revalidan credenciales y permisos vigentes, se relee el estado de las reservas y se usa la identidad estable (`attributeId`, `operationId`, `reservationId`) para no duplicar reservas ni definiciones. Respeta D-01: `creationSource` admisible en la promoción es `admin` o `import`; `legacy-migration` no promueve reservas `reserved`. Fallo de autorización: cero reservas escritas y alerta.

### 3.4 Reintentos idempotentes y recuperación GET

- **`operationId`:** cadena ASCII visible de 16 a 128 bytes con gramática `^[A-Za-z0-9][A-Za-z0-9._:-]{15,127}$`; lo genera y conserva el cliente antes del primer envío. Su ausencia se rechaza con `400 OPERATION_ID_REQUIRED` sin escribir. El alcance de idempotencia es `(attributeId, operationId)`.
- **Reintento idempotente:** mientras exista la reserva, un reintento con el mismo `(attributeId, operationId)`, `categoryId`, `requestHash` y `reservationId`, **y con el par global vigente**, devuelve el resultado ya confirmado sin escribir. Si el permiso falta o fue revocado, no devuelve el resultado confirmado y recibe `403 ATTRIBUTE_CREATE_FORBIDDEN` uniforme antes de leer la reserva. Si cambian categoría, payload o `reservationId`, devuelve `409 OPERATION_ID_CONFLICT` o `409 ATTRIBUTE_RESERVATION_INCONSISTENT` según el caso, solo con el par vigente y sin sobrescribir.
- **Recuperación GET:** `GET .../attributes/{attributeId}/reservation` es de solo lectura y aplica: autenticación JWT/sesión admin validada server-side (`401` si falta/inválida/revocada); autorización explícita de lectura (`403`); aislamiento por usuario/tenant/categoría con **el mismo** `403` uniforme para `attributeId` inexistente y de otro ámbito, sin `reservation:null` ni enumeración; alcance de un único `attributeId` sin comodines, listados ni parámetros de otro ámbito; lectura consistente (`ConsistentRead=true`); respuesta mínima de estado/definición/procedencia, o `409 ATTRIBUTE_RESERVATION_INCONSISTENT` uniforme sin datos internos si reserva y definición son incoherentes; no crea, modifica ni borra nada. Su `403` es `ATTRIBUTE_RESERVATION_FORBIDDEN` y es independiente del permiso de creación.

### 3.5 Respuestas HTTP y envelopes literales de §5.4

Forma del envelope: `{"error":{"code":"...","message":"..."}}`, sin campos adicionales, comparada literalmente en pruebas. La UI y los códigos estables asociados son:

| HTTP / Código | Envelope literal |
|---|---|
| `400 OPERATION_ID_REQUIRED` | `{"error":{"code":"OPERATION_ID_REQUIRED","message":"operationId es obligatorio"}}` |
| `403 ATTRIBUTE_CREATE_FORBIDDEN` | `{"error":{"code":"ATTRIBUTE_CREATE_FORBIDDEN","message":"No autorizado para crear atributos con alcance global"}}` |
| `403 ATTRIBUTE_RESERVATION_FORBIDDEN` | `{"error":{"code":"ATTRIBUTE_RESERVATION_FORBIDDEN","message":"No autorizado para consultar la reserva"}}` |
| `409 ATTRIBUTE_ID_TAKEN` | `{"error":{"code":"ATTRIBUTE_ID_TAKEN","message":"El attributeId ya está en uso"}}` |
| `409 OPERATION_ID_CONFLICT` | `{"error":{"code":"OPERATION_ID_CONFLICT","message":"Conflicto de operationId"}}` |
| `409 ATTRIBUTE_RESERVATION_INCONSISTENT` | `{"error":{"code":"ATTRIBUTE_RESERVATION_INCONSISTENT","message":"Estado de atributo inconsistente"}}` |

Reglas de uso: `403 ATTRIBUTE_CREATE_FORBIDDEN` es uniforme e idéntico para ID libre u ocupado y se evalúa antes de leer la reserva; `409 ATTRIBUTE_ID_TAKEN` es mínimo (sin `categoryId`, definición, reserva ni contadores) y solo para sujetos con autorización global vigente; `403 ATTRIBUTE_RESERVATION_FORBIDDEN` es uniforme para inexistente, otro ámbito o permiso de lectura revocado en el GET de recuperación.

---

## 4. Trazabilidad E1–E6

| Documento | Dónde está R8 | Relación |
|---|---|---|
| **E1** (normativo) | Encabezado/estado/cierre; §4.2.2 (autorización, reintentos, escenarios, importación, M4a, D-01/D-02); §5.4 (envelopes); §12.9 (A01 histórica); §12.10 (R2-01 histórica; filas F-01-R7-01 a F-01-R7-04); §13 (riesgos); §15 AC-43; §16 (dependencias); §17 puntos 25–26; §18 (cierre R8). | Fuente de verdad; prevalecen sus secciones en caso de diferencia de redacción. |
| **E2** | A.2/A.3 con filas históricas marcadas; A.4 D-02 actualizado; A.5 matriz R8; C.5 D-02 (pruebas); C.6 histórica; C.7 trazabilidad R8; D evidencia y límites. | Reproduce hallazgos, secciones, AC y pruebas descritas; no altera contratos. |
| **E3** | §A alcance R8; §D dependencia D-02/R7–R8; §E no determinables; §F estado de no aprobación. | Confirma que R8 no crea decisiones P ni modifica P1–P12/PD-01/PD-02. |
| **E4** | §A resumen; §B y §B.1 AC-43; §C AC-43 en la matriz completa; §D correspondencia D y R8/O-02. | Traduce R8 a AC-43 y conserva el resto de AC y la distribución 45/11/0. |
| **E5** | §1 resumen R8; §2.1 D-02; §2.2 matriz R8; §3 comprobaciones 7, 11 y 14–16; §4 historial de auditorías y alcance; §5 conclusión. | Informe del ejecutor; no sustituye la verificación independiente. |
| **E6** | §A tabla D-02; A.1 y A.3 marcadas históricas; A.4 R8; §B D-02; §C trazabilidad por documento; §D pruebas descritas; §E estado de no aprobación. | Trazabilidad consolidada del ciclo final y de R5–R8. |

**Relación de autoridad:** E1 es normativo; E2–E6 derivan y trazabilidad desde E1. Cualquier diferencia de redacción prevalece en E1. AC-43 es el criterio de aceptación común; D-02 es la decisión/hallazgo de origen de la parte de idempotencia, recuperación y autorización global.

---

## 5. Criterios de aceptación

- **Total:** 56 AC presentes, continuos y únicos, AC-01–AC-56, en E1 (§15) y E4.
- **Distribución documental:** **45 CONFORME (documental) / 11 CONFORME CON OBSERVACIÓN (documental) / 0 NO CONFORME**.
- Los 11 con observación: AC-02, AC-05, AC-17, AC-29, AC-38, AC-42, AC-46, AC-50, AC-53, AC-55, AC-56. Las observaciones remiten a decisiones pendientes, parámetros no determinables, mediciones de fase o pruebas no ejecutadas.
- Los veredictos son **documentales**; ningún AC se declara cumplido en producción.

### Contenido específico de AC-43

AC-43 exige, entre otros extremos:

- `semanticId` válido; reserva global atómica de `custom:<attributeId>` que vincula `categoryId`, `requestHash`, `operationId`, `reservationId` y estado.
- `operationId` con alcance `(attributeId, operationId)`, ASCII de 16–128, generado y conservado por el cliente antes del primer envío; ausencia → `400 OPERATION_ID_REQUIRED`; idempotencia mientras exista la reserva; conflicto si cambian categoría, payload o `reservationId`.
- Recuperación de solo lectura por `attributeId` con autenticación server-side (`401`), autorización (`403`), aislamiento con el mismo `403` uniforme para inexistente y otro ámbito, sin `reservation:null` ni enumeración, un único `attributeId`, `ConsistentRead=true`, respuesta mínima o `409 ATTRIBUTE_RESERVATION_INCONSISTENT` uniforme, sin escrituras.
- D-01: procedencia inmutable (`creationSource`, `creationOperationId`, `creationRequestHash`, `creationReservationId`) y coincidencia exacta exigida en el `ConditionCheck` atómico antes de promover `reserved`; discrepancia → `409` sin escribir.
- Autorización global de creación con el par `catalog.attributes.create` + `catalog.attributes.read` validado server-side en cada solicitud antes de leer la reserva, sin caché de decisión, con revocación efectiva en la siguiente solicitud; sin el par vigente toda alta/reintento/importación/M4a recibe `403 ATTRIBUTE_CREATE_FORBIDDEN` uniforme con el envelope literal de §5.4; sin excepción de rol de worker; M4a con principal autenticado, credencial rotatoria/revocable, validación por unidad y reanudación, sin duplicados; `409 ATTRIBUTE_ID_TAKEN` mínimo solo con autorización global vigente.
- AC-02 depende de AC-43 y de la migración M4a; conserva su observación.

---

## 6. Decisiones y límites

- **P1–P12:** todas **PENDIENTES**. Incluye P5a/P5b/P5c separados. R8 no crea decisiones P nuevas.
- **PD-01/PD-02:** **pendientes de ratificación**.
- **M0–M7:** **no autorizadas**.
- No se ha implementado nada; las soluciones son propuestas documentales. No se modificó código, pruebas, datos, tablas, índices, infraestructura, configuración, `.env`, credenciales, documentos R2 ni Git. No se ejecutaron pruebas, migraciones, scripts, commits ni despliegues.
- Límites ya declarados que persisten: estado real de `attributeId` legados y su tamaño real depende de M0/M4a; entorno, PITR, volúmenes, latencia, `S`, duración de leases, desfase de reloj, keyring HMAC, disponibilidad de snapshots y umbrales de bundle/accesibilidad son **NO DETERMINABLES** con la documentación disponible. El mecanismo concreto de revocación de credenciales/tokens no se implementa ni despliega en esta revisión.

---

## 7. Historial

- **Cerrado y no reabierto por R8:** D-01, D-03, D-04 y D-05 (y las partes ya conformes de D-02). R8 no reabre ninguno ni modifica la distribución de AC.
- **Correcciones anteriores conservadas:** R4 (cierre focalizado D-01/D-02/D-03/D-05), R5 (F-01/O-01: seguridad de lectura de recuperación y etiqueta), R6 (F-01-R5-01, F-01-R5-02, O-01-R5-01), R7 (F-01-R6-01: permiso global de creación, invariante crear⇒leer, no enumeración por alta). R8 amplía R7 con el permiso de lectura global y la vigencia por solicitud, entre otros puntos.
- **Referencias históricas conservadas:** se mantienen como historia, marcadas y condicionadas a R7/R8, las filas E1 §12.9 A01, E1 §12.10 R2-01, E2 R2-01/H-01 y C.6, y E6 A.1 (F-01-R5-01) y A.3 (F-01-R6-01). La antigua mención de R7 a «o el rol de worker de importación» queda expresamente sustituida por R8: no existe esa excepción.
- **Historial de auditorías documentado en E5 §4:** R4 `REQUIERE CORRECCIONES` (D-02/F-01 y O-01); R5 `REQUIERE CORRECCIONES` por F-01-R5-01 y observaciones F-01-R5-02/O-01-R5-01; la verificación R6 confirmó F-01-R5-02 y O-01-R5-01, mantuvo F-01-R5-01 como F-01-R6-01; R7 emitió `C. REQUIERE CORRECCIONES` con los seis hallazgos corregidos en R8.

---

## 8. Limitaciones de la revisión

**Comprobado mediante inspección documental (por el ejecutor, no independiente):**

- Existencia y contenido de los seis archivos R8 indicados.
- Uniformidad literal de etiqueta de revisión, estado formal y estado final en los seis.
- Correspondencia de los seis hallazgos R7 con secciones de E1–E6, contratos, envelopes, AC y filas históricas.
- Integridad formal de AC: 56 AC únicas y distribución 45/11/0 en E1 y E4.
- Estado de P1–P12, PD-01/PD-02 y M0–M7 en E3/E6.
- Coherencia textual entre E1 y E2–E6 en los puntos R8.

**No comprobado o no confirmable en esta revisión:**

- No se ejecutó la verificación independiente de R8: la realizada por el ejecutor no es independiente. El estado formal lo refleja: pendiente de verificación independiente y aprobación del Director.
- No se ejecutaron pruebas, migraciones, análisis de código, inspección de datos reales, infraestructura ni operaciones Git; no se probó el comportamiento en runtime.
- No se puede confirmar implementación real, funcionamiento en producción, disponibilidad del proveedor de identidad, mecanismo efectivo de revocación, estado real de `attributeId` legados, tamaños reales, entorno, PITR, latencia, `S`, leases, keyring HMAC ni umbrales de bundle/accesibilidad.
- No se releyó código; cualquier referencia a comportamiento implementado es **PROPUESTA** documental.
