# Infraestructura local — AWS Emulator

Entorno local del MVP. La tabla y el catálogo se aprovisionan con los scripts del backend.

- Endpoint: `https://127.0.0.1:9297`
- Región: `us-east-1`
- Certificado local: `%USERPROFILE%\.aws\emulator\9297\ca.pem`
- Credenciales: `%USERPROFILE%\.aws\emulator\9297\emulator_credentials`

## Tabla

| Propiedad | Valor |
|---|---|
| Nombre | `TechStoreProducts` |
| Partición | `id` (String) |
| GSI | `category-price-index` (`category` String, `price` Number) |
| Facturación | `PAY_PER_REQUEST` |

## Aprovisionamiento

```bash
cd backend
npm run db:setup    # idempotente: crea la tabla si no existe
npm run db:seed     # carga 24 productos de demostración
npm run db:verify   # 6 comprobaciones reales contra el emulador
```

## Condiciones

- Licencia del emulador: CC0-1.0 (código), `vendor/` Apache-2.0.
- Sin tarifa de servicio adicional; los recursos viven en memoria y se pierden al detener el emulador.
- Sin SLA publicado. No usar en producción ni con datos reales.
- Si el emulador se reinicia, repetir `db:setup` y `db:seed`.

Ver `docs/T07_INFORME_IMPLEMENTACION.md` para evidencias.
