# Sistema de respaldos TechStore AI (T19 + T19-R1)

Respaldo lógico diario, respaldo físico semanal, cifrado `age`, verificación de
integridad, retención y tareas programadas.

**Política vigente (T19-R1, D-01):** el disco externo `G:` es el **único**
destino de respaldos. No se utiliza OneDrive ni ningún servicio de nube. No hay
copia remota ni estrategia 3-2-1 completa.

## Distribución

| Ubicación | Función |
|---|---|
| `G:\misproyectos\techstore-ai-backups\v2` | Único destino de respaldos (disco externo) |
| `C:\Users\Alex\.age\techstore-t19.key` | Clave privada, **fuera** de `G:` y del repositorio |

`C:\Users\Alex\OneDrive` es un directorio local sin cliente de sincronización.
No forma parte de la arquitectura y no se usa para respaldos nuevos.

## Estructura

```text
v2\
  logical\daily|weekly|monthly\<timestamp>\
    items.ndjson            # 24 productos canónicos
    table-metadata.json     # esquema, clave, GSI
    manifest.json           # manifiesto v2
    SHA256SUMS.txt          # hashes de los tres archivos
    code-manifest.json      # inventario del código (sin .env)
    code-snapshot.zip       # código fuente
    backup.tar.age          # conjunto cifrado
    encryption.json         # hashes y evidencia de cifrado
  physical\weekly\<timestamp>\
    volume-data.tar.gz.age  # volumen cifrado
    physical-manifest.json  # hashes, conteo, RTO
  catalog\index.ndjson      # índice de respaldos
  catalog\recipient.txt     # clave pública age
  logs\YYYY-MM-DD.log       # registro de ejecución
```

## Uso

```powershell
# Respaldo lógico (clase automática: mensual día 1, semanal domingo, resto diario)
.\scripts\backup\backup-techstore.ps1

# Respaldo lógico diario explícito
.\scripts\backup\backup-techstore.ps1 -Class daily

# Respaldo físico (detiene y restablece el contenedor; RTO medido ~8 s)
.\scripts\backup\backup-physical.ps1

# Verificar un respaldo local
.\scripts\backup\verify-backup.ps1 -Dir '<ruta>'

# Restaurar a una tabla AISLADA desde un respaldo cifrado
.\scripts\backup\restore-backup.ps1 -Dir '<ruta>' `
    -TargetTable 'TechStoreProductsT19Restore' -FromEncrypted

# Retención (14/8/12) con simulación
.\scripts\backup\retention.ps1 -Class daily -DryRun
```

Si `G:` no está conectado, los scripts abortan sin declarar éxito y sin escribir
fuera del disco. El error queda en el resultado del proceso y, cuando el destino
está disponible, en `v2\logs`.

## Automatización

| Tarea | Frecuencia | Hora |
|---|---|---|
| `TechStoreAI-Backup-Daily` | Diaria | 02:00 |
| `TechStoreAI-Backup-Physical` | Domingos | 03:30 |
| `TechStoreAI-Verify-Latest` | Diaria | 04:30 |

Registradas con `RunLevel=Limited` y `LogonType=Interactive`: no requieren
administrador, pero solo se ejecutan con la sesión del usuario iniciada.

```powershell
.\scripts\backup\install-scheduled-tasks.ps1            # registrar
.\scripts\backup\install-scheduled-tasks.ps1 -Unregister # eliminar
```

## Custodia de la clave

- La clave privada **nunca** debe copiarse a `G:` ni al repositorio.
- Ruta actual: `C:\Users\Alex\.age\techstore-t19.key` (perfil del usuario).
- Custodia recomendada: copia en papel y/o gestor de contraseñas del Director,
  fuera del equipo y del disco de respaldos.
- Sin la clave privada, los archivos `.age` no se pueden recuperar.
- Huella de la clave pública: ver `catalog\recipient.txt`.

## Reconstrucción de `backend/.env`

El respaldo excluye `.env` por diseño. Para reconstruirlo hacen falta estas
variables (los valores se conservan en el equipo o en el gestor de secretos):

```text
NODE_ENV, HOST, PORT, CORS_ORIGIN,
AWS_REGION, AWS_ENDPOINT_URL, AWS_CA_PATH,
AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, PRODUCTS_TABLE,
DEEPSEEK_API_KEY, DEEPSEEK_BASE_URL, DEEPSEEK_MODEL, DEEPSEEK_TIMEOUT_MS
```

## Límites conocidos

- **Destino único:** `G:` es una copia física independiente del SSD interno, pero
  no existe segunda ubicación. No se puede declarar 3-2-1. El riesgo de robo,
  avería o pérdida simultánea del equipo y del disco permanece.
- El respaldo físico requiere una parada breve (< 1 s de parada, ~8 s de RTO).
- La restauración física del volumen no se ejecuta aquí: se verifica el archivo.
- Los respaldos históricos T14, T16 y T17 no se tocan ni se incluyen en la
  retención.
