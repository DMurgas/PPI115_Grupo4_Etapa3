#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
if [[ ! -f .env ]]; then
python3 - <<'PYGEN'
from pathlib import Path
import secrets
text=Path('.env.example').read_text()
lines=[]
for line in text.splitlines():
    if line.endswith('=GENERATE_LOCAL_SECRET'):
        key=line.split('=',1)[0]
        value='svc_biblioteca_'+secrets.token_hex(18) if key=='G2_SERVICE_TOKEN' else secrets.token_urlsafe(36)
        line=f'{key}={value}'
    lines.append(line)
Path('.env').write_text('\n'.join(lines)+'\n')
Path('.env').chmod(0o600)
PYGEN
else
  echo "Se conservará el .env existente; no se sobrescriben secretos."
fi
chmod 600 .env
python3 - <<'PYENV'
from pathlib import Path
source=Path('.env').read_text().splitlines()
parsed=[]
for line in source:
    stripped=line.strip()
    if not stripped or stripped.startswith('#') or '=' not in line:
        parsed.append(line); continue
    key=line.split('=',1)[0].strip()
    parsed.append(line)
    # Save the key for filtering below.
def filtered(exclude):
    out=[]
    for line in source:
        stripped=line.strip()
        if not stripped or stripped.startswith('#') or '=' not in line:
            out.append(line); continue
        key=line.split('=',1)[0].strip()
        if key in exclude or any(key.startswith(prefix) for prefix in exclude if prefix.endswith('_')):
            continue
        out.append(line)
    return '\n'.join(out)+'\n'
# Runtime nodes never receive DB root or destructive test-user credentials.
runtime_env = filtered({'MARIADB_ROOT_PASSWORD','DB_SEED_HOST','DB_SEED_PORT','DB_SEED_NAME','DB_SEED_USER','DB_SEED_PASSWORD','TEST_RESET_KEY','TESTING_ENABLED'})
Path('.env.runtime').write_text(runtime_env + 'TESTING_ENABLED=false\n')
# Temporary test runner uses an isolated database and Redis namespace; it never receives the MariaDB root password.
testing_env = filtered({'MARIADB_ROOT_PASSWORD'})
test_overrides = {
    'AUTH_MODE':'stub',
    'DB_HOST':'db-test', 'DB_NAME':'biblioteca_ues_test',
    'DB_SEED_HOST':'db-test', 'DB_SEED_NAME':'biblioteca_ues_test',
    'REDIS_URL':'redis://redis-test:6379', 'REDIS_KEY_PREFIX':'biblioteca_test'
}
test_lines=[]
for line in testing_env.splitlines():
    if '=' in line and not line.lstrip().startswith('#'):
        key=line.split('=',1)[0].strip()
        if key in test_overrides:
            line=f'{key}={test_overrides[key]}'
    test_lines.append(line)
Path('.env.testing').write_text('\n'.join(test_lines)+'\n')
for name in ('.env.runtime','.env.testing'):
    Path(name).chmod(0o600)
PYENV
echo "Configuración local lista: .env, .env.runtime y .env.testing (permisos 0600)."
echo "Los Nodos de Aplicación no reciben las credenciales de la cuenta de pruebas ni la contraseña root."
echo "No compartas ni subas estos archivos al repositorio."
