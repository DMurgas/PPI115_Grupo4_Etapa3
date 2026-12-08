# Publicación de Biblioteca en la VPN (prueba controlada)

Esta guía habilita un segundo puerto para Nginx sin quitar el acceso local existente en `http://localhost:8080`.

## 1. Confirmar la IPv4 de SoftEther

En Windows, ejecutar `ipconfig` y revisar el adaptador `VPN - VPN Client`. Usar la IPv4 que esté asignada en ese momento. En la sesión actual del Grupo 4 se observó `10.77.4.100`; no configurar manualmente una IP distinta en Windows solo por esta guía.

## 2. Configurar Compose

En el archivo local `.env` (no en Git), agregar o modificar:

```dotenv
VPN_BIND_IP=10.77.4.100
VPN_BIND_PORT=8081
```

Si la IPv4 del adaptador SoftEther cambia, actualizar `VPN_BIND_IP` con la dirección actual. Compose no puede enlazar un host IP que no esté asignado al equipo.

La configuración conserva `127.0.0.1:8080:80` y añade el segundo enlace `${VPN_BIND_IP}:${VPN_BIND_PORT}:80`. No es necesario regenerar `.env.runtime` ni `.env.testing`; estos parámetros solo los utiliza Docker Compose.

## 3. Regla temporal del Firewall de Windows

Abrir PowerShell como administrador y permitir TCP 8081 únicamente desde la subred VPN del Grupo 2 para la prueba:

```powershell
New-NetFirewallRule -DisplayName "Biblioteca VPN TCP 8081 (temporal)" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8081 -RemoteAddress 10.77.2.0/24 -Profile Any
```

Si el Grupo 2 confirma que sus solicitudes salen exclusivamente desde el servidor `10.77.2.10`, se puede restringir `-RemoteAddress` a esa sola IP. Al terminar la prueba temporal, retirar la regla:

```powershell
Remove-NetFirewallRule -DisplayName "Biblioteca VPN TCP 8081 (temporal)"
```

## 4. Aplicar el cambio y verificar localmente

Desde la carpeta raíz del proyecto:

```bash
docker compose up -d nginx
docker compose ps nginx
```

En PowerShell o CMD, comprobar el endpoint de salud por la dirección VPN:

```powershell
curl.exe -i http://10.77.4.100:8081/api/v1/health
```

Se espera HTTP 200 y un JSON con `status: "ok"`, `database: true` y `session_store: true`. Si la IPv4 cambió, sustituirla en el comando.

## 5. Prueba desde Grupo 2

Con ambas computadoras conectadas a SoftEther, el equipo del Grupo 2 puede probar únicamente el endpoint público de salud:

```powershell
curl.exe -i http://10.77.4.100:8081/api/v1/health
```

Si recibe HTTP 200, hay conectividad básica desde Grupo 2 a Nginx/Backend. Si falla, revisar primero IP de origen, firewall y que Nginx esté publicado.

## Límite de seguridad de esta fase

Esta publicación HTTP es solo para comprobar conectividad con el endpoint de salud, que no requiere credenciales. **No enviar el token de servicio ni llamar a `/api/v1/multas` por HTTP.** Antes de la integración autenticada se debe configurar HTTPS en Nginx con un certificado y una CA que el Grupo 2 pueda validar, y compartir la credencial únicamente por canal privado.

Esta publicación no convierte el laboratorio Docker local en un despliegue institucional ni demuestra alta disponibilidad física.
