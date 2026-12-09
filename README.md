# VetCare · Gestión de clínica veterinaria

Aplicación web **SPA en Angular 17** con una **API REST propia (Node + Express)** y autenticación **JWT**.
Proyecto de la evaluación final de *Desarrollo de Interfaces 3* (IDAT).

- **Frontend:** Angular 17, TypeScript, Bootstrap 5, RxJS, `HttpClient`.
- **Backend:** Express 4, `jsonwebtoken`, `bcryptjs` (contraseñas con hash), persistencia en `server/data/db.json`.
- **Roles:** Administrador, Veterinario y Cliente (equivalen a admin, profesor y estudiante de la rúbrica).
- **Entidades:** usuarios, mascotas (con DNI digital y QR), citas e historial médico.

## Requisitos

- Node.js 18 o superior y npm.

## Instalación y ejecución

```bash
npm install
npm start          # levanta la API (http://localhost:3000) y Angular (http://localhost:4200)
```

`npm start` ejecuta dos procesos a la vez (API + web). También puedes usarlos por separado:

```bash
npm run api        # solo la API REST en el puerto 3000
npm run start:web  # solo Angular; el proxy (proxy.conf.json) reenvía /api a localhost:3000
```

Versión de producción en un solo proceso (Angular compilado servido por Express):

```bash
npm run serve:prod   # compila y sirve todo en http://localhost:3000
```

Variables de la API: `PORT` (3000), `JWT_SECRET`, `JWT_EXPIRES` (por defecto `2h`), `DB_FILE` y `CORS_ORIGINS` (orígenes web permitidos separados por comas).
En desarrollo se permite el origen local de Angular. `npm run serve:prod` activa `NODE_ENV=production`; también debes definir `JWT_SECRET` con al menos 32 caracteres aleatorios y `CORS_ORIGINS` si el frontend se sirve desde otro origen. La API falla al iniciar si falta un secreto JWT adecuado en producción. Si ejecutas `node server/index.js` directamente para producción, establece `NODE_ENV=production` en el entorno.
La base JSON se crea con datos iniciales únicamente cuando el archivo no existe. Si el archivo está dañado o tiene una estructura inválida, la API se detiene sin sobrescribirlo; restaura una copia válida antes de reiniciar.

## Cuentas de prueba

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | admin@vetcare.com | VetCare2026! |
| Veterinario | vet@vetcare.pe | Vet2026! |
| Cliente | maria@email.com | Cliente2026! |

La pantalla de login tiene botones para rellenar estas cuentas (solo demostración).

## Qué puede hacer cada rol

| Funcionalidad | Administrador | Veterinario | Cliente |
|---|:-:|:-:|:-:|
| Panel propio (componente distinto por rol) | ✔ | ✔ | ✔ |
| Gestionar usuarios (crear, editar, eliminar) | ✔ | – | – |
| Ver mascotas | todas | todas | solo las suyas |
| Registrar / editar mascotas (con DNI digital) | ✔ | ✔ | ✔ (suyas) |
| Eliminar mascotas | ✔ | – | – |
| Reservar citas | ✔ | ✔ | ✔ (suyas) |
| Confirmar citas | ✔ | ✔ | – |
| Cancelar citas | ✔ | ✔ | ✔ (suyas) |
| Eliminar citas | ✔ | – | – |
| Registrar atenciones en el historial | ✔ | ✔ | – |
| Eliminar registros del historial | ✔ | – | – |
| Consultar historial | todos | todos | solo el de sus mascotas |
| Editar perfil y contraseña | ✔ | ✔ | ✔ |

## Arquitectura

```
server/                       API REST
├── index.js                  arranque (puerto 3000)
├── app.js                    rutas, validaciones y reglas de negocio por rol
├── http.js                   HttpError, validadores, middleware authenticate / authorize
├── db.js                     persistencia JSON y datos de ejemplo
├── site-content.js           validación del contenido público editable
└── test/api.test.js          pruebas funcionales de la API (39)

src/app/
├── models/                   interfaces TypeScript (auth, clínica)
├── services/                 api.service (HTTP centralizado), crud.service (clase base),
│                             auth / pets / appointments / records / users / site-content,
│                             session-store (JWT), api-error
├── interceptors/             jwt.interceptor, error.interceptor
├── guards/                   auth.guard, role.guard, login.guard
├── shared/                   pipes (appointmentStatus, petAge), directivas (appUpcomingAppointment,
│                             appHasRole), pet-dni, agenda-card
├── utils/                    jwt.ts (decodificar y comprobar expiración), dates.ts
├── features/                 auth · dashboard (3 paneles por rol) · pets · appointments ·
│                             history · profile · users · site-editor · errors (404 y 403) · public
├── app-routing.module.ts     mapa de rutas
└── app.module.ts             HttpClient + interceptores
```

Cada módulo funcional se carga con **lazy loading** y declara sus rutas con `RouterModule.forChild`.

## Rutas y guards

| Ruta | Acceso | Guard | Carga |
|---|---|---|---|
| `/` , `/servicios/:slug` | Pública | – | Componentes de la portada |
| `/acceso` | Solo sin sesión | `LoginGuard` | Lazy (`AuthModule`) |
| `/app` | Sesión con JWT vigente | `AuthGuard` (`canActivate` + `canActivateChild`) | Layout con `router-outlet` |
| `/app` (inicio) | Según rol | `RoleGuard.canMatch` + `data.roles` | Lazy: `AdminPanel`, `VetPanel` o `ClientPanel` |
| `/app/mascotas`, `/app/mascotas/:id` | Cualquier rol | `AuthGuard` | Lazy, rutas anidadas con parámetro |
| `/app/citas`, `/app/historial`, `/app/perfil` | Cualquier rol | `AuthGuard` | Lazy |
| `/app/usuarios` | Solo Administrador | `AuthGuard` + `RoleGuard` (`data.roles`) | Lazy |
| `/app/personalizar-web` | Solo Administrador | `AuthGuard` + `RoleGuard` (`data.roles`) | Lazy |
| `/app/acceso-denegado` | Cualquier sesión | `AuthGuard` | Componente 403 |
| `**` | – | – | `NotFoundComponent` (404) |

- **AuthGuard:** comprueba que exista un JWT guardado y no vencido; si no, redirige a `/acceso` guardando `returnUrl` (y `expired=1` si había vencido). Tras iniciar sesión se vuelve a la página pedida.
- **RoleGuard:** lee los roles permitidos de `data: { roles: [...] }`. Como `canActivate` redirige a *acceso denegado*; como `canMatch` decide qué panel se carga para cada rol.
- **LoginGuard:** si ya hay sesión, `/acceso` redirige a `/app`.

## Autenticación con JWT

1. `AuthService.login()` hace `POST /api/auth/login`. La API valida el correo y la contraseña (bcrypt) y responde `{ token, user }`.
2. El token se guarda en `localStorage` (`SessionStore`), junto con los datos públicos del usuario.
3. `JwtInterceptor` agrega `Authorization: Bearer <token>` a **todas** las peticiones a `/api` (excepto login y registro).
4. `ErrorInterceptor` maneja los errores globalmente: ante un **401** (token vencido o inválido) cierra la sesión y redirige a `/acceso?expired=1`; ante un **403** al cargar datos lleva a *acceso denegado*; y convierte cualquier error en un `ApiError` con mensaje legible.
5. La API verifica la firma y la expiración en cada petición (`authenticate`) y la autorización por rol (`authorize`). La interfaz oculta lo no permitido, pero **la seguridad real está en el servidor**.

> Nota de seguridad: guardar el JWT en `localStorage` es aceptable para este proyecto académico; en producción conviene usar cookies `HttpOnly` y HTTPS.

## API REST

Base: `/api`. Todas las rutas (salvo `auth/login`, `auth/register` y `health`) exigen JWT.

| Recurso | Métodos | Notas |
|---|---|---|
| `auth` | `POST /auth/login`, `POST /auth/register`, `GET /auth/me`, `PUT /auth/me`, `PUT /auth/password` | `PUT /auth/me` devuelve un JWT nuevo |
| `users` | `GET`, `GET /:id`, `POST`, `PUT /:id`, `DELETE /:id` | Solo Administrador |
| `pets` | `GET` (`?q=`), `GET /:id`, `POST`, `PUT /:id`, `DELETE /:id` | El `POST` emite el DNI digital; `DELETE` solo Administrador |
| `appointments` | `GET` (`?petId&date&status`), `GET /:id`, `GET /availability?date=`, `POST`, `PUT /:id` (estado), `DELETE /:id` | Horario ocupado → 409; `DELETE` solo Administrador |
| `records` | `GET` (`?petId=`), `POST`, `PUT /:id`, `DELETE /:id` | Escribir: Administrador y Veterinario; `DELETE` solo Administrador |
| `site-content` | `GET /site-content`, `GET /site-content/manage`, `GET /site-content/preview`, `PUT /site-content/draft`, `POST /site-content/publish`, `POST /site-content/media` | El contenido publicado es público; borradores, vista previa y publicación requieren Administrador. Imágenes PNG/JPG/WebP de hasta 5 MB se guardan en `SITE_MEDIA_DIR` (por defecto `server/data/site-media`). |

Códigos usados: 200, 201, 204, 400 (validación), 401 (sin token, vencido o inválido), 403 (sin permiso), 404, 409 (duplicado u horario ocupado).

## Pruebas

```bash
npm run test:api                      # 39 pruebas funcionales de la API (JWT, roles, CRUD y contenido público)
npm run serve:prod                    # en una terminal
python3 tests/e2e.py http://localhost:3000   # 40 pruebas de navegador (requiere: pip install playwright && playwright install chromium)
```

`tests/e2e.py` guarda el resultado en `tests/e2e-results.json`. Las pruebas de navegador reinician los datos si arrancas la API con `DB_FILE` temporal (por ejemplo `DB_FILE=/tmp/vc.json npm run api`).

## Cumplimiento de la rúbrica

| Criterio | Dónde se evidencia |
|---|---|
| Buenas prácticas | POO (`CrudService` base y `DashboardBase` abstracta, `ApiError`), módulos por función, separación servicios / componentes / modelos, **pipes propios** (`appointmentStatus`, `petAge`) y **directivas propias** (`appUpcomingAppointment`, `*appHasRole`) |
| Rutas | Lazy loading, `forChild`, rutas anidadas y con parámetros, protegidas, redirecciones y página 404 |
| Guards | `AuthGuard`, `RoleGuard` y `LoginGuard`; acceso denegado y redirecciones según rol |
| API REST | `HttpClient` con GET, POST, PUT y DELETE; un servicio por entidad; HTTP centralizado en `ApiService`; errores con `ErrorInterceptor`; Observables (`forkJoin`, `switchMap`, `tap`) |
| JWT | Login con token, almacenamiento, `JwtInterceptor`, control de expiración y de errores 401 globalmente |

## Limitaciones conocidas

- La base de datos es un archivo JSON: sirve para el curso, no para producción.
- No hay recuperación de contraseña por correo ni límite de intentos de login.

## Notificaciones automáticas

La campana de la barra superior muestra avisos de VetCare. Los clientes reciben novedades de sus mascotas cuando se reserva, cambia de estado o se elimina una cita, y cuando se registra o actualiza una atención. La agenda del personal muestra las novedades de citas. Registrar una atención conserva el cambio automático a estado **Atendida** cuando coincide con una cita confirmada.

Los recordatorios aparecen para las citas pendientes o confirmadas durante las 24 horas previas, según la hora de Lima. Cuando la cita se cancela, se atiende o pasa su hora, se retira el recordatorio. La campana se actualiza al abrirla y cada 30 segundos mientras la aplicación está abierta. Los avisos de cambios se muestran durante 30 días y la lectura se guarda por cuenta.

La agenda, el historial médico y el panel de administración consultan los datos cada cinco segundos mientras la pantalla está visible. Al volver a la pestaña, se actualizan de inmediato. Esto permite ver los cambios de otra sesión sin recargar la página. Se conserva el filtro de la agenda y el contenido de los formularios en edición.
