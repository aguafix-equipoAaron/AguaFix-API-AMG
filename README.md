# AguaFix API

API de reportes de fugas de agua en la vía pública. NestJS recibe los reportes, PostgreSQL conserva sus datos, S3 almacena las fotografías y el servicio de correo avisa a mantenimiento. El frontend puede registrar usuarios, iniciar sesión, consultar reportes y enviar fotografías.

## Ejecutar tu rama en Windows

Usa Node.js 22 actualizado y Docker Desktop con contenedores Linux. En PowerShell, desde la carpeta que contiene `package.json`, crea el archivo local **solo la primera vez**.

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

| Variables | Valor para desarrollo |
| --- | --- |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_NAME` | Con la API en tu PC y PostgreSQL en Docker, usa `localhost`, `5432`, `postgres`, `leaksdb`. |
| `DB_PASSWORD` | Contraseña propia. Si ya tienes un volumen de PostgreSQL, debe coincidir con la contraseña vigente del usuario de esa base. |
| `MAILER_SERVICE`, `MAILER_USER`, `MAILER_TOKEN` | Para Gmail usa `gmail`, la cuenta remitente y una contraseña de aplicación vigente. |
| `MAINTENANCE_EMAIL` | Buzón autorizado para recibir el aviso de prueba. |
| `AWS_REGION`, `AWS_BUCKET` | Región y nombre exactos del bucket de pruebas autorizado. En producción I4 suministra el bucket creado por Terraform. |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | En local puedes descomentar ambas y usar un par vigente, o usar un perfil del SDK. Para un par temporal incluye `AWS_SESSION_TOKEN`. En EC2 omite las tres variables para usar el rol de la instancia. |

El backend actual no consume `MAPBOX_TOKEN`. Conserva el archivo `.env` únicamente en tu equipo. Con Docker Desktop iniciado, ejecuta:

```powershell
npm ci
docker compose up -d --wait postgres
npm run migration:run
npm run build
npm test -- --runInBand
npm run start:dev
```

Con Nest en ejecución, abre otra terminal en esta carpeta y corre `npm run test:e2e -- --runInBand`. Esta suite consulta el servidor activo en el puerto 3000. Para otro puerto, ajusta `E2E_BASE_URL` a la raíz de tu API local.

Abre `http://localhost:3000/` y `http://localhost:3000/api/reports`. Si el frontend usa Vite en el puerto 5173, configura su URL base como `http://localhost:3000/api`. CORS permite cualquier origen y los métodos GET, POST y PATCH. El navegador puede enviar la consulta previa OPTIONS automáticamente.

El compose completo usa la imagen publicada. Para comprobar esa imagen *después del merge*, detén Nest con Ctrl+C y ejecuta `docker compose pull api migrations` y `docker compose up -d`. El compose configura `DB_HOST=postgres` para los contenedores.

## Contrato para el frontend

| Método y ruta | Qué enviar | Respuesta correcta | Errores habituales |
| --- | --- | --- | --- |
| GET `/` | Sin cuerpo | 200. Estado de la API y versión. | Un 404 en el dominio puede indicar que sigue activa una imagen antigua. |
| POST `/api/auth/register` | JSON con `name`, `email`, `password` (mín. 8) y opcionalmente `isNotificationEnabled` (booleano). | 201. Usuario con ID y preferencia de notificación, por defecto verdadera. | 400 si el correo tiene formato inválido, la contraseña es corta o se envía un campo extra. Usa un correo nuevo para cada prueba de alta. |
| POST `/api/auth/login` | JSON con `email` y `password`. | 201. El mismo formato de usuario. El login actual no emite token ni cookie. | 400 con `Credenciales inválidas` si falla la autenticación. |
| GET `/api/users` | Sin cuerpo | 200. Arreglo por ID ascendente con `id`, `name`, `email` e `isNotificationEnabled`. | Un arreglo vacío es válido. |
| POST `/api/reports` | Multipart con `address`, `description`, `severity` (`low`, `medium` o `high`), `reporterPhone` como texto y archivo `photo` de tipo imagen. | 201. Reporte con `photoUrl` e `isResolved: false`. | 400 por foto ausente, formato no aceptado o severidad inválida. 413 si excede 5 MiB. |
| GET `/api/reports` | Sin cuerpo | 200. Arreglo de reportes ordenados por `createdAt`, del más reciente al más antiguo. | Puede devolver `[]`. Reportes anteriores a la migración de fotos pueden tener `photoUrl: null`. |
| PATCH `/api/reports/:id/resolve` | Multipart con archivo `repairPhoto` de tipo imagen, hasta 5 MiB. | 200. Reporte con `isResolved: true` y `repairPhotoUrl`. | 400 por ID no numérico o foto ausente. 404 si envías foto para un ID inexistente. 413 por tamaño. |

Envía los campos de los DTO tal como aparecen en la tabla. Por ejemplo, `confirmPassword` genera 400 en registro. Con `fetch` y `FormData`, deja que el navegador construya el encabezado multipart con su separador.

**GET /**

```json
{"name":"AguaFix API","status":"ok","version":"1.0.0"}
```

**Registro o login**

```json
{"id":1,"name":"Ana","email":"ana@example.org","isNotificationEnabled":true}
```

**Reporte recién creado** (valores ilustrativos)

```json
{
  "id": 7,
  "address": "Calle Río 12",
  "description": "Fuga frente al parque",
  "severity": "high",
  "reporterPhone": "0000000000",
  "isResolved": false,
  "photoUrl": "https://bucket-ejemplo.s3.us-east-1.amazonaws.com/reports/ejemplo.jpg",
  "repairPhotoUrl": null,
  "createdAt": "2026-12-01T16:00:00.000Z"
}
```

**Login rechazado**

```json
{"message":"Credenciales inválidas","error":"Bad Request","statusCode":400}
```

## Publicación y dominio

Al llegar un cambio a `main`, el job `build-and-push` ejecuta el Dockerfile y publica `aaronmartinezg/aguafix-api:latest`. I3 administra los secretos existentes `DOCKER_USER` y `DOCKER_PASSWORD`. Cuando I2 integre el segundo job, Actions hará el despliegue por SSH con el compose de I4 en `/opt/aguafix`. I3 e I4 aportan la EC2, el rol IAM, el bucket y el dominio. En la app, `AWS_REGION` y `AWS_BUCKET` siguen siendo obligatorias.

**URL pública:** pendiente de que I4 confirme el hostname. I3 obtiene la URL real con `terraform output -raw api_url` en el repositorio de infraestructura. Abre esa raíz para consultar la versión y agrega `/api` al dominio para la base del frontend, sin duplicar la barra. La instancia se elimina al finalizar la demostración.

- [Imagen en Docker Hub](https://hub.docker.com/r/aaronmartinezg/aguafix-api)
- [Infraestructura](https://github.com/aguafix-equipoAaron/aguafix-infra)
- [Frontend](https://github.com/aguafix-equipoAaron/aguafix-front)
