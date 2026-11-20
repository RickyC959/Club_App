const { execSync } = require('child_process');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const apiDir = path.resolve(rootDir, 'apps/api');
const schemaJson = path.resolve(rootDir, 'packages/api-client/src/openapi.json');
const schemaDts = path.resolve(rootDir, 'packages/api-client/src/schema.d.ts');

console.log('1. Exporting OpenAPI schema from Django Ninja...');
execSync(
  `uv run python -c "
import json, django
django.setup()
from config.api import api
schema = api.get_openapi_schema()
# Strip /api/v1 prefix from paths since client baseUrl includes /api/v1
clean_paths = {}
for path, details in schema.get('paths', {}).items():
    clean_path = path[7:] if path.startswith('/api/v1') else path
    clean_paths[clean_path] = details
schema['paths'] = clean_paths
with open('${schemaJson}', 'w') as f:
    json.dump(schema, f, indent=2)
"`,
  {
    cwd: apiDir,
    stdio: 'inherit',
    env: { ...process.env, DJANGO_SETTINGS_MODULE: 'config.settings' },
  }
);

console.log('2. Generating TypeScript types with openapi-typescript...');
execSync(
  `npx openapi-typescript "${schemaJson}" -o "${schemaDts}"`,
  {
    cwd: rootDir,
    stdio: 'inherit',
  }
);

console.log('Successfully generated packages/api-client/src/schema.d.ts!');
