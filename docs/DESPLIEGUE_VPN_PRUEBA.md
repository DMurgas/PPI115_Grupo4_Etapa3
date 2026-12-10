# Publicación HTTPS de Biblioteca para Grupo 2

## Contrato de la API

- Base URL propuesta: `https://10.77.4.10.nip.io:9443/api/v1`.
- Consulta: `GET /multas?identificador={identificador}`.
- Autenticación: `Authorization: Bearer <G2_SERVICE_TOKEN>`.
- Respuesta: `{"solvente":false,"multas":[{"concepto":"...","monto":12.5}]}`.
- Salud sin autenticación: `GET /api/v1/health`.

La respuesta de ejemplo de multa se puede verificar con el usuario sintético `EST-002`. No se debe enviar el token por HTTP ni incorporarlo a Git.

## Requisitos antes de publicar

1. Asignar al adaptador VPN del host `10.77.4.10` con máscara `255.255.255.0`, según la corrección confirmada por el docente. La VPN/ruteo institucional anuncia `10.77.0.0/16`; no confundir esa red alcanzable con la máscara configurada en la interfaz del servidor. Confirmar que la interfaz está conectada y conserva esa dirección.
2. Colocar los archivos recibidos de Grupo 2 en `certs/` (carpeta ignorada por Git):
   - `biblioteca-grupo4.crt`
   - `biblioteca-grupo4.key`
   - `grupo2-mkcert-ca.pem` (CA pública para que los clientes de Biblioteca confíen en la API de Carné del Grupo 2).
3. Mantener `VPN_BIND_IP=10.77.4.10` y `VPN_TLS_PORT=9443` en `.env` local.
4. Autorizar TCP 9443 entrante en el firewall de Windows únicamente desde `10.77.2.10` (o desde `10.77.2.0/24` si Grupo 2 confirma más orígenes).

El certificado de servidor debe incluir SAN para `10.77.4.10` y `10.77.4.10.nip.io`. Cuando el docente registre `biblioteca-grupo4.campus.dpdns.org`, solicitar a Grupo 2 que reemita el certificado con ese nombre y actualizar `server_name` en `infrastructure/nginx/nginx.vpn.conf`.

## Inicio y verificación

Con los certificados y la IP listos, iniciar el perfil VPN:

```powershell
docker compose --profile vpn up -d nginx-vpn
docker compose ps nginx-vpn
```

Comprobar desde el host y desde Grupo 2:

```powershell
curl.exe --cacert .\certs\grupo2-mkcert-ca.pem https://10.77.4.10.nip.io:9443/api/v1/health
```

Para consultar multas, Grupo 2 debe confiar en `mkcert-rootCA.pem` de su lado y usar su credencial de Biblioteca por HTTPS:

```text
GET https://10.77.4.10.nip.io:9443/api/v1/multas?identificador=EST-002
Authorization: Bearer <G2_SERVICE_TOKEN>
```

No guardar la credencial de servicio en este documento, en `.env.example` ni en GitHub. Compartirla únicamente por canal privado.

## HTTPS interno de Biblioteca en puerto 8081

La hoja de coordinadores asigna `10.77.4.10` a Biblioteca y la URL interna `https://biblioteca.campus.ues:8081`. Para esta ruta de laboratorio se usa un certificado autofirmado distinto del certificado del Grupo 2. Para regenerarlo en una instalación local:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\infrastructure\scripts\generate-campus-selfsigned-cert.ps1
```

- Certificado público: `certs/biblioteca-campus-ues-selfsigned.crt`.
- Clave privada: `certs/biblioteca-campus-ues-selfsigned.key` (ignorada por Git; nunca compartirla).
- SAN del certificado: `biblioteca.campus.ues` y `10.77.4.10`.
- El certificado no es de confianza pública; cada cliente que quiera quitar la advertencia del navegador debe confiar explícitamente en el certificado público. El certificado no resuelve DNS: `biblioteca.campus.ues` debe resolver a `10.77.4.10` desde la VPN. No cubre `biblioteca.campus.dpdns.org`, que requiere un certificado emitido para ese nombre si se usa en 8443.

Iniciar el listener separado, conservando el listener de Grupo 2 en 9443:

```powershell
docker compose --profile vpn up -d nginx-campus
docker compose ps nginx-campus
```

Prueba local por IP (el certificado también incluye el SAN IP):

```powershell
curl.exe --cacert .\certs\biblioteca-campus-ues-selfsigned.crt https://10.77.4.10:8081/api/v1/health
```

Para acceso desde otros grupos, autorizar TCP 8081 entrante desde la VPN (`10.77.0.0/16`) en el firewall de Windows. La resolución del nombre y el ruteo entre hubs deben estar habilitados por la infraestructura del curso.

Si aún no existe una regla de firewall para ese puerto, abrir PowerShell como administrador y ejecutar:

```powershell
New-NetFirewallRule -DisplayName "Biblioteca HTTPS 8081 VPN" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8081 -RemoteAddress 10.77.0.0/16 -Profile Any
```
