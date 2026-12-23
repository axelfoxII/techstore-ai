# INFORME T07-R1 — AUDITORÍA DE CIERRE READ-ONLY

**Código:** INF-T07-R1-2026-12-03
**Fecha:** 3 de diciembre de 2026
**Director:** Alex Salvatierra
**Ejecutor:** Deep / OpenCode
**Orden:** `ORD-T07-R1-AUDITORIA-2026-12-03`
**Naturaleza:** Auditoría técnica y documental · modalidad READ-ONLY

---

## 0. Nota previa sobre una contradicción de la orden

La orden contiene dos cláusulas incompatibles:

- §3: «No crear ni eliminar archivos».
- §4: «Crear un informe: `docs/T07_R1_INFORME_AUDITORIA.md`».

**Resolución adoptada:** se interpreta que la creación de este informe es el **único** entregable autorizado y la única escritura permitida. No se creó, modificó ni eliminó ningún otro archivo. Esta interpretación queda registrada para trazabilidad.

---

## 1. Identificación y alcance

Se auditó la implementación T07 del MVP TechStore AI para determinar si cumple el alcance ratificado, si las evidencias son coherentes y si existen defectos que impidan el cierre. La auditoría fue **exclusivamente de lectura**: no se modificó código, documentación ni configuración; no se instalaron dependencias; no se ejecutaron seeds, pruebas, servidores ni operaciones de escritura en DynamoDB; no se usaron claves reales; no se hicieron commits.

### Clasificación de evidencias

| Etiqueta | Significado |
|---|---|
| **DEMOSTRADO** | Verificado en esta auditoría por inspección estática, lectura de Git o comprobación en memoria. |
| **REPORTADO** | Procede de la evidencia de T07 y no se re-ejecutó en R1 por la restricción read-only. |
| **NO DETERMINABLE** | Sin evidencia suficiente o fuera del alcance de una auditoría de lectura. |

---

## 2. Método de auditoría

| Actividad | Herramienta | Escritura |
|---|---|---|
| Estado e historial de Git | `git status`, `git log`, `git diff --name-only`, `git ls-files` | Ninguna |
| Integridad de documentos | `Get-FileHash -Algorithm SHA256` | Ninguna |
| Búsqueda de secretos | `Select-String` sobre archivos versionados y no versionados | Ninguna |
| Inspección de código | Lectura completa de backend, tests, frontend y scripts | Ninguna |
| Conteo de pruebas | Conteo estático de `it(` | Ninguna |
| Comportamiento Zod | `node -e` en memoria (sin archivos) | Ninguna |

**No se ejecutaron** `npm test`, `npm run build`, `db:setup`, `db:seed`, `db:verify` ni el servidor. Por tanto, los resultados de ejecución de T07 se clasifican como **REPORTADO**, no como re-demostrados en R1.

---

## 3. Integridad del repositorio

### 3.1 Estado de Git

| Elemento | Resultado | Clasificación |
|---|---|---|
| Rama | `main` | DEMOSTRADO |
| Commits | Solo `12665a2 — T05-A: esqueleto tecnico...` | DEMOSTRADO |
| Commits nuevos en T07/R1 | Ninguno | DEMOSTRADO |
| Entradas en `git status --short` | 41 | DEMOSTRADO |
| Archivos realmente afectados | **48** (16 modificados + 32 nuevos) | DEMOSTRADO |
| Directorios ignorados | `backend/node_modules`, `backend/dist`, `frontend/node_modules`, `frontend/dist`, `frontend/.angular` | DEMOSTRADO |

> **Precisión:** el informe T07 afirma «41 archivos con cambios». Son 41 **entradas** de `git status`, que colapsan directorios; el número real de archivos es **48**. Ver hallazgo H-07.

### 3.2 Archivos modificados (16)

`README.md`, `backend/.env.example`, `backend/package-lock.json`, `backend/package.json`, `backend/src/app.ts`, `backend/src/config/env.ts`, `backend/src/controllers/health.controller.ts`, `backend/src/middleware/error-handler.ts`, `backend/src/routes/health.ts`, `backend/src/routes/index.ts`, `backend/src/server.ts`, `frontend/src/app/app.config.ts`, `frontend/src/app/app.html`, `frontend/src/app/app.spec.ts`, `frontend/src/app/app.ts`, `infra/aws-emulator/README.md`.

### 3.3 Archivos nuevos (32)

Backend (26): `ai/deepseek.ts`, `ai/tools.ts`, `controllers/chat.controller.ts`, `controllers/products.controller.ts`, `data/products.ts`, `errors.ts`, `repositories/product.repository.ts`, `routes/chat.ts`, `routes/products.ts`, `schemas/chat.ts`, `schemas/product.ts`, `schemas/tools.ts`, `scripts/seed-products.ts`, `scripts/setup-table.ts`, `scripts/verify-emulator.ts`, `services/chat.service.ts`, `services/conversation.store.ts`, `services/health.service.ts`, `services/product.service.ts`, `tests/api.test.ts`, `tests/chat.service.test.ts`, `tests/deepseek.test.ts`, `tests/helpers.ts`, `tests/schemas.test.ts`, `tests/tools.test.ts`, `vitest.config.ts`.

Documentación (2): `docs/T06_INFORME_PREPARACION_TECNICA.md`, `docs/T07_INFORME_IMPLEMENTACION.md`.

Frontend (4): `core/models/product.model.ts`, `core/services/chat.service.ts`, `features/catalog/product-card.component.ts`, `features/chat/chat.component.ts`.

### 3.4 Secretos y exclusiones

| Verificación | Resultado | Clasificación |
|---|---|---|
| Patrones de clave (`sk-`, `AKIA`, `aws_secret_access_key=`) | Sin coincidencias | DEMOSTRADO |
| `backend/.env` | Existe en disco e **ignorado** por `.gitignore:9` | DEMOSTRADO |
| `.env.example` | Versionado y sin valores reales | DEMOSTRADO |
| `Dockerfile` | Ignorado por ruta exacta; SHA-256 intacto | DEMOSTRADO |
| Certificado `.crt` | Ignorado por ruta exacta; SHA-256 intacto | DEMOSTRADO |
| `ARCHITECTURE.md` | SHA-256 intacto | DEMOSTRADO |
| `GUIA_ESTUDIANTES.md` | SHA-256 intacto | DEMOSTRADO |

Hashes:

```
ARCHITECTURE.md      E978F081F076D2D92C3C0C1BCC76C1742ABEC5A7A58ABB58C61A2A8910E3D0AC
GUIA_ESTUDIANTES.md  A4A44FB739A42AD820BD86D8CA5B377C3DBBE3BA9476D32D534DBF45E80C76BA
Dockerfile           DC1B4E40AA156820A5DC7F8B7D7B763057F6996DC6CA96A9140E1E26C6E05AB8
certificado .crt     B1C286EBF31E3CC325E802D1039425DC103600A7790E4F7413A4D00A99583F1B
```

**No se detectaron violaciones de integridad.** Clasificación global: **DEMOSTRADO**.

---

## 4. Resultados por componente

### 4.1 Backend

| Aspecto | Resultado | Clasificación |
|---|---|---|
| `dotenv` cargado | `import 'dotenv/config'` en `server.ts` y en los tres scripts | DEMOSTRADO |
| Validación de entorno | Zod con `safeParse`, fallo rápido y `emptyToUndefined` | DEMOSTRADO |
| Liveness / readiness | `GET /api/health` y `GET /api/health/ready` separados | DEMOSTRADO |
| Escucha local | `app.listen(env.PORT, env.HOST)` con `HOST=127.0.0.1` | DEMOSTRADO |
| Validación de entrada | Zod estricto en listado, ID y chat | DEMOSTRADO |
| Errores tipados | `AppError` + `ZodError` → JSON controlado sin stack | DEMOSTRADO |
| 404 | `notFoundHandler` | DEMOSTRADO |
| Separación de capas | rutas → controladores → servicios → repositorios | DEMOSTRADO |

**Observación:** el manejador de errores no contempla errores de `body-parser` (JSON malformado o cuerpo demasiado grande), que caen en el 500 genérico. Ver H-05.

### 4.2 DynamoDB

| Aspecto | Resultado | Clasificación |
|---|---|---|
| Tabla `TechStoreProducts` | Definida en `setup-table.ts` | DEMOSTRADO (código) |
| PK `id` (S) | Sí | DEMOSTRADO (código) |
| GSI `category-price-index` (`category` S, `price` N) | Sí, proyección `ALL` | DEMOSTRADO (código) |
| `PAY_PER_REQUEST` | Sí | DEMOSTRADO (código) |
| Catálogo | 24 IDs: 8 laptop, 6 monitor, 6 periférico, 4 componente | DEMOSTRADO (conteo estático) |
| Agotados | Exactamente 2 (`lap-008`, `per-006`) | DEMOSTRADO (conteo estático y test) |
| `inStock` derivado de `stock` | `toProductView`; no se almacena | DEMOSTRADO |
| Repositorio | `GetItem`, `BatchGetItem`, `Query` (GSI), `Scan` con filtros | DEMOSTRADO (código) |
| Paginación | Cursor base64url de `LastEvaluatedKey` | DEMOSTRADO (código) |
| Validación al leer | `productSchema.parse` en `fromStoredItem` | DEMOSTRADO (código) |
| Operaciones reales sobre tabla | `db:verify` 6/6 | **REPORTADO** (T07; no re-ejecutado) |
| Tabla viva hoy | No verificada en R1 | **NO DETERMINABLE** en R1 |

**Limitación de auditoría:** por la restricción read-only no se consultó el emulador; el estado vivo de la tabla y los 24 ítems se clasifican como REPORTADO desde T07.

### 4.3 DeepSeek y Tool Calling

Se revisaron las cuatro herramientas una por una.

| Herramienta | Argumentos validados con Zod estricto | Solo lectura | Resultado |
|---|---|---|---|
| `search_products` | `category`, `query`, `cpu`, `ramGb`, `minPrice`, `maxPrice`, `inStockOnly`, `limit` | Sí | **Defecto H-01**: `cpu` y `ramGb` se aceptan pero se ignoran |
| `get_product_details` | `id` con patrón | Sí | Correcto |
| `check_product_stock` | `id` con patrón | Sí | Correcto |
| `compare_products` | `ids` 2–4, únicos y con patrón | Sí | Correcto a nivel de herramienta |

| Control | Resultado | Clasificación |
|---|---|---|
| Rechazo de herramientas no autorizadas | `switch` con `default → TOOL_NOT_ALLOWED` | DEMOSTRADO |
| JSON malformado | `parseArguments` → `INVALID_ARGUMENTS` | DEMOSTRADO |
| Límite de rondas | `MAX_TOOL_ROUNDS = 4` | DEMOSTRADO |
| La IA no accede a DynamoDB | Solo recibe `JSON.stringify(resultado)` de `ToolExecutor` | DEMOSTRADO |
| Sin herramientas de escritura | Solo las cuatro de lectura | DEMOSTRADO |
| Productos desde DynamoDB | `collected` se llena solo con `execution.products` del repositorio | DEMOSTRADO |
| `inStock` coherente | Derivado de `stock > 0` en la fila | DEMOSTRADO |
| Texto separado de datos | `message` (texto) vs `products` (estructurados) | DEMOSTRADO |

#### H-01 (ALTO) — `search_products` ignora `cpu` y `ramGb`

- `schemas/tools.ts:13-14` acepta `cpu` y `ramGb`.
- `ai/tools.ts:177-183` los propaga en `...rest` a `repository.list`.
- `productFiltersSchema` (`schemas/product.ts:142-159`) **no** los declara.
- `product.repository.ts` no los usa: `buildFilter` (líneas 79-120), `queryByCategory` (182-225) y `scanAll` (227-253) solo filtran `category`, `price`, `stock` y `searchText`.

**Consecuencia:** una consulta como «laptop Ryzen 7 con 16 GB» devuelve laptops reales pero **sin filtrar** por CPU ni RAM. El modelo puede presentar equipos que no cumplen el criterio del usuario. Los datos siguen siendo reales (no se inventan), por lo que no es crítico, pero incumple la promesa funcional del parámetro y la búsqueda por especificaciones.

**Causa raíz:** la prueba `tools.test.ts` usa un `FakeRepository` que tampoco aplica `cpu`/`ramGb`, de modo que el defecto no se detecta. El tipado no lo bloquea porque el spread de `...rest` evita la comprobación de propiedades excedentes.

#### H-02 (MEDIO) — Saneamiento de importes no robusto

`sanitizeMessage` (`chat.service.ts:37-76`) solo detecta importes con `$n` o `n USD`. Escenarios en que el texto puede contradecir los datos estructurados:

| Escenario | Detectado | Efecto |
|---|---|---|
| «cuesta 800 dólares» | No | Precio inventado visible |
| «tiene 32 GB de RAM» (producto de 8 GB) | No | Especificación contradictoria |
| «está agotado» (producto con stock) | No | Disponibilidad contradictoria |
| «el lap-999 es ideal» | No | ID inexistente mencionado |
| «$1,299» (separador de miles) | Falso positivo | Se interpreta `1.299` y se reemplaza el texto |

**Conclusión:** es una mitigación heurística, no una garantía. La fuente autoritativa sigue siendo `products` (la UI pinta precios y stock desde ahí), pero `message` se muestra junto a las tarjetas, por lo que una contradicción es visible.

#### H-04 (MEDIO) — `compare_products` no demostrado de extremo a extremo

- `BatchGetItem` real: **REPORTADO** en `db:verify`.
- `ToolExecutor.compare`: **DEMOSTRADO** en `tools.test.ts` con `FakeRepository`.
- Cadena completa `POST /api/chat` → `compare_products` → `BatchGetItem` real: **NO DEMOSTRADO**.

No es un defecto de código, sino un vacío de evidencia que el informe T07 no distingue (ver §6).

### 4.4 Pruebas

| Archivo | `it(` | Cobertura |
|---|---:|---|
| `tests/schemas.test.ts` | 5 | Catálogo, distribución, agotados, `inStock`, strict de specs |
| `tests/tools.test.ts` | 7 | Las 4 herramientas + argumentos inválidos + herramienta no autorizada + JSON malformado |
| `tests/chat.service.test.ts` | 7 | Anti-alucinación, ID falso, herramienta no autorizada, límite de rondas, conversación, IA sin configurar |
| `tests/api.test.ts` | 8 | Liveness, readiness, 503, filtros, ID/404/400, chat, validación, 404 de ruta |
| `tests/deepseek.test.ts` | 1 | Error controlado sin clave |
| **Total** | **28** | Coincide con lo reportado |

| Aspecto | Resultado | Clasificación |
|---|---|---|
| 5 archivos backend | Confirmado | DEMOSTRADO |
| 28 pruebas | Confirmado por conteo estático | DEMOSTRADO (conteo) |
| 28 en verde | No re-ejecutado en R1 | **REPORTADO** |
| Configuración Vitest | `environment: node`, `tests/**/*.test.ts` | DEMOSTRADO |
| Cobertura de las 4 herramientas | Sí, pero `cpu`/`ramGb` sin prueba real | DEMOSTRADO parcial |
| Casos negativos | Argumentos, JSON, herramienta, rondas, ID falso, sin clave | DEMOSTRADO |
| 2 pruebas frontend | Conteo estático = 2 (creación y encabezado) | DEMOSTRADO (conteo) |
| 2 en verde | No re-ejecutado en R1 | **REPORTADO** |
| Pruebas de componentes/servicios frontend | **No existen** | DEMOSTRADO (ausencia) |

**Nota:** ninguna prueba del backend usa el repositorio real ni el emulador; todas usan dobles. La verificación real depende de `db:verify` (script manual, no suite automatizada).

### 4.5 Frontend

| Aspecto | Resultado | Clasificación |
|---|---|---|
| `ChatComponent` | Entrada, mensajes, sugerencias, carga, error, scroll | DEMOSTRADO |
| `ProductCardComponent` | Nombre, marca, precio, disponibilidad, specs | DEMOSTRADO |
| Servicio HTTP | `POST {apiBaseUrl}/chat` con `conversationId` opcional | DEMOSTRADO |
| Modelos | Coherentes con `ChatResponse`/`ProductView` del backend | DEMOSTRADO |
| Estados | Carga, error 0/503/genérico, respuesta vacía (`no_results`) | DEMOSTRADO |
| Catálogo hardcodeado | No existe; solo sugerencias de texto | DEMOSTRADO |
| Secretos | Sin coincidencias | DEMOSTRADO |
| `HttpClient` | `provideHttpClient(withFetch())` | DEMOSTRADO |
| Router | `provideRouter` con rutas vacías y sin `router-outlet` | DEMOSTRADO (inofensivo) |

**Observaciones menores:**

- `ProductCardComponent` limita a 8 entradas (`slice(0, 8)`); las laptops tienen 9 specs, por lo que se omite una (normalmente `weightKg`). H-13.
- No hay pruebas de `ChatComponent`, `ProductCardComponent` ni `ChatService`. H-10.
- `environment.ts` es único (`production:false`, `apiBaseUrl` local); no hay reemplazo para producción. Aceptable para demo.

### 4.6 Documentación

| Documento | Estado |
|---|---|
| `README.md` | Actualizado a MVP; scripts y endpoints correctos |
| `infra/aws-emulator/README.md` | Actualizado con tabla y aprovisionamiento |
| `backend/.env.example` | Incluye `HOST`, `PRODUCTS_TABLE`, `DEEPSEEK_TIMEOUT_MS` |
| `docs/T06_...` | Presente, sin cambios desde T06 |
| `docs/T07_...` | Presente; contiene las imprecisiones de §6 |
| `ARCHITECTURE.md` / `GUIA_ESTUDIANTES.md` | Sin cambios (hash verificado) |

---

## 5. Evidencias verificables

### 5.1 Integridad

```
git log --oneline  →  12665a2 (único commit)
git status --porcelain | wc -l  →  41 entradas
git diff --name-only 12665a2 | wc -l  →  16 modificados
git ls-files --others --exclude-standard | wc -l  →  32 nuevos
```

### 5.2 Catálogo (conteo estático sobre `data/products.ts`)

```
IDs (lap|mon|per|com)-NNN : 24
stock: 0                  : 2
laptop / monitor / peripheral / component : 8 / 6 / 6 / 4
```

### 5.3 Pruebas (conteo estático de `it(`)

```
schemas 5 + tools 7 + chat.service 7 + api 8 + deepseek 1 = 28
frontend app.spec.ts = 2
```

### 5.4 Zod 4.6.7 (comprobación en memoria, sin escritura)

```
zod 4.6.7
parse ok: {"a":"x","b":true}
```

Confirma que `productSchema.and(z.object({ inStock }))` no falla por el `.strict()` de la base; `productViewSchema` es funcional.

---

## 6. Discrepancias documentales

| # | Afirmación en T07 | Realidad verificada | Resolución |
|---|---|---|---|
| D-01 | «11 de 12 criterios demostrados; el 12 depende de clave DeepSeek» (§1) | Los 12 criterios de aceptación de la orden **no incluyen** la conexión DeepSeek; el criterio 12 es «ausencia de claves» y **sí** está demostrado | **Error documental.** Lo correcto: **12/12 criterios demostrados**; la conexión real a DeepSeek es un ítem adicional **NO DETERMINABLE** |
| D-02 | «12/12 criterios demostrables en verde» (§7) | Coincide con la resolución D-01 | **Correcto**, aunque contradice §1 |
| D-03 | Comparación de productos «DEMOSTRADO» con `BatchGetItem` (§7, fila 8) | `BatchGetItem` real: REPORTADO; herramienta: DEMOSTRADO con fake; cadena completa: NO DEMOSTRADO | **Precisar** las tres capas por separado |
| D-04 | «41 archivos con cambios» (§11) | 41 entradas de `git status`; 48 archivos reales | **Corregir** el número |
| D-05 | Conexión real DeepSeek pendiente | Sin `DEEPSEEK_API_KEY`; no se probó | **Correcto**: NO DETERMINABLE |
| D-06 | «A-08: el cliente no reutiliza conexión» como deuda | `app.ts` cachea el cliente con `client ??=` | **Parcialmente resuelto**; la deuda real es solo en scripts |

**Conclusión de coherencia:** el informe T07 es sustancialmente correcto, pero su resumen ejecutivo (§1) contradice su matriz (§7) y exagera/colapsa una cifra de archivos. Son defectos documentales, no de implementación.

---

## 7. Hallazgos clasificados por severidad

### CRÍTICO

Ninguno.

### ALTO

| ID | Hallazgo | Evidencia |
|---|---|---|
| H-01 | `search_products` acepta `cpu` y `ramGb` pero el repositorio los ignora; la búsqueda por CPU/RAM no filtra | `schemas/tools.ts:13-14`, `ai/tools.ts:177-183`, `schemas/product.ts:142-159`, `product.repository.ts:79-120/182-253` |

### MEDIO

| ID | Hallazgo | Evidencia |
|---|---|---|
| H-02 | Saneamiento de importes limitado a `$n`/`n USD`; no cubre «dólares», specs, stock ni IDs; falsos positivos con separador de miles | `chat.service.ts:37-76` |
| H-03 | Contrato de filtros inconsistente: el tool ofrece `cpu`/`ramGb` que la API HTTP no expone; specs como `screenInches` se rechazan por `.strict()`; `q` es subcadena exacta | `schemas/tools.ts`, `schemas/product.ts`, `product.repository.ts:109-113` |
| H-04 | `compare_products` no verificado de extremo a extremo con DynamoDB real | §4.3, §6 D-03 |

### BAJO

| ID | Hallazgo | Evidencia |
|---|---|---|
| H-05 | JSON malformado o cuerpo > 100 kB devuelve 500 en lugar de 400/413 | `middleware/error-handler.ts:13-49` |
| H-06 | `BatchWriteItem`/`BatchGetItem` no reintentan `UnprocessedItems`/`UnprocessedKeys` | `seed-products.ts:30-36`, `product.repository.ts:151-157` |
| H-07 | Documentación dice «41 archivos»; son 48 | `T07_INFORME...` §11 |
| H-08 | Contradicción 11/12 vs 12/12 | `T07_INFORME...` §1 vs §7 |
| H-09 | Comentarios/descripciones obsoletas: `dynamodb.ts` dice «solo ListTablesCommand»; `package.json` dice «esqueleto del MVP» | `dynamodb.ts:11-12`, `package.json:5` |
| H-10 | Solo 2 pruebas frontend triviales; sin tests de componentes ni servicio | `app.spec.ts` |

### INFORMATIVO

| ID | Hallazgo |
|---|---|
| H-11 | `verify-emulator` valida que la Query devuelve nombres, pero no que los precios sean ≤ 700 ni que estén en stock |
| H-12 | No hay rate limiting; el código `RATE_LIMITED` existe pero no se usa |
| H-13 | La tarjeta limita a 8 specs y omite una en laptops |
| H-14 | El cliente DeepSeek no reintenta; T06 proponía 1 reintento solo en error de red |
| H-15 | Router de Angular configurado con rutas vacías y sin `router-outlet` |
| H-16 | Si `AWS_CA_PATH` está definido y el archivo falta, el backend falla al arrancar (`readFileSync`) |
| H-17 | El historial guarda solo texto (no `products`), por lo que referencias como «el primero» en turnos posteriores pueden perder contexto estructurado |

---

## 8. Riesgos residuales

| ID | Riesgo | Prob. | Impacto | Mitigación sugerida |
|---|---|---|---|---|
| R-01 | Recomendaciones que no cumplen CPU/RAM por H-01 | Alta | Alto | Implementar filtros sobre `specs.cpu`/`specs.ramGb` y pruebas con repo real |
| R-02 | Texto del modelo contradice precio/specs/stock por H-02 | Media | Alto | Generar claims comerciales por plantilla o validar IDs/números contra `products` |
| R-03 | Sin clave DeepSeek la demo conversacional no funciona | Alta | Alto | Configurar `DEEPSEEK_API_KEY` antes de la demo |
| R-04 | Pérdida de datos al reiniciar el emulador | Alta | Medio | Repetir `db:setup` + `db:seed` |
| R-05 | Errores 500 en cuerpos inválidos | Media | Bajo | Mapear errores de `body-parser` a 400/413 |
| R-06 | Precios ficticios interpretados como reales | Media | Medio | Mantener etiqueta de demo en UI y README |

---

## 9. Matriz de criterios de aceptación

| # | Criterio | Evidencia | Clasificación |
|---|---|---|---|
| 1 | Inicio correcto del backend | T07 (no re-ejecutado) | REPORTADO |
| 2 | Inicio correcto del frontend | T07 build/test (no re-ejecutado) | REPORTADO |
| 3 | Conexión con AWS Emulator | T07 readiness 200 | REPORTADO |
| 4 | Lectura del catálogo | Código + T07; 24 ítems estáticos | DEMOSTRADO (código) / REPORTADO (vivo) |
| 5 | Recuperación por ID | Test unitario + T07 | DEMOSTRADO |
| 6 | Búsqueda por categoría y precio | Test unitario + T07 | DEMOSTRADO |
| 7 | Consulta de disponibilidad | Test unitario + T07 | DEMOSTRADO |
| 8 | Comparación de productos | Tool unitario DEMOSTRADO; `BatchGetItem` REPORTADO; e2e NO DEMOSTRADO | PARCIAL |
| 9 | Respuesta sin resultados | Test `no_results` | DEMOSTRADO |
| 10 | Rechazo de argumentos inválidos | Tests `INVALID_ARGUMENTS` | DEMOSTRADO |
| 11 | Protección frente a datos comerciales inventados | Precios con `$`/`USD` DEMOSTRADO; specs/stock/texto libre **no cubiertos** (H-02) | PARCIAL |
| 12 | Ausencia de claves en frontend y Git | Escaneo sin coincidencias; `.env` ignorado | DEMOSTRADO |
| — | Chat real con DeepSeek | Sin clave | NO DETERMINABLE |

**Resultado:** 9 criterios DEMOSTRADOS, 2 PARCIALES (8 y 11) y 1 REPORTADO (1–3 dependen de ejecución). Los criterios 1–4 y 6 dependen de evidencia de T07 por la restricción read-only.

---

## 10. Dictamen final

### DICTAMEN: **APTO CON RESERVAS**

**Justificación:**

- La arquitectura, la separación de capas, la integridad de datos, la ausencia de secretos, el catálogo de 24 productos, la derivación de `inStock` y los controles anti-alucinación estructurales son sólidos y coherentes con lo autorizado.
- **No hay hallazgos CRÍTICOS.**
- Existe **un hallazgo ALTO** (H-01) que afecta a la búsqueda por CPU/RAM, piedra angular del asistente, y **dos MEDIOS** relevantes (H-02 saneamiento, H-04 evidencia de comparación).
- Los defectos son acotados y corregibles sin rehacer la arquitectura; por ello no procede «NO APTO», pero tampoco «APTO PARA APROBACIÓN DE CIERRE» sin resolver H-01 y H-02.

### Condiciones recomendadas para el cierre

1. Corregir H-01: aplicar `cpu`/`ramGb` sobre `specs` y añadir prueba con repositorio real o doble que los aplique.
2. Reforzar H-02: validar IDs y cifras contra `products`, o generar el texto comercial por plantilla.
3. Corregir H-04: prueba de integración `chat → compare_products → BatchGetItem` real.
4. Enmendar D-01/D-03/D-04 en el informe T07.
5. Configurar `DEEPSEEK_API_KEY` y ejecutar una prueba conversacional real antes de la demo.

### Limitaciones de esta auditoría

- No se ejecutaron pruebas, builds, servidores ni el emulador; los resultados de ejecución son REPORTADOS desde T07.
- No se verificó el estado vivo de la tabla.
- No se probó la API real de DeepSeek (sin clave).
- La comprobación de Zod fue en memoria, sin escribir archivos.

---

## 11. Control de cierre

- **Informe creado:** `docs/T07_R1_INFORME_AUDITORIA.md` (único archivo escrito).
- **Sin modificaciones** de código, documentación existente, dependencias ni `.env`.
- **Sin escrituras** en DynamoDB ni seeds.
- **Sin commits** ni operaciones Git de escritura.
- **Sin uso de claves reales.**

**Estado Git esperado tras esta auditoría:** los 41 registros previos + este informe como nuevo archivo no versionado.

**ESTADO: T07-R1 COMPLETADO — STOP ABSOLUTO.**
