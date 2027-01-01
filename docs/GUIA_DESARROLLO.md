# Guía de desarrollo — n8n-nodes-infini-analytics

Guía interna para el equipo de Infini que mantiene el conector (nodo comunitario) de n8n para **Infini Analytics**. Cubre desde clonar el repositorio hasta publicar una nueva versión en npm y solicitar la verificación de n8n.

> Repositorio: https://github.com/InfiniWorkspace/infinianalytics-conector-n8n
> Paquete npm: `n8n-nodes-infini-analytics`
> Licencia: MIT · Mantenido por Infini (analytics@infini.es) · **cerrado a contribuciones externas**

---

## 1. Resumen del proyecto

Este repositorio contiene un **community node** de n8n que permite a cualquier workflow registrar eventos de ciclo de vida (inicio, checkpoints, avisos, errores y fin) contra la API de [Infini Analytics](https://analytics.infini.es), la plataforma de monitorización/observabilidad de automatizaciones y agentes de Infini.

El paquete expone:

- **1 nodo**: `Infini Analytics` (`nodes/InfiniAnalytics/`) — operación única *Register Event*.
- **1 credencial**: `Infini Analytics API` (`credentials/InfiniAnalyticsApi.credentials.ts`) — autenticación por Bearer Token.

Está generado sobre el toolkit oficial [`@n8n/node-cli`](https://www.npmjs.com/package/@n8n/node-cli) (versión instalada: `0.35.0`), que provee los comandos `build`, `dev`, `lint` y `release`.

## 2. Requisitos previos

| Herramienta | Versión / notas |
|---|---|
| Node.js | **24**, la que usa el CI. El mínimo es la 22. Con la 26 no se instala, porque `isolated-vm` no compila |
| npm | El que acompaña a la versión de Node instalada |
| Git | Acceso de escritura al repo `InfiniWorkspace/infinianalytics-conector-n8n` |
| Cuenta npm | Con permiso de publicación sobre `n8n-nodes-infini-analytics` (solo necesaria si se usa la Opción B de autenticación, ver §10) |
| n8n local | Opcional pero recomendado, para probar el nodo con `npm run dev` |

## 3. Clonar y preparar el entorno

```bash
git clone https://github.com/InfiniWorkspace/infinianalytics-conector-n8n.git
cd infinianalytics-conector-n8n
npm install
```

## 4. Estructura del proyecto

```
.
├── credentials/
│   ├── InfiniAnalyticsApi.credentials.ts   # Definición de la credencial "Infini Analytics API"
│   ├── logo_infini.svg                     # Icono usado en la credencial
│   └── index.ts
├── nodes/InfiniAnalytics/
│   ├── InfiniAnalytics.node.ts             # Lógica del nodo (execute())
│   ├── InfiniAnalyticsProperties.ts        # Definición de los campos visibles en la UI
│   ├── logo_infini.svg                     # Icono del nodo
│   └── index.ts
├── index.ts                                # Punto de entrada del paquete (re-exporta node + credential)
├── package.json                            # Metadatos npm + mapeo n8n.nodes / n8n.credentials
├── .github/workflows/
│   ├── ci.yml                              # Lint + build en cada PR y push a main
│   ├── publish.yml                         # Publica a npm cuando se empuja un tag x.y.z
│   └── scan.yml                            # Escaneo de seguridad del paquete ya publicado
├── templates/                              # Workflows de ejemplo para importar en n8n
├── test/                                   # Pruebas del nodo, la credencial y las plantillas
├── docs/                                   # Esta guía y la de usuario
├── CHANGELOG.md                            # Generado automáticamente por `auto-changelog` en cada release
└── dist/                                   # Salida compilada (generada por `npm run build`, no se edita a mano)
```

## 5. Editar el conector

### 5.1 Añadir o modificar un campo del nodo

Los campos que ve el usuario en el editor de n8n viven en `nodes/InfiniAnalytics/InfiniAnalyticsProperties.ts`, como un array de `INodeProperties`. Ejemplo real (campo `Automation ID`):

```ts
{
	displayName: 'Automation ID',
	name: 'automationId',
	type: 'string',
	default: '',
	required: true,
	placeholder: 'e.g. 3f0c1b52-6f0e-4a53-9a57-0c6f3f1a2b4d',
	description: 'The ID of the automation, copied from its page in Infini Analytics',
},
```

- `name` es la clave interna que luego se lee con `this.getNodeParameter('automationId', i)` en `InfiniAnalytics.node.ts`.
- `displayOptions.show` permite mostrar un campo solo bajo ciertas condiciones — se usa para los campos exclusivos de errores:

```ts
{
	displayName: 'Error ID',
	name: 'errorId',
	type: 'string',
	default: '',
	required: true,
	displayOptions: {
		show: { eventType: ['ERROR'] },
	},
	placeholder: 'e.g. e0001',
	description: 'A short code identifying the error',
},
```

### 5.2 Añadir un nuevo tipo de evento (ejemplo real: `ERROR`)

Así se añadió el tipo de evento `Error` (commit `b3b01d1`, versión 0.2.0). Sirve de plantilla para añadir cualquier tipo de evento nuevo:

1. **Añadir la opción** en el `options` del campo `eventType` (`InfiniAnalyticsProperties.ts`):
   ```ts
   { name: 'Error', value: 'ERROR', description: 'Register an error during execution' },
   ```
2. **Añadir los campos específicos** del nuevo evento, condicionados con `displayOptions.show.eventType` (ver `errorId` / `errorDescription` arriba).
3. **Incluirlos en el body** que se envía a la API, en `InfiniAnalytics.node.ts`:
   ```ts
   if (eventType === 'ERROR') {
       body.error_id = this.getNodeParameter('errorId', i);
       body.error_description = this.getNodeParameter('errorDescription', i);
   }
   ```
4. **Actualizar el README** (tabla de "Supported event types" y sección de Usage) y el `CHANGELOG.md` se generará solo en el release (ver §8).

### 5.3 La llamada a la API

`InfiniAnalytics.node.ts` construye el body y llama al endpoint de registro usando el helper de autenticación de n8n (que añade automáticamente la cabecera definida en la credencial):

```ts
const body: { [key: string]: unknown } = {
	automation_id: this.getNodeParameter('automationId', i),
	execution_id: this.getNodeParameter('executionId', i),
	event: eventType,               // START | EVENT | WARNING | ERROR | END
	description: this.getNodeParameter('description', i),
};

const { baseUrl } = await this.getCredentials('infiniAnalyticsApi', i);
// Las credenciales guardadas antes de que existiera el campo no tienen dirección.
const apiUrl = (((baseUrl as string) ?? '').trim() || DEFAULT_BASE_URL).replace(/\/+$/, '');

const response = await this.helpers.httpRequestWithAuthentication.call(
	this,
	'infiniAnalyticsApi',
	{
		method: 'POST',
		url: `${apiUrl}/v1/register/`,
		headers: { 'Content-Type': 'application/json' },
		body,
		json: true,
		...(keepsGoing && { timeout: TIMEOUT_MS }),
	},
);
```

Qué pasa si falla depende de la versión del nodo (`typeVersion`), que n8n guarda en cada nodo al añadirlo y no cambia al actualizar el paquete:

- **1.1**, la de los nodos que se añaden desde la 0.3.0: la petición espera 10 segundos como máximo y el workflow sigue, salvo que esté activado `stopOnFailure` (**Stop Workflow if Not Registered**). La salida es `{ error: <mensaje> }`, con un aviso en el nodo. Si la API no contesta a un elemento, no se intenta con los siguientes.
- **1**, la de los nodos anteriores: el nodo lanza un `NodeApiError` y para el workflow, salvo que `continueOnFail()` esté activo (**On Error** en **Continue**). No tiene tiempo máximo propio.

Por eso, un cambio de comportamiento se hace con una `typeVersion` nueva, para no cambiar los workflows que ya existen.

### 5.4 La credencial

`credentials/InfiniAnalyticsApi.credentials.ts` define dos campos: `token` (tipo password, mostrado en la UI como **Bearer Token**) y `baseUrl` (**API URL**, por defecto la API de producción). Tiene **una particularidad importante**: pese a llamarse "Bearer Token", el conector **no** usa la cabecera estándar `Authorization: Bearer <token>`. Usa una cabecera custom `token`:

```ts
authenticate: IAuthenticateGeneric = {
	type: 'generic',
	properties: {
		headers: { token: '={{$credentials?.token}}' },
	},
};
```

Si en el futuro la API de Infini Analytics cambia a `Authorization: Bearer`, este es el único punto que hay que tocar. La credencial también define un `test` que llama a `GET /v1/ping/` para validar el token al guardarlo desde la UI de n8n, sin registrar ningún evento.

### 5.5 Iconos

Ambos, nodo y credencial, usan el mismo `logo_infini.svg` (uno en `nodes/InfiniAnalytics/`, otro en `credentials/`, se mantienen como copias independientes). Si se actualiza el logo, hay que reemplazar los dos ficheros.

## 6. Lint, build y pruebas locales

| Comando | Qué hace |
|---|---|
| `npm run lint` | `n8n-node lint` — valida que el nodo cumple las reglas de community nodes |
| `npm run lint:fix` | Igual, aplicando auto-fix cuando es posible |
| `npm run build` | `n8n-node build` — compila TypeScript → `dist/` |
| `npm run build:watch` | `tsc --watch` — recompila en cada guardado |
| `npm run dev` | `n8n-node dev` — levanta una instancia local de n8n con el nodo enlazado, para probarlo interactivamente en el editor |
| `npm test` | Compila y ejecuta las pruebas de `test/`, que no abren ninguna conexión |

Flujo recomendado antes de abrir un PR:

```bash
npm run lint
npm test
npm run dev   # probar cada Event Type a mano, con una automatización de pruebas
```

La credencial apunta por defecto a producción. Para probar contra otro entorno, cambia **API URL**.

### 6.1 Dos formas de levantar n8n en local

`npm run dev` no es la única manera de probar el nodo — hay dos flujos válidos, con trade-offs distintos:

| | `npm run dev` | `npx n8n start` (con symlink) |
|---|---|---|
| Instancia de n8n | Aislada y desechable, datos en `~/.n8n-node-cli` | Tu instancia real de n8n, con tus workflows y credenciales habituales |
| Recarga de cambios | Automática (watch + hot reload sobre `src/`) | Manual: hay que ejecutar `npm run build` y reiniciar `npx n8n start` |
| Cuándo usarlo | Iterar rápido mientras desarrollas | Validar el nodo integrado en un workflow real antes de un release |

Para usar la segunda vía, el paquete debe estar enlazado con un **symlink** (no una copia) dentro de la carpeta de custom nodes de tu instancia de n8n, apuntando a este repositorio:

```
Enlace:  C:\Users\<usuario>\.n8n\nodes\node_modules\n8n-nodes-infini-analytics
Destino: C:\Proyectos\infinianalytics-conector-n8n
```

Se crea con `npm link` desde la carpeta del proyecto, o manualmente con `mklink /D` (Windows) / `ln -s` (bash). Una vez enlazado:

```bash
npm run build      # recompila TypeScript → dist/, que es lo que n8n carga realmente
npx n8n start       # (re)arranca n8n; recuerda repetir ambos pasos tras cada cambio de código
```

⚠️ Como el enlace apunta a `dist/`, **editar solo el `.ts` no es suficiente** — sin `npm run build` previo, `npx n8n start` seguirá sirviendo la versión compilada anterior.

## 7. Flujo de trabajo en el repositorio

- `main` es la rama principal. El workflow **CI** (`ci.yml`) corre en cada `pull_request` y en cada `push` a `main`: instala dependencias, ejecuta `npm run lint` y `npm run build`. No ejecuta las pruebas: pasa `npm test` en local. Un PR no debería mergearse si este check falla.
- El repo usa **Dependabot** (`.github/dependabot.yml`): PRs semanales agrupados para dependencias npm (`minor-and-patch`) y mensuales para las GitHub Actions usadas en los workflows.
- El proyecto **no acepta contribuciones externas** (así lo indica el README) — el flujo de PR es solo para el equipo interno de Infini.

## 8. Versionado y release

El release **no se hace a mano**: se usa el comando interactivo `release-it` envuelto por el CLI de n8n.

```bash
npm run release
```

Esto ejecuta `n8n-node release`, que:

1. Corre lint y build.
2. Pregunta de forma interactiva el tipo de bump de versión (patch / minor / major / prerelease / custom).
3. Regenera `CHANGELOG.md` con `auto-changelog` a partir de los mensajes de commit.
4. Crea un commit `Release x.y.z`.
5. Crea un **tag** con el número de versión exacto, **sin prefijo `v`** (convención de este repo: `0.1.0`, `0.2.0`, no `v0.2.0`; el último tag es `0.3.0`).
6. Hace `git push` del commit y del tag a `origin`.

**Este comando empuja directamente a `main` y crea un tag que dispara la publicación pública en npm** (ver §9). Solo debe ejecutarse cuando el contenido de `main` esté listo para publicarse.

Si se quisiera cambiar la convención a tags con prefijo `v` (`v0.2.0`), hay que ajustar el filtro `tags:` en `.github/workflows/publish.yml` (está documentado en un comentario dentro del propio fichero).

## 9. Pipeline de GitHub Actions

### 9.1 `ci.yml` — Integración continua
Se dispara en `pull_request` y en `push` a `main`. Pasos: `actions/checkout`, `actions/setup-node` (Node 24, cache npm), `npm ci`, `npm run lint` y `npm run build`. Usa `concurrency` para cancelar automáticamente ejecuciones anteriores de la misma rama/PR.

### 9.2 `publish.yml` — Publicación en npm
Se dispara con `push` de cualquier tag que matchee `*.*.*` (p. ej. `0.2.0`). Pasos:

1. Checkout, Node 24 con el registro de npm y `npm ci`.
2. Actualiza npm a la última versión.
3. Ejecuta `npm run release`, que en CI dispara `prepublishOnly` → `n8n-node prerelease` y publica con `--provenance`.

Permisos del job (mínimos necesarios):
- `id-token: write` — para que GitHub emita el token OIDC que firma la **procedencia (provenance)** del paquete.
- `contents: read` — sin permiso de escritura, principio de mínimo privilegio.

**Requisito de versión**: `@n8n/node-cli` ≥ `0.23.0` (actualmente instalada: `0.35.0`). Versiones anteriores no soportan el flag de provenance y el publish fallaría.

**Contexto normativo**: a partir del **1 de mayo de 2026**, n8n exige que todos los community nodes se publiquen vía GitHub Actions con provenance de npm firmada. Este workflow ya cumple ese requisito — es importante no revertirlo a una publicación manual (`npm publish` local) porque dejaría de cumplir el requisito de n8n.

### 9.3 `scan.yml` — Escaneo de seguridad del paquete publicado
Se dispara en `push` a `main`/`master` y manualmente (`workflow_dispatch`). Ejecuta:

```bash
npx @n8n/scan-community-package n8n-nodes-infini-analytics
```

Este escaneo corre contra el **paquete ya publicado en npm** (no contra el código local), y es el mismo tipo de comprobación que n8n usa para decidir si un community node es seguro de listar/instalar. Conviene revisarlo tras cada release.

## 10. Configuración inicial de publicación en npm (setup único)

Ya documentado en detalle como comentario dentro de `.github/workflows/publish.yml`. Resumen:

**Opción A — OIDC Trusted Publisher (recomendada, sin secretos de larga duración)**
1. En npmjs.com, entrar a la configuración del paquete `n8n-nodes-infini-analytics`.
2. **Publish access → Trusted Publishers → Add a publisher.**
3. Seleccionar **GitHub Actions** y rellenar:
   - Repository owner: `InfiniWorkspace`
   - Repository name: `infinianalytics-conector-n8n`
   - Workflow name: `publish.yml`
   - Environment: (vacío, no se usa GitHub Environments en este repo)
4. No hace falta guardar ningún `NPM_TOKEN` — GitHub emite un token OIDC de un solo uso en cada ejecución.

**Opción B: token de automatización npm (fallback)**

Hoy el workflow no usa `NPM_TOKEN`, así que guardar el secreto no basta: habría que pasarlo también al paso `Release`, en la variable `NODE_AUTH_TOKEN`.

1. En npmjs.com: **Access Tokens → Generate New Token → Granular Access Token**, con permiso de escritura (publish) limitado a este paquete.
2. En GitHub: **Settings → Secrets and variables → Actions → New repository secret**, nombre `NPM_TOKEN`, valor el token generado.

Ambas opciones son compatibles con `--provenance`; la firma de procedencia siempre la aporta la infraestructura OIDC de GitHub, independientemente de cómo se autentique el `npm publish`.

## 11. Solicitar la verificación/aprobación de n8n

> ⚠️ El proceso de verificación de community nodes es responsabilidad de n8n y puede cambiar. Antes de iniciar la solicitud, confirmar los pasos vigentes en la documentación oficial: **https://docs.n8n.io/connect/create-nodes/deploy-your-node/submit-community-nodes** (y la sección general de community nodes en **https://docs.n8n.io/integrations/creating-nodes/**).

Requisitos que este repositorio ya cumple (o debe seguir cumpliendo antes de solicitar la verificación):

- [x] Generado con el CLI oficial `@n8n/node-cli` (n8n exige que los nodos sometidos a verificación partan de este scaffolding).
- [x] Nombre del paquete con prefijo `n8n-nodes-` → `n8n-nodes-infini-analytics`.
- [x] `keywords` en `package.json` incluye `n8n-community-node-package`.
- [x] `package.json` declara `n8n.nodes` y `n8n.credentials` apuntando a `dist/`.
- [x] README siguiendo la plantilla estándar de community nodes (Installation, Operations, Credentials, Compatibility, Usage, Resources).
- [x] Publicación automatizada vía GitHub Actions con provenance (`publish.yml`) — obligatorio desde el 1 de mayo de 2026; n8n no acepta para verificación nodos publicados en local.
- [x] Escaneo de seguridad pasando (`scan.yml` / `@n8n/scan-community-package`).
- [x] Sin dependencias de runtime: los nodos verificados no pueden declarar `dependencies` (revisar antes de solicitar si se añade alguna en el futuro).
- [ ] Revisar las [verification guidelines](https://docs.n8n.io/integrations/creating-nodes/build/reference/verification-guidelines/) y las UX guidelines de n8n antes de enviar.

**Dónde se envía la solicitud — el Creator Portal:** una vez cumplidos los puntos anteriores, la solicitud de verificación se hace entrando en **[creators.n8n.io/nodes](https://creators.n8n.io/nodes)** con una cuenta de creador (hay que registrarse la primera vez, "Sign up to become a creator"). Es un portal separado de `docs.n8n.io` y de npm/GitHub — la documentación oficial no detalla ahí mismo los pasos exactos de vinculación de cuenta ni si piden un vídeo demo del nodo funcionando; eso se confirma al entrar. No es necesario para el desarrollo o mantenimiento normal del conector, solo para pedir el badge **verified**.

Pasos generales para solicitar el listado/verificación (a confirmar en la doc oficial antes de ejecutar):

1. Publicar una versión estable en npm (ya se hace automáticamente con cada tag).
2. Verificar que `npx @n8n/scan-community-package n8n-nodes-infini-analytics` no reporta issues bloqueantes.
3. Iniciar sesión en **[creators.n8n.io/nodes](https://creators.n8n.io/nodes)** y enviar la solicitud de verificación, aportando el nombre del paquete npm y el repositorio de GitHub.
4. n8n realiza una revisión (automatizada +, en algunos casos, manual) antes de conceder el badge **verified** y listar el nodo como instalable directamente desde **Settings → Community Nodes** sin necesidad de flags adicionales por parte del usuario final.

## 12. Contacto

Dudas de mantenimiento o soporte: **analytics@infini.es**. Recordatorio: este repositorio es público pero **cerrado a contribuciones externas** — cualquier cambio pasa por el equipo interno de Infini.
