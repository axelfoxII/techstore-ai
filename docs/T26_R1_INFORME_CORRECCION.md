# T26-R1 — Informe de corrección de `KeyConditionExpression` en DynamoDB

**Proyecto:** TechStore AI  
**Orden:** `ORD-T26-R1-CORRECCION-KEYCONDITION-DYNAMODB-2026-12-05`  
**Fecha:** 2026-12-05  
**Ejecutor:** Deep (DeepSeek)  
**Alcance:** corrección puntual del defecto demostrado en T26 y pruebas de regresión.  
**Estado:** corrección aplicada y validada. **Pendiente de evaluación del Director.** No se declara aprobada.

---

## 1. Resumen ejecutivo

Se corrigió el defecto que producía:

```text
ValidationException: KeyConditionExpressions must only contain one condition per key
```

La causa era que `DynamoProductRepository.queryPage()` añadía dos condiciones independientes sobre la clave de ordenación `price` del GSI `category-price-index` cuando recibía `minPrice` y `maxPrice`:

```text
#category = :category AND #price >= :minPrice AND #price <= :maxPrice
```

La corrección sustituye esas dos condiciones por una sola condición `BETWEEN`:

```text
#category = :category AND #price BETWEEN :minPrice AND :maxPrice
```

Resultados principales:

| Comprobación | Resultado |
|---|---|
| Pruebas nuevas T26-R1 | **10/10 PASS** |
| Suite completa del backend | **64/64 PASS** (7 archivos) |
| `npm run typecheck` | **exit 0** |
| `npm run build` | **exit 0** |
| `npm run verify:commercial` | **13/13 PASS** |
| Endpoint en vivo que antes devolvía 500 | **HTTP 200**, 5 laptops |
| DynamoDB Local | tabla e índice **ACTIVE**, 24 filas |
| Hash canónico del catálogo | **sin cambios** |
| `.env` | **sin cambios** |
| Commits / push / deploy | **ninguno** |

No se amplió el alcance a T23, T24, T25 ni a otros defectos.

---

## 2. Corrección aplicada

### 2.1 Archivo modificado

**Archivo:** `backend/src/repositories/product.repository.ts`  
**Método:** `DynamoProductRepository.queryPage()`  
**Líneas modificadas:** 272-289

### 2.2 Comportamiento anterior

```ts
if (filters.minPrice !== undefined) {
  keyParts.push('#price >= :minPrice');
  names['#price'] = 'price';
  values[':minPrice'] = filters.minPrice;
}

if (filters.maxPrice !== undefined) {
  keyParts.push('#price <= :maxPrice');
  names['#price'] = 'price';
  values[':maxPrice'] = filters.maxPrice;
}
```

Con ambos límites, `keyParts` quedaba así:

```text
#category = :category AND #price >= :minPrice AND #price <= :maxPrice
```

Dos condiciones sobre `price`, que es la `RANGE` key del GSI. DynamoDB rechaza esa expresión.

### 2.3 Comportamiento corregido

```ts
// DynamoDB solo admite una condición por clave en
// KeyConditionExpression. `price` es la clave de ordenación del GSI
// `category-price-index`, así que un rango con ambos límites debe
// expresarse con BETWEEN en lugar de dos comparaciones independientes.
if (filters.minPrice !== undefined && filters.maxPrice !== undefined) {
  keyParts.push('#price BETWEEN :minPrice AND :maxPrice');
  names['#price'] = 'price';
  values[':minPrice'] = filters.minPrice;
  values[':maxPrice'] = filters.maxPrice;
} else if (filters.minPrice !== undefined) {
  keyParts.push('#price >= :minPrice');
  names['#price'] = 'price';
  values[':minPrice'] = filters.minPrice;
} else if (filters.maxPrice !== undefined) {
  keyParts.push('#price <= :maxPrice');
  names['#price'] = 'price';
  values[':maxPrice'] = filters.maxPrice;
}
```

### 2.4 Expresiones resultantes

| Filtros de precio | `KeyConditionExpression` |
|---|---|
| `minPrice` + `maxPrice` | `#category = :category AND #price BETWEEN :minPrice AND :maxPrice` |
| Solo `minPrice` | `#category = :category AND #price >= :minPrice` |
| Solo `maxPrice` | `#category = :category AND #price <= :maxPrice` |
| Ninguno | `#category = :category` |
| Sin categoría (Scan) | Sin `KeyConditionExpression`; ambos límites en `FilterExpression` |

### 2.5 Qué no se modificó

- No se cambió el esquema de la tabla ni del GSI.
- No se cambió el nombre ni la definición de `category-price-index`.
- No se modificó `buildFilter()`.
- No se alteró la paginación (`Limit`, `ExclusiveStartKey`, cursor).
- No se modificaron los filtros comerciales (`cpu`, `ramGb`, `minRamGb`, `maxRamGb`, `screenInches`, `inStockOnly`, `q`).
- No se modificó el frontend.
- No se modificaron `.env`, credenciales, Docker, contenedores, volúmenes ni backups.

---

## 3. Pruebas de regresión agregadas

### 3.1 Archivo nuevo

**Archivo:** `backend/tests/product.repository.price-range.test.ts`  
**Líneas:** 313  
**SHA-256:** `46cd6ab072b9b79aefb9a1b923c04dcee526bf547a4de455eb3fdb383125a33e`

### 3.2 Pruebas unitarias de la expresión

Capturan el `QueryCommandInput` real mediante un espía sobre `DynamoDBDocumentClient.prototype.send`, sin realizar peticiones de red ni escribir datos.

| # | Caso | Verificación |
|---|---|---|
| 1 | Categoría + mínimo + máximo | `KeyConditionExpression` usa `BETWEEN` |
| 2 | Categoría + solo mínimo | Conserva `>=` |
| 3 | Categoría + solo máximo | Conserva `<=` |
| 4 | Mínimo igual al máximo | Usa `BETWEEN` con ambos valores iguales |
| 5 | Sin categoría + ambos límites | Usa `Scan` y `FilterExpression` con `>=` y `<=` |

Además se verifica que el índice sea `category-price-index` y que los valores de expresión sean los esperados.

### 3.3 Pruebas de integración reales

Se ejecutan contra DynamoDB Local si el endpoint configurado apunta a `127.0.0.1` o `localhost` y la tabla/GSI están `ACTIVE`. En caso contrario se omiten para no tocar AWS real.

| # | Caso | Verificación |
|---|---|---|
| 6 | Repositorio: categoría + ambos límites | 5 laptops, precios dentro del rango, stock > 0 |
| 7 | Repositorio: mínimo igual al máximo (`899`) | Solo `lap-002` |
| 8 | **HTTP real:** `GET /api/products?category=laptop&minPrice=500&maxPrice=1000&inStockOnly=true` | HTTP 200, 5 laptops, sin `ValidationException` |
| 9 | HTTP real sin categoría, ambos límites | HTTP 200, `Scan` correcto |
| 10 | **Chat real:** LLM simulado invoca `search_products` con ambos límites | HTTP 200, 5 laptops, sin `ValidationException` |

La prueba 8 reproduce exactamente el escenario que falló en T26.

---

## 4. Resultados de ejecución

### 4.1 Pruebas nuevas

```text
Test Files  1 passed (1)
Tests       10 passed (10)
Duration    7.50s
```

### 4.2 Suite completa

```text
Test Files  7 passed (7)
Tests       64 passed (64)
Duration    3.72s
```

### 4.3 TypeScript y build

```text
npm run typecheck → exit 0
npm run build     → exit 0
```

`npm run build` regeneró los artefactos en `backend/dist`, que está excluido del control de versiones y del conteo de fuentes. Es una salida esperada de la validación autorizada.

### 4.4 Verificación comercial existente

```text
[verify-commercial] 13/13 comprobaciones correctas.
```

Incluye U-01 a U-10 y los extras de alternativas, precio mínimo y cero coincidencias. No se modificó este script.

### 4.5 Consultas HTTP en vivo

Backend reiniciado con el código corregido, escuchando en `http://127.0.0.1:3000`.

| Consulta | HTTP | Resultado |
|---|---:|---|
| `category=laptop&minPrice=500&maxPrice=1000&inStockOnly=true` | **200** | 5: `lap-001, lap-002, lap-004, lap-005, lap-006`; precios 549-999 |
| `category=laptop&minPrice=500&inStockOnly=true` | 200 | 7 laptops |
| `category=laptop&maxPrice=1000&inStockOnly=true` | 200 | 5 laptops |
| `category=laptop&minPrice=899&maxPrice=899&inStockOnly=true` | 200 | 1: `lap-002` (899) |
| `minPrice=500&maxPrice=1000&inStockOnly=true` | 200 | 5 laptops |
| `category=laptop&minPrice=500&maxPrice=1000&q=tech&inStockOnly=true` | **200** | 2: `lap-001, lap-002` |

Ninguna consulta devolvió 500 ni `ValidationException`.

---

## 5. Validaciones de integridad

### 5.1 DynamoDB Local

| Comprobación | Resultado |
|---|---|
| Estado del chequeo | `PASS` |
| Tabla `TechStoreProducts` | `ACTIVE` |
| GSI `category-price-index` | `ACTIVE` |
| Filas | 24 |
| IDs únicos | 24 |
| Hash canónico | `9892d2d3adcb8631d4be11473ac38a152e05a5a3c1168ce27b5d0527c27f4a8f` |
| Hash respecto de la línea base T26 | **sin cambios** |

### 5.2 Catálogo

- 24 productos, sin modificaciones.
- Hash canónico idéntico al de la línea base T26.
- No se ejecutaron `PutItem`, `UpdateItem`, `DeleteItem`, `BatchWriteItem` ni migraciones.
- Las pruebas de integración solo ejecutaron `Query`, `Scan` y `Get` de lectura.

### 5.3 `.env`

| Comprobación | Resultado |
|---|---|
| SHA-256 | `57469b89199f9c521064171273a3b815387ac8d0150740bfe7ce4092e7311ce1` |
| Respecto de la línea base T26 | **sin cambios** |
| Rastreo en Git | no rastreado (`.gitignore`) |

No se imprimieron secretos.

### 5.4 Frontend

- No se modificó ningún archivo de `frontend/` durante T26-R1.
- `git status` muestra cambios preexistentes de tareas anteriores (T24/T25); no pertenecen a esta orden.
- No se ejecutó ninguna corrección en el frontend.

### 5.5 Git

- No se realizaron commits, push ni cambios de historial.
- No se modificó `.gitignore`.
- `backend/src/repositories/product.repository.ts` forma parte del trabajo previo no commiteado y figura como archivo no rastreado (`??`) en el estado actual del repositorio; la corrección se aplicó en el working tree.
- El archivo de pruebas es nuevo y no rastreado.

### 5.6 Archivos de T26-R1

| Archivo | Estado | Bytes | SHA-256 |
|---|---|---:|---|
| `backend/src/repositories/product.repository.ts` | modificado | 9770 | `d27329c4f515db56f35cf735bcb413996c29246c7a04efe1cd6a5401cdbe2664` |
| `backend/tests/product.repository.price-range.test.ts` | nuevo | 9146 | `46cd6ab072b9b79aefb9a1b923c04dcee526bf547a4de455eb3fdb383125a33e` |
| `docs/T26_R1_INFORME_CORRECCION.md` | nuevo | — | — |

Conteo de archivos fuente (excluyendo `node_modules`, `.git`, `dist`, `.angular`, `coverage`):

```text
Antes de T26-R1: 124
Tras la prueba nueva: 125
Tras el informe: 126
```

---

## 6. Incidencias y limitaciones

### 6.1 Incidencia operativa: el backend en vivo no recargó automáticamente

Tras aplicar la corrección, el proceso `tsx watch` que ya estaba en ejecución siguió respondiendo con el código anterior (HTTP 500 en el caso corregido). El watcher no recargó el módulo.

Acción realizada:

1. Se identificó el proceso hijo de `tsx watch` (PID 4220) y se detuvo.
2. El proceso padre no respawneó el hijo.
3. Se detuvo el proceso de desarrollo restante y se relanzó `npm run dev` en `backend/`.
4. Nuevo listener en el puerto 3000 (PID 5852); `/api/health` y `/api/health/ready` responden `ok` y `ready`.
5. Se repitieron las consultas HTTP con los resultados de la sección 4.5.

No se reiniciaron ni eliminaron contenedores. No se tocaron volúmenes, backups ni datos. Solo se reinició el proceso Node de desarrollo. Los logs de `%TEMP%` se regeneraron por el relanzamiento.

### 6.2 Dependencia de DynamoDB Local en las pruebas de integración

Las pruebas 6-10 requieren DynamoDB Local y se omiten automáticamente si el endpoint no es local o si la tabla/GSI no están `ACTIVE`. En esta ejecución **sí se ejecutaron** y pasaron, como demuestra el resultado 10/10.

### 6.3 Frase exacta del usuario original

La frase exacta que originó el error en T26 sigue siendo **NO DETERMINABLE** por ausencia de logs persistentes de la petición. Lo demostrado es la combinación de filtros que lo provocaba (`category` + `minPrice` + `maxPrice`), ya corregida.

### 6.4 Cambios preexistentes

El repositorio contiene cambios no commiteados de T24/T25 y de tareas anteriores. T26-R1 no los modificó ni los revirtió. La evaluación de esos cambios queda fuera del alcance de esta orden.

---

## 7. Clasificación de afirmaciones

| Afirmación | Clasificación |
|---|---|
| `queryPage()` generaba dos condiciones sobre `price` | **DEMOSTRADO** en T26 y corregido en T26-R1 |
| La corrección usa `BETWEEN` cuando hay ambos límites | **DEMOSTRADO** (código y captura del input) |
| Se conservan `>=` y `<=` para límites individuales | **DEMOSTRADO** (pruebas unitarias) |
| `minPrice === maxPrice` funciona | **DEMOSTRADO** (unitario e integración real) |
| Sin categoría se mantiene `Scan` + `FilterExpression` | **DEMOSTRADO** |
| `GET /api/products?category=laptop&minPrice=500&maxPrice=1000&inStockOnly=true` devuelve 200 | **DEMOSTRADO** (integración y endpoint en vivo) |
| El chat con `search_products` y ambos límites ya no lanza `ValidationException` | **DEMOSTRADO** (LLM simulado + repositorio real) |
| Suite completa, typecheck y build pasan | **DEMOSTRADO** |
| `verify:commercial` sigue en 13/13 | **DEMOSTRADO** |
| Tabla y GSI permanecen `ACTIVE` | **DEMOSTRADO** (`DescribeTable` / health) |
| Catálogo de 24 productos y hash sin cambios | **DEMOSTRADO** |
| `.env` sin cambios | **DEMOSTRADO** (hash) |
| No hubo commits ni push | **DEMOSTRADO** (`git status`, sin operaciones Git) |
| No se modificó el frontend durante T26-R1 | **DEMOSTRADO** por las acciones ejecutadas; el estado de Git contiene cambios preexistentes |
| Reinicio del proceso Node de desarrollo | **REPORTADO** y verificado por PID/listener/health |
| Frase exacta del usuario original | **NO DETERMINABLE** |
| Comportamiento bajo carga o concurrencia | **NO DETERMINABLE**; no se ejecutaron pruebas de carga |
| Compatibilidad con DynamoDB real de AWS | **NO DETERMINABLE**; solo se validó DynamoDB Local |

---

## 8. Conclusión para evaluación del Director

La corrección autorizada está aplicada en `backend/src/repositories/product.repository.ts` y cubierta por 10 pruebas nuevas. El escenario que fallaba en T26 ahora responde HTTP 200 con los productos correctos, tanto por API como por el flujo de chat. La suite completa, el typecheck, el build y la verificación comercial pasan. DynamoDB, el catálogo, el hash y `.env` no presentan cambios.

No se declara la corrección como aprobada. El resultado se presenta para evaluación del Director.

**STOP ABSOLUTO.** Se espera una nueva instrucción expresa de Alex Salvatierra.
