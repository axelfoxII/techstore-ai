# TECHSTORE-UUID-VERIFICATION-01 — Informe de verificación UUID

**Estado:** auditoría de solo lectura finalizada. **No constituye aceptación**:
la decisión de cierre corresponde al Director.

**Fecha:** 2026-12-15

**Alcance autorizado:** verificar, sin modificar código, pruebas, datos,
documentación, configuración ni historial Git, el soporte real de identificadores
UUID (`<prefijo>-<uuid-v4>`) en el catálogo, la administración, el chatbot, los
scripts de respaldo y la documentación.

**Restricción cumplida:** esta auditoría no aplicó correcciones. No se modificaron
`.env`, credenciales, tablas, índices, productos reales, Cloudinary, dependencias,
despliegues ni Git. La copia de trabajo contiene además cambios autorizados de
otras tareas; ninguno se realizó como parte de esta verificación.

---

## 1. Método

La verificación combinó:

1. Lectura estática de los esquemas, controladores, servicios, repositorios,
   herramientas del chatbot, enrutador de intenciones y scripts de respaldo.
2. Lectura de las pruebas existentes que crean y operan productos con IDs
   generados por el backend.
3. Dos sondas de ejecución **fuera del repositorio**, sin escribir archivos del
   proyecto:
   - validación de `productIdSchema` y extracción de IDs del enrutador;
   - validación del script de respaldo con un UUID y con un ID heredado.

No se ejecutaron mutaciones sobre DynamoDB ni sobre Cloudinary.

---

## 2. Clasificación utilizada

| Clasificación | Significado |
|---|---|
| **DEMOSTRADO** | Existe evidencia directa en código y pruebas o en una sonda ejecutada. |
| **REPORTADO** | El comportamiento se deduce de código estático, pero no se ejecutó una prueba específica en esta auditoría. |
| **NO DETERMINABLE** | Falta evidencia suficiente o depende de un entorno no disponible. |

---

## 3. Evidencia por área

### 3.1 Esquema de identificadores

`backend/src/schemas/product.ts:10-15`

```ts
export const productIdSchema = z.string().regex(
  /^(lap|mon|per|com)-(?:\d{3}|[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/
);
```

- Acepta el formato heredado `lap-001` y el formato UUID v4 con prefijo.
- Clasificación: **DEMOSTRADO** (sonda: ambos formatos devolvieron `true`).

### 3.2 Generación de IDs en el alta administrativa

`backend/src/services/admin-product.service.ts:33-35`

```ts
function generateProductId(category: Category): string {
  return `${PRODUCT_ID_PREFIX[category]}-${randomUUID()}`;
}
```

`backend/src/services/admin-product.service.ts:102-124` usa ese generador en
`create` y valida el producto completo con `productSchema`.

- Clasificación: **DEMOSTRADO**.
- Prueba: `backend/tests/admin-products.api.test.ts:176-200` comprueba que el ID
  devuelto cumple `^lap-[0-9a-f]{8}-...-[0-9a-f]{12}$` y que los campos internos
  enviados por el cliente se rechazan.
- Prueba adicional: `backend/tests/admin-product-lifecycle.test.ts:151-158` crea
  productos por API y usa el ID devuelto para el resto del ciclo de vida.

### 3.3 CRUD administrativo y lectura pública por ID

- `backend/src/controllers/admin-products.controller.ts:27-68` valida
  `req.params.id` con `productIdSchema` en lectura, edición, baja, reactivación y
  purga.
- `backend/src/controllers/product-images.controller.ts:9-43` valida el
  `productId` con el mismo esquema para la galería.
- `backend/src/controllers/products.controller.ts:14` valida la lectura pública
  `/api/products/:id` con `productIdSchema`.

Las pruebas administrativas crean un producto con UUID y después lo consultan,
editan, desactivan, reactivan y purgan usando ese mismo ID
(`backend/tests/admin-products.api.test.ts`, `admin-product-lifecycle.test.ts`).

- Clasificación: **DEMOSTRADO**.

### 3.4 Protección ante duplicados

`backend/src/repositories/product.repository.ts` crea con condición de
no-existencia y lanza `ProductAlreadyExistsError`; el servicio lo traduce a
`409 CONFLICT` (`admin-product.service.ts:126-131`). El `create` de DynamoDB
también rechaza reescrituras accidentales.

- Clasificación: **DEMOSTRADO** por inspección y por la cobertura existente de
  conflictos administrativos. La probabilidad de colisión UUID es despreciable,
  pero la protección no depende de esa probabilidad.

### 3.5 Compatibilidad con IDs heredados

- El esquema acepta simultáneamente `lap-001` y UUID.
- Los 24 productos de demostración conservan IDs de tres dígitos.
- Los productos creados desde el panel reciben UUID.
- Las pruebas administrativas siguen usando IDs heredados sólo como datos de
  entrada inválidos en el alta (`lap-901`), no como IDs persistidos.

- Clasificación: **DEMOSTRADO**.

### 3.6 Datos reales con UUID en DynamoDB Local

En la inspección de solo lectura ya realizada para el ciclo de vida se observó un
producto real con ID
`lap-b16d8eaa-4590-4b77-b8f7-d98c34d22db1` (`Lenovo IdeaPad Gaming 3`,
`isDeleted:false`). No fue modificado ni eliminado.

- Clasificación: **REPORTADO** (evidencia de una inspección local previa; esta
  auditoría no repitió la consulta para no tocar el entorno).

### 3.7 Formulario y listado administrativo del frontend

- El formulario muestra el identificador como dato de solo lectura y no permite
  editarlo (`frontend/.../admin-product-form.component.ts:261-296`).
- El listado exige escribir el identificador exacto para la eliminación
  definitiva (`admin-product-list.component.ts:379,662`), por lo que funciona
  igual con UUID que con IDs heredados.
- Clasificación: **DEMOSTRADO** por inspección. Las pruebas del frontend usan
  fixtures `lap-001`, pero el flujo compara el valor exacto introducido.

### 3.8 Contrato de herramientas del chatbot

`backend/src/schemas/tools.ts:58-75` usa `productIdSchema` para validar los
argumentos que recibe el ejecutor; por tanto, el ejecutor **acepta** UUID
(sonda: `true`).

Sin embargo, las definiciones JSON que se envían al modelo siguen limitando los
IDs a tres dígitos:

- `backend/src/ai/tools.ts:91` (`get_product_details`)
- `backend/src/ai/tools.ts:107` (`check_product_stock`)
- `backend/src/ai/tools.ts:128` (`compare_products`)

```ts
id: { type: 'string', pattern: '^(lap|mon|per|com)-\\d{3}$' }
```

- Clasificación del ejecutor: **DEMOSTRADO** (acepta UUID).
- Clasificación del contrato visible al modelo: **REPORTADO**. El modelo recibe
  una restricción que le impide proponer un UUID, aunque el backend podría
  procesarlo.

### 3.9 Enrutador de intenciones

`backend/src/services/intent-router.ts:113`

```ts
const PRODUCT_ID_PATTERN = /\b(?:lap|mon|per|com)-\d{3}\b/i;
```

`backend/src/services/intent-router.ts:634-638` usa el mismo patrón en
`extractProductIds`.

Sonda ejecutada:

```text
intent extract UUID: []
intent extract legacy: ["lap-001"]
```

- Consecuencia: una petición como «detalle del
  lap-b16d8eaa-...» no se reconoce como referencia a producto por el enrutador.
- Clasificación: **REPORTADO**.

### 3.10 Respuesta conversacional

`backend/src/services/conversational-response.ts:44`

```ts
/\b(?:lap|mon|per|com)-\d{3}\b/i
```

- La detección de referencias a producto en respuestas conversacionales sigue
  asumiendo tres dígitos.
- Clasificación: **REPORTADO**.

### 3.11 Validación de respaldos

`backend/scripts/backup/lib.mjs:160`

```js
if (typeof item.id !== 'string' || !/^[a-z]{3}-\d{3}$/.test(item.id)) {
  errors.push(`${label} id inválido`);
}
```

Sonda ejecutada sobre `validateItems`:

```text
lap-b16d8eaa-4590-4b77-b8f7-d98c34d22db1 => id inválido? true
lap-001                                  => id inválido? false
```

- Consecuencia: un respaldo que contenga productos UUID se marcaría como
  inválido y no podría verificarse con el script actual.
- Clasificación: **DEMOSTRADO** (sonda directa sobre la función exportada).

### 3.12 Documentación

Sigue documentando el patrón de tres dígitos:

- `docs/ARCHITECTURE.md:383`
- `docs/ARCHITECTURE_ADMIN_PANEL.md:170`
- `docs/plans/TECHSTORE-CHAT-NATURAL-17-DESIGN.md:190`
- `docs/T06_INFORME_PREPARACION_TECNICA.md:141,223,619`
- `docs/T07_R1_INFORME_AUDITORIA.md:267`

- Clasificación: **REPORTADO**.

### 3.13 Pruebas

- Cobertura demostrada de alta, edición, baja, reactivación, purga y galería con
  UUID: **DEMOSTRADO** (`admin-products.api.test.ts`,
  `admin-product-lifecycle.test.ts`).
- No se encontró una prueba que envíe un UUID a través del enrutador de
  intenciones, del contrato JSON del modelo o del validador de respaldos:
  **REPORTADO**.
- No se ejecutaron suites que dependen de DynamoDB/Cloudinary reales por la
  restricción de seguridad de la auditoría: **NO DETERMINABLE** para esos
  entornos concretos.

---

## 4. Resumen de clasificación

| Elemento verificado | Clasificación |
|---|---|
| Esquema `productIdSchema` acepta UUID y IDs heredados | **DEMOSTRADO** |
| Alta administrativa genera UUID con prefijo de categoría | **DEMOSTRADO** |
| CRUD administrativo por UUID (lectura, edición, baja, reactivación, purga) | **DEMOSTRADO** |
| Galería de imágenes por UUID | **DEMOSTRADO** |
| Lectura pública `/api/products/:id` con UUID | **DEMOSTRADO** |
| Protección ante duplicados | **DEMOSTRADO** |
| Compatibilidad con productos heredados de tres dígitos | **DEMOSTRADO** |
| Formulario/listado administrativo con ID no editable y confirmación exacta | **DEMOSTRADO** |
| El ejecutor de herramientas acepta UUID en Zod | **DEMOSTRADO** |
| El contrato JSON enviado al modelo sólo admite tres dígitos | **REPORTADO** |
| El enrutador de intenciones no extrae UUID | **REPORTADO** |
| La respuesta conversacional no detecta UUID | **REPORTADO** |
| El validador de respaldos rechaza UUID | **DEMOSTRADO** |
| Documentación desactualizada | **REPORTADO** |
| Existencia de un producto real con UUID en DynamoDB Local | **REPORTADO** |
| Suites contra DynamoDB/Cloudinary reales | **NO DETERMINABLE** |

---

## 5. Veredicto

**NO CONFORME.**

El núcleo administrativo y el esquema de validación **sí** soportan UUID, y las
pruebas lo demuestran. Pero el soporte **no es homogéneo en todo el sistema**:

1. El contrato de herramientas que se envía al modelo sigue prohibiendo UUID.
2. El enrutador de intenciones no reconoce UUID como referencia de producto.
3. La detección conversacional de IDs sigue limitada a tres dígitos.
4. El validador de respaldos rechaza cualquier UUID.
5. La documentación mantiene el patrón antiguo.

Mientras esas divergencias existan, un producto creado con UUID puede
administrarse correctamente, pero el chatbot no lo reconocerá de forma fiable y
los respaldos que lo contengan no pasarán la validación. Por eso el conjunto no
puede declararse conforme.

---

## 6. Observaciones para una corrección futura (no aplicadas)

Sin ejecutar cambios en esta auditoría, las correcciones necesarias serían:

1. Alinear los tres patrones JSON de `backend/src/ai/tools.ts` con el formato
   aceptado por `productIdSchema` (heredado + UUID).
2. Ampliar `PRODUCT_ID_PATTERN` y `extractProductIds` en
   `backend/src/services/intent-router.ts`.
3. Ampliar el patrón de `backend/src/services/conversational-response.ts`.
4. Aceptar ambos formatos en `backend/scripts/backup/lib.mjs`.
5. Actualizar la documentación señalada en 3.12.
6. Añadir pruebas de UUID para el chatbot, el enrutador, la respuesta
   conversacional y el validador de respaldos.

Estas acciones quedan **fuera del alcance** de esta verificación de solo lectura.
