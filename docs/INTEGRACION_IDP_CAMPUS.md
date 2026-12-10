# Integración con el Proveedor de Identidad Campus

**Estado: pendiente de integración real.** Este documento registra el contrato observado en el repositorio `Armand0byte/campus-idp-catalogos` y los ajustes necesarios en Biblioteca. No contiene credenciales ni confirma que el servicio esté desplegado.

**Actualización 2026-12-10:** la coordinadora abrió la página web del catálogo del Grupo 1 desde la VPN (`10.77.1.10:8091/grupo01/catalogos`). Esto valida conectividad a esa página; no verifica discovery OIDC, login, JWKS, UserInfo, API de catálogos ni autorización. Los hallazgos de código de abajo corresponden a la copia/revisión del repositorio descrita en este documento y deben reconfirmarse con Grupos 1/3 antes de reportarlos como defectos vigentes.

## 1. Evidencia revisada en el IdP

En la versión revisada del repositorio del IdP:

- `config/oidc.php` define `OIDC_ISSUER` (por defecto `http://localhost:8010`), `OIDC_AUDIENCE` (por defecto `campus-api`), `OIDC_KID` y llaves RSA.
- `app/Services/TokenService.php` emite access tokens RS256 con `iss`, `aud`, `sub`, `iat`, `nbf`, `exp`, `jti`, `correo`, `rol` y `roles`. El ID token usa el `client_id` como audiencia e incluye `nonce` cuando se le proporciona.
- `routes/web.php` declara estas rutas: `/.well-known/openid-configuration`, `/.well-known/jwks.json`, `/oidc/authorize`, `/oidc/token` y `/oidc/userinfo`.
- `/oidc/userinfo` está declarado con middleware `jwt`.
- `database/seeders/AuthSeeder.php` crea un cliente de demostración `app-demo` con redirect URI `http://localhost:5174/callback`; no corresponde al callback de Biblioteca.

## 2. Bloqueos verificados en el repositorio del IdP

En el ZIP revisado y en la rama `main` consultada:

1. `routes/web.php` importa `App\\Http\\Controllers\\Oidc\\OidcController`, pero esa clase no está presente en `app/Http/Controllers`. Las rutas OIDC declaradas no se pueden considerar operativas hasta que el controlador y sus pruebas estén implementados.
2. `bootstrap/app.php` contiene dos bloques `return Application::configure(...)`. El primero termina la configuración sin registrar los alias `jwt` y `rol`; el segundo bloque, donde se registran, es inalcanzable. Como `routes/api.php` y `routes/web.php` usan esos alias, el equipo del IdP debe consolidar la configuración en un único retorno.
3. `docs/AUTH-A.md` menciona un fragmento `routes/web.oidc.snippet.php`, pero ese archivo no aparece en el ZIP revisado. Debe incorporarse correctamente o actualizarse la guía.
4. No hay evidencia en la rama consultada de una prueba end-to-end del flujo Authorization Code + PKCE. Las pruebas `AuthTest` cubren login local, refresh y logout, no demuestran por sí mismas el flujo OIDC.

Estos puntos deben resolverse en el repositorio del IdP por su equipo propietario. El conector disponible para esta sesión tiene permiso de lectura (`pull`) en ese repositorio, no permiso de escritura.

## 3. Contrato esperado entre Biblioteca e IdP

Una vez que el equipo del IdP implemente y publique las rutas, Biblioteca espera:

| Función | Ruta declarada por el IdP |
|---|---|
| Discovery | `/.well-known/openid-configuration` |
| Claves públicas | `/.well-known/jwks.json` |
| Authorization Code + PKCE | `/oidc/authorize` |
| Intercambio de código | `POST /oidc/token` |
| Perfil de identidad | `GET /oidc/userinfo` |

El `issuer` configurado en Biblioteca debe coincidir exactamente con `OIDC_ISSUER` del IdP. La audiencia del access token debe coincidir exactamente con `OIDC_AUDIENCE` del IdP (actualmente el valor predeterminado es `campus-api`). El `client_id` debe estar registrado en `oidc_clients` y no debe asumirse que `app-demo` sirve para Biblioteca.

Registrar un cliente propio de Biblioteca con redirect URI exacto:

`<APP_BASE_URL>/api/v1/auth/callback`

Para un cliente público SPA/backend de laboratorio, confirmar con el IdP que se utiliza PKCE S256 y que el cliente no requiere secreto. En producción, utilizar HTTPS y la URL institucional definitiva.

## 4. Perfil que Biblioteca necesita

El adaptador de Biblioteca obtiene el perfil desde UserInfo cuando `IDP_PROFILE_MODE=userinfo`. Para resolver la identidad local necesita, como mínimo:

- `sub`: identificador estable y único del usuario en el IdP.
- `institutional_id` (o un atributo equivalente acordado, por ejemplo `preferred_username`): código institucional que Biblioteca almacena como `institutional_id`.
- `user_type`: uno de los tipos que Biblioteca reconoce y que se acuerden entre equipos.
- `roles`: lista de roles acordados; Biblioteca no debe asignar roles arbitrarios recibidos del proveedor.
- `name` y `email`, cuando estén disponibles.

El `TokenService` observado en el IdP usa el UUID de `Usuario` como `sub`; el atributo `codigo` del modelo es el candidato natural para `institutional_id`, pero su exposición y nombre final deben confirmarse en el contrato de UserInfo.

### Diferencia de roles que requiere acuerdo

El OpenAPI del IdP revisado enumera actualmente `ADMIN`, `SOPORTE`, `DOCENTE` y `ESTUDIANTE`. Biblioteca define tipos `ESTUDIANTE`, `DOCENTE`, `BIBLIOTECARIO`, `DIRECTOR` y `EMPLEADO`, además de roles locales de Biblioteca. Por tanto:

- `ESTUDIANTE` y `DOCENTE` tienen correspondencia nominal inicial, sujeta a confirmación.
- No se debe convertir automáticamente `ADMIN` o `SOPORTE` en `DIRECTOR_BIBLIOTECA` o `BIBLIOTECARIO`.
- El IdP y Biblioteca deben acordar cómo representar a Bibliotecario y Director de Biblioteca en UserInfo y cómo se asignan los permisos locales.
- Mantener `AUTH_AUTO_PROVISION=false` hasta aprobar ese mapeo y probar cuentas reales de cada tipo.


Biblioteca mantiene autorización local mediante `user_roles`. `AUTH_AUTO_PROVISION=false` es el valor seguro inicial; habilitar el aprovisionamiento automático únicamente después de aprobar el mapeo de tipos y roles y probarlo con cuentas de cada rol.

## 5. Variables en Biblioteca

- `AUTH_MODE=stub` permanece para laboratorio hasta completar las pruebas de integración.
- `IDP_ISSUER_URL`: valor exacto de `OIDC_ISSUER`.
- `IDP_JWKS_URL`: URL de `/.well-known/jwks.json`.
- `IDP_AUTHORIZATION_URL`: URL de `/oidc/authorize`.
- `IDP_TOKEN_URL`: URL de `/oidc/token`.
- `IDP_USERINFO_URL`: URL de `/oidc/userinfo`.
- `IDP_CLIENT_ID`: cliente registrado para Biblioteca.
- `IDP_AUDIENCE`: valor exacto de `OIDC_AUDIENCE` (por defecto, `campus-api`).
- `IDP_REDIRECT_URI`: callback exacto registrado en el IdP.
- `IDP_PROFILE_MODE=userinfo`: necesario para obtener el código institucional y tipo de usuario del perfil.

### URL canónica y callback para la VPN

La UI se publica actualmente en `https://biblioteca.campus.ues:8081` y también incluye el SAN IP `10.77.4.10`. Para registrar el cliente OIDC del entorno VPN, acuerden **una URL canónica** y configuren en Biblioteca exactamente:

- `APP_BASE_URL`: origen visible elegido, por ejemplo `https://biblioteca.campus.ues:8081`.
- `IDP_REDIRECT_URI`: ese mismo origen más `/api/v1/auth/callback`, por ejemplo `https://biblioteca.campus.ues:8081/api/v1/auth/callback`.
- La URI completa debe quedar registrada idéntica en el cliente del IdP. No usar el callback localhost del `.env.example` para la demo desde VPN.
- Si cambian el nombre, puerto o protocolo, actualizar `APP_BASE_URL`, `IDP_REDIRECT_URI` y `CORS_ALLOWED_ORIGINS` de forma coordinada.
- Antes de registrar `biblioteca.campus.dpdns.org:8443` como callback, infraestructura debe hacer que el proxy enrute `/api/v1/auth/callback` al Backend de Biblioteca. La verificación del 2026-12-10 encontró que `/api/v1/health` en ese host devuelve la PWA HTML, mientras el host directo `biblioteca.campus.ues:8081` sí devuelve JSON.

El error de Biblioteca **«El origen no está autorizado»** corresponde al allowlist CORS del Backend; por sí solo no significa que el IdP haya rechazado el login ni que el callback OIDC sea incorrecto. Durante la coordinación se añadieron a la configuración local los orígenes `https://biblioteca.campus.ues:8081`, `https://10.77.4.10:8081`, `https://10.77.4.10:9443`, `https://10.77.4.10.nip.io:9443` y el proxy del campus `https://biblioteca.campus.dpdns.org:8443`, además de las URL localhost. Si se elige otro host para la demo, incluir su origen exacto.

No se deben subir secretos, llaves privadas, tokens ni archivos `.env` al repositorio.

El callback de Biblioteca también vincula el parámetro `state` con una cookie temporal `HttpOnly`, `SameSite=Lax` y limitada a `/api/v1/auth/callback`. Se usa un nombre de cookie por transacción para permitir inicios en pestañas separadas. La validación de esa cookie no sustituye la verificación de `state` de un solo uso almacenado en Redis; ambas comprobaciones deben mantenerse.

## 6. Criterios de aceptación antes de activar OIDC

1. El IdP inicia y `php artisan route:list` muestra las rutas OIDC sin errores de clases ni middleware.
2. Discovery devuelve metadata coherente con el issuer real, endpoints, JWKS, `code`, `RS256` y PKCE S256.
3. El cliente de Biblioteca está registrado y solo acepta el callback exacto autorizado.
4. Una autenticación de prueba completa Authorization Code + PKCE y devuelve access token e ID token válidos.
5. Biblioteca valida firma, issuer, audiencia, expiración, nonce, `sub`, `jti` y obtiene UserInfo con los atributos acordados.
6. Se prueban cuentas de Estudiante, Docente, Bibliotecario y Director de Biblioteca; cada una recibe únicamente permisos locales autorizados.
7. Se prueban state incorrecto/reutilizado o sin cookie del navegador iniciador, código reutilizado, PKCE inválido, token vencido, cuenta inactiva y fallo de Redis.
8. Se verifica logout y se documenta el comportamiento de sesión tanto en Biblioteca como en el IdP.

**Hasta satisfacer estos criterios, no cambiar `AUTH_MODE` a `oidc` en el entorno operativo ni presentar la integración como completada.**
