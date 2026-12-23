# T24 — Corrección de la orquestación y de la validación comercial

**Fecha:** 2026-12-05  
**Alcance:** backend de chat, contrato de respuesta, filtros de catálogo, pruebas deterministas y presentación de alternativas en el frontend.  
**Estado:** corrección implementada y validada de forma determinista. Integración en vivo con DeepSeek **no validada** por falta de saldo (B-01).

---

## 1. Resumen ejecutivo

T24 corrige la causa raíz demostrada en T23: el backend acumulaba productos de todas las rondas de herramientas y afirmaba que «cumplían los criterios» sin comprobar las restricciones originales del cliente.

La corrección invierte la responsabilidad:

1. El backend fija las restricciones obligatorias del turno a partir del mensaje y de la primera búsqueda interpretada.
2. Ninguna ronda posterior puede ampliarlas, omitirlas ni desactivar el stock positivo.
3. Cada producto se valida de forma determinista antes de publicarse como coincidencia.
4. La respuesta distingue `match`, `detail`, `stock`, `comparison`, `alternative` y `no_results`.
5. Solo `match` puede afirmar que los productos cumplen los criterios.
6. Las alternativas se publican separadas y etiquetadas como no cumplidoras.
7. La categoría queda aislada: una búsqueda de laptops no puede mezclar monitores, periféricos o componentes.

**Veredicto:** **APTO CON RESERVAS**.

- Los requisitos F-01 a F-07 de T24 quedan **DEMOSTRADOS** con pruebas deterministas y con el repositorio real de DynamoDB Local.
- La integración en vivo con DeepSeek sigue **NO DETERMINABLE** por el bloqueo externo B-01.
- La pérdida de restricciones **entre turnos de conversación** (T23 F-07) no forma parte del alcance de T24 y permanece pendiente.

---

## 2. Alcance y restricciones respetadas

### 2.1 Trabajo realizado

- Validación comercial determinista en el backend.
- Filtros `minRamGb` y `maxRamGb`, manteniendo `ramGb` como igualdad exacta.
- Stock positivo obligatorio en búsquedas de coincidencias.
- Tipos de resultado y mensajes generados por el backend.
- Conservación de restricciones entre rondas de herramientas.
- Aislamiento de categoría.
- Pruebas U-01 a U-10 y pruebas adicionales.
- Presentación separada de alternativas en el frontend.

### 2.2 Restricciones respetadas

- No se modificó el catálogo ni los datos de DynamoDB.
- No se modificaron `.env`, `Dockerfile`, certificados, respaldos ni la clave age.
- No se modificó ningún documento protegido ni el informe de T23.
- No se instalaron, actualizaron ni eliminaron dependencias.
- No se añadió RAG, embeddings, pagos, autenticación avanzada ni funciones ajenas.
- No se hizo commit, push ni deploy.
- No se accedió a los respaldos de `G:` ni a `C:\Users\Alex\.age\techstore-t19.key`.
- No se ejecutó T24-R1 ni ninguna corrección posterior.

---

## 3. Defectos corregidos

### 3.1 Correspondencia con los hallazgos de T23

| Hallazgo T23 | Requisito T24 | Corrección aplicada | Estado |
|---|---|---|---|
| F-01 CRÍTICA: se publican productos que incumplen restricciones | F-01 | Validación determinista de cada producto antes de publicarlo | **CORREGIDO** |
| F-02 ALTA: `ramGb` solo admite igualdad exacta | F-02 | `minRamGb` y `maxRamGb` inclusivos; `ramGb` sigue siendo exacto | **CORREGIDO** |
| F-03 ALTA: el modelo controla `inStockOnly` | F-03 | El backend fuerza stock positivo en toda búsqueda de coincidencias | **CORREGIDO** |
| F-04 MEDIA: el prompt permite relajar restricciones | F-05 | Restricciones fijadas y reaplicadas en cada ronda; el modelo no puede ampliarlas | **CORREGIDO** |
| F-05 MEDIA: «cumplen los criterios» se usa para cualquier herramienta | F-04 | `resultType` explícito; solo `match` usa esa frase | **CORREGIDO** |
| F-06 MEDIA: pruebas insuficientes | F-07 | U-01 a U-10 más pruebas adicionales | **CORREGIDO** |
| F-07 MEDIA: pérdida de restricciones entre turnos | — | No incluido en el alcance de T24 | **PENDIENTE** |
| F-08 BAJA: truncado silencioso a 8 productos | — | El mensaje informa el total real y cuántos se muestran | **CORREGIDO (adicional)** |
| F-09 BAJA: CPU por subcadena laxa | — | Sin cambios | **PENDIENTE** |
| F-10 BAJA: `screenInches` es igualdad exacta | — | Sin cambios | **PENDIENTE** |
| F-11 BAJA: el 502 genérico oculta la causa del upstream | — | Sin cambios | **PENDIENTE** |
| F-12 BAJA: no se valida coherencia categoría/especificaciones | — | Sin cambios | **PENDIENTE** |
| F-13 BAJA: el agotamiento de rondas descarta resultados parciales | — | Se conservan los resultados parciales y las búsquedas sin coincidencias no provocan 502 | **CORREGIDO (adicional)** |
| B-01 ALTA externa: DeepSeek sin saldo | — | Bloqueo del proveedor; no se intentó corregir | **BLOQUEADO** |

### 3.2 Detalle de la corrección

#### F-01 — Validación determinista

Se añadió `backend/src/services/commercial-constraints.ts` con:

- Extracción conservadora de restricciones explícitas del mensaje.
- Fusión de restricciones quedándose siempre con la versión más estricta.
- Reescritura obligatoria de los argumentos de búsqueda.
- Validación independiente de cada producto antes de publicarlo.

La validación comprueba, como mínimo:

- Categoría.
- Precio mínimo y máximo.
- RAM exacta, mínima y máxima.
- CPU solicitada.
- Pulgadas solicitadas.
- Stock positivo.

Un producto con cualquier violación no entra en el conjunto de coincidencias.

#### F-02 — RAM mínima y máxima

- `ramGb`: igualdad exacta, compatibilidad conservada.
- `minRamGb`: mínimo inclusivo.
- `maxRamGb`: máximo inclusivo.

Los tres campos están disponibles en:

- El esquema de la herramienta `search_products`.
- El esquema de filtros HTTP de `/api/products`.
- El repositorio DynamoDB (`matchesSpecFilters`).
- El repositorio falso de pruebas.

#### F-03 — Stock

- `enforceSearchArgs()` fija siempre `inStockOnly: true`.
- La validación final también rechaza cualquier producto con `stock <= 0`.
- `check_product_stock` sigue mostrando productos agotados, pero el mensaje los etiqueta como «sin stock».
- Un producto agotado nunca se publica como coincidencia disponible.

#### F-04 — Tipos de respuesta

`ChatResponse` incorpora:

```ts
resultType:
  | 'match'
  | 'detail'
  | 'stock'
  | 'comparison'
  | 'alternative'
  | 'no_results'
```

Solo `match` genera la frase «cumplen los criterios». Los mensajes de detalle, stock y comparación usan textos propios sin afirmar cumplimiento. El texto libre del modelo se descarta si contiene cifras, precios, especificaciones, stock o la palabra «cumplen».

#### F-05 — Restricciones entre rondas y alternativas

- Las restricciones se fijan en la primera búsqueda y quedan congeladas.
- Cada búsqueda posterior se reescribe con `enforceSearchArgs()`.
- Los resultados se acumulan solo si superan la validación; no se publica la unión bruta.
- Las alternativas solo se ofrecen si el cliente las pide expresamente.
- Las alternativas se obtienen del catálogo real, se filtran para excluir a quienes sí cumplen y se devuelven en `alternatives`, separadas de `products`.
- Si no hay coincidencias, el mensaje lo dice con claridad.

#### F-06 — Aislamiento de categoría

- La categoría del mensaje o de la primera búsqueda queda fijada.
- Cualquier búsqueda posterior con otra categoría se reescribe a la categoría original.
- La validación final vuelve a comprobar la categoría.
- U-06 demuestra que una segunda búsqueda de monitores no incorpora monitores a una consulta de laptops.

#### F-07 — Pruebas

Se añadieron 18 pruebas en `backend/tests/commercial-validation.test.ts`:

- U-01 a U-10.
- EXTRA-01 (precio mínimo).
- Cuatro pruebas de `minRamGb`/`maxRamGb`/`ramGb`/`inStockOnly`.
- Alternativas separadas.
- Truncado informado.
- Cero coincidencias tras agotar rondas.

Además se actualizó la prueba existente de agotamiento de rondas para reflejar el comportamiento correcto: conservar resultados parciales.

---

## 4. Diseño de la validación

### 4.1 Restricciones del turno

```text
mensaje del cliente
  → extractMessageConstraints()
  → mergeConstraints(mensaje, primera búsqueda)
  → congeladas durante el resto del turno
  → enforceSearchArgs() en cada ronda
  → validateProductAgainstConstraints() antes de publicar
```

### 4.2 Modelo de confianza

- El modelo propone búsquedas.
- El backend decide qué restricciones son obligatorias.
- El backend reescribe la búsqueda.
- El backend valida cada fila.
- El backend redacta el mensaje final.
- El modelo no puede decidir si un producto cumple o no.

### 4.3 Pruebas deterministas

- LLM guionizado (`ScriptedLlm`) con llamadas controladas.
- Repositorio falso con el catálogo real de demostración para las pruebas unitarias.
- Repositorio real de DynamoDB Local para la verificación de integración.
- Sin llamadas reales a DeepSeek.

---

## 5. Archivos modificados y añadidos

### 5.1 Archivos existentes modificados (11)

| Archivo | Cambio |
|---|---|
| `backend/src/schemas/product.ts` | `minRamGb` y `maxRamGb` en filtros HTTP; validación de rango |
| `backend/src/schemas/tools.ts` | `minRamGb` y `maxRamGb` en `search_products`; rango validado |
| `backend/src/schemas/chat.ts` | `resultType` y `alternatives` en el contrato de respuesta |
| `backend/src/repositories/product.repository.ts` | Filtrado inclusivo por RAM mínima/máxima |
| `backend/src/ai/tools.ts` | Nuevos argumentos, metadatos `kind`, aplicación de restricciones y eco de filtros |
| `backend/src/services/chat.service.ts` | Restricciones congeladas, validación, tipos de respuesta, alternativas, resultados parciales |
| `backend/tests/helpers.ts` | `FakeRepository` compatible con `minRamGb`/`maxRamGb` |
| `backend/tests/chat.service.test.ts` | Agotamiento de rondas conserva resultados parciales |
| `backend/package.json` | Script `verify:commercial` |
| `frontend/src/app/core/models/product.model.ts` | `resultType` y `alternatives` en el modelo |
| `frontend/src/app/features/chat/chat.component.ts` | Renderiza alternativas en una sección etiquetada y separada |

### 5.2 Archivos nuevos (3 + informe)

| Archivo | Contenido |
|---|---|
| `backend/src/services/commercial-constraints.ts` | Extracción, fusión, aplicación y validación de restricciones |
| `backend/tests/commercial-validation.test.ts` | 18 pruebas deterministas |
| `backend/src/scripts/verify-commercial-integrity.ts` | 13 comprobaciones contra DynamoDB Local real |
| `docs/T24_INFORME_CORRECCION_ORQUESTACION.md` | Este informe |

Total: **11 archivos modificados + 4 archivos nuevos = 15 cambios**. La instantánea de fuentes pasa de 118 a 122 archivos (excluyendo `node_modules`, `.git`, `dist` y `.angular`).

---

## 6. Pruebas y resultados

### 6.1 U-01 a U-10

| Prueba | Escenario | Resultado |
|---|---|---|
| U-01 | Presupuesto máximo; el modelo intenta ampliarlo en la segunda ronda | 0 productos; `no_results`; sin «cumplen» |
| U-02 | RAM mínima de 16 GB; el modelo omite la restricción | 5 laptops válidas: `lap-002`, `lap-003`, `lap-004`, `lap-005`, `lap-007` |
| U-03 | RAM máxima de 8 GB; el modelo intenta cambiarla por 16 GB | 2 laptops válidas: `lap-001`, `lap-006` |
| U-04 | Ryzen 9 + 64 GB + 300 USD | 0 productos; `lap-003` no se publica |
| U-05 | Stock agotado en búsqueda y en consulta explícita | 0 coincidencias; `lap-008` aparece como `inStock: false` y «sin stock» |
| U-06 | Laptop + segunda búsqueda de monitores | Solo `lap-001` y `lap-006`; ningún `mon-*` |
| U-07 | Restricciones conservadas entre rondas | 0 productos; `lap-006` no se publica |
| U-08 | Agotamiento de rondas con resultados parciales | 1 producto; `resultType: match`; sin 502 |
| U-09 | Cero coincidencias | `no_results`; mensaje claro; sin «cumplen» |
| U-10 | Detalle y comparación | `detail` y `comparison`; ninguno afirma cumplimiento |

### 6.2 Pruebas adicionales

| Prueba | Resultado |
|---|---|
| `minRamGb: 16` | 5 laptops, todas con RAM ≥ 16 |
| `maxRamGb: 8` | 2 laptops, todas con RAM ≤ 8 |
| `ramGb: 16` | 3 laptops, todas con RAM exactamente 16 |
| `inStockOnly: false` en búsqueda | El backend lo ignora; devuelve solo stock positivo |
| Alternativas solicitadas | `resultType: alternative`; 3 alternativas; 0 coincidencias |
| Truncado | 8 tarjetas mostradas; el mensaje informa 10 coincidencias reales |
| Cero coincidencias tras agotar rondas | `no_results`; no se lanza 502 |
| Precio mínimo de 900 | 3 laptops: `lap-003`, `lap-005`, `lap-007` |

### 6.3 Resultados de las validaciones obligatorias

| Validación | Comando | Resultado |
|---|---|---|
| Typecheck backend | `npm run typecheck` | **PASS** |
| Build backend | `npm run build` | **PASS** |
| Suite completa backend | `npm test` | **PASS — 6 archivos, 54 pruebas** |
| Pruebas T24 | `npx vitest run tests/commercial-validation.test.ts` | **PASS — 18 pruebas** |
| Verificación comercial real | `npm run verify:commercial` | **PASS — 13/13** |
| DynamoDB | `npm run db:verify` | **PASS — 6/6** |
| Chat + DynamoDB | `npm run db:verify-chat` | **PASS — 14/14** |
| Build frontend | `npm run build` (en `frontend/`) | **PASS** |
| Pruebas frontend | `npx ng test --watch=false --browsers=ChromeHeadless` | **PASS — 5/5** |
| Salud backend | `GET /api/health` y `/api/health/ready` | **200 OK / ready** |
| Frontend | `GET http://localhost:4200` | **200 OK** |

### 6.4 Comprobaciones HTTP directas

```text
GET /api/products?category=laptop&minRamGb=16&inStockOnly=true
→ 5 items: lap-004, lap-002, lap-005, lap-007, lap-003

GET /api/products?category=laptop&maxRamGb=8&inStockOnly=true
→ 2 items: lap-006, lap-001
```

Esto confirma que `minRamGb` y `maxRamGb` también funcionan en la API HTTP, no solo en la herramienta de chat.

---

## 7. Evidencia reproducible

### 7.1 Comandos principales

```powershell
Set-Location 'G:\misproyectos\techstore-ai\backend'
npm run typecheck
npm test
npm run build
npm run db:verify
npm run db:verify-chat
npm run verify:commercial

Set-Location 'G:\misproyectos\techstore-ai\frontend'
npm run build
npx ng test --watch=false --browsers=ChromeHeadless

Set-Location 'G:\misproyectos\techstore-ai'
node backend/scripts/backup/health.mjs
```

### 7.2 Salida clave de `verify:commercial`

```text
PASS | U-01 presupuesto máximo | status=no_results products=0
PASS | U-02 RAM mínima | ids=lap-002,lap-003,lap-004,lap-005,lap-007
PASS | U-03 RAM máxima | ids=lap-001,lap-006
PASS | U-04 CPU incompatible | status=no_results products=0
PASS | U-05 stock agotado | match=0 stock=false
PASS | U-06 aislamiento de categoría | ids=lap-001,lap-006
PASS | U-07 restricciones entre rondas | status=no_results products=0
PASS | U-08 resultados parciales | status=ok products=1
PASS | U-09 cero coincidencias | status=no_results products=0
PASS | U-10 detalle y comparación | detail=detail comparison=comparison
PASS | EXTRA alternativas separadas | resultType=alternative alternatives=3
PASS | EXTRA precio mínimo | ids=lap-003,lap-005,lap-007
PASS | EXTRA cero coincidencias sin respuesta final | status=no_results products=0

[verify-commercial] 13/13 comprobaciones correctas.
```

### 7.3 Reproducción del caso A de T23

El caso que en T23 publicaba laptops de 8 GB ahora termina así:

- Restricción fijada: `category=laptop`, `minRamGb=16`, `maxPrice=700`, stock positivo.
- Segunda ronda relajada por el modelo: `category=laptop`.
- El backend reaplica `minRamGb=16` y `maxPrice=700`.
- Resultado: **0 coincidencias** y mensaje `no_results`.
- `lap-001`, `lap-006` y `lap-008` no se publican.

### 7.4 Reproducción del caso B de T23

- Restricción fijada: `cpu=Ryzen 9`, `ramGb=64`, `maxPrice=300`.
- Segunda ronda sin RAM ni precio.
- El backend conserva ambas restricciones.
- Resultado: **0 coincidencias**; `lap-003` no se publica.

### 7.5 Reproducción del caso C de T23

- Restricción fijada: `minRamGb=16`, sin límite de precio.
- Resultado: **5 laptops válidas**; ninguna de 8 GB.

---

## 8. Defectos pendientes y limitaciones

### 8.1 Bloqueo externo B-01 — DeepSeek sin saldo

DeepSeek devuelve **HTTP 402 `Insufficient Balance`**. El backend lo traduce a **HTTP 502 `UPSTREAM_ERROR`**.

Durante T24:

- **No se repitieron llamadas reales a DeepSeek.**
- **No se afirma que la integración en vivo haya sido validada.**
- La corrección se validó con LLM guionizado y con el repositorio real de DynamoDB Local.
- La validación E2E con el modelo real queda **NO DETERMINABLE** hasta que el Director recargue saldo o cambie de cuenta.

### 8.2 Pérdida de restricciones entre turnos (T23 F-07)

`ConversationStore` sigue guardando solo los mensajes finales, no las restricciones estructuradas. Un seguimiento como «y algo más barato» puede perder el presupuesto original.

Esta corrección **no forma parte del alcance de T24** (F-05 se refiere a las rondas de herramientas dentro de un turno). Queda como defecto **MEDIA PENDIENTE**.

### 8.3 Hallazgos menores de T23 no corregidos

| Hallazgo | Estado | Motivo |
|---|---|---|
| F-09 CPU por subcadena laxa | PENDIENTE | No bloquea la validación comercial; requiere normalización de CPU |
| F-10 `screenInches` exacto | PENDIENTE | Fuera del alcance F-02 (solo RAM) |
| F-11 502 genérico | PENDIENTE | Requiere mapa de errores del proveedor |
| F-12 coherencia categoría/especificaciones | PENDIENTE | Un filtro incoherente sigue devolviendo 0 sin explicación |

### 8.4 Limitación de la extracción heurística

`extractMessageConstraints()` reconoce patrones claros en español. Si una frase muy ambigua no se reconoce y el modelo también omite la restricción en su primera búsqueda, el backend no puede inventarla. La validación sigue siendo determinista sobre las restricciones que sí se fijan; no se deben presentar frases ambiguas como cobertura total.

---

## 9. Integridad de los recursos

### 9.1 Código y configuración

| Comprobación | Resultado |
|---|---|
| Instantánea antes de T24 | 118 archivos |
| Instantánea después de T24 | 122 archivos |
| Archivos existentes modificados | 11 |
| Archivos nuevos | 4 (3 de código/pruebas/script + este informe) |
| `.env` | Sin cambios; SHA-256 `c271bef5311944c96915a3cb049e70cb9034569a9c6c7a8da46503b4096e8126` |
| Documentos protegidos | Sin cambios |
| Dependencias | Sin instalar, actualizar ni eliminar |
| Commits / push / deploy | Ninguno |

### 9.2 DynamoDB

| Comprobación | Resultado |
|---|---|
| Tabla `TechStoreProducts` | `ACTIVE` |
| GSI `category-price-index` | `ACTIVE` |
| Filas | 24 |
| IDs únicos | 24 |
| Hash canónico | `9892d2d3adcb8631d4be11473ac38a152e05a5a3c1168ce27b5d0527c27f4a8f` (idéntico a T23) |
| Operaciones | Solo lectura (`Get`, `Query`, `Scan`, `BatchGet`) |
| Escrituras / migraciones / semillas | Ninguna |

El hash canónico se obtuvo con `node backend/scripts/backup/health.mjs`, la misma herramienta usada en T23. El hash SHA-256 del archivo fuente `backend/src/data/products.ts` es `3f07c3fd99edf276452ab151a4c42bd7738b3ef33cb262d74c7d11905a6c07db`; es una métrica distinta y no se modificó durante T24.

### 9.3 Servicios

| Servicio | Estado |
|---|---|
| Backend `127.0.0.1:3000` | Activo; `/api/health` 200 y `/api/health/ready` ready |
| Frontend `localhost:4200` | Activo; HTTP 200 |
| DynamoDB Local `127.0.0.1:9397` | Activo |
| Contenedor `techstore-t16-dynamodb` | `Up` |

### 9.4 Otros recursos

- No se accedió a los respaldos de `G:` ni a la clave age.
- No se modificaron volúmenes, respaldos ni infraestructura de DynamoDB Local.
- No se modificaron documentos protegidos ni el informe de T23.

---

## 10. Clasificación de afirmaciones

| Afirmación | Clasificación |
|---|---|
| F-01: validación determinista antes de publicar | **DEMOSTRADO** |
| F-02: `minRamGb` y `maxRamGb` funcionan y `ramGb` sigue siendo exacto | **DEMOSTRADO** |
| F-03: el modelo no puede desactivar el stock positivo | **DEMOSTRADO** |
| F-04: solo `match` afirma cumplimiento | **DEMOSTRADO** |
| F-05: restricciones conservadas entre rondas; alternativas separadas; cero coincidencias claro | **DEMOSTRADO** |
| F-06: una búsqueda de laptops no mezcla otras categorías | **DEMOSTRADO** |
| F-07: pruebas U-01 a U-10 | **DEMOSTRADO** |
| F-08: truncado informado | **DEMOSTRADO** |
| F-13: resultados parciales y cero coincidencias sin 502 | **DEMOSTRADO** |
| Integración E2E con DeepSeek real | **NO DETERMINABLE** (B-01) |
| Corrección de T23 F-07 entre turnos | **NO DETERMINABLE / PENDIENTE** |
| F-09, F-10, F-11, F-12 | **REPORTADO / PENDIENTE** |

---

## 11. Veredicto final

**T24: APTO CON RESERVAS.**

Dentro del alcance autorizado:

- La orquestación ya no permite que el modelo relaje restricciones obligatorias.
- La validación comercial es determinista y previa a la publicación.
- El stock positivo es obligatorio en coincidencias.
- Las categorías no se mezclan.
- Los tipos de respuesta impiden presentar detalles, comparaciones o stock como coincidencias.
- Las alternativas se muestran separadas y etiquetadas.
- Las pruebas U-01 a U-10 y las verificaciones adicionales pasan.

Las reservas son:

1. **B-01:** DeepSeek sin saldo impide la validación en vivo.
2. **T23 F-07:** las restricciones no se conservan entre turnos de conversación.
3. Cuatro hallazgos menores (F-09 a F-12) permanecen pendientes.

No se ejecuta T24-R1 ni ninguna corrección adicional sin autorización expresa. **Fin de T24.**
