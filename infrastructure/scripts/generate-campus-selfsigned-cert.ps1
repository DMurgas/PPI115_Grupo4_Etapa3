$ErrorActionPreference = 'Stop'

$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$certDir = Join-Path $root 'certs'
$certPath = Join-Path $certDir 'biblioteca-campus-ues-selfsigned.crt'
$keyPath = Join-Path $certDir 'biblioteca-campus-ues-selfsigned.key'

if ((Test-Path $certPath) -or (Test-Path $keyPath)) {
    throw 'El certificado o la clave ya existen. No se sobrescribieron.'
}

New-Item -ItemType Directory -Path $certDir -Force | Out-Null

$rsa = [System.Security.Cryptography.RSA]::Create(3072)
$subject = [System.Security.Cryptography.X509Certificates.X500DistinguishedName]::new('CN=biblioteca.campus.ues')
$request = [System.Security.Cryptography.X509Certificates.CertificateRequest]::new(
    $subject,
    $rsa,
    [System.Security.Cryptography.HashAlgorithmName]::SHA256,
    [System.Security.Cryptography.RSASignaturePadding]::Pkcs1
)

$san = [System.Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder]::new()
$san.AddDnsName('biblioteca.campus.ues')
$san.AddIpAddress([System.Net.IPAddress]::Parse('10.77.4.10'))
$request.CertificateExtensions.Add($san.Build())
$request.CertificateExtensions.Add(
    [System.Security.Cryptography.X509Certificates.X509BasicConstraintsExtension]::new($false, $false, 0, $true)
)

$keyUsage = [System.Security.Cryptography.X509Certificates.X509KeyUsageFlags]::DigitalSignature -bor
    [System.Security.Cryptography.X509Certificates.X509KeyUsageFlags]::KeyEncipherment
$request.CertificateExtensions.Add(
    [System.Security.Cryptography.X509Certificates.X509KeyUsageExtension]::new($keyUsage, $true)
)

$eku = [System.Security.Cryptography.OidCollection]::new()
[void]$eku.Add([System.Security.Cryptography.Oid]::new('1.3.6.1.5.5.7.3.1', 'TLS Web Server Authentication'))
$request.CertificateExtensions.Add(
    [System.Security.Cryptography.X509Certificates.X509EnhancedKeyUsageExtension]::new($eku, $false)
)
$request.CertificateExtensions.Add(
    [System.Security.Cryptography.X509Certificates.X509SubjectKeyIdentifierExtension]::new($request.PublicKey, $false)
)

$now = [DateTimeOffset]::UtcNow
$certificate = $request.CreateSelfSigned($now.AddMinutes(-5), $now.AddDays(825))
[System.IO.File]::WriteAllText($certPath, $certificate.ExportCertificatePem(), [System.Text.Encoding]::ASCII)
[System.IO.File]::WriteAllText($keyPath, $rsa.ExportPkcs8PrivateKeyPem(), [System.Text.Encoding]::ASCII)

Write-Output "Certificado público: $certPath"
Write-Output "Clave privada local: $keyPath (no compartir ni subir a Git)"
Write-Output "Emitido para biblioteca.campus.ues y 10.77.4.10; autofirmado; vence $($certificate.NotAfter.ToUniversalTime().ToString('yyyy-MM-dd')) UTC."

$certificate.Dispose()
$rsa.Dispose()
