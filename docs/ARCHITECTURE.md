# TechStore AI — Arquitectura del Sistema

> **Estado del documento:** Arquitectura de referencia con estado real de implementación.
> **Versión:** 1.9 — Regularización documental de NATURAL-16: se registra NATURAL-14 como orden de implementación de F2 y se explicita que la implementación no equivale a ratificación. N11-02…N11-05, DA-01 y DA-04/N11-09 siguen **pendientes** de aprobación; DA-03 queda diferida. No cambia el comportamiento funcional. F2 no se declara cerrada ni aceptada; F3, F4, F5, F2.3, F2.3-R1 y ADMIN-02 siguen fuera de alcance. La bandera `CHAT_GENERAL_QUESTIONS_ENABLED` permanece en `false`.
> **Fecha de esta revisión:** 10 de diciembre de 2026.
> **Fecha límite del MVP:** martes 8 de diciembre de 2026.
> **Ámbito:** Documentación. No implica despliegue ni infraestructura en la nube.

### Registro de cambios

| Versión | Cambio | Origen |
|---|---|---|
| 1.0 | Documento inicial de arquitectura. | T01 |
| 1.1 | Garantía de integridad comercial; estrategia de búsqueda MVP; contrato de respuesta estructurada; resolución de AD-06, AD-07 y AD-08; consistencia de diagramas y flujo. | T01-R1 |
| 1.2 | AWS Emulator adoptado en sustitución de LocalStack; evidencia T02 incorporada con alcance limitado; referencias de nube y costes corregidas. | T04-B |
| 1.3 | Estado real F2.2: usuarios, sesiones, autorización, bootstrap y respaldo de identidad. DynamoDB Local 3.3.2 sustituye al emulador en el entorno verificado. Matriz OD-01…OD-15 documentada. | F2.2 |
| 1.4 | Estado real F2.3: galería local de imágenes por producto, API administrativa, validación por contenido, límites, borrado seguro y compatibilidad con `imageUrl` heredado. Se documenta la ausencia de transacción atómica FS+DynamoDB. | F2.3 |
| 1.5 | Estado real del panel administrativo y del chatbot: Cloudinary sobre `CloudinaryMediaStorage`/`CompositeMediaStorage` con compatibilidad local, CRUD administrativo con baja lógica y versionado (incluida la corrección de productos heredados sin `version`), recálculo atómico de `searchText`, búsqueda server-side con debounce y cursor, borradores versionados en `localStorage`, «Recuérdame» y visibilidad de contraseña, tarjetas con imagen por defecto y modal de detalle. Se anotan discrepancias de infraestructura (DynamoDB Local, no LocalStack) y de proveedor de IA (DeepSeek configurable, no integración OpenRouter verificada). | ADMIN-CHAT-03 / ARCH-DOCS-01 |
| 1.6 | F1 CHAT NATURAL implementada y pendiente de aceptación: pre-clasificador social determinista, `resultType: conversational`, bandera `CHAT_SOCIAL_ENABLED` con valor predeterminado `false`, prefijo C.12 y ruta social sin llamadas al modelo, herramientas ni repositorio. DA-01, DA-03, DA-08 y DA-10 siguen pendientes de ratificación. | NATURAL-05/07/09 |
| 1.7 | Cierre y aceptación formal de F1 CHAT NATURAL por el Director (NATURAL-10). Se conserva `CHAT_SOCIAL_ENABLED=false` por defecto. DA-01, DA-03, DA-08 y DA-10 siguen pendientes y no ratificadas. La aceptación no autoriza F2, F3, F4, F5 ni cambios en F2.3, F2.3-R1 o ADMIN-02. | NATURAL-10 |
| 1.8 | F2 CHAT NATURAL implementada y pendiente de aceptación: router de intenciones con contrato cerrado, ruta general sin herramientas ni catálogo, aclaración determinista y `resultType: clarification` aditivo. Bandera `CHAT_GENERAL_QUESTIONS_ENABLED=false` por defecto. Sin contexto estructurado ni acumulación entre turnos (F3+). | NATURAL-14 |
| 1.9 | Regularización documental de NATURAL-16: NATURAL-14 se registra como orden de implementación, no como ratificación de parámetros. N11-02…N11-05, DA-01 y DA-04/N11-09 quedan pendientes; DA-03 se difiere. Se añaden pruebas de recomendación autocontenida y regresiones del validador. Sin cambio funcional ni de contrato. Bandera `CHAT_GENERAL_QUESTIONS_ENABLED=false`. | NATURAL-16 |

---

## 1. Descripción del proyecto

**TechStore AI** es una tienda tecnológica educativa cuyo componente principal es un **asistente vendedor basado en inteligencia artificial**.

El usuario puede explicar sus necesidades en **lenguaje natural**. El asistente interpreta sus requisitos, consulta el **catálogo real** de la tienda y recomienda **productos existentes**, justificando cada recomendación con datos verificables (características, precio y disponibilidad).

El proyecto tiene dos propósitos simultáneos:

1. **Propósito de producto:** demostrar cómo integrar un modelo de lenguaje en un flujo comercial real sin permitir que el modelo invente datos.
2. **Propósito educativo:** servir como proyecto guía para los estudiantes de **Code Craft Zone**, recorriendo frontend, backend, base de datos NoSQL, infraestructura local y orquestación de herramientas de IA.

---

## 2. Objetivo funcional

### 2.1 Ejemplo de referencia

Un cliente escribe:

> «Necesito una laptop para programación, con Ryzen 7, 16 GB de RAM y un presupuesto máximo de 700 dólares».

### 2.2 Comportamiento esperado del asistente

El chatbot debe:

1. **Interpretar** la solicitud en lenguaje natural.
2. **Identificar** el presupuesto (700 USD) y las características técnicas (Ryzen 7, 16 GB de RAM, uso: programación) y traducirlas a argumentos de herramienta.
3. **Solicitar** al backend las consultas necesarias mediante herramientas controladas.
4. **Obtener** productos reales desde DynamoDB.
5. **Evaluar** cuáles cumplen los criterios (presupuesto, CPU, memoria, disponibilidad) **en el backend**, no en el modelo.
6. **Construir** en el backend las tarjetas de producto y los datos comerciales finales a partir de los registros reales.
7. **Presentar** recomendaciones justificadas, explicando *por qué* cada producto encaja, con datos comerciales que **provienen de DynamoDB** y no del texto del modelo.

### 2.3 Regla de honestidad comercial

Si **no existen productos adecuados**, el asistente debe **comunicarlo con claridad** y, si aporta valor, proponer **alternativas reales del catálogo** (por ejemplo, un producto algo más caro o con una característica distinta que **sí exista** en DynamoDB). **Nunca debe inventar productos, precios ni existencias.**

La garantía no depende de que el modelo "se porte bien": depende de que **el backend construye la respuesta comercial a partir de DynamoDB** y de que los campos comerciales del resultado **no se toman del texto generado** (ver §6.5 y §7.2).

### 2.4 Casos funcionales del MVP

| Caso | Descripción | Resultado esperado |
|---|---|---|
| Búsqueda por características | «laptop Ryzen 7, 16 GB, máx. 700 USD» | Lista de productos que cumplen, con justificación |
| Consulta de detalle | «¿qué puertos tiene ese modelo?» | Ficha del producto real |
| Verificación de stock | «¿está disponible?» | Estado de disponibilidad real |
| Comparación | «compara las dos primeras» | Tabla comparativa con datos reales |
| Sin coincidencias | «laptop de 300 USD con RTX 4090» | `products: []` + explicación de ausencia de resultados (sin inventar) |

---

## 3. Arquitectura tecnológica

> **Nota de estado:** las secciones 3.1–3.12 describen la arquitectura **implementada** en el repositorio y verificada localmente hasta ADMIN-CHAT-03. Las decisiones históricas y las limitaciones se conservan y se marcan explícitamente (§3.11, §3.13, §7.3 y Anexos A/B).

### 3.1 Frontend — Angular 20 (standalone)

- **Función:** construir la interfaz de conversación, la entrada de mensajes, la presentación de recomendaciones y la visualización del catálogo.
- **Por qué:** Angular 20 con componentes **standalone** simplifica la organización del proyecto (sin `NgModule` obligatorios), mejora la carga diferida y es el estándar actual del framework. Es un stack ampliamente usado en el ecosistema hispanohablante y adecuado para fines didácticos.

### 3.2 Estilos — Tailwind CSS 4

- **Función:** dar estilo a la interfaz mediante clases utilitarias.
- **Por qué:** permite construir una UI limpia y responsiva sin escribir grandes hojas de estilo propias, lo que reduce la curva de aprendizaje y mantiene el foco en la lógica de la aplicación.

### 3.3 Backend — Node.js 24 + Express

- **Función:** exponer la API REST, validar solicitudes, orquestar las conversaciones, ejecutar las herramientas de consulta, construir la respuesta comercial y proteger los secretos.
- **Por qué:** Node.js comparte lenguaje (TypeScript/JavaScript) con el frontend, lo que facilita el aprendizaje y la reutilización de tipos. Express es un framework HTTP minimalista, fácil de leer y muy documentado, ideal para un proyecto educativo.

### 3.4 Lenguaje — TypeScript estricto

- **Función:** tipar contratos de API, modelos de producto, argumentos de herramientas y respuestas del modelo.
- **Por qué:** el modo estricto detecta errores en tiempo de compilación, documenta la forma de los datos y es especialmente valioso cuando se integra un modelo de lenguaje, ya que obliga a validar explícitamente lo que llega desde fuera.

### 3.5 Base de datos — Amazon DynamoDB (DynamoDB Local en desarrollo)

- **Función:** almacenar el catálogo de productos, usuarios, sesiones, sus características técnicas, precios, disponibilidad y stock.
- **Por qué:** DynamoDB es una base NoSQL orientada a consultas por clave y altamente escalable. Su modelo encaja con un catálogo de productos y con identidad por clave. En el entorno verificado se usa **DynamoDB Local 3.3.2** en `http://127.0.0.1:9397`, no la nube de AWS.
- **Rol en la integridad:** es la **fuente de verdad comercial**. Precios, características, identificadores y existencias solo se consideran válidos si existen en DynamoDB.

### 3.6 Infraestructura local — Docker Desktop + DynamoDB Local

- **Función:** ejecutar en la máquina de desarrollo una instancia local de DynamoDB.
- **Por qué:** permite desarrollar y demostrar el flujo del MVP contra un endpoint local (`http://127.0.0.1:9397`) sin depender de la nube de AWS. Docker Desktop proporciona el runtime de contenedores; DynamoDB Local expone el servicio.
- **Alcance verificado:** la evidencia F2.2 cubre `CreateTable`, `DescribeTable`, `GetItem`, `PutItem`, `UpdateItem`, `Scan`, `BatchWriteItem` y `TransactWriteItems` contra DynamoDB Local. **No** se ha demostrado compatibilidad completa con AWS ni con todos los servicios.
- **Licencia y costes:** no se asumen ni se prometen. Deben verificarse en la documentación oficial antes de cualquier uso fuera del entorno de desarrollo.

### 3.7 Inteligencia artificial — DeepSeek API (contrato compatible con OpenRouter)

- **Función:** comprender el lenguaje natural, extraer requisitos, decidir qué herramienta invocar y redactar la explicación final a partir de datos reales.
- **Implementación real:** `DeepSeekClient` (`backend/src/ai/deepseek.ts`) consume `POST /chat/completions` con `tools` y `tool_choice: "auto"`. La URL base y el modelo se configuran con `DEEPSEEK_BASE_URL` (por defecto `https://api.deepseek.com`) y `DEEPSEEK_MODEL` (por defecto `deepseek-chat`); la API Key solo existe en el backend (`DEEPSEEK_API_KEY`).
- **Compatibilidad con OpenRouter:** el contrato usado es el de *chat completions* con Tool Calling, que es el mismo que expone OpenRouter. Por tanto, un proveedor compatible puede configurarse cambiando la URL base y el modelo. **No se ha implementado ni verificado una integración específica con OpenRouter** (cabeceras, catálogo de modelos o cuentas de OpenRouter); no debe presentarse como tal.
- **Por qué:** DeepSeek ofrece una API compatible con el patrón de *chat completions* y **Tool Calling**, con buena calidad en español. Las condiciones de uso, límites y coste deben verificarse en su documentación oficial. El backend es el único que habla con DeepSeek; el frontend nunca lo hace directamente.
- **Límite explícito:** el modelo **interpreta y redacta**, pero **no** es autoridad sobre datos comerciales. Sus salidas de texto no se usan para construir precios, características, identificadores ni existencias.

### 3.8 Acceso a AWS — AWS SDK para JavaScript (v3)

- **Función:** que el backend se comunique con DynamoDB usando la API oficial.
- **Por qué:** el SDK v3 es modular, tipado y permite apuntar a un **endpoint local** (DynamoDB Local) mediante configuración, sin cambiar el código de negocio. Otros servicios (S3, SQS, Lambda) quedan fuera del MVP y no se asume su compatibilidad.

### 3.9 Validación de esquemas — Zod

- **Función:** validar los cuerpos de las solicitudes HTTP y los argumentos de las herramientas antes de ejecutar cualquier consulta.
- **Por qué:** Zod es una librería de validación declarativa para TypeScript, con inferencia de tipos, mensajes de error claros y rechazo de campos inesperados. Encaja con el modo estricto y permite centralizar los contratos (ver §6.3).
- **Estado:** decisión adoptada para el MVP (resuelve AD-08).

### 3.10 Resumen del stack

| Capa | Tecnología | Estado |
|---|---|---|
| Frontend | Angular 20 standalone | Implementado (chat, catálogo, panel ADMIN) |
| Estilos | Tailwind CSS 4 | Implementado |
| Backend | Node.js 24 + Express | Implementado (catálogo, identidad, ADMIN, imágenes, chat) |
| Lenguaje | TypeScript estricto | Implementado |
| Validación | Zod | Implementado |
| Base de datos | DynamoDB Local 3.3.2 (Docker Desktop, `127.0.0.1:9397`) | Implementado en local |
| Contenedores | Docker Desktop | Operativo en local |
| Emulación AWS | DynamoDB Local | Implementado en local |
| IA | DeepSeek API (contrato chat-completions/Tool Calling configurable) | Implementado |
| SDK AWS | AWS SDK for JavaScript v3 | Implementado |
| Identidad | Usuarios/sesiones DynamoDB + Argon2id | Implementado |
| Imágenes | Cloudinary SDK + almacenamiento local heredado | Implementado |

### 3.11 Evidencia histórica de compatibilidad T02 (alcance limitado)

> **Nota:** esta evidencia corresponde al entorno histórico de T02 (AWS Emulator con TLS en `127.0.0.1:9297`). El entorno verificado de F2.2 es DynamoDB Local 3.3.2 en `http://127.0.0.1:9397` (ver §3.5–§3.6).

La prueba aislada T02 verificó **únicamente** lo siguiente:

| Elemento | Valor demostrado |
|---|---|
| Entorno de ejecución | Node.js **24.21.0** |
| SDK | AWS SDK for JavaScript **v3** (`@aws-sdk/client-dynamodb` 3.1184.0) |
| Endpoint | **`https://127.0.0.1:9297`** |
| TLS | Conexión HTTPS válida usando el certificado local del emulador |
| Operación ejecutada | **`ListTablesCommand`** |
| Resultado | **HTTP 200**, sin errores TLS |
| Tablas existentes | **0** |

**Lo que esta evidencia NO demuestra:**

- Compatibilidad completa con AWS.
- Compatibilidad con todas las operaciones de DynamoDB (`PutItem`, `GetItem`, `Query`, `Scan`, `UpdateItem`, `DeleteItem`, índices, transacciones, etc.).
- Compatibilidad con S3, SQS o Lambda.
- Que el emulador sea equivalente funcional a DynamoDB en la nube.
- Condiciones de licencia, soporte o coste del emulador.

> **Regla de redacción:** cualquier afirmación sobre compatibilidad debe limitarse a lo efectivamente probado y registrado.

### 3.12 Identidad y autorización (F2.2)

**Modelo de datos**

| Tabla | Clave | Contenido |
|---|---|---|
| `TechStoreUsers` | `email` (PK) | Usuario (`entity: user`), mapeo `USERID#<userId>` (`entity: userIdMap`) y guardián `ADMIN_GUARD` (`activeAdmins`). |
| `TechStoreSessions` | `sessionId` (PK) | Sesión opaca con `userId`, `email`, `createdAt`, `expiresAt`, `revokedAt?`, `lastSeenAt?` y hashes opcionales de agente/IP. |

- Email normalizado a minúsculas e inmutable; `userId` opaco único resuelto con `ConsistentRead: true` sobre el mapeo, sin GSI.
- Contraseñas solo como hash **Argon2id** (parámetros OWASP); longitud 12–128.
- Roles `ADMIN`/`USER`; estado `ACTIVE`/`DISABLED`.
- Último ADMIN protegido por transacción condicionada a `activeAdmins > 1`.
- Bootstrap idempotente y concurrente con `TransactWriteItems` y guardián en cero.

**Endpoints**

| Método | Ruta | Acceso |
|---|---|---|
| POST | `/api/auth/login` | Público + validación de origen |
| POST | `/api/auth/logout` | Público + validación de origen |
| GET | `/api/auth/me` | Autenticado |
| GET/POST | `/api/admin/users` | ADMIN |
| GET/PATCH | `/api/admin/users/:userId` | ADMIN |
| POST | `/api/admin/users/:userId/password` | ADMIN |

**Controles**

- Cookie de sesión `HttpOnly`, `SameSite=Lax`, `Secure` configurable (`COOKIE_SECURE`, obligatorio en producción), TTL `SESSION_TTL_MINUTES` (1–1440, por defecto 480 min).
- `Cache-Control: no-store` en `/api/auth` y `/api/admin`.
- Validación de `Origin`/`Referer` en mutaciones.
- Throttle local de login (no distribuido).
- Errores genéricos para credenciales inválidas y cuentas deshabilitadas.
- Expiración validada en código; TTL de DynamoDB solo como limpieza.
- Revocación de todas las sesiones al deshabilitar un usuario o restablecer su contraseña.

**Respaldo de identidad**

`backup-techstore.ps1` exporta productos, usuarios y sesiones a un directorio temporal restringido, empaqueta, cifra con `age` y elimina el contenido en claro. `verify-backup.ps1` valida productos e identidad desde el archivo cifrado. `restore-backup.ps1` restaura productos e identidad solo en tablas terminadas en `Restore` o `Test`.

### 3.13 Almacenamiento de imágenes — Cloudinary y compatibilidad local (ADMIN-CHAT-03)

**Decisión vigente.** Las imágenes nuevas se almacenan en **Cloudinary** mediante el SDK oficial (`cloudinary`), sin que el frontend reciba nunca el API Secret. La implementación se encapsula en `backend/src/services/cloudinary-storage.ts` y `backend/src/services/image-storage.factory.ts`:

| Componente | Responsabilidad |
|---|---|
| `CloudinaryMediaStorage` | Sube (`upload_stream`), elimina (`destroy`) y consulta (`api.resource`) imágenes. `storageKey` persistido = `public_id` remoto; `publicId` y `resourceVersion` se conservan. |
| `CompositeMediaStorage` | Enruta cada operación al proveedor que posee la clave: claves con prefijo `techstore/products/` van a Cloudinary; el resto se resuelve en `LocalMediaStorage`. `save()` escribe en Cloudinary cuando está configurado. |
| `createDefaultMediaStorage()` | Con `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET` presentes devuelve `CompositeMediaStorage`; sin ellas mantiene el comportamiento local de F2.3. |

**Configuración y protección de credenciales**

- Variables: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, validadas en `backend/src/config/env.ts`.
- El API Secret permanece **exclusivamente en el backend**; no se expone en respuestas ni en el bundle de Angular y no se escribe en `localStorage`.
- `backend/.env` está fuera del repositorio (ignorado por Git); `.env.example` solo declara nombres de variables.

**Metadatos y operaciones**

- `public_id` canónico: `techstore/products/<productId>/<imageId>`; URL de entrega en `secureUrl`; `resourceVersion` cuando Cloudinary la devuelve.
- Alta: `POST /api/admin/products/:id/images` (multipart, campo `image`).
- Reemplazo: `PUT /api/admin/products/:id/images/:imageId`; genera un nuevo `imageId`, conserva posición y condición de principal, y solo elimina el archivo anterior después de que la nueva referencia quede confirmada.
- Retirada: `DELETE /api/admin/products/:id/images/:imageId`, con la protección de clave compartida y el contrato físico de F2.3-R1.
- Principal: `PATCH /api/admin/products/:id/images/:imageId/primary`.
- Límite: 8 imágenes por producto; JPEG/PNG/WebP; 5 MB por archivo y 4096 × 4096 px como máximo; validación por contenido real (`detectImage`), no por extensión.
- La **baja lógica del producto conserva el registro y sus imágenes**; no se borra ningún activo remoto.
- Las imágenes locales heredadas (`/media/...`, `imageUrl`) siguen siendo legibles y borrables por `CompositeMediaStorage`; no se ejecutó migración destructiva.

> **Limitación:** no existe transacción atómica entre DynamoDB y Cloudinary (equivalente a PD-06 en local). Un fallo físico o un commit tardío puede dejar un huérfano; las pruebas de Cloudinary real se ejecutaron con limpieza controlada de los activos creados.

---

## 4. Diagrama de arquitectura

```mermaid
flowchart LR
    subgraph Cliente["Cliente (navegador)"]
        U["Usuario"]
        A["Angular 20<br/>Standalone + Tailwind 4"]
    end

    subgraph Servidor["Backend (Node.js 24 + Express)"]
        API["API REST<br/>/api/chat, /api/products"]
        ORQ["Orquestador de conversación<br/>(servicio de IA)"]
        VAL["Validación de esquemas (Zod)<br/>solicitudes y argumentos"]
        TOOLS["Herramientas controladas<br/>search_products · get_product_details<br/>check_product_stock · compare_products"]
        CONS["Constructor de respuesta<br/>productos verificados + message"]
    end

    subgraph IA["Capa de IA"]
        DS["DeepSeek API<br/>(LLM + Tool Calling)"]
    end

    subgraph Datos["Datos"]
        DDB[("DynamoDB<br/>DynamoDB Local 3.3.2<br/>fuente de verdad comercial")]
    end

    U -->|"lenguaje natural"| A
    A -->|"HTTPS / JSON"| API
    API --> VAL
    VAL --> ORQ
    ORQ -->|"1. prompt + definición de herramientas"| DS
    DS -->|"2. tool_call (nombre + argumentos)"| ORQ
    ORQ -->|"3. argumentos a validar"| VAL
    VAL -->|"4. argumentos válidos"| TOOLS
    TOOLS -->|"5. consulta SDK AWS v3"| DDB
    DDB -->|"6. registros reales"| TOOLS
    TOOLS -->|"7. registros reales"| CONS
    CONS -->|"8. productos verificados (datos comerciales)"| ORQ
    ORQ -->|"9. resultados reales al modelo"| DS
    DS -->|"10. solo texto explicativo"| ORQ
    ORQ -->|"11. texto + productos verificados"| CONS
    CONS -->|"12. respuesta estructurada"| API
    API -->|"JSON estructurado"| A
    A -->|"recomendaciones justificadas"| U
```

### 4.1 Lectura del diagrama

- **Línea de IA (pasos 1, 2, 9, 10):** el backend envía el mensaje del usuario y la **definición de herramientas** a DeepSeek. DeepSeek **no consulta datos**: decide *qué herramienta llamar* y con *qué argumentos*, y luego redacta un **texto explicativo** usando los resultados que el backend le devuelve.
- **Línea de datos (pasos 5, 6):** **solo el backend** habla con DynamoDB, mediante el AWS SDK apuntando al endpoint local de DynamoDB Local. La IA nunca abre una conexión a la base de datos.
- **Puntos de control (pasos 3, 4, 7, 8, 11, 12):** el backend valida los argumentos con Zod, ejecuta la herramienta con permisos limitados, recibe los registros reales y **construye él mismo** los datos comerciales de la respuesta. El texto del modelo se incorpora solo como `message`; **nunca** como fuente de precios, especificaciones, identificadores ni existencias.
- **Consumo en Angular:** Angular recibe **datos estructurados ya verificados** por Node.js (`products` + `message`) y **no** interpreta ni extrae información comercial del texto generado por el modelo.

---

## 5. Responsabilidades de los componentes

### 5.1 Angular

- Interfaz de conversación (historial de mensajes, indicador de escritura).
- Entrada de mensajes del usuario.
- Visualización de recomendaciones (tarjetas de producto con justificación).
- Presentación del catálogo y de las fichas de producto.
- Comparación visual de productos.
- Panel administrativo protegido: login, CRUD de productos, búsqueda paginada, formularios con borradores locales y gestión de galería.
- Tarjetas con imagen por defecto y modal de detalle accesible (galería, especificaciones, cierre por botón/fondo/`Escape`).
- **Consume datos estructurados verificados** por Node.js (`products`); no extrae información comercial del texto del modelo.
- **No** contiene claves API ni lógica de negocio sensible.

### 5.2 Node.js y Express

- Exponer la **API REST** consumida por Angular.
- **Validar** las solicitudes entrantes y los argumentos de herramientas con **Zod** (forma, tipos, límites, campos inesperados).
- **Autenticar** sesiones opacas, autorizar por rol y proteger el último ADMIN activo.
- **Gestionar** el estado de la conversación (en memoria para el MVP, ver §6.7).
- **Orquestar** el ciclo de Tool Calling con DeepSeek.
- **Ejecutar** las herramientas de consulta de productos.
- **Construir** las tarjetas y los datos comerciales finales a partir de los registros reales de DynamoDB.
- **Verificar** que todo dato comercial devuelto al cliente exista en la base de datos.
- **Manejar errores** y timeouts de forma controlada.
- Custodiar la **API Key de DeepSeek** y los secretos de configuración.

### 5.3 DeepSeek API

- **Comprender** el lenguaje natural del usuario.
- **Extraer** requisitos (presupuesto, características, uso).
- **Seleccionar** la herramienta adecuada y construir sus argumentos.
- **Redactar** un mensaje explicativo a partir de los resultados reales que el backend le entrega.
- **No** tiene acceso directo a la base de datos ni a secretos de infraestructura.
- **No** es autoridad sobre datos comerciales: no puede fijar precios, características, identificadores ni existencias.

### 5.4 DynamoDB

- Almacenar el **catálogo de productos**, **usuarios** y **sesiones**.
- Guardar **características técnicas**, **precios**, **disponibilidad** y **stock**.
- Servir como **única fuente de verdad** para las recomendaciones y para la identidad.
- Ser la autoridad final: un dato comercial que no exista aquí **no se muestra**.

### 5.5 DynamoDB Local

- Proporcionar un **entorno local** de DynamoDB en el endpoint `http://127.0.0.1:9397`.
- Permitir el desarrollo del MVP sin depender de la nube de AWS.
- Alojar las tablas de productos, usuarios y sesiones utilizadas por el backend.
- **No** se asume compatibilidad completa con AWS ni con todos los servicios u operaciones; el alcance verificado está en §3.6 y §3.11.

---

## 6. Arquitectura del chatbot

### 6.1 ¿Qué es Tool Calling?

**Tool Calling** (o *function calling*) es un mecanismo por el cual el modelo de lenguaje **no responde directamente** con datos, sino que indica al backend:

> «Para responder, necesito ejecutar la función `search_products` con estos argumentos: `{ "category": "laptop", "cpu": "Ryzen 7", "ramGb": 16, "maxPrice": 700 }`».

El backend **valida** esos argumentos, **ejecuta** la función contra DynamoDB y devuelve el resultado al modelo. El modelo, entonces, redacta un **texto explicativo**.

**Importante:** Tool Calling **no garantiza por sí solo** que un LLM no alucine. Es un mecanismo de *orquestación*, no una garantía de veracidad. La garantía de integridad comercial se consigue porque **Node.js construye la respuesta comercial a partir de DynamoDB** y porque los campos comerciales nunca se aceptan desde el texto generado por el modelo (ver §6.5 y §7.2).

### 6.2 Herramientas implementadas

Las cuatro herramientas son de **solo lectura** y sus contratos cerrados viven en `backend/src/schemas/tools.ts` y `backend/src/ai/tools.ts`.

#### `search_products`

| Campo | Detalle |
|---|---|
| **Responsabilidad** | Buscar coincidencias reales por categoría, texto, CPU, RAM, pulgadas y rango de precio. |
| **Entrada** | `category`, `query` (1–80), `cpu` (2–40), `ramGb` (igualdad exacta), `minRamGb`, `maxRamGb`, `screenInches`, `minPrice`, `maxPrice`, `inStockOnly` y `limit` (1–10, por defecto 5). Todos opcionales. |
| **Resultado** | `{ items, count, appliedFilters, adjusted }`; `items` usa la proyección comercial (`toProductView`). |
| **Regla** | Si no hay coincidencias, devuelve lista vacía (nunca productos inventados). El backend reescribe los filtros para no relajar las restricciones del cliente. Las búsquedas genéricas incluyen productos activos agotados; el estado se informa en `inStock`. |

#### `get_product_details`

| Campo | Detalle |
|---|---|
| **Responsabilidad** | Obtener la ficha completa de un producto concreto. |
| **Entrada** | `id` (string, obligatorio, patrón `^(lap\|mon\|per\|com)-\d{3}$`). |
| **Resultado** | Objeto producto con especificaciones completas, precio, stock y descripción. |
| **Regla** | Si el `id` no existe, devuelve un error controlado (`NOT_FOUND`). |

#### `check_product_stock`

| Campo | Detalle |
|---|---|
| **Responsabilidad** | Verificar la disponibilidad actual de un producto. |
| **Entrada** | `id` (string, obligatorio). |
| **Resultado** | `{ id, name, stock, inStock }`. |
| **Regla** | La disponibilidad refleja el stock real; no se estima ni se promete. |

#### `compare_products`

| Campo | Detalle |
|---|---|
| **Responsabilidad** | Comparar entre dos y cuatro productos en las mismas dimensiones. |
| **Entrada** | `ids` (array de 2 a 4 identificadores únicos con el patrón de producto). |
| **Resultado** | `{ items, missing }`: productos encontrados y lista de identificadores ausentes. |
| **Regla** | Solo compara productos existentes; si falta alguno, lo indica explícitamente en `missing`. |

### 6.3 Validación de argumentos

- Todos los argumentos se validan en el backend mediante **esquemas Zod** **antes** de tocar la base de datos.
- Se rechazan tipos incorrectos, valores fuera de rango, campos desconocidos y listas demasiado grandes.
- El modelo **no puede** construir consultas libres: solo puede invocar herramientas con contratos cerrados.
- Una validación fallida **no ejecuta** la herramienta; se devuelve un error controlado al orquestador.

### 6.4 Prohibición de acceso directo

> **La IA no puede acceder directamente a la base de datos.**

No recibe credenciales, no ejecuta consultas, no conoce la estructura interna de las tablas. Solo recibe los resultados que el backend decide entregarle.

### 6.5 Garantía de integridad comercial

Reglas obligatorias del MVP:

1. **DeepSeek interpreta** solicitudes y **redacta explicaciones**. Nada más.
2. **Node.js valida** los argumentos y **ejecuta** las herramientas.
3. **DynamoDB es la fuente de verdad comercial.**
4. **El backend construye** las tarjetas y los datos comerciales finales a partir de los registros reales.
5. **No se aceptan** precios, características, identificadores ni existencias provenientes de texto generado por DeepSeek.
6. **Si no hay resultados**, la herramienta devuelve una **lista vacía** y el backend informa al usuario; no se completa con datos inventados ni "aproximados" por el modelo.

> En términos prácticos: el texto del modelo es **copy**; los datos de `products` son **registros verificados**.

### 6.6 Estrategia de búsqueda inicial (catálogo MVP de 15–30 productos)

Para el tamaño de catálogo previsto en el MVP se adopta una estrategia **simple y controlada**:

1. **Consultar un conjunto acotado** de productos de DynamoDB (con un límite máximo explícito).
2. **Aplicar filtros y comparaciones en el backend**: presupuesto (`maxPrice`/`minPrice`), categoría y características técnicas.
3. **Validar** que los criterios recibidos sean coherentes (rangos válidos, tipos correctos).
4. **Limitar los resultados** devueltos (por defecto 5, máximo 10).
5. **No usar `Scan` indiscriminadamente** como estrategia para catálogos grandes: es aceptable en el MVP por volumen reducido, pero no escala.

**Ampliación futura (no implementada en el MVP):** si el catálogo crece, será necesario revisar los patrones de consulta y valorar **índices secundarios (GSI)** o un **motor de búsqueda especializado**.

> **Decisión pendiente:** las claves definitivas de la tabla y los índices secundarios **no se fijan en este documento**. Deben definirse tras analizar los patrones reales de consulta. No se inventan índices ni claves.

### 6.7 Historial temporal de conversaciones

Resolución de AD-06 para el MVP:

- Las conversaciones se mantienen **temporalmente en memoria del backend**.
- Cada conversación se identifica mediante un **`conversationId`** generado por el backend.
- El contexto se conserva **durante la sesión de ejecución** del servidor.
- El historial tiene un **límite de tamaño** (número de mensajes y longitud) para acotar memoria y coste de tokens.
- Los datos **se pierden al reiniciar el backend**.
- **No** se implementa persistencia en DynamoDB en esta fase.

> **Evolución futura:** la persistencia durable del historial queda fuera del MVP; si se aborda, requerirá una decisión independiente sobre su modelo de datos.

### 6.8 Respuestas sociales deterministas (F1)

F1 añade una ruta social **previa** a la ruta comercial. Está controlada por la variable de entorno `CHAT_SOCIAL_ENABLED`, cuyo valor predeterminado es `false`; con la bandera apagada el comportamiento es exactamente el anterior y sirve como mecanismo de rollback.

Cuando la bandera está activa, `ChatService` clasifica el mensaje completo antes de cargar el historial y antes de invocar al modelo o a las herramientas. El pre-clasificador vive en `backend/src/services/social-classifier.ts` y es determinista:

- Reconoce **saludo**, **agradecimiento**, **despedida** y **pregunta de capacidades**.
- Separa la cortesía (saludos, gracias, despedidas, fórmulas de cierre) del contenido restante. Si queda una petición real —aunque empiece por un saludo— el mensaje continúa por la ruta comercial existente.
- No usa el modelo, no consulta el catálogo y no ejecuta herramientas ni repositorio.

Una respuesta social se devuelve con `resultType: "conversational"`, `products: []`, `alternatives: []` y `status: "ok"`. Los textos son los del Anexo C del diseño NATURAL-01 y están aislados en `SOCIAL_REPLIES`; su ratificación literal (**DA-01**) sigue pendiente. `suggestedReplies` y el pool de alternativas (**DA-03**) no forman parte de F1.

**Prefijo C.12:** cuando un mismo mensaje combina un saludo con una petición comercial, la respuesta comercial antepone el prefijo `¡Hola! 👋 `. El prefijo solo modifica el campo `message`; no altera productos, precios, stock, restricciones, alternativas ni `resultType`. Se aplica únicamente con `CHAT_SOCIAL_ENABLED=true` y solo si el mensaje completo cabe en el límite de 4.000 caracteres; si no cabe, se conserva el mensaje comercial íntegro y se omite el prefijo para no truncarlo.

> **Estado:** F1 está implementada, validada y **cerrada y aceptada por el Director Alex Salvatierra** en TECHSTORE-CHAT-NATURAL-10. Se mantiene `CHAT_SOCIAL_ENABLED=false` como valor predeterminado. DA-01, DA-03, DA-08 y DA-10 siguen pendientes y no ratificadas. La aceptación no autoriza F2, F3, F4, F5 ni modificaciones de F2.3, F2.3-R1 o ADMIN-02.

### 6.9 Enrutamiento de intenciones y ruta general (F2)

F2 añade un router **previo** a la ruta comercial, controlado por `CHAT_GENERAL_QUESTIONS_ENABLED`, cuyo valor predeterminado es `false`. Con la bandera apagada el router no se invoca y se conserva exactamente F1 + la ruta comercial T24; es el mecanismo de rollback.

Con la bandera activa:

- `backend/src/services/intent-router.ts` clasifica el turno con un contrato cerrado (`backend/src/schemas/router.ts`) usando temperature 0, max_tokens 300 y JSON mode opcional. Admite **un único reintento correctivo** y después un fallback determinista.
- Una **señal comercial inequívoca** (categoría, precio, stock, comparación o identificador de producto) prevalece sobre cualquier clasificación general o social y el turno continúa por la ruta comercial T24 con las cuatro herramientas existentes.
- Una **pregunta general de tecnología** se responde sin herramientas y sin consultar el catálogo (`backend/src/services/conversational-response.ts`). El texto se valida; si publica precios, stock, unidades, identificadores o instrucciones internas, se reintenta una vez y, si tampoco cumple, se usa un fallback determinista.
- Una **ambigüedad o falta de datos** produce una aclaración determinista con `resultType: "clarification"`, `products: []`, `alternatives: []` y `status: "ok"`.
- **«Computadora» no se mapea a `laptop`:** la taxonomía no incluye `desktop`, por lo que se pide aclarar el tipo de equipo.
- Las **actividades** (`useCases`: programación, diseño, oficina, estudio, gaming) son contexto de uso, nunca especificaciones técnicas ni filtros de catálogo.

F2 no crea `ConversationContext`, no persiste, no acumula slots entre turnos y no resuelve referencias como «esa» o «la otra». El router no recibe historial textual ni herramientas. Esas capacidades corresponden a F3/F4/F5 y no están implementadas.

> **Estado:** F2 implementada bajo NATURAL-14 y pendiente de aceptación. No se declara cerrada. NATURAL-16 regulariza la trazabilidad: NATURAL-14 autorizó implementar, no ratificar. N11-02…N11-05, DA-01 y DA-04/N11-09 siguen pendientes de aprobación; DA-03 queda diferida. Los textos de aclaración son sustituibles sin cambiar la lógica y la bandera permanece en `false`. Las observaciones H-01, H-02, H-03, H-05 y H-07b se documentan en `docs/plans/TECHSTORE-CHAT-NATURAL-16-DECISION-RESOLUTION.md` y no se implementan sin autorización expresa.

---

## 7. Seguridad y confiabilidad

| Control | Implementación |
|---|---|
| **API Key de DeepSeek** | Permanece **exclusivamente en el backend**, cargada desde variables de entorno. Nunca se envía al navegador. |
| **Secretos en Angular** | Angular **nunca** recibe claves, tokens ni credenciales. Solo consume la API propia. |
| **Validación de entradas** | Todo mensaje del usuario y todo argumento de herramienta se valida antes de procesarse. |
| **Permisos limitados** | Las herramientas del chatbot solo permiten operaciones de **lectura** del catálogo en el MVP. Las mutaciones de identidad exigen rol `ADMIN`. |
| **Autenticación** | Sesiones opacas en DynamoDB; cookie `HttpOnly`, `SameSite=Lax`, `Secure` configurable; TTL validado en código. |
| **Autorización** | Roles `ADMIN`/`USER`; el último ADMIN activo no puede deshabilitarse ni degradarse. |
| **CSRF** | Validación de `Origin`/`Referer` en métodos mutantes; `SameSite=Lax`. |
| **Contraseñas** | Solo hash Argon2id; nunca se devuelven ni se registran en claro. |
| **Caché** | `Cache-Control: no-store` en `/api/auth` y `/api/admin`. |
| **Control de consultas** | Límites de resultados, longitud de mensaje, número de iteraciones de herramientas y timeouts. |
| **Fundamento en datos** | Toda recomendación cita productos que existen en DynamoDB. |
| **Integridad comercial** | Los campos comerciales de la respuesta (`products`) se construyen desde registros reales; el texto del modelo no puede modificarlos. |
| **Anti-alucinación** | Tool Calling no basta por sí solo. La protección real es estructural: datos comerciales solo desde DynamoDB y, si no hay resultados, lista vacía. |
| **Manejo de errores** | Respuestas claras para: sin coincidencias, producto inexistente, fallo de la IA, timeout o error de base de datos. |
| **Registro** | Trazas de las herramientas invocadas (sin exponer secretos) para diagnóstico. |

### 7.1 Manejo de casos sin coincidencias

Si `search_products` devuelve una lista vacía:

1. El backend recibe una **lista vacía** y la conserva como tal.
2. El backend informa al modelo que **no hay resultados**.
3. El modelo **no debe** inventar productos.
4. El backend devuelve `products: []` y un `message` que explica la ausencia de coincidencias, pudiendo sugerir relajar criterios (presupuesto o característica).
5. Angular muestra la lista vacía y el mensaje; **no** reconstruye productos a partir del texto.

### 7.2 Integridad de los datos comerciales

- Los campos `id`, `name`, `price`, `currency`, `specs`, `inStock` y cualquier dato comercial de `products` se toman **exclusivamente** de DynamoDB.
- El backend **reconstruye/verifica** cada producto antes de enviarlo: si un identificador no existe, se descarta.
- El `message` redactado por el modelo **puede** mencionar productos, pero sus cifras y especificaciones **no se usan** para poblar `products`.
- Cualquier divergencia entre el texto del modelo y los registros reales se resuelve **a favor de DynamoDB**.
- Si el modelo afirma algo no respaldado por los datos, la interfaz sigue mostrando la información verificada.

### 7.3 Imágenes de producto (F2.3, ampliada por ADMIN-CHAT-03)

> **Vigencia:** esta sección conserva la decisión y el contrato de F2.3/F2.3-R1. Desde ADMIN-CHAT-03, el almacenamiento de **escritura** es Cloudinary y el almacenamiento local se mantiene para las imágenes heredadas (ver §3.13). Las reglas de validación, límites, principal única, baja lógica y contrato de borrado siguen siendo las mismas.

Resolución de AD-07 y de las decisiones PD-F2.3-01…07:

- **Decisión histórica de F2.3 (conservada):** S3, Cloudinary y cualquier servicio externo quedaban excluidos; el almacenamiento era **local** bajo `MEDIA_DIR` (por defecto `backend/var/media`) y los archivos se servían en `/media/`. **ADMIN-CHAT-03 amplía esta decisión:** Cloudinary pasa a ser el proveedor de escritura cuando hay credenciales, sin retirar la compatibilidad local (§3.13).
- `secureUrl` se persiste como **ruta relativa** `/media/...`; DynamoDB no guarda rutas absolutas del sistema de archivos.
- Metadatos persistidos: `imageId`, `publicId`, `secureUrl`, `format`, `width`, `height`, `bytes`, `storageKey`, `mimeType`, `sizeBytes`, `sha256`, `isPrimary` y `position`.
- Límites: JPEG/PNG/WebP, 5 MB por archivo, 4096 × 4096 píxeles, 8 imágenes por producto y **una única principal**.
- La validación usa el **contenido real** (firma de bytes y dimensiones), no la extensión ni el `Content-Type` declarados por el cliente.
- API administrativa: `GET/POST /api/admin/products/:id/images`, `PATCH /api/admin/products/:id/images/:imageId/primary` y `DELETE /api/admin/products/:id/images/:imageId`. Todas exigen sesión válida y rol `ADMIN`.
- El borrado individual actualiza primero DynamoDB y después elimina el archivo. El **soft delete** del producto conserva las imágenes y las oculta del catálogo; la galería del producto inactivo sigue siendo editable por ADMIN, salvo durante una purga en curso o fallida. La eliminación definitiva (`DELETE .../permanent`) solo opera sobre inactivos, exige confirmación por ID exacto, protege las claves compartidas y deja la fila reintentable si el borrado físico falla (ver §4 y `TECHSTORE-PRODUCT-LIFECYCLE-01-REPORT.md`).
- La proyección comercial (`toProductView`) no expone `storageKey`, `sha256`, `sizeBytes` ni `mimeType`.
- Los productos heredados con `imageUrl` siguen siendo compatibles cuando no tienen galería.
- **F2.3-R1 — contrato de borrado:** `DELETE .../images/:imageId` responde `200` con `{ productId, count, images, galleryRemoved: true, removedImageId, file }`. `200` certifica que la entrada ya no está en la galería confirmada, **no** que el archivo físico se haya borrado. El resultado físico se publica en `file.status`: `deleted`, `already-absent`, `preserved/shared-reference`, `preserved/invalid-key`, `not-applicable/missing-storage-key` o `delete-failed` (con `orphanPossible: true`). El orden vinculante de O1 es: (1) si falta `storageKey`, el archivo se conserva y se clasifica como `not-applicable/missing-storage-key`; (2) si otra imagen confirmada utiliza la misma clave (comparación normalizada), el archivo se conserva y se clasifica como `preserved/shared-reference`, aunque la clave también fuera inválida; (3) si la clave no es canónica para `products/<productId>/<imageId>.<format>`, el archivo se conserva y se clasifica como `preserved/invalid-key`, siempre que no haya sido clasificada previamente como compartida; (4) solo si se superan las comprobaciones anteriores se intenta `MediaStorage.delete`; (5) el resultado físico se clasifica como `deleted`, `already-absent` o `delete-failed` (incluido un retorno no reconocido). La clasificación `shared-reference` o `invalid-key` no implica que la clave se haya eliminado.
- **F2.3-R1 — commits confirmados:** un `UpdateCommand` aceptado por DynamoDB cuya respuesta no puede interpretarse se representa con `ProductImagesCommittedError`; el servicio lo trata como commit confirmado y nunca reintenta la escritura. Solo un `ProductVersionConflictError` con `definitelyNotCommitted: true` (`$metadata.attempts === 1`) permite afirmar que la escritura no ocurrió. Cualquier otro error es ambiguo.
- **F2.3-R1 — eliminación ambigua:** ante un error genérico o un `ProductVersionConflictError` ambiguo, `remove()` hace una lectura fuerte (`scope: 'admin'`, `consistentRead: true`). Si el producto existe y la galería confirmada ya no contiene el `imageId`, aplica O1 y responde `200`. Si la imagen sigue presente, la lectura falla o el producto no existe, no borra: responde `409` para un conflicto ambiguo y `500` para un error genérico. La lectura fuerte no es una transacción; queda una ventana TOCTOU entre la lectura y el `unlink`.
- **Limitación:** no existe una transacción atómica entre el sistema de archivos y DynamoDB. La subida solo limpia el archivo ante un conflicto definitivo y lectura fuerte sin la imagen; el borrado nunca elimina una clave compartida y, ante ambigüedad, conserva el archivo salvo confirmación fuerte de ausencia. Un commit tardío o un fallo físico puede dejar un huérfano. Se documenta en `docs/F2.3-R1_INFORME_IMPLEMENTACION.md`.

---

## 8. Estructura del proyecto

> **Nota:** el árbol refleja el estado implementado hasta ADMIN-CHAT-03 (panel administrativo y chatbot). No incluye artefactos de compilación ni dependencias.

```text
techstore-ai/
├── docs/
│   ├── ARCHITECTURE.md
│   ├── ARCHITECTURE_ADMIN_PANEL.md
│   ├── reports/              # Informes de ejecución y auditoría
│   ├── F2.2_INFORME_IMPLEMENTACION.md
│   └── GUIA_ESTUDIANTES.md
├── frontend/                 # Aplicación Angular 20 standalone
│   ├── src/
│   │   ├── app/
│   │   │   ├── core/         # Servicios, modelos, guardas e interceptor
│   │   │   │   ├── guards/   # adminGuard
│   │   │   │   ├── services/ # catálogo, admin, imágenes, chat, auth
│   │   │   │   └── utils/     # borradores, preferencias, medios, especificaciones
│   │   │   ├── features/
│   │   │   │   ├── admin/    # login, layout, CRUD y galería de productos
│   │   │   │   ├── chat/     # interfaz del asistente
│   │   │   │   └── catalog/  # tarjetas y modal de detalle
│   │   │   └── shared/       # Componentes y utilidades reutilizables
│   │   └── environments/     # Configuración pública del frontend (sin secretos)
│   ├── public/
│   │   └── images/           # Placeholder de imagen de producto
│   └── ...
├── backend/                  # API REST Node.js + Express
│   ├── src/
│   │   ├── config/           # Carga y validación de variables de entorno
│   │   ├── routes/           # Endpoints (chat, products, auth, admin/users, admin/products)
│   │   ├── controllers/      # Adaptadores HTTP
│   │   ├── services/         # Lógica de negocio, auth, medios y orquestación
│   │   ├── ai/               # Cliente DeepSeek, definición y ejecución de herramientas
│   │   ├── tools/            # Reservado (README); la implementación vive en ai/tools.ts
│   │   ├── repositories/     # Acceso a DynamoDB (productos, usuarios, sesiones)
│   │   ├── schemas/          # Esquemas Zod de solicitudes, usuarios y sesiones
│   │   ├── middleware/       # Errores, CORS, límites, auth y origen
│   │   └── scripts/          # setup de tablas, bootstrap y verificación
│   ├── scripts/backup/       # export/verify/restore de productos e identidad
│   ├── var/                  # Medios locales de F2.3 (ignorado por git)
│   │   └── media/
│   └── ...
├── scripts/backup/           # Orquestación PowerShell de respaldos y restauración
│   ├── backup-techstore.ps1
│   ├── verify-backup.ps1
│   ├── restore-backup.ps1
│   └── common.ps1
├── infra/                    # Infraestructura local (DynamoDB Local)
│   ├── aws-emulator/         # Configuración/notas del entorno local
│   └── scripts/              # Semillas y utilidades de datos
└── README.md
```

> **Nota de alcance:** el historial de conversaciones no ocupa un directorio propio porque vive **en memoria del backend** durante el MVP (ver §6.7). Las imágenes nuevas se almacenan en **Cloudinary**; `backend/var/media` solo conserva los medios locales heredados que se siguen sirviendo en `/media/` (ver §3.13 y §7.3).

### 8.1 Descripción de directorios

| Directorio | Propósito |
|---|---|
| `docs/` | Documentación técnica, didáctica e informes de ejecución. |
| `frontend/` | Aplicación Angular: UI de chat, catálogo y panel administrativo. |
| `frontend/src/app/core/` | Servicios HTTP, modelos, guardas, preferencias y utilidades de borradores. |
| `frontend/src/app/features/chat/` | Componentes del asistente conversacional. |
| `frontend/src/app/features/catalog/` | Tarjetas de producto y modal de detalle con galería. |
| `frontend/src/app/features/admin/` | Login, layout protegido, CRUD de productos y galería administrativa. |
| `backend/src/config/` | Configuración centralizada y validación de entorno. |
| `backend/src/routes/` | Endpoints REST. |
| `backend/src/controllers/` | Traducción HTTP ↔ casos de uso. |
| `backend/src/services/` | Lógica de negocio, identidad, catálogo, imágenes y orquestación. |
| `backend/src/ai/` | Cliente DeepSeek, declaración y ejecución de herramientas. |
| `backend/src/tools/` | Directorio reservado (solo README); las herramientas reales están en `ai/tools.ts`. |
| `backend/src/repositories/` | Consultas a DynamoDB mediante el SDK. |
| `backend/src/schemas/` | Esquemas Zod de solicitudes y argumentos. |
| `infra/` | Configuración del entorno local DynamoDB Local y utilidades de datos. |

---

## 9. Flujo completo de una consulta

```text
Usuario
  │
  │ 1. Escribe: «Necesito una laptop Ryzen 7, 16 GB RAM, máx. 700 USD»
  ▼
Angular
  │ 2. POST /api/chat  { conversationId?, message }
  ▼
Express (API REST)
  │ 3. Valida message/conversationId con Zod
  ▼
Servicio de conversación
  │ 4. Obtiene o crea conversationId
  │ 5. Recupera el historial en memoria (con límite de tamaño)
  │ 6. Envía mensaje + definición de herramientas a DeepSeek
  ▼
DeepSeek API
  │ 7. Devuelve tool_call: search_products({ cpu:"Ryzen 7", ramGb:16, maxPrice:700 })
  ▼
Backend (validación Zod)
  │ 8. Valida los argumentos; si son inválidos, no ejecuta la herramienta
  ▼
Herramienta search_products
  │ 9. Consulta DynamoDB (DynamoDB Local) mediante AWS SDK v3
  │    · conjunto acotado + filtros en backend + límite de resultados
  ▼
DynamoDB
  │ 10. Devuelve registros reales
  ▼
Backend (integridad)
  │ 11. Verifica los registros y construye `products` SOLO con datos de DynamoDB
  │     (si no hay coincidencias → products: [])
  ▼
DeepSeek API
  │ 12. Redacta el `message` explicativo usando los datos reales recibidos
  ▼
Backend (respuesta estructurada)
  │ 13. Ensambla { conversationId, message, resultType, products, alternatives, status }
  │     · products y alternatives NO se toman del texto del modelo
  ▼
Angular
  │ 14. Renderiza message y tarjetas desde `products` (datos verificados)
  ▼
Usuario recibe recomendaciones justificadas con datos reales
```

### 9.1 Puntos clave del flujo

- **Paso 7:** el modelo **elige** la herramienta; no consulta datos.
- **Paso 8:** la validación con Zod ocurre **antes** de cualquier consulta.
- **Paso 9:** el backend es el único que accede a la base de datos.
- **Paso 11:** el backend **construye** `products` desde registros reales; el modelo no interviene.
- **Paso 12:** el modelo **redacta** `message`; no fija datos comerciales.
- **Paso 13:** la respuesta es **estructurada**; Angular no interpreta el texto para obtener productos.
- **Sin coincidencias:** `products: []` y `status` lo refleja; nunca se rellena con datos inventados.
- **Ruta social (F1):** con `CHAT_SOCIAL_ENABLED=true`, un saludo, agradecimiento, despedida o pregunta de capacidades se responde antes del bucle de herramientas, sin llamar al modelo ni al repositorio. El prefijo C.12 solo se añade al `message` de una respuesta comercial cuando el turno combina saludo y petición.
- **Ruta general (F2):** con `CHAT_GENERAL_QUESTIONS_ENABLED=true`, el router decide antes del bucle comercial. Las preguntas generales se responden sin herramientas ni acceso al catálogo; las ambigüedades devuelven `resultType: "clarification"`. Una señal comercial inequívoca conserva la ruta T24. El router no recibe historial ni herramientas.

### 9.2 Contrato de respuesta del chatbot

El backend devuelve una respuesta estructurada con los campos del esquema `chatResponseSchema`:

```json
{
  "conversationId": "conv_8f3a2c",
  "message": "Encontré 1 producto que cumple los criterios: TechBook Pro 14. Revisa la tarjeta para ver sus datos reales.",
  "resultType": "match",
  "products": [
    {
      "id": "lap-001",
      "name": "TechBook Pro 14",
      "brand": "NovaTech",
      "category": "laptop",
      "price": 689,
      "currency": "USD",
      "stock": 8,
      "description": "...",
      "keywords": ["ultraligero", "trabajo", "portátil"],
      "specs": { "cpu": "Ryzen 7", "ramGb": 16, "storageGb": 512 },
      "images": [],
      "inStock": true
    }
  ],
  "alternatives": [],
  "status": "ok"
}
```

| Campo | Origen | Regla |
|---|---|---|
| `conversationId` | Backend | Identifica la sesión en memoria (`conv_...`). |
| `message` | Redactado por DeepSeek, ensamblado por Node.js | Texto explicativo (máx. 4000); puede mencionar productos, pero **no** define datos comerciales. Node.js sustituye el texto si contiene cifras o afirmaciones comerciales no verificables. En la ruta social usa la plantilla de `SOCIAL_REPLIES`; en la ruta comercial puede llevar el prefijo C.12. |
| `resultType` | Backend | `match`, `detail`, `stock`, `comparison`, `conversational`, `clarification`, `alternative` o `no_results`. Solo `match` afirma que se cumplen todos los criterios. `conversational` identifica la ruta social de F1 y las respuestas generales de F2; `clarification` identifica una pregunta de aclaración de F2. |
| `products` | **Exclusivamente DynamoDB**, verificado por Node.js | Esquema: máximo 10; `ChatService` devuelve como máximo 8. Lista vacía si no hay coincidencias o si la respuesta es social, general o de aclaración. |
| `alternatives` | **Exclusivamente DynamoDB** | Esquema: máximo 10; `ChatService` genera como máximo 3, solo si el usuario las pidió expresamente, y las etiqueta como no equivalentes a una coincidencia. Lista vacía en las rutas social, general y de aclaración. |
| `status` | Backend | `ok` o `no_results`; los errores se devuelven como error HTTP controlado. Las rutas social, general y de aclaración devuelven `ok` con `products: []`. |

> **Aviso:** este JSON corresponde al **contrato implementado** (`backend/src/schemas/chat.ts`). Los valores concretos son ilustrativos; los datos comerciales se toman siempre de DynamoDB.

**Reglas del contrato:**

1. `products` **nunca** se construye a partir de `message`.
2. DeepSeek **puede redactar** `message`, pero **no puede modificar** los datos comerciales de `products`.
3. Si `products` está vacío por ausencia de coincidencias, `status` debe reflejar `no_results` (o el error correspondiente). Las rutas social (F1), general y de aclaración (F2) son la excepción: `status: "ok"` con `products: []` y `resultType` `conversational` o `clarification`.
4. Angular consume `products` como fuente de datos y `message` solo como texto.

---

## 10. Alcance y exclusiones

### 10.1 Alcance del MVP

- Asistente conversacional con DeepSeek (contrato compatible con proveedores de chat-completions).
- Catálogo de productos en DynamoDB (DynamoDB Local en desarrollo; AWS SDK v3).
- Búsqueda por características y presupuesto.
- Consulta de detalles y disponibilidad.
- Comparación de productos.
- Recomendaciones justificadas y verificables.
- Panel administrativo protegido: CRUD de productos, baja lógica, versionado optimista, búsqueda y galería de imágenes.

### 10.2 Fuera de alcance del MVP

- Pagos.
- Pasarelas bancarias.
- Carrito de compras.
- Generación de pedidos.
- Autenticación avanzada (MFA, recuperación de contraseña, registro público).
- Procesamiento asíncrono con SQS.
- Funciones Lambda.
- Microservicios.
- **Almacenamiento de imágenes en S3** (se usa Cloudinary y almacenamiento local heredado; S3 sigue fuera del MVP).
- **Persistencia durable del historial de conversaciones** (en el MVP vive en memoria).

> **Decisión pendiente:** el proyecto global contempla carrito y pedidos como evolución futura; el MVP documentado aquí **no** los incluye para proteger la fecha límite.

---

## 11. Criterios de aceptación

El chatbot se considera aceptable cuando demuestra, en una sesión reproducible:

| # | Criterio | Cómo se verifica |
|---|---|---|
| 1 | **Comprende** la necesidad | Ante una solicitud en lenguaje natural, extrae correctamente categoría, características y presupuesto. |
| 2 | **Consulta el catálogo real** | Las recomendaciones corresponden a productos existentes en DynamoDB (IDs verificables). |
| 3 | **Respeta el presupuesto** | Ningún producto recomendado supera el máximo indicado (salvo que el usuario lo autorice explícitamente como alternativa). |
| 4 | **Identifica características** | Filtra por CPU, RAM, almacenamiento u otras según lo pedido. |
| 5 | **Compara productos** | Presenta una comparación con datos reales de al menos dos productos. |
| 6 | **Reconoce ausencia de coincidencias** | Ante criterios imposibles, informa que no hay resultados y no inventa productos. |
| 7 | **No inventa información comercial** | Precios, stock y especificaciones coinciden con la base de datos. |
| 8 | **Maneja errores** | Si DeepSeek o DynamoDB fallan, devuelve un mensaje comprensible sin exponer detalles internos. |
| 9 | **Protege secretos** | La API Key no aparece en el navegador ni en respuestas de la API. |
| 10 | **Datos comerciales verificados** | Todos los campos de `products` coinciden con DynamoDB; ninguno proviene del texto del modelo. |

### 11.1 Definición de "terminado" para el MVP

El MVP se considera terminado cuando los diez criterios anteriores son demostrables en una ejecución local documentada, con Docker Desktop y DynamoDB Local operativos y el catálogo cargado.

---

## 12. Panel administrativo (ADMIN-CHAT-03)

> **Naturaleza de la evidencia:** esta sección describe el comportamiento **implementado en el código** y las verificaciones **reportadas por el ejecutor** de ADMIN-CHAT-03 (pruebas automatizadas y recorrido E2E aislado). No constituye una auditoría independiente ni cierra ADMIN-02, F2.3 ni F2.3-R1.

### 12.1 Autenticación y protección de rutas

- Login: `POST /api/auth/login`; sesión opaca en `TechStoreSessions`; cookie `HttpOnly`, `SameSite=Lax`, `Secure` configurable; `Cache-Control: no-store` en `/api/auth` y `/api/admin`.
- Frontend: `adminGuard` protege el árbol `/admin`; llama a `AdminAuthService.ensureSession()` (que consulta `/auth/me`) y exige `isAdmin()` (rol `ADMIN`).
- Backend: todas las rutas de `/api/admin/products` pasan por `createOriginGuard`, `createAuthenticate` y `authorize('ADMIN')`.
- No se modificó el modelo de autenticación ni las protecciones existentes.

### 12.2 API administrativa de productos

| Método | Ruta | Comportamiento |
|---|---|---|
| GET | `/api/admin/products` | Lista paginada con `q`, `category`, `minPrice`, `maxPrice`, `includeDeleted`, `limit` (1–50, por defecto 20) y `cursor` opaco. Sin `includeDeleted` no devuelve productos con baja lógica. |
| POST | `/api/admin/products` | Crea el producto con `version: 0`, `isDeleted: false`, `images: []` y auditoría. Conflicto de ID → `409`. |
| GET | `/api/admin/products/:id` | Detalle administrativo con metadatos, versión y galería; lectura fuerte e `includeDeleted`. |
| PATCH | `/api/admin/products/:id` | Edición con `expectedVersion` obligatorio. `id`, `category` y `specs` son inmutables. Conflicto → `409` con `reason: VERSION_CONFLICT`. |
| DELETE | `/api/admin/products/:id` | Baja **lógica** con `expectedVersion`. Marca `isDeleted`, `deletedAt` y `deletedBy`; conserva el registro y la galería. |
| GET | `/api/admin/products/:id/images` | Galería ordenada por posición. |
| POST | `/api/admin/products/:id/images` | Subida multipart (campo `image`), máximo 8 imágenes. |
| PUT | `/api/admin/products/:id/images/:imageId` | Reemplazo conservando posición y principalidad. |
| PATCH | `/api/admin/products/:id/images/:imageId/primary` | Establece la imagen principal (una sola). |
| DELETE | `/api/admin/products/:id/images/:imageId` | Retira la imagen con el contrato `galleryRemoved` + `file` de F2.3-R1. |

### 12.3 Invariantes del CRUD

- `id`, `category` y `specs` se fijan en el alta y no se editan; `currency` por defecto `USD`.
- La baja es lógica: el catálogo público y el chatbot dejan de ver el producto; el listado administrativo lo oculta salvo `includeDeleted=true`.
- Un producto ya eliminado no admite PATCH ni DELETE (`409`).
- La escritura exige la versión observada; los productos heredados sin atributo `version` se tratan como versión `0` y la primera escritura materializa la versión `1`.
- La galería se conserva en la baja lógica; no se borran imágenes remotas.

### 12.4 Versionado optimista y conflicto de concurrencia

- `AdminProductService` compara `(product.version ?? 0)` con `expectedVersion` antes de escribir y devuelve `409` sin efectos.
- DynamoDB repite la condición de forma atómica en `update`, `softDelete` y `updateImages`:
  `(#version = :expectedVersion OR (attribute_not_exists(#version) AND :expectedVersion = :zero))`.
- La UI de edición envía `current.version`; ante `409` muestra el conflicto, permite recargar la versión del servidor y conserva los datos del formulario.
- **Corrección F-01:** antes, un producto sin `version` aceptaba cualquier `expectedVersion`; ahora solo acepta `0`. Las pruebas reportadas cubren PATCH y DELETE con versiones `0`, `1` y `999`.

### 12.5 Búsqueda administrativa server-side

- El frontend consulta el endpoint administrativo con `q`, `category`, `includeDeleted`, `limit` y `cursor`; **no descarga el catálogo completo para filtrar en el navegador**.
- Debounce de 300 ms; cada cambio de búsqueda, categoría o `includeDeleted` reinicia el cursor.
- Token de petición para ignorar respuestas obsoletas; estados de carga, vacío y error con reintento; paginación con «Cargar más».
- El backend busca con `contains(searchText, :query)` sobre un índice **almacenado** y en minúsculas que agrega nombre, marca, categoría y palabras clave.
- **Corrección F-02:** al cambiar nombre, marca o palabras clave, `searchText` se recalcula y se escribe en la **misma operación atómica** que el resto de campos y el incremento de versión. Las búsquedas administrativa y pública reflejan los términos nuevos y dejan de encontrar los antiguos cuando corresponde.

### 12.6 Gestión de imágenes desde el panel

- **Alta:** selector de archivos múltiple, previsualización, selección de principal, retirada antes de guardar y límite de 8; los archivos se suben a Cloudinary después de crear el producto y los fallos se informan sin perder el producto.
- **Edición:** galería en `/admin/products/:id/images` con alta, reemplazo, retirada y cambio de principal; la versión se refresca tras cada operación.
- Validación en frontend y backend: JPEG/PNG/WebP, 5 MB por archivo, 4096 × 4096 px, 8 imágenes por producto, contenido real validado en servidor.
- Los archivos seleccionados **no** se guardan en `localStorage`; si se recarga la página deben volver a seleccionarse.
- El reemplazo no elimina el archivo anterior hasta confirmar la nueva referencia; la baja del producto no elimina imágenes.

**Clasificación de esta sección:** implementación **DEMOSTRADA** según pruebas y E2E reportados por ADMIN-CHAT-03; sujeta a verificación independiente.

---

## 13. Borradores locales y experiencia de acceso

### 13.1 Borradores de alta y edición

Estructura versionada en `localStorage` (`ProductDraftStore`):

```json
{
  "schemaVersion": 1,
  "mode": "create | edit",
  "productId": "lap-001 | null",
  "baseVersion": 0,
  "savedAt": "ISO-8601",
  "form": {
    "id": "lap-001",
    "category": "laptop",
    "name": "...",
    "brand": "...",
    "price": 100,
    "stock": 1,
    "description": "...",
    "keywords": "a, b, c",
    "imageUrl": "",
    "specs": "{...}"
  }
}
```

- Claves separadas: `techstore.admin.productDraft.v1:create` y `techstore.admin.productDraft.v1:edit:<productId>`.
- Autoguardado con debounce de 400 ms cuando el formulario está listo; se suspende durante la carga y el envío.
- Recuperación tras recarga con mensaje visible y opción de descartar; los borradores corruptos o con esquema incompatible se descartan y se informa.
- **Alta:** el borrador se aplica al recuperarlo.
- **Edición:** si `baseVersion` coincide con la versión del servidor se aplica; si no, **no se sobrescribe en silencio**: se muestra el conflicto y el administrador decide entre aplicar el borrador o recargar la versión del servidor. Los datos del formulario se conservan.
- Se elimina el borrador tras guardar correctamente.
- Nunca se almacenan contraseñas, tokens, secretos, credenciales ni archivos binarios; solo datos serializables y la URL de imagen heredada ya asociada.

### 13.2 Login: «Recuérdame» y visibilidad de contraseña

- «Recuérdame» aparece bajo las credenciales.
- Marcado: guarda únicamente el correo en `techstore.admin.rememberedEmail.v1`.
- Desmarcado: elimina el correo de inmediato; iniciar sesión sin marcar tampoco lo guarda.
- Al volver, se restaura el correo y la casilla marcada.
- Botón de ojo: inicialmente oculta; alterna `password` ↔ `text` sin borrar el valor introducido.
- No se almacenan contraseñas, tokens ni credenciales; el mecanismo de autenticación no cambia.

**Clasificación de esta sección:** **DEMOSTRADA** según pruebas de componente y navegador reportadas; el borrador de edición se verificó por pruebas de componente, no por recorrido manual completo.

---

## 14. Chatbot: tarjetas y modal de detalle

- **Tarjetas** (`app-product-card`): imagen, nombre, marca, categoría, precio formateado, disponibilidad («Disponible»/«Agotado»), especificaciones resumidas, descripción y botón **«Ver producto»**.
- **Imagen por defecto:** `frontend/public/images/product-placeholder.svg` cuando no hay imagen, la URL no es resoluble o la carga falla (`error`). No se muestra un icono roto.
- **Modal** (`app-product-detail-modal`): imagen principal, miniaturas de la galería si hay más de una, nombre, marca, descripción, precio, stock/disponibilidad y especificaciones completas.
- **Cierre:** botón «Cerrar», clic en el fondo y tecla `Escape`; el botón de cierre recibe el foco al abrirse.
- **Responsive:** el modal limita su altura a `90vh` con desplazamiento interno y usa una rejilla de una columna en móvil.
- **Integridad:** las tarjetas se construyen desde `response.products`, que el backend genera desde DynamoDB y oculta los productos con baja lógica. El texto del modelo nunca puebla precios, stock, especificaciones ni identificadores. Las alternativas se muestran separadas y etiquetadas como no equivalentes a una coincidencia.
- Si un producto deja de estar disponible, no aparece en la respuesta; el backend responde `no_results` y el mensaje lo comunica.

**Clasificación de esta sección:** **DEMOSTRADA** según pruebas de componente y recorrido de navegador reportados (imagen por defecto, modal, `Escape`).

---

## Anexo A — Decisiones arquitectónicas registradas

| ID | Decisión | Estado |
|---|---|---|
| AD-01 | El backend es el único componente que accede a DynamoDB. | Confirmada para el MVP |
| AD-02 | El backend es el único que conoce la API Key de DeepSeek. | Confirmada para el MVP |
| AD-03 | El modelo solo actúa mediante herramientas con contratos cerrados. | Confirmada para el MVP |
| AD-04 | DynamoDB se emula con **AWS Emulator** en desarrollo (sustituye a LocalStack por decisión T04-B). | **Histórica: sustituida por AD-13** (DynamoDB Local 3.3.2) |
| AD-05 | Carrito, pedidos, pagos, SQS y Lambda quedan fuera del MVP. | Confirmada para el MVP |
| AD-06 | Historial de conversaciones **en memoria del backend**, identificado por `conversationId`, con límite de tamaño y pérdida al reiniciar. | **Resuelta en 1.1** |
| AD-07 | Imágenes **locales o URLs de prueba**; **S3 excluido** del MVP y considerado ampliación futura. | **Resuelta en 1.1** |
| AD-08 | **Zod** como librería de validación de solicitudes y argumentos. | **Resuelta en 1.1** |
| AD-09 | Respuesta del chatbot estructurada: `conversationId`, `message`, `products`, `status`; `products` solo desde DynamoDB. | Confirmada y **ampliada** por el contrato implementado de §9.2 (`resultType` y `alternatives`) |
| AD-10 | Búsqueda MVP sobre conjunto acotado + filtros en backend; revisar índices/GSI o motor especializado si el catálogo crece. | Confirmada para el MVP |
| AD-11 | La integridad comercial se garantiza en el backend, no por Tool Calling. | Confirmada para el MVP |
| AD-12 | Compatibilidad T02 verificada **solo** para Node.js 24.21.0 + AWS SDK v3 + HTTPS `127.0.0.1:9297` + `ListTablesCommand` (HTTP 200, 0 tablas). No implica compatibilidad completa con AWS ni con todas las operaciones de DynamoDB ni con S3/SQS/Lambda. | Demostrada con alcance limitado |
| AD-13 | El entorno local verificado para F2.2 es **DynamoDB Local 3.3.2** en `http://127.0.0.1:9397`. AWS Emulator queda como referencia histórica de T04-B. | Implementada en local |
| AD-14 | Identidad con `email` como PK normalizada e inmutable, `userId` opaco con mapeo `USERID#<userId>`, roles `ADMIN`/`USER`, Argon2id y sesiones opacas en `TechStoreSessions`. | Implementada (F2.2) |
| AD-15 | El respaldo de identidad se cifra con `age`; el destino final no conserva NDJSON ni identidad en claro. La restauración solo se permite en tablas `*Restore`/`*Test`. | Implementada (F2.2) |
| AD-16 | Imágenes de producto con almacenamiento local bajo `MEDIA_DIR`, servidas en `/media/`, sin S3/Cloudinary; metadatos relativos, validación por contenido y una única imagen principal. F2.3-R1 separa el resultado de galería (`galleryRemoved`) del resultado físico (`file`), protege claves compartidas, distingue commits confirmados de conflictos definitivos y resuelve eliminaciones ambiguas con lectura fuerte conservadora. | Histórica: implementada en F2.3 y **ampliada por AD-17** |
| AD-17 | Cloudinary como proveedor de escritura de imágenes nuevas mediante el SDK oficial, encapsulado en `CloudinaryMediaStorage`; `CompositeMediaStorage` conserva la lectura y el borrado de claves locales heredadas. `storageKey` = `public_id`; se persisten `publicId`, `secureUrl` y `resourceVersion`; el API Secret solo vive en el backend. Sin migración destructiva ni borrado de imágenes en la baja lógica. | Implementada (ADMIN-CHAT-03) |
| AD-18 | CRUD administrativo con baja lógica, versionado optimista obligatorio y conflicto `409`. Los productos heredados sin `version` se tratan como versión `0`; la condición atómica solo acepta `0` en ese caso. `searchText` se recalcula y persiste en la misma escritura atómica al cambiar nombre, marca o palabras clave. Búsqueda server-side con cursor y debounce, sin filtrar el catálogo completo en el frontend. | Implementada (ADMIN-CHAT-03) |
| AD-19 | Borradores de alta y edición en `localStorage` con esquema versionado, autoguardado, recuperación, descarte y detección de conflicto por `baseVersion`. Solo datos serializables; nunca contraseñas, tokens, secretos ni binarios. «Recuérdame» guarda únicamente el correo; la contraseña se muestra/oculta sin almacenarse. | Implementada (ADMIN-CHAT-03) |
| AD-20 | Tarjetas de producto en el chat con imagen principal, imagen local por defecto ante ausencia/error, botón «Ver producto» y modal accesible con galería, especificaciones y cierre por botón, fondo y `Escape`. Los datos provienen exclusivamente de la respuesta estructurada del backend. | Implementada (ADMIN-CHAT-03) |

### Anexo A.1 — Matriz OD-01…OD-15 (identificadores originales)

| OD | Decisión aprobada | Estado |
|---|---|---|
| OD-01 | Email normalizado e inmutable como clave primaria. | Cumplida |
| OD-02 | `userId` único. | Cumplida |
| OD-03 | Roles `ADMIN`/`USER`. | Cumplida |
| OD-04 | Contraseñas con Argon2id. | Cumplida |
| OD-05 | Longitud de contraseña 12–128. | Cumplida |
| OD-06 | Tabla `TechStoreSessions`. | Cumplida |
| OD-07 | Sesiones opacas almacenadas en DynamoDB. | Cumplida |
| OD-08 | Throttle local, no distribuido. | Cumplida |
| OD-09 | `SameSite=Lax` + validación de `Origin`/`Referer`. | Cumplida |
| OD-10 | Respaldo, verificación y restauración ampliados a identidad. | Cumplida con observaciones |
| OD-11 | Expiración validada en código; TTL de DynamoDB solo como limpieza. | Cumplida |
| OD-12 | Bootstrap idempotente y concurrente. | Cumplida |
| OD-13 | Tablas de prueba separadas. | Cumplida |
| OD-14 | Cookie `HttpOnly`; TTL de 8 h por defecto. | Cumplida |
| OD-15 | Sin verificación de email ni autoregistro. | Cumplida |

> **Corrección OD (2026-12-06):** por `ORD-ADMIN-F2-2-FINAL-LOCAL-VERIFICATION-2026-12-06`, **OD-08 = throttle local** y **OD-10 = respaldo/verificación/restauración**. Se conservan los identificadores y contenidos aprobados; la cookie `HttpOnly` + TTL de 8 h queda en **OD-14**.

## Anexo B — Decisiones pendientes

| ID | Tema | Estado |
|---|---|---|
| PD-01 | Claves definitivas de la tabla DynamoDB y necesidad de índices secundarios (depende de los patrones de consulta). | **Pendiente del Director** |
| PD-02 | Formato definitivo de `specs` por categoría de producto. | **Pendiente del Director** |
| PD-03 | Persistencia durable del historial más allá del MVP. | Fuera de alcance; decisión futura |
| PD-04 | Condiciones de licencia, soporte y coste de AWS Emulator, así como la forma oficial de arranque del emulador. | **Pendiente del Director** |
| PD-05 | Verificación de las operaciones de DynamoDB que el MVP realmente necesite (más allá de `ListTablesCommand`). | **Pendiente del Director** |
| PD-06 | Consistencia transaccional entre el almacenamiento de imágenes y DynamoDB (sin transacción atómica). Aplica al sistema de archivos local y a Cloudinary. | **Limitación documentada**. F2.3-R1 acota el daño: limpieza de subida solo ante conflicto definitivo y lectura sin la imagen; borrado con protección de clave compartida, `delete-failed` explícito y lectura fuerte de confirmación ante ambigüedad. Persisten TOCTOU, commits tardíos y huérfanos posibles. Conciliación/reconciliación futura |
| PD-07 | Integración específica con OpenRouter (cabeceras, catálogo de modelos, facturación). El contrato actual es compatible a nivel de `chat/completions`, pero no se ha verificado contra OpenRouter. | **Pendiente del Director** si se desea usar OpenRouter en lugar de DeepSeek |

## Anexo C — Glosario técnico abreviado

Consulte el glosario didáctico en `docs/GUIA_ESTUDIANTES.md` §8.
