# Arquitectura construida — Grupo 4

## Alcance funcional

El núcleo implementado corresponde a los cuatro CU principales definidos en Etapa 1: CU-01 Consultar catálogo; CU-02 Registrar reserva (en línea y presencial); CU-03 Registrar préstamo; CU-04 Registrar devolución. Se incluye CU-05 Iniciar sesión y el cierre de sesión requerido en Etapa 3. Los CU secundarios se dejan diferidos según el alcance acotado de la guía.

## Componentes y responsabilidades

| Componente | Implementación | Responsabilidad |
|---|---|---|
| PWA | HTML, CSS, JavaScript, Web App Manifest y Service Worker | UI de catálogo, reservas y operaciones bibliotecarias; conserva token de sesión en sessionStorage y elimina datos/caché local al cerrar sesión. |
| Balanceador | Nginx | Distribución `least_conn`, proxy de `/api/`, reintento ante error/timeout/502/503/504 y entrega de recursos PWA. |
| Nodos de Aplicación | 3 procesos Node.js + Express | API REST; middleware JWT/RBAC; Servicios de Dominio; Adaptadores Externos; acceso MariaDB/Redis. |
| Almacén de Sesiones | Redis 7 con ACL | Usuario `biblioteca_app`, acceso restringido al prefijo `biblioteca:*` y comandos mínimos de sesión; guarda sesiones, state/nonce/PKCE y tokens revocados compartidos. |
| Base de datos centralizada | MariaDB 10.11 / InnoDB | Catálogo, ejemplares, usuarios locales de referencia, roles, reservas, préstamos, devoluciones, multas recibidas de Colecturía, notificaciones, integraciones y auditoría. |
| Test Runner temporal | Node.js, perfil Compose `testing` | Ejecuta suites ST contra MariaDB y Redis aislados; `biblioteca_seed` solo existe en el esquema de pruebas. No forma parte del tráfico de la aplicación. |

## Flujo de seguridad

1. El modo institucional usa OIDC Authorization Code + PKCE. La API conserva state/nonce/verifier en Redis, valida firma/issuer/audience/nonce y requiere `jti` y `exp` en el access token.
2. En cada solicitud protegida, JWT se valida y se consulta el Almacén de Sesiones. Una sesión revocada o ausente se rechaza con 401; no hay fallback a sesión local.
3. Los permisos se leen de la tabla local `user_roles`; los claims externos no conceden permisos por sí solos. Las rutas usan RBAC por rol.
4. El modo stub emite JWT HS256 locales solo para pruebas. El servicio bloquea `AUTH_MODE=stub` con `NODE_ENV=production`.
5. No se almacenan contraseñas de estudiantes/docentes en Biblioteca: la autenticación se delega al IdP. Las credenciales M2M/DB viven en variables de entorno, nunca en código.

## Persistencia y concurrencia

- Las consultas usan `mysql2` con parámetros.
- Reservas y préstamos usan transacciones, bloqueo `FOR UPDATE`, cambios de estado condicionados y claves/índices únicos sobre ejemplares activos.
- Devoluciones bloquean el préstamo y la restricción única `returns.loan_id` impide duplicados.
- La multa oficial no se calcula en Biblioteca: se conserva la confirmación que entregue Colecturía. Si INT-03 no responde, la devolución queda registrada y se guarda un evento `RETRY_REQUIRED`; no se afirma que la multa fue registrada.
- Si Mensajería no confirma, la operación de biblioteca ya persistida no se revierte; el intento queda como `FAILED` para reintento/atención.

## Despliegue

`docker-compose.yml` levanta tres Nodos de Aplicación, Balanceador Nginx, MariaDB y Redis. Esta modalidad de una sola máquina es un laboratorio reproducible permitido excepcionalmente por la guía Etapa 3; no satisface por sí sola RESTR-01 de Etapa 1, que exige tres servidores de aplicación en máquinas físicas independientes. Para el despliegue evaluado, Grupos 1/3 y el docente deben confirmar las máquinas, IP estática/rango, conectividad, DNS y certificados.

El Balanceador local publica HTTP en `localhost:8080`, los nodos solo se publican en loopback (`127.0.0.1:3001-3003`) para diagnóstico de pruebas y MariaDB en `127.0.0.1:3307`. Redis no publica puerto en el host. La plantilla TLS opcional está en `infrastructure/nginx/nginx.tls.example.conf`; se activa con certificados entregados por el administrador, no con llaves inventadas.

## Árbol resumido

```text
PPI115_Grupo4_Etapa3/
├── backend/
│   ├── src/
│   │   ├── adapters/       # IdP/OIDC y APIs externas (Carné, Colecturía, Mensajería)
│   │   ├── config/         # MariaDB, Redis y variables validadas
│   │   ├── middleware/     # request context, JWT, RBAC, M2M
│   │   ├── routes/         # auth, catálogo, reservas, bibliotecario, INT-08
│   │   ├── services/       # Servicios de Dominio (reglas RN)
│   │   ├── jobs/           # Control de préstamos vencidos
│   │   └── testing/        # Restauración de semilla solo desde Test Runner
│   ├── seeds/              # Poblado sintético determinista
│   └── tests/               # Suite automatizada con Supertest y node:test
├── database/
│   ├── schema.sql           # DDL operativo propuesto
│   ├── schema.etapa2-original.sql
│   ├── migrations/          # Cambio desde schema de Etapa 2
│   ├── seeds/               # Copia de la semilla
│   └── init/                # Cuentas runtime/test con privilegios separados
├── frontend/                # PWA instalable
├── infrastructure/
│   ├── nginx/               # Balanceador y plantilla TLS
│   └── scripts/             # Inicializar, levantar, bajar, backup
├── tests/
│   ├── ST-*_datasets.csv    # Datasets base preservados de Etapa 2
│   └── pnf/                 # PNF-01, PNF-02 y PNF-06
├── certs/                   # CA pública local, ignorada por Git
├── docs/                    # Arquitectura, contratos, trazabilidad e informe borrador
├── docker-compose.yml
└── .env.example
```
