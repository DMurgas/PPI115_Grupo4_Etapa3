# Inicio de sesión institucional con Campus

**Actualizado:** 2026-12-11
**Estado:** modo OIDC activo en los tres nodos; metadata/JWKS y CA comprobados desde el nodo. Se ajustó la lectura de roles al UserInfo del IdP entregado por Grupo 1/3. Falta completar el login E2E desde el navegador. No se crean cuentas locales al iniciar sesión.

## Contrato confirmado por Grupo 1/3

| Dato | Valor |
|---|---|
| Origen canónico de Biblioteca en VPN | `https://10.77.4.10:8081` |
| Emisor OIDC | `https://10.77.1.10:8444` |
| Discovery | `https://10.77.1.10:8444/.well-known/openid-configuration` |
| JWKS | `https://10.77.1.10:8444/.well-known/jwks.json` |
| Authorization | `https://10.77.1.10:8444/oidc/authorize` |
| Token | `https://10.77.1.10:8444/oidc/token` |
| UserInfo | `https://10.77.1.10:8444/oidc/userinfo` |
| Cliente | `grupo-04-app`, confidencial, autenticación `client_secret_basic` |
| Callback exacto registrado | `https://10.77.4.10:8081/api/v1/auth/callback` (sin barra final) |
| Scopes | `openid profile email` |
| CA del IdP | `infrastructure/certs/campus-ca.crt`; huella SHA-256 `95:BC:DF:ED:E5:F2:DD:ED:6E:0E:11:84:75:5D:CF:D7:BF:98:0D:76:B5:A3:B3:88:95:7C:AD:BE:86:20:5E:1B` |

La CA vence el 2026-12-23 a las 05:13 UTC. Solicitar una CA vigente para las pruebas posteriores. El browser también debe confiar en el certificado TLS de Biblioteca; la CA Campus se usa para validar el servidor OIDC, no sustituye el certificado de Biblioteca.

## Flujo implementado

1. `/api/v1/auth/status` publica el origen canónico. El botón **Iniciar sesión con Campus** solo se habilita en ese origen y cuando `AUTH_MODE=oidc`; si se abre otro host, la UI indica la URL registrada para evitar un callback/cookie ligado al origen equivocado.
2. Biblioteca genera `state`, `nonce` y PKCE S256, guarda la transacción de un solo uso en Redis y liga el `state` a una cookie `HttpOnly`, `Secure` y `SameSite=Lax`. Envía `prompt=login` porque Campus mantiene su propia sesión SSO después del logout local; así cada nuevo inicio muestra el formulario de credenciales en lugar de reutilizar silenciosamente la cuenta anterior.
3. El callback intercambia el código por HTTPS con `client_secret_basic` y el mismo `code_verifier`; no envía el secreto en el cuerpo.
4. Valida firma RS256, issuer, audiencia `grupo-04-app`, vigencia y nonce del ID token. Consulta UserInfo con el access token y exige que `sub` coincida con el ID token.
5. Crea una sesión opaca en Redis y una cookie propia `HttpOnly`, `Secure`, `SameSite=Lax`. Ningún token OIDC se devuelve al navegador, al almacenamiento web ni a la URL. La cookie se regenera al autenticar y expira a más tardar con los tokens/la política local.
6. En cada solicitud, Biblioteca busca primero una cuenta enlazada por el par exacto `(identity_issuer, identity_subject)` y usa sus roles locales. Si no existe vínculo local, conserva en la sesión únicamente los datos mínimos de UserInfo y mapea los roles aprobados (`ESTUDIANTE`, `DOCENTE`, `BIBLIOTECARIO`/`G04_BIBLIOTECARIO` y `DIRECTOR_BIBLIOTECA`/`G04_DIRECTOR_BIBLIOTECA`), tanto desde `roles` como desde `rol`/`role` si el proveedor solo entrega el rol principal. El ZIP del IdP confirma que UserInfo incluye `sub`, `name`, `email`, `rol` y `roles`, pero no `institutional_id` ni `codigo`; la sesión de una cuenta no vinculada puede iniciar y consultar el catálogo con `institutional_id` nulo. Las operaciones que requieren carné/perfil local siguen bloqueadas hasta tener ese dato y un registro local. No crea filas de usuario ni infiere roles por correo/carnet. Las escrituras requieren `Origin` igual al origen canónico para protección CSRF.
7. Logout elimina la sesión compartida de Redis y borra la cookie. El balanceador puede enviar solicitudes a cualquiera de los tres nodos.

El callback tiene el access log desactivado en `nginx-campus.conf` porque el código y el estado llegan en la query. El proxy conserva la ruta al backend.

## Archivos y secretos

- La CA pública se versiona en `infrastructure/certs/campus-ca.crt` y se monta de solo lectura en los nodos.
- `NODE_EXTRA_CA_CERTS=/run/campus-ca/campus-ca.crt` se configura mediante el entorno que interpola Compose, antes de arrancar Node. La CA pública se monta por separado de `./certs` para evitar sobreponer el volumen de solo lectura. No desactivar la validación TLS.
- `IDP_CLIENT_SECRET` se mantiene solo en `.env.runtime`, ignorado por Git, y se inyecta a los nodos por `env_file`. No usar `docker compose config` sin redirigir/proteger la salida: puede expandir secretos.
- La lista de cuentas/personas del paquete del Grupo 1 no se copia al repositorio. No se vinculan cuentas por correo ni se copian usuarios del IdP a Biblioteca. Para habilitar reservas y préstamos con cuentas reales, Grupo 1/3 debe exponer el identificador institucional del titular en UserInfo (por ejemplo `institutional_id` o `codigo`) o confirmar cómo vincular con seguridad `issuer + sub` a un perfil bibliográfico local existente.

## Preparación local aplicada

`.env.runtime` contiene la URL/callback y parámetros del cliente, el secreto privado del Grupo 1 y `AUTH_MODE=oidc`. Git ignora este archivo; `.env.example` documenta el cliente con secreto vacío. La base local `biblioteca_ues` se respaldó en `backups/biblioteca-pre-oidc-20261211.sql` (ignorado por Git) y se migró el 2026-12-11; no se crearon ni modificaron filas de usuarios.

Validación operativa pendiente:

1. La URL que coincide con el callback actualmente registrado es `https://10.77.4.10:8081/`. El host `biblioteca.campus.dpdns.org:8443` no está confirmado como origen de este despliegue: para usarlo manteniendo ese dominio durante el flujo, el responsable del proxy debe enrutar `/`, `/api/` y `/api/v1/auth/callback` a Biblioteca con HTTPS, y Grupo 1/3 debe registrar `https://biblioteca.campus.dpdns.org:8443/api/v1/auth/callback` como callback adicional del cliente OIDC. Hasta completar esas dos coordinaciones, la UI indica el origen canónico configurado. Probar desde la VPN con una cuenta habilitada en Campus: inicio, retorno al callback, `/auth/me`, rol y logout. Guardar evidencia sin códigos, tokens, cookies, contraseñas ni secretos.
2. El login OIDC no crea usuarios ni relaciones bibliográficas locales. Para reservas/préstamos, cada identidad debe corresponder a un perfil bibliográfico local activo con su identificador institucional y datos de carné; hasta que exista esa relación, las rutas transaccionales responden `LOCAL_ACCOUNT_REQUIRED`. El inicio de sesión y el catálogo sí funcionan directamente con las cuentas y roles del IdP.

Ejemplo SQL para vincular una cuenta **solo después de confirmar los valores fuera del repositorio**:

```sql
UPDATE users
   SET identity_issuer = 'https://10.77.1.10:8444',
       identity_subject = '<sub confirmado por Campus>'
 WHERE institutional_id = '<código de la cuenta local confirmada>'
   AND status = 'ACTIVE';
```

Verificar que cambió exactamente una fila. Para retirar un vínculo, establecer ambos campos a `NULL`; para cambiarlo, confirmar primero el titular y el `sub` con el coordinador. Asignar/retirar roles locales por el procedimiento de administración de Biblioteca.

## Limitaciones y verificación pendiente

- El certificado que usa el listener HTTPS de Biblioteca debe ser confiable para el navegador de quien prueba y contener `10.77.4.10` en el SAN. La captura de entrada anterior no demuestra confianza TLS ni OIDC.
- La CA Campus entregada permite a Node validar el IdP solo mientras siga vigente. Los contenedores deben recrearse para cargar `NODE_EXTRA_CA_CERTS`.
- La migración se aplicó a la base local; en `nginx-campus` OIDC está habilitado, el modo `stub` está deshabilitado y la UI retira el botón de laboratorio. El host alterno `biblioteca.campus.dpdns.org:8443` no corresponde a este despliegue y puede seguir en modo laboratorio. La reconstrucción y el endpoint de estado se confirman en la validación local. No se ha completado un login E2E en navegador.
- Los roles y operaciones del piloto deben confirmarse con el coordinador. No elevar `DIRECTOR` a bibliotecario por jerarquía presumida.
