# Controles de seguridad - referencia rápida

## Identidad, autorización y sesión

- La identidad institucional se obtiene mediante el IdP; el Backend valida emisor, audiencia, firma, expiración y contexto de sesión.
- La PWA puede ocultar vistas por rol, pero la autorización RBAC definitiva se aplica en el Backend.
- Los endpoints protegidos distinguen autenticación fallida (401: token ausente, expirado, manipulado o revocado) de autorización insuficiente (403).
- Redis es el Almacén de Sesiones compartido y autentica con ACL mediante `biblioteca_app`, restringido a claves `biblioteca:*` y comandos mínimos. La indisponibilidad de Redis no habilita sesiones locales sustitutas.
- La revocación centralizada debe impedir que una sesión revocada siga utilizándose desde otro nodo; la prueba entre nodos queda pendiente de evidencia real.

## Contraseñas y cuentas

- Biblioteca no almacena contraseñas ni implementa un repositorio local de credenciales: la Etapa 1 delega autenticación institucional al IdP (INT-01). El proveedor de identidad es responsable de almacenar y proteger contraseñas con un hash robusto (Argon2id/bcrypt o mecanismo institucional equivalente).
- La base local conserva solo el identificador `identity_subject`, atributos institucionales mínimos y roles/permisos propios de Biblioteca.
- Para satisfacer la evidencia de Etapa 3, el grupo debe obtener confirmación del mecanismo de hash aplicado por el IdP. No se añadirá una contraseña local que duplique o contradiga la identidad institucional.

## Transporte y perímetro

- HTTPS/TLS en navegador -> Nginx y en las conexiones a servicios centrales según la configuración del entorno.
- Intranet requiere certificados de una CA interna reconocida por los equipos; un certificado autofirmado no es un sustituto aceptable para la PWA productiva.
- CORS por lista explícita de orígenes, sin wildcard junto con credenciales.
- Cabeceras propuestas: Strict-Transport-Security, Content-Security-Policy, X-Content-Type-Options y X-Frame-Options.
- Rate Limiting debe aplicarse en Balanceador, middleware de API o ambos; la ubicación final debe documentarse en el despliegue real.

## Almacenamiento local

- No guardar tokens de acceso/renovación, credenciales ni respuestas de autenticación en localStorage, Cache Storage o IndexedDB.
- Cache Storage conserva recursos estáticos y, si la política lo autoriza, contenido bibliográfico no sensible previamente consultado.
- IndexedDB conserva solo solicitudes mínimas que puedan encolarse; la solicitud queda pendiente, nunca confirmada, hasta la respuesta válida del Backend.
- La purga local ocurre al cerrar sesión o detectar expiración. Sin conectividad, la PWA no puede asegurar que una revocación central haya sido procesada; las vistas protegidas permanecen bloqueadas hasta revalidación.

## Decisiones aún sujetas a aprobación institucional

- TTL exactos de access token, refresh token y entradas Redis.
- Emisor/validador de tokens, scopes, issuer, audience, endpoint de logout y mecanismo de revocación acordados con el IdP.
- Método exacto de almacenamiento del refresh token, cookie HttpOnly/Secure/SameSite y mitigación CSRF según el contrato de autenticación.
- Versión y política concreta de CSP, certificados de CA interna, parámetros TLS de MariaDB y Redis.
- Ubicación definitiva de Rate Limiting y umbrales operativos.

No incorporar secretos, tokens reales ni certificados privados en este paquete.
