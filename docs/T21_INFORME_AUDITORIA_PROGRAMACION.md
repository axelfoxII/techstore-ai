# T21 — INFORME DE AUDITORÍA TÉCNICA Y FUNCIONAL DE PROGRAMACIÓN

| Campo | Valor |
|---|---|
| **Código** | INF-T21-2026-12-04 |
| **Fecha** | 4 de diciembre de 2026 (hora local; marcas UTC del 5 de diciembre) |
| **Director** | Alex Salvatierra |
| **Ejecutor** | DeepSeek V4.1 Flash Free / OpenCode |
| **Orden** | T21 — Auditoría de solo lectura |
| **Naturaleza** | Auditoría técnica y funcional, sin correcciones ni cambios de alcance |
| **Alcance** | Backend Node.js 24 / Express 5 / TypeScript, frontend Angular 20, DynamoDB Local, integración DeepSeek, seguridad y dependencias |
| **Dictamen** | **APTO CON RESERVAS** |

---

## 1. Resumen ejecutivo

La aplicación **funciona de extremo a extremo en el entorno local actual** y el núcleo de seguridad anti-alucinación está correctamente implementado. No se encontró ningún defecto **CRÍTICO**. Sí existen riesgos de endurecimiento y deuda residual que impiden considerar el sistema listo para exposición fuera del loopback o para un cierre sin reservas.

### 1.1 Resultado global

| Área | Resultado | Clasificación |
|---|---|---|
| Typecheck backend | `tsc --noEmit` sin errores | DEMOSTRADO |
| Pruebas backend | 5 archivos, **36/36 PASS** | DEMOSTRADO |
| Build backend | `tsc -p tsconfig.json` sin errores, 56 archivos en `dist/` | DEMOSTRADO |
| Build frontend | `ng build` sin errores, 325.92 kB raw / 88.62 kB transfer | DEMOSTRADO |
| Pruebas frontend | **5/5 SUCCESS** en ChromeHeadless | DEMOSTRADO |
| DynamoDB real (solo lectura) | `db:verify` **6/6 PASS** | DEMOSTRADO |
| Cadena chat + tools + DynamoDB | `db:verify-chat` **14/14 PASS** | DEMOSTRADO |
| DeepSeek real | 1 consulta real, `status=ok`, `lap-002`, 2 rondas | DEMOSTRADO |
| Integridad del catálogo | 24/24 filas equivalentes a la fuente, 0 inválidas | DEMOSTRADO |
| Vulnerabilidades backend | 0 | DEMOSTRADO |
| Vulnerabilidades frontend | 16 de desarrollo, 0 en runtime (`--omit=dev`) | DEMOSTRADO |
| Integridad de fuentes | 116 archivos de código/configuración antes/después, **0 cambios**; solo se añadió este informe | DEMOSTRADO |

### 1.2 Hallazgos principales

| Severidad | Cantidad | Hallazgos |
|---|---:|---|
| **CRÍTICA** | 0 | — |
| **ALTA** | 1 | A-01: permisos NTFS de `backend/.env` excesivos |
| **MEDIA** | 4 | A-02 sin autenticación/rate limiting en `/api/chat`; A-03 errores de cliente devuelven 500; A-04 documentación desalineada con T17; A-05 taxonomía de errores del upstream |
| **BAJA** | 13 | A-06 a A-18 (ver §6) |

### 1.3 Dictamen

**APTO CON RESERVAS.** El MVP es apto para demostración local controlada, con las reservas R-01 a R-05 de §11. No es apto todavía para exposición en red, uso multiusuario ni producción.

---

## 2. Alcance, método y reglas de la auditoría

### 2.1 Autorizado y ejecutado

- Inspección estática de todo el código fuente, configuración no secreta, pruebas y documentación histórica.
- Ejecución de `typecheck`, pruebas existentes y builds.
- Pruebas funcionales **de solo lectura** contra la API, DynamoDB Local y una consulta real a DeepSeek.
- Pruebas HTTP aisladas con `supertest` en memoria, sin escrituras en `TechStoreProducts`.
- Comparación del catálogo real contra `backend/src/data/products.ts`.
- Auditoría de dependencias con `npm audit`, sin instalar ni actualizar paquetes.
- Revisión de los informes T07, T07-R1, T07-R2, T09 y T17.

### 2.2 Prohibiciones respetadas

- No se modificó código fuente, configuración, `.env`, documentos protegidos ni dependencias.
- No se instalaron ni actualizaron paquetes.
- No se ejecutaron escrituras en `TechStoreProducts`.
- No se tocaron Docker, contenedores, volúmenes, respaldos `G:` ni claves `age`.
- No se hicieron commits, push ni despliegues.
- No se ejecutó T21-R1 ni se corrigió ningún hallazgo.

### 2.3 Clasificación de la evidencia

| Etiqueta | Significado |
|---|---|
| **DEMOSTRADO** | Verificado directamente en esta auditoría con salida reproducible. |
| **REPORTADO** | Consta en un informe previo o en la configuración, pero no se re-ejecutó completo en T21. |
| **NO DETERMINABLE** | No existe evidencia suficiente o el riesgo queda fuera del alcance read-only. |

### 2.4 Entorno verificado

| Componente | Versión / estado |
|---|---|
| Node.js | `v24.21.0` |
| npm | `11.19.0` |
| TypeScript backend | `7.0.2` |
| Angular CLI | `20.3.43` |
| Angular runtime | `20.3.36` |
| Navegador de pruebas | Chrome Headless `158.0.0.0` |
| Sistema | Windows x64 |
| DynamoDB | Contenedor `techstore-t16-dynamodb`, `127.0.0.1:9397`, tabla `TechStoreProducts` ACTIVE, GSI `category-price-index` ACTIVE, 24 filas |
| DeepSeek | `DEEPSEEK_BASE_URL=https://api.deepseek.com`, modelo `deepseek-flash`, clave presente (valor no transcrito) |

---

## 3. Componentes y archivos auditados

### 3.1 Backend

| Capa | Archivos principales | Observación |
|---|---|---|
| Entrada y composición | `src/server.ts`, `src/app.ts` | Express 5, CORS de un solo origen, límite JSON de 100 kB, cierre ordenado |
| Configuración | `src/config/env.ts` | Validación Zod; claves opcionales; valores seguros |
| Rutas y controladores | `src/routes/*.ts`, `src/controllers/*.ts` | `/api/health`, `/api/health/ready`, `/api/products`, `/api/products/:id`, `/api/chat` |
| Middleware | `src/middleware/error-handler.ts` | Zod → 400, `AppError` → código propio, resto → 500 |
| Dominio | `src/services/product.service.ts`, `src/services/chat.service.ts` | Filtros, paginación, orquestación de tools y saneamiento |
| Persistencia | `src/repositories/dynamodb.ts`, `src/repositories/product.repository.ts` | Get, BatchGet, Query por GSI, Scan, cursores |
| IA | `src/ai/deepseek.ts`, `src/ai/tools.ts` | Cliente HTTP, contrato de respuesta, 4 tools, validación Zod |
| Esquemas | `src/schemas/product.ts`, `src/schemas/chat.ts`, `src/schemas/tools.ts` | Contratos estrictos compartidos |
| Estado de conversación | `src/services/conversation.store.ts` | `Map` en memoria, TTL 30 min, 12 mensajes |
| Scripts | `src/scripts/setup-table.ts`, `seed-products.ts`, `verify-emulator.ts`, `verify-chat-compare.ts` | Aprovisionamiento y verificación |
| Pruebas | `tests/api.test.ts`, `chat.service.test.ts`, `deepseek.test.ts`, `schemas.test.ts`, `tools.test.ts`, `helpers.ts` | 36 pruebas |

### 3.2 Frontend

| Componente | Archivo | Observación |
|---|---|---|
| Shell | `src/app/app.ts`, `app.html`, `app.config.ts` | Angular standalone, `provideHttpClient(withFetch())`, signals |
| Chat | `src/app/features/chat/chat.component.ts` | Sugerencias, historial local, estados de carga y error, `maxlength=1000` |
| Tarjeta | `src/app/features/catalog/product-card.component.ts` | Precio, disponibilidad, hasta 8 specs |
| Servicio | `src/app/core/services/chat.service.ts` | `POST /api/chat` con `conversationId` opcional |
| Modelos | `src/app/core/models/product.model.ts` | Contrato espejo del backend |
| Entorno | `src/environments/environment.ts` | `apiBaseUrl=http://localhost:3000/api` |
| Pruebas | `app.spec.ts`, `product-card.component.spec.ts` | 5 pruebas |

### 3.3 Infraestructura y documentación

- `README.md`, `backend/.env.example`, `infra/aws-emulator/README.md`.
- `docs/ARCHITECTURE.md`, `docs/GUIA_ESTUDIANTES.md` (no modificados).
- Informes históricos T07, T07-R1, T07-R2, T09, T17, T19, T20.
- `backend/scripts/backup/health.mjs` para verificar el catálogo canónico.

---

## 4. Pruebas ejecutadas y resultados

### 4.1 Comandos y salidas

| # | Comando | Resultado | Evidencia |
|---:|---|---|---|
| 1 | `cd backend && npm run typecheck` | **PASS** | `tsc --noEmit`, `EXIT=0` |
| 2 | `cd backend && npm test` | **PASS 36/36** | 5 archivos, 36 pruebas, 9.25 s |
| 3 | `cd backend && npm run build` | **PASS** | `tsc -p tsconfig.json`, 56 archivos en `dist/` |
| 4 | `cd frontend && npm run build` | **PASS** | 325.92 kB raw / 88.62 kB transfer, 23.453 s |
| 5 | `cd frontend && npm test -- --watch=false --browsers=ChromeHeadless` | **PASS 5/5** | `TOTAL: 5 SUCCESS` |
| 6 | `cd backend && npm run db:verify` | **PASS 6/6** | ListTables, DescribeTable, GetItem, Query, Scan, BatchGet |
| 7 | `cd backend && npm run db:verify-chat` | **PASS 14/14** | Cadena HTTP + tools + DynamoDB + saneamiento |
| 8 | `cd backend && node scripts/backup/health.mjs` | **PASS** | 24 filas, hash canónico correcto |
| 9 | `cd backend && npm audit --json` | **0 vulnerabilidades** | `total=0` |
| 10 | `cd frontend && npm audit --json` | **16** | 1 high, 15 moderate, todas de desarrollo |
| 11 | `cd frontend && npm audit --omit=dev --json` | **0 vulnerabilidades** | Runtime limpio |

### 4.2 Desglose de pruebas backend

| Archivo | Pruebas | Cobertura funcional |
|---|---:|---|
| `api.test.ts` | 10 | Liveness, readiness, productos, filtros, validación, 404, chat |
| `chat.service.test.ts` | 9 | Saneamiento, no invención, tools no autorizadas, rondas, conversación |
| `deepseek.test.ts` | 1 | Falta de clave → error controlado |
| `schemas.test.ts` | 5 | 24 productos, categorías, agotados, `inStock`, strict |
| `tools.test.ts` | 11 | Búsqueda, CPU/RAM/pulgadas, detalle, stock, comparación, argumentos |
| **Total** | **36** | |

### 4.3 Pruebas frontend

| Archivo | Pruebas | Cobertura |
|---|---:|---|
| `app.spec.ts` | 2 | Creación del componente y encabezado |
| `product-card.component.spec.ts` | 3 | Precio/specs de `lap-002`, `mon-002`, estado agotado |
| **Total** | **5** | Sin pruebas del componente de chat ni del servicio HTTP |

### 4.4 Verificación real de DynamoDB (solo lectura)

Salida de `npm run db:verify`:

```text
PASS | ListTables | HTTP 200, 4 tabla(s)
PASS | DescribeTable | estado=ACTIVE
PASS | GetItem lap-002 | name=TechBook Pro 14 price=899
PASS | Query laptops <= 700 USD | 3 resultado(s): TechBook Go 12, EcoBook 13, TechBook Air 14
PASS | Scan periféricos agotados | 1 resultado(s)
PASS | BatchGetItem 2 IDs | 2 producto(s)

[db:verify] 6/6 comprobaciones correctas.
```

### 4.5 Verificación de la cadena de chat

Salida resumida de `npm run db:verify-chat`:

```text
PASS | chat compare_products (2 IDs reales) | status=ok ids=lap-002,mon-002
PASS | datos estructurados coinciden con DynamoDB | 2 fila(s) leídas de DynamoDB
PASS | texto del modelo no introduce hechos falsos | message="Encontré 2 productos..."
PASS | chat compare_products con ID inexistente | ids=lap-002
PASS | chat compare_products con entrada inválida | status=no_results products=0
PASS | validación de argumentos (1 ID) | code=INVALID_ARGUMENTS
PASS | herramienta reporta IDs ausentes | missing=lap-999
PASS | DynamoDB: Ryzen 7 + 16 GB + máx. 700 no devuelve incumplidores | 0 resultado(s)
PASS | DynamoDB: Ryzen 7 + 16 GB devuelve lap-002 sin incumplidores | lap-002
PASS | DynamoDB: paginación encuentra una coincidencia fuera de la primera página | lap-007
PASS | HTTP + DynamoDB: mismos filtros, mismo resultado vacío | status=200 items=0
PASS | HTTP: parámetro no admitido rechazado | status=400 code=VALIDATION_ERROR
PASS | POST /api/chat + compare_products + DynamoDB | status=200 ids=lap-002,mon-002
PASS | POST /api/chat descarta hechos falsos del modelo | message="Encontré 2 productos..."

[db:verify-chat] 14/14 comprobaciones correctas.
```

### 4.6 Consulta real a DeepSeek

Se realizó **una única** consulta real, de solo lectura, con el cliente y el repositorio reales:

```text
status=ok
ids=lap-002
message_chars=139
message_has_digits=true
tool_rounds=2
round1_toolcalls=search_products:{"category": "laptop", "cpu": "Ryzen 7", "ramGb": 16, "maxPrice": 900}
round1_content_chars=0
round2_toolcalls=
round2_content_chars=498
```

Interpretación:

- El modelo invocó correctamente `search_products` con los filtros esperados.
- La segunda ronda devolvió 498 caracteres de explicación, que fueron **descartados** por el saneamiento.
- El mensaje publicado tiene 139 caracteres y procede de la plantilla del backend. Los dígitos que contiene (el conteo y el nombre verificado `TechBook Pro 14`) los genera el backend desde DynamoDB; no provienen del texto libre del modelo.
- El producto devuelto (`lap-002`) es real y cumple los filtros.

---

## 5. Validación funcional de solo lectura

### 5.1 Integridad del catálogo

Se comparó cada fila leída de DynamoDB contra `backend/src/data/products.ts` con serialización canónica:

```text
count=24 unique=24
semantic_mismatches=0
missing_from_table=0
extra_in_table=0
invalid_schema=0
categories={"component":4,"laptop":8,"monitor":6,"peripheral":6}
out_of_stock=lap-008,per-006
total_stock=301
price_min=29 price_max=1299
next_cursor=false
```

Conclusión: **24/24 productos íntegros**, sin filas faltantes, sobrantes ni cambios de contenido. El catálogo real y la fuente versionada son semánticamente equivalentes.

### 5.2 Paginación

```text
pages=5
items=24
unique=24
duplicates=0
laptops_status=200 count=8 all_laptop=true
```

Con `limit=5` se recorrieron 5 páginas, se obtuvieron 24 IDs únicos y ningún duplicado. El filtro por categoría devuelve únicamente laptops.

### 5.3 Contrato HTTP

| Caso | Resultado observado | Valor esperado | Clasificación |
|---|---|---|---|
| `POST /api/chat` con campo desconocido | `400 VALIDATION_ERROR` | 400 | DEMOSTRADO |
| `GET /api/products/lap-999` | `404 NOT_FOUND` | 404 | DEMOSTRADO |
| Preflight CORS desde `http://localhost:4200` | `204`, `Access-Control-Allow-Origin: http://localhost:4200` | 204 | DEMOSTRADO |
| Origen no permitido | `200` con `Access-Control-Allow-Origin: http://localhost:4200` (no coincide con el origen solicitante; el navegador lo bloquea) | Bloqueo del navegador | DEMOSTRADO |
| JSON malformado | `500 INTERNAL_ERROR` | 400 | **DEFECTO A-03** |
| Cuerpo > 100 kB | `500 INTERNAL_ERROR` | 413 | **DEFECTO A-03** |
| Cursor con estructura inválida | `500 INTERNAL_ERROR` | 400 | **DEFECTO A-03** |
| Cursor de una consulta usado en otra | `500 INTERNAL_ERROR` | 400 | **DEFECTO A-03** |

### 5.4 Cabeceras de seguridad

Respuesta de `GET /api/health`:

```json
{"csp":null,"xcto":null,"frame":null,"referrer":null,"hsts":null,"poweredBy":null}
```

Solo se elimina `X-Powered-By`. No hay `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` ni `Strict-Transport-Security`. Para una API JSON el impacto es limitado, pero es una carencia de endurecimiento (A-07).

### 5.5 Integridad de la auditoría

| Comprobación | Resultado |
|---|---|
| Instantánea de fuentes antes/después | 116 archivos / 116 archivos |
| Archivos modificados | **0** |
| Archivos añadidos | **0** en la instantánea de fuentes (el informe se creó después) |
| Archivos eliminados | **0** |
| Hash SHA-256 de `backend/.env` | `c271bef5311944c96915a3cb049e70cb9034569a9c6c7a8da46503b4096e8126` (sin cambios) |
| Hash canónico del catálogo | `9892d2d3adcb8631d4be11473ac38a152e05a5a3c1168ce27b5d0527c27f4a8f` (sin cambios) |
| Endpoint DynamoDB | `127.0.0.1:9397` responde; tabla ACTIVE, GSI ACTIVE, 24 filas |
| Archivos temporales de prueba | Creados en `%TEMP%` y eliminados |
| Commits / push | Ninguno |

---

## 6. Hallazgos clasificados por severidad

### 6.1 Resumen

| ID | Severidad | Hallazgo | Clasificación |
|---|---|---|---|
| A-01 | **ALTA** | Permisos NTFS de `backend/.env` permiten lectura a usuarios locales y modificación a usuarios autenticados | DEMOSTRADO |
| A-02 | **MEDIA** | `/api/chat` sin autenticación ni rate limiting; consume cuota de pago y el almacén de conversaciones no está acotado | DEMOSTRADO |
| A-03 | **MEDIA** | JSON malformado, cuerpo excesivo y cursores inválidos devuelven `500 INTERNAL_ERROR` en lugar de 400/413 | DEMOSTRADO |
| A-04 | **MEDIA** | README, `.env.example`, README de infra y comentarios siguen describiendo el emulador 9297/TLS, no DynamoDB Local 9397 | DEMOSTRADO |
| A-05 | **MEDIA** | Errores del upstream DeepSeek se colapsan en 502 genérico; `response.json()` sin captura; sin reintentos | DEMOSTRADO (estático) |
| A-06 | BAJA | La readiness solo comprueba `TableStatus=ACTIVE`, no el estado del GSI | DEMOSTRADO |
| A-07 | BAJA | Sin cabeceras de seguridad HTTP | DEMOSTRADO |
| A-08 | BAJA | `BatchGetItem`/`BatchWriteItem` no reintentan `UnprocessedKeys`/`UnprocessedItems` | DEMOSTRADO (estático) |
| A-09 | BAJA | Cobertura frontend muy limitada; sin pruebas del chat ni del servicio HTTP | DEMOSTRADO |
| A-10 | BAJA | El historial guarda solo texto; pierde productos y tool calls entre turnos | DEMOSTRADO (estático) |
| A-11 | BAJA | La tarjeta limita a 8 specs; las laptops tienen 9 y se oculta una | DEMOSTRADO |
| A-12 | BAJA | Router de Angular vacío y sin `router-outlet` | DEMOSTRADO |
| A-13 | BAJA | El encabezado muestra siempre “Catálogo conectado”, incluso con el backend caído | DEMOSTRADO |
| A-14 | BAJA | 16 vulnerabilidades de dependencias de desarrollo en frontend, incluida 1 high en `tar` | DEMOSTRADO |
| A-15 | BAJA | `@aws-sdk/util-dynamodb` está declarado pero no se usa | DEMOSTRADO |
| A-16 | BAJA | `db:verify` tiene aserciones débiles (nombres, no precios ni stock) | DEMOSTRADO |
| A-17 | BAJA | Si `AWS_CA_PATH` apunta a un archivo inexistente, el backend falla al arrancar | DEMOSTRADO (estático) |
| A-18 | BAJA | Logging sin pila, contexto ni identificador de petición | DEMOSTRADO |

### 6.2 CRÍTICA

Ninguno.

### 6.3 ALTA

#### A-01 — Permisos NTFS excesivos sobre `backend/.env`

**Evidencia (DEMOSTRADO):**

```text
IdentityReference                   FileSystemRights
BUILTIN\Administradores             FullControl
NT AUTHORITY\SYSTEM                 FullControl
NT AUTHORITY\Usuarios autentificados Modify, Synchronize
BUILTIN\Usuarios                    ReadAndExecute, Synchronize
```

El archivo contiene `DEEPSEEK_API_KEY`, `AWS_ACCESS_KEY_ID` y `AWS_SECRET_ACCESS_KEY` (solo se comprobó su presencia; **no se transcribió ningún valor**). En Windows, `BUILTIN\Usuarios` incluye cuentas estándar y `NT AUTHORITY\Usuarios autentificados` incluye cualquier usuario autenticado del equipo o del dominio.

**Impacto:** un usuario local puede leer la clave de DeepSeek y las credenciales de AWS; un usuario autenticado puede modificarlas y alterar el comportamiento del backend. En un equipo compartido, esto es una exposición real de secretos.

**Atenuantes:** `.env` está ignorado por Git (`git check-ignore` → `.gitignore:9:.env`), no está versionado y no se sirve por HTTP. No se encontraron secretos en `dist/`.

**Recomendación (no ejecutada):** restringir la ACL al usuario que ejecuta el backend, `SYSTEM` y `Administradores`; rotar las claves si el equipo no es de confianza. No se modificó nada en T21.

### 6.4 MEDIA

#### A-02 — `/api/chat` sin autenticación ni rate limiting

**Evidencia (DEMOSTRADO):**

- `app.ts` no monta autenticación ni limitador.
- `RATE_LIMITED` existe en `errors.ts` pero no se usa en ningún punto.
- Cada `POST /api/chat` puede invocar hasta 4 rondas del modelo de pago.
- `ConversationStore` es un `Map` en memoria sin barrido de entradas expiradas; solo se elimina una conversación cuando se vuelve a consultar tras el TTL.

**Impacto:** cualquier proceso local puede consumir cuota de DeepSeek y hacer crecer la memoria del backend. El riesgo se mitiga porque `HOST=127.0.0.1` y CORS está restringido a `http://localhost:4200`, pero desaparece esa mitigación si el servicio se expone en red.

**Recomendación:** limitador por IP/ventana, autenticación si se expone, y cota máxima de conversaciones con expiración activa. No ejecutado.

#### A-03 — Errores de cliente devuelven 500

**Evidencia (DEMOSTRADO):**

```text
malformed_status=500 code=INTERNAL_ERROR
oversize_status=500 code=INTERNAL_ERROR
cursor_status=500 code=INTERNAL_ERROR
cross_filter_cursor_status=500 code=INTERNAL_ERROR
```

Causas:

1. `express.json()` produce errores de `body-parser` que `errorHandler` no reconoce y convierte en 500.
2. `decodeCursor` solo valida que el JSON sea un objeto; no valida su forma. Un objeto arbitrario llega a DynamoDB y este responde `ValidationException` → 500.
3. Un cursor de una consulta por GSI reutilizado en un `Scan` produce `Exclusive Start Key must have same size as table's key schema` → 500.

**Impacto:** semántica HTTP incorrecta, ruido en logs y dificultad para diagnosticar clientes. No hay fuga de datos: la respuesta es genérica.

**Recomendación:** mapear `entity.parse.failed` a 400 y `entity.too.large` a 413; validar la forma del cursor; traducir `ValidationException` de cursor a 400. No ejecutado.

#### A-04 — Documentación desalineada con la migración T17

**Evidencia (DEMOSTRADO):**

| Archivo | Contenido actual | Realidad |
|---|---|---|
| `README.md` | Endpoint `https://127.0.0.1:9297`, `ca.pem`, credenciales del emulador | `http://127.0.0.1:9397`, DynamoDB Local, sin CA |
| `backend/.env.example` | `AWS_ENDPOINT_URL=https://127.0.0.1:9297`, `AWS_CA_PATH` | El runtime usa 9397 y no define CA |
| `infra/aws-emulator/README.md` | “los recursos viven en memoria y se pierden al detener el emulador” | Persistencia en volumen Docker |
| `backend/src/repositories/dynamodb.ts` | Comentario: “se espera AWS Emulator en https://127.0.0.1:9297” y “compatibilidad limitada a ListTablesCommand” | Se usan Get, Query, Scan y BatchGet contra 9397 |
| `backend/package.json` | `"description": "API REST de TechStore AI (esqueleto del MVP)"` | Implementación funcional, no esqueleto |

**Impacto:** un desarrollador que siga el README o copie `.env.example` no podrá arrancar contra el entorno actual. Es un defecto de reproducibilidad y de traspaso, no de ejecución.

**Recomendación:** actualizar README, `.env.example`, README de infra y comentarios a DynamoDB Local 9397. No ejecutado.

#### A-05 — Taxonomía de errores del upstream y falta de reintentos

**Evidencia (DEMOSTRADO estático; comportamiento 429/5xx NO DETERMINABLE):**

- `const json: unknown = await response.json();` está fuera del `try/catch`; un cuerpo no JSON lanza `SyntaxError` y termina en 500 `INTERNAL_ERROR`, no en 502 `UPSTREAM_ERROR`.
- Cualquier `!response.ok` (401, 429, 500, 503) se traduce al mismo 502 “respuesta no válida”.
- No hay reintento ni backoff; `RATE_LIMITED` no se usa.
- El test de DeepSeek solo cubre la ausencia de clave.

**Impacto:** diagnóstico pobre y menor resiliencia ante fallos transitorios del proveedor. No afecta el camino feliz verificado.

**Recomendación:** capturar el parseo, distinguir 429/5xx, reintentar una vez con backoff en errores idempotentes y mapear a códigos propios. No ejecutado.

### 6.5 BAJA

| ID | Hallazgo | Evidencia | Recomendación |
|---|---|---|---|
| A-06 | Readiness no comprueba el GSI | `health.service.ts` solo mira `TableStatus`; `setup-table` espera la tabla, no el índice | Incluir `IndexStatus` en readiness |
| A-07 | Sin cabeceras de seguridad | `csp/xcto/frame/referrer/hsts = null` | Añadir `helmet` o equivalentes |
| A-08 | Sin reintento de `Unprocessed*` | `product.repository.ts:185-199`, `seed-products.ts:27-41` | Reintentar lotes pendientes |
| A-09 | Cobertura frontend limitada | 5 pruebas; sin `chat.component` ni `ChatService` | Añadir pruebas de envío, error y conversación |
| A-10 | Historial sin estructura | `conversation.store.ts` guarda solo `{role, content}` | Persistir IDs/productos o resumen estructurado |
| A-11 | Se oculta una spec en laptops | `product-card.component.ts:123-127` usa `.slice(0, 8)`; laptops tienen 9 | Mostrar todas o priorizar |
| A-12 | Router vacío | `app.routes.ts` → `[]`; no hay `router-outlet` | Eliminar router o definir rutas |
| A-13 | Estado “Catálogo conectado” estático | `app.html:11-13` no depende de health | Vincular a readiness real |
| A-14 | Vulnerabilidades dev en frontend | `npm audit`: 1 high (`tar`, GHSA-25mm-r35j-6hgm y otros) y 15 moderate; `--omit=dev` = 0 | Actualizar Angular CLI cuando se autorice |
| A-15 | Dependencia sin uso | `@aws-sdk/util-dynamodb@3.996.9` no se importa | Eliminar del `package.json` |
| A-16 | Aserciones débiles en `db:verify` | Query solo comprueba que los nombres sean strings; GetItem no afirma precio 899; BatchGet solo cuenta | Afirmar precio, stock y campos |
| A-17 | `AWS_CA_PATH` inexistente rompe el arranque | `dynamodb.ts:15` usa `readFileSync` sin control | Validar existencia o capturar el error |
| A-18 | Logging pobre | `error-handler.ts:42` solo imprime `message` | Añadir pila, ruta y request ID |

---

## 7. Riesgos de seguridad

### 7.1 Controles positivos verificados

| Control | Estado | Evidencia |
|---|---|---|
| Sin secretos en el frontend ni en `dist/` | **Correcto** | Escaneo de `frontend/dist` y `backend/dist`: 0 coincidencias |
| `.env` fuera de Git | **Correcto** | `git check-ignore` → `.gitignore:9:.env`; no versionado |
| Validación estricta de entrada | **Correcto** | Zod `.strict()` en API, chat y tools |
| Sin SQL/NoSQL injection explotable | **Correcto** | SDK con expresiones parametrizadas; sin concatenación de valores |
| Sin XSS en la UI | **Correcto** | Angular interpola y escapa; no hay `innerHTML` |
| Anti-alucinación estructural | **Correcto** | Hechos desde DynamoDB; texto del modelo filtrado; 14/14 PASS |
| Tools de solo lectura | **Correcto** | No existe tool de escritura ni de compra |
| CORS restringido | **Correcto** | Un solo origen; preflight 204 |
| Límite de cuerpo | **Parcial** | 100 kB configurado, pero el error se mapea a 500 |
| `X-Powered-By` deshabilitado | **Correcto** | Cabecera ausente |

### 7.2 Riesgos abiertos

| ID | Riesgo | Severidad | Estado |
|---|---|---|---|
| A-01 | Lectura/modificación de secretos por usuarios locales | **ALTA** | Abierto |
| A-02 | Abuso de cuota DeepSeek y crecimiento de memoria | **MEDIA** | Abierto, mitigado por loopback |
| A-03 | Errores 500 ante entradas inválidas | **MEDIA** | Abierto |
| A-05 | Fallos del upstream mal clasificados | **MEDIA** | Abierto |
| A-07 | Ausencia de cabeceras de seguridad | **BAJA** | Abierto |
| A-14 | Dependencias de desarrollo vulnerables | **BAJA** | Abierto, sin impacto runtime |
| R-01 (T17) | Persistencia depende del volumen Docker | **CRÍTICO (T17)** | Mitigado por respaldos T19/T20; no re-evaluado aquí |

### 7.3 Escaneo de secretos en fuentes

Se encontraron 11 coincidencias en `backend/src`, `backend/tests`, `frontend/src` y `scripts/`. Todas corresponden a **nombres de variables, comprobaciones de presencia o documentación**; ninguna es una clave literal. Ejemplos: `env.DEEPSEEK_API_KEY`, `AWS_SECRET_ACCESS_KEY` en el esquema, y menciones en el README de respaldos.

No se incluye ningún valor de `.env` en este informe.

---

## 8. Comparación histórica

### 8.1 Hallazgos T07-R1

| ID | Hallazgo original | Estado en T21 | Evidencia |
|---|---|---|---|
| H-01 | `cpu`/`ramGb` se ignoraban | **CORREGIDO** | `matchesSpecFilters`; `db:verify-chat` 14/14; consulta real |
| H-02 | Saneamiento limitado a precios | **CORREGIDO** | Patrones ampliados; texto del modelo descartado en vivo |
| H-03 | Contrato de filtros inconsistente | **CORREGIDO** | `cpu`, `ramGb`, `screenInches` en API y tool; `.strict()` |
| H-04 | `compare_products` sin e2e real | **CORREGIDO** | `db:verify-chat` 14/14 con DynamoDB |
| H-05 | JSON malformado / >100 kB → 500 | **ABIERTO** | A-03; revalidado y ampliado a cursores |
| H-06 | Sin reintento de `Unprocessed*` | **ABIERTO** | A-08 |
| H-07 | “41 archivos” vs 48 en informe T07 | **NO REAUDITADO** | Defecto documental histórico |
| H-08 | Contradicción 11/12 vs 12/12 | **NO REAUDITADO** | Defecto documental histórico |
| H-09 | Comentarios/descripciones obsoletas | **PARCIAL** | A-04; `package.json` sigue diciendo “esqueleto” |
| H-10 | Solo 2 pruebas frontend | **PARCIAL** | Ahora 5; sigue sin pruebas de chat/servicio (A-09) |
| H-11 | `verify-emulator` con aserciones débiles | **ABIERTO** | A-16 |
| H-12 | Sin rate limiting; `RATE_LIMITED` sin uso | **ABIERTO** | A-02 |
| H-13 | Tarjeta limitada a 8 specs | **ABIERTO** | A-11 |
| H-14 | Cliente DeepSeek sin reintento | **ABIERTO** | A-05 |
| H-15 | Router Angular vacío sin outlet | **ABIERTO** | A-12 |
| H-16 | `AWS_CA_PATH` inexistente rompe arranque | **ABIERTO condicional** | A-17; no se dispara con el `.env` actual |
| H-17 | Historial sin productos | **ABIERTO** | A-10 |

**Conclusión:** las cuatro correcciones de T07-R2 (H-01 a H-04) se mantienen y se revalidaron. La deuda H-05 a H-17 sigue abierta en su mayoría, tal como T07-R2 declaró.

### 8.2 Hallazgos T09

| ID | Hallazgo | Estado en T21 |
|---|---|---|
| F-01 | JSON malformado → 500 | **PERSISTE** (A-03) |
| F-03 | `ItemCount=0` en el emulador | **LIMITACIÓN CONOCIDA**; no afecta las consultas |
| F-05 | Saneamiento descarta explicaciones con cifras | **LIMITACIÓN ACEPTADA**; es una decisión de seguridad |
| F-06 | Sin rate limiting ni prueba de carga | **PERSISTE** (A-02); carga no medida |

### 8.3 Hallazgos T17

| ID | Riesgo | Estado en T21 |
|---|---|---|
| R-01 | Persistencia depende del volumen Docker | **MITIGADO** por respaldos T19/T20; riesgo operativo documentado |
| R-02 | Respaldo en el mismo equipo | **DOCUMENTADO**; respaldos en `G:` (disco externo), sin 3-2-1 |
| R-03 | DynamoDB Local sin TLS | **MITIGADO** por loopback `127.0.0.1:9397` |
| R-04 | CORS bloquea `127.0.0.1:4200` | **PERSISTE**; configuración preexistente |
| R-05 | Reutilización de productos previos en multi-turno | **PERSISTE** (A-10) |
| R-06 | DynamoDB Local no es AWS | **LIMITACIÓN**; no se usan PITR/tagging |
| R-07 | `SharedDb=true` concentra tablas | **DOCUMENTADO** |
| R-08 | Imagen podría arrancar en `-inMemory` | **MITIGADO** y documentado |

---

## 9. Cobertura, limitaciones y no determinables

### 9.1 Cobertura real

| Área | Cobertura | Comentario |
|---|---|---|
| Backend unitario/integración | 36 pruebas | Buena para schemas, tools, API y chat con LLM simulado |
| Frontend | 5 pruebas | Solo shell y tarjeta; sin chat ni servicio |
| DynamoDB | 6 operaciones reales + 14 escenarios de chat | Solo lectura |
| DeepSeek | 1 consulta real | Camino feliz; sin 429/5xx/timeout inducidos |
| Seguridad | Estática + `npm audit` | Sin SAST, DAST ni análisis de licencias |
| Carga/concurrencia | No ejecutada | — |
| Navegador real | No re-ejecutado en T21 | T09 sí lo hizo |

### 9.2 Limitaciones y clasificación

| ID | Limitación | Clasificación |
|---|---|---|
| L-01 | No se probó carga, concurrencia ni rate limiting | **NO DETERMINABLE** |
| L-02 | No se repitió la prueba E2E en navegador real | **NO DETERMINABLE** (UI) |
| L-03 | No se validó un despliegue real ni AWS | **NO DETERMINABLE** |
| L-04 | No se simularon 429/5xx/timeout de DeepSeek | **NO DETERMINABLE** |
| L-05 | No se midió cobertura porcentual ni umbrales | **NO DETERMINABLE** |
| L-06 | No se ejecutó SAST/DAST ni escaneo de licencias | **NO DETERMINABLE** |
| L-07 | DynamoDB Local no ofrece PITR, tagging ni TLS nativo | **LIMITACIÓN CONOCIDA** |
| L-08 | `ItemCount`/`TableSizeBytes` reportan 0 | **LIMITACIÓN DEL EMULADOR** |
| L-09 | Respaldos, claves `age` y recuperación quedan fuera de T21 | **FUERA DE ALCANCE** (T19/T20) |
| L-10 | Una sola consulta DeepSeek; el modelo es no determinista | **NO DETERMINABLE** |
| L-11 | Pruebas frontend solo en ChromeHeadless | **NO DETERMINABLE** (otros navegadores) |
| L-12 | No se hizo auditoría de accesibilidad | **NO DETERMINABLE** |
| L-13 | El saneamiento descarta explicaciones útiles con cifras | **LIMITACIÓN ACEPTADA** (F-05) |

---

## 10. Integridad y no modificación

- Se tomó una instantánea SHA-256 de 116 archivos (excluyendo `node_modules`, `dist`, `.git`, `.angular` y `coverage`) antes de las pruebas.
- La instantánea posterior tiene **116 archivos, 0 modificados, 0 añadidos, 0 eliminados**.
- El presente informe `docs/T21_INFORME_AUDITORIA_PROGRAMACION.md` es el **único archivo nuevo** creado por T21; no altera fuentes, configuración ni documentos protegidos.
- El hash de `backend/.env` coincide exactamente con el valor protegido: `c271bef5311944c96915a3cb049e70cb9034569a9c6c7a8da46503b4096e8126`.
- El hash canónico del catálogo coincide: `9892d2d3adcb8631d4be11473ac38a152e05a5a3c1168ce27b5d0527c27f4a8f`.
- El endpoint `127.0.0.1:9397` responde; la tabla y el GSI siguen `ACTIVE` y hay 24 filas (contenedor reportado `Up` en el contexto de la sesión).
- No se accedió a la clave `C:\Users\Alex\.age\techstore-t19.key` ni a los respaldos de `G:`.
- No se hicieron commits ni push. El único árbol de trabajo modificado es el preexistente de tareas anteriores.
- Los artefactos de build (`backend/dist`, `frontend/dist`) se regeneraron; están ignorados por Git y no forman parte del código fuente.
- Los scripts temporales de prueba se crearon en `%TEMP%` y se eliminaron.

---

## 11. Dictamen final

### 11.1 DICTAMEN: **APTO CON RESERVAS**

**Justificación:**

1. **No hay hallazgos CRÍTICOS.** El sistema arranca, compila, pasa sus pruebas y responde correctamente en el entorno local.
2. **El núcleo funcional está demostrado:** filtros CPU/RAM/pulgadas, paginación sin pérdidas, comparación con DynamoDB real, tools validadas y saneamiento anti-alucinación.
3. **La integridad del catálogo es total:** 24/24 productos equivalentes a la fuente, sin filas inválidas ni duplicados.
4. **La integración real con DeepSeek funciona** y el modelo usa la tool correcta; su explicación fue descartada cuando contenía datos no verificables.
5. **Existe un hallazgo ALTA** (A-01) de exposición local de secretos y **cuatro MEDIA** de endurecimiento, reproducibilidad y robustez que no rompen la demo pero impiden un cierre sin reservas.
6. **La deuda histórica H-05 a H-17 sigue mayoritariamente abierta**, tal como T07-R2 documentó.

### 11.2 Reservas

| ID | Reserva | Prioridad | Criterio de cierre |
|---|---|---|---|
| R-01 | Restringir ACL de `backend/.env` y rotar claves si el equipo no es de confianza | **ALTA** | Solo el usuario de servicio, SYSTEM y Administradores pueden leer/escribir |
| R-02 | Añadir rate limiting y cota de conversaciones; autenticación si se expone | **MEDIA** | Límite por ventana y máximo de conversaciones con expiración |
| R-03 | Corregir el mapeo de errores 400/413 y la validación de cursores | **MEDIA** | JSON inválido → 400; cuerpo grande → 413; cursor inválido → 400 |
| R-04 | Actualizar README, `.env.example`, README de infra y comentarios a DynamoDB Local 9397 | **MEDIA** | Un desarrollador nuevo arranca siguiendo la documentación |
| R-05 | Cerrar la deuda residual H-06 y H-09 a H-17 según prioridad (H-07/H-08 son deuda documental histórica) | **BAJA** | Backlog planificado y verificado |

### 11.3 Condición de uso

- **Apto:** demostración local, un solo operador, loopback, datos ficticios, con el `.env` actual.
- **No apto:** exposición en red, multiusuario, producción, uso con claves reales compartidas o datos personales.

---

## 12. Anexo — Comandos reproducibles

```powershell
# Versiones
node --version
npm --version
cd backend; npx tsc --version
cd ..\frontend; npx ng version

# Backend
cd backend
npm run typecheck
npm test
npm run build

# Frontend
cd ..\frontend
npm run build
npm test -- --watch=false --browsers=ChromeHeadless

# DynamoDB Local (solo lectura)
cd ..\backend
npm run db:verify
npm run db:verify-chat
node scripts/backup/health.mjs

# Dependencias
cd ..\backend
npm audit --json
cd ..\frontend
npm audit --json
npm audit --omit=dev --json

# Integridad
cd ..
Get-FileHash -Algorithm SHA256 backend\.env
git check-ignore -v backend/.env
git status --short
```

### 12.1 Evidencia de los defectos A-03

```text
malformed_status=500 code=INTERNAL_ERROR message=Error interno del servidor.
oversize_status=500 code=INTERNAL_ERROR message=Error interno del servidor.
cursor_status=500 code=INTERNAL_ERROR message=Error interno del servidor.
cross_filter_cursor_status=500 code=INTERNAL_ERROR
```

### 12.2 Evidencia de la ACL A-01

```text
BUILTIN\Administradores              FullControl
NT AUTHORITY\SYSTEM                  FullControl
NT AUTHORITY\Usuarios autentificados Modify, Synchronize
BUILTIN\Usuarios                     ReadAndExecute, Synchronize
```

### 12.3 Evidencia de auditoría de dependencias

```text
backend:  {"info":0,"low":0,"moderate":0,"high":0,"critical":0,"total":0}
frontend: {"info":0,"low":0,"moderate":15,"high":1,"critical":0,"total":16}
frontend --omit=dev: {"info":0,"low":0,"moderate":0,"high":0,"critical":0,"total":0}
```

La vulnerabilidad high es `tar` (dev, vía `@angular/cli` → `pacote`), no incluida en el runtime del navegador.

---

**FIN DEL INFORME T21.**

No se ejecutó T21-R1. No se corrigió ningún hallazgo. No se realizaron cambios de alcance.

**STOP ABSOLUTO.**
