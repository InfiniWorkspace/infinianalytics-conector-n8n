# Guía de usuario — Nodo Infini Analytics para n8n

Guía para usuarios de n8n que quieran instalar y usar el nodo comunitario **verificado** **Infini Analytics** para monitorizar sus automatizaciones y agentes en [analytics.infini.es](https://analytics.infini.es).

Esta guía no requiere terminal, npm ni conocimientos técnicos: solo necesitas tu cuenta de n8n y tu cuenta en Infini Analytics.

---

## 1. Qué hace este nodo

`Infini Analytics` añade a n8n un nodo que registra eventos del ciclo de vida de una ejecución (inicio, checkpoints, avisos, errores y fin) contra la plataforma **Infini Analytics**, dándote un histórico/auditoría completo de cada run directamente en tu dashboard.

Tiene una sola operación: **Register Event**.

## 2. Requisitos

- Una cuenta de n8n (Cloud o self-hosted) con permiso para añadir nodos a un workflow.
- Una cuenta activa en **[analytics.infini.es](https://analytics.infini.es)**, con al menos una automatización dada de alta (para tener su **Automation ID**).

## 3. Instalación

**Infini Analytics** es un nodo comunitario verificado por n8n: no necesitas instalarlo manualmente ni tocar ningún terminal.

1. Abre (o crea) el workflow donde quieras monitorizar tu automatización.
2. Pulsa **+ Add node** (el botón para añadir un nodo).
3. Escribe **"Infini Analytics"** en el buscador.
4. Selecciona el resultado **Infini Analytics** (verás su insignia **Verified**). Se abre el panel **Node details**.
5. La primera vez, este panel muestra un aviso *"Install this node to start using it"* y un botón **Install node**: púlsalo para instalarlo en tu instancia.
6. Una vez instalado, el nodo se añade a tu flujo y ya puedes configurarlo. En usos posteriores no volverá a pedirte instalación: aparecerá directamente al buscarlo.

> Si no aparece en el buscador: en instancias self-hosted, un administrador debe tener habilitados los *community nodes* (variable `N8N_COMMUNITY_PACKAGES_ENABLED` distinta de `false`). Esto no aplica a n8n Cloud. Más info: https://docs.n8n.io/integrations/community-nodes/installation/

## 4. Configurar las credenciales

El nodo necesita una credencial de tipo **Infini Analytics API**, con un único dato: tu **Bearer Token**.

1. Entra en [analytics.infini.es](https://analytics.infini.es) con tu cuenta y localiza tu token de API (Bearer Token) en la sección de tu cuenta/organización.
2. En n8n, ve a **Credentials → New Credential**.
3. Busca **Infini Analytics API**.
4. Pega el token en el campo **Bearer Token** y guarda. Deja **API URL** como está, salvo que uses otro entorno.

Al guardar, n8n valida automáticamente el token haciendo una llamada de prueba contra Infini Analytics; si el token no es válido, la credencial no se guardará como "verificada".

> Los otros dos identificadores que necesita el nodo — **Automation ID** y **Execution ID** — no se configuran en la credencial: se indican en cada nodo, porque identifican la automatización y la ejecución concretas, no tu cuenta. El **Automation ID** lo copias directamente desde tu cuenta de Infini Analytics Web (sección de la automatización correspondiente).

## 5. Crear el `execution_id` (una sola vez por ejecución)

El **Execution ID** identifica una ejecución concreta de principio a fin. **Todos** los nodos Infini Analytics que coloques en el mismo workflow (Start, Event, Warning, Error, End) deben enviar **el mismo** `execution_id`, para que Infini Analytics pueda agrupar esos eventos como parte de una única ejecución. Si cada nodo genera el suyo, en el dashboard verás ejecuciones sueltas e inconexas en lugar de una traza completa.

Por eso:

- **Créalo una única vez por workflow**, con un nodo **Edit Fields (Set)** colocado **justo antes** del primer nodo Infini Analytics — el que registra el evento `Start` y abre tu flujo de monitorización.
- **No lo regeneres** en ningún otro punto: el resto de nodos Infini Analytics deben *leer* el valor de ese mismo nodo `Set`, nunca crear uno nuevo.

### 5.1 Configurar el nodo `execution_id`

1. Añade un nodo **Edit Fields (Set)** justo antes de tu primer nodo Infini Analytics, y renómbralo a `execution_id` (así lo identificas fácilmente después).
2. Déjalo en modo **Manual Mapping** y añade un campo en **Fields to Set**:
   - **Name**: `execution_id`
   - **Type**: String
   - **Value**: una expresión que genere un valor único por ejecución. Dos opciones:
     - **Timestamp** (la más simple, no necesita nodos extra): `{{ new Date().toISOString() }}` → genera algo como `2026-07-10T07:16:12.897Z`.
     - **UUID** (unicidad garantizada incluso si dos ejecuciones arrancan en el mismo milisegundo): usa un nodo **Crypto** (acción "Generate" → tipo "UUID") en vez del Set, o cualquier expresión de tu instancia que genere un UUID.

```
[Trigger] → [execution_id (Set)] → [Infini Analytics: Start] → ...tu workflow...
```

### 5.2 Leer el `execution_id` desde cada nodo Infini Analytics

En el campo **Execution ID** de cada nodo Infini Analytics, usa siempre una expresión (`fx`) que apunte al nodo `execution_id` — **nunca lo escribas a mano** ni lo dupliques:

- Si el nodo Infini Analytics está **conectado justo después** del nodo `execution_id` (típicamente el primer `Start`):
  `{{ $json.execution_id }}`
- Para **cualquier otro** nodo Infini Analytics más adelante en el flujo (Event, Warning, Error, End), que ya no recibe la salida directa del nodo `execution_id`:
  `{{ $('execution_id').item.json.execution_id }}`

> **Consejo:** usa siempre la segunda forma (`{{ $('execution_id').item.json.execution_id }}`) en todos tus nodos Infini Analytics, incluido el primero. Así no dependes de si el nodo está "justo después" o no, y evitas roturas si más adelante reordenas el flujo. Si renombras el nodo `Set`, recuerda actualizar el nombre entre comillas.

## 6. Campos del nodo — Register Event

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| **Event Type** | Lista | Sí | `Start` · `Event` · `Warning` · `Error` · `End` |
| **Automation ID** | Texto | Sí | Se copia de tu automatización en Infini Analytics Web, p. ej. `3f0c1b52-6f0e-4a53-9a57-0c6f3f1a2b4d` |
| **Execution ID** | Texto (expresión) | Sí | Referencia al nodo `execution_id` creado una vez al inicio del flujo — ver [sección 5](#5-crear-el-execution_id-una-sola-vez-por-ejecución): `{{ $('execution_id').item.json.execution_id }}` |
| **Description** | Texto (admite expresiones) | Sí | Texto libre, p. ej. `Processed {{ $json.count }} records` |
| **Error ID** *(solo si Event Type = Error)* | Texto | Sí | Código corto del error, p. ej. `e0001` |
| **Error Description** *(solo si Event Type = Error)* | Texto | Sí | Detalle del error, p. ej. `TypeError: Cannot read property of undefined` |

**Error ID** y **Error Description** solo se usan (y solo aparecen en el nodo) cuando **Event Type = Error**; para el resto de tipos de evento no existen ni hace falta rellenarlos.

## 7. Tipos de evento y dónde colocarlos

| Event Type | Cuándo usarlo |
|---|---|
| **Start** | Al principio de la ejecución, justo después de crear el `execution_id` |
| **Event** | En puntos clave (checkpoints) durante la ejecución |
| **Warning** | Cuando se detecta un problema no crítico |
| **Error** | Cuando ocurre un error; **marca la ejecución como fallida** en Infini Analytics |
| **End** | Al completarse la ejecución |

### Consejos según el tipo de automatización

**Agentes IA (AI Agent, nodos de LangChain, etc.)**
- **Start**: justo antes de invocar al agente.
- **Event**: tras cada decisión o *tool call* relevante, si quieres auditar el razonamiento paso a paso (p. ej. "el agente decidió usar la herramienta X").
- **Warning**: cuando el agente supera el número de iteraciones esperado, una herramienta devuelve datos vacíos/inesperados, o se acerca a límites de tokens/tiempo.
- **Error**: cuando el agente lanza una excepción, agota reintentos o no logra resolver la tarea.
- **End**: al recibir la respuesta final del agente.

**RPA (automatización de UI, scraping, bots de escritorio, etc.)**
- **Start**: al iniciar la sesión/bot, antes de abrir la aplicación o el navegador.
- **Event**: en cada paso crítico de la interacción (login realizado, formulario enviado, captura tomada), sobre todo donde suelen fallar los selectores.
- **Warning**: cuando un elemento tarda más de lo esperado en aparecer o se recurre a un selector de respaldo.
- **Error**: cuando no se encuentra un elemento, la web/app cambia de estructura o el bot no completa el flujo.
- **End**: al cerrar la sesión/bot correctamente.

**Automatismos generales (ETL, integraciones, sincronizaciones)**
- **Start / End**: al principio y al final del workflow completo.
- **Event**: tras cada lote/batch procesado o tras cada llamada relevante a un sistema externo (API, base de datos).
- **Warning**: cuando se salta un registro por datos incompletos o una API externa responde con datos parciales.
- **Error**: cuando falla una llamada crítica (API caída, credenciales inválidas, timeout).

## 8. Patrones de uso recomendados

**Monitorización básica** — envolver el workflow con Start y End:

```
[Trigger] → [execution_id] → [Infini: Start] → [...tu workflow...] → [Infini: End]
```

**Con checkpoints intermedios y manejo de errores:**

```
[Trigger] → [execution_id] → [Infini: Start] → [Paso A] → [Infini: Event] → [Paso B] → [Infini: End]
                                                                  ↓ en caso de error
                                                           [Infini: Error]
```

Consejos:

- Si un evento no se puede registrar, tu workflow sigue, aunque **On Error** esté en su valor de fábrica, **Stop Workflow**. El nodo espera 10 segundos como máximo. Si prefieres que se pare, activa **Stop Workflow if Not Registered**. Los nodos añadidos con la versión 0.2.2 o anterior sí paran el workflow, también después de actualizar: en su pestaña **Settings**, pon **On Error** en **Continue**.
- Usa **Error Trigger** o la rama de error de tus nodos críticos para enrutar hacia un nodo `Infini Analytics: Error`, pasando el mensaje real del error (por ejemplo `{{ $json.error.message }}`) como **Error Description**. Si el flujo tiene un **Error workflow** en sus ajustes, n8n ignora su propio Error Trigger: registra el error en ese otro flujo.
- Recuerda que el nodo `execution_id` se crea **una sola vez** por workflow: todas las ramas (incluida la de error) deben leer su valor con `{{ $('execution_id').item.json.execution_id }}`, no generar uno nuevo.

## 9. Ejemplo de workflow (JSON exportable de n8n)

Ejemplo ilustrativo con disparador manual, creación del `execution_id`, evento `Start`, un paso de negocio y evento `End`. Puedes pegarlo en n8n con Ctrl+V, o con **Import JSON** en el menú del flujo (recuerda seleccionar tu propia credencial tras importar, ya que el `id` de credencial no se transfiere entre instancias):

```json
{
  "name": "Ejemplo - Monitorización con Infini Analytics",
  "nodes": [
    {
      "parameters": {},
      "id": "1f2a3b4c-0000-4000-8000-000000000001",
      "name": "Manual Trigger",
      "type": "n8n-nodes-base.manualTrigger",
      "typeVersion": 1,
      "position": [240, 300]
    },
    {
      "parameters": {
        "mode": "manual",
        "assignments": {
          "assignments": [
            {
              "id": "a1b2c3d4-0000-4000-8000-000000000000",
              "name": "execution_id",
              "value": "={{ new Date().toISOString() }}",
              "type": "string"
            }
          ]
        },
        "options": {}
      },
      "id": "1f2a3b4c-0000-4000-8000-000000000005",
      "name": "execution_id",
      "type": "n8n-nodes-base.set",
      "typeVersion": 3.4,
      "position": [460, 300]
    },
    {
      "parameters": {
        "eventType": "START",
        "automationId": "3f0c1b52-6f0e-4a53-9a57-0c6f3f1a2b4d",
        "executionId": "={{ $('execution_id').item.json.execution_id }}",
        "description": "Automatización iniciada"
      },
      "id": "1f2a3b4c-0000-4000-8000-000000000002",
      "name": "Infini Analytics: Start",
      "type": "n8n-nodes-infini-analytics.infiniAnalytics",
      "typeVersion": 1,
      "position": [680, 300],
      "credentials": {
        "infiniAnalyticsApi": {
          "id": "REPLACE_WITH_YOUR_CREDENTIAL_ID",
          "name": "Infini Analytics API"
        }
      },
      "continueOnFail": true
    },
    {
      "parameters": {},
      "id": "1f2a3b4c-0000-4000-8000-000000000003",
      "name": "Tu lógica de negocio",
      "type": "n8n-nodes-base.noOp",
      "typeVersion": 1,
      "position": [900, 300]
    },
    {
      "parameters": {
        "eventType": "END",
        "automationId": "3f0c1b52-6f0e-4a53-9a57-0c6f3f1a2b4d",
        "executionId": "={{ $('execution_id').item.json.execution_id }}",
        "description": "Automatización finalizada correctamente"
      },
      "id": "1f2a3b4c-0000-4000-8000-000000000004",
      "name": "Infini Analytics: End",
      "type": "n8n-nodes-infini-analytics.infiniAnalytics",
      "typeVersion": 1,
      "position": [1120, 300],
      "credentials": {
        "infiniAnalyticsApi": {
          "id": "REPLACE_WITH_YOUR_CREDENTIAL_ID",
          "name": "Infini Analytics API"
        }
      },
      "continueOnFail": true
    }
  ],
  "connections": {
    "Manual Trigger": {
      "main": [[{ "node": "execution_id", "type": "main", "index": 0 }]]
    },
    "execution_id": {
      "main": [[{ "node": "Infini Analytics: Start", "type": "main", "index": 0 }]]
    },
    "Infini Analytics: Start": {
      "main": [[{ "node": "Tu lógica de negocio", "type": "main", "index": 0 }]]
    },
    "Tu lógica de negocio": {
      "main": [[{ "node": "Infini Analytics: End", "type": "main", "index": 0 }]]
    }
  }
}
```

## 10. Qué envía el nodo realmente (JSON)

Sección opcional, útil solo si necesitas depurar o comparar con lo que ves en el dashboard de Infini Analytics.

**Endpoint:** `POST https://api.analytics.infini.es/v1/register/`

**Cabeceras:**
```
Content-Type: application/json
token: <tu Bearer Token>
```

> Nota: pese a llamarse "Bearer Token" en la UI de n8n, la API lo recibe en una cabecera personalizada `token`, no en `Authorization: Bearer`.

**Body — eventos Start / Event / Warning / End:**

```json
{
  "automation_id": "3f0c1b52-6f0e-4a53-9a57-0c6f3f1a2b4d",
  "execution_id": "2026-07-10T07:16:12.897Z",
  "event": "START",
  "description": "Automatización iniciada"
}
```

**Body — evento Error** (incluye dos campos adicionales):

```json
{
  "automation_id": "3f0c1b52-6f0e-4a53-9a57-0c6f3f1a2b4d",
  "execution_id": "2026-07-10T07:16:12.897Z",
  "event": "ERROR",
  "description": "Fallo al procesar el pedido",
  "error_id": "e0001",
  "error_description": "TypeError: Cannot read property 'total' of undefined"
}
```

**Salida del nodo:** el JSON que devuelve la API de Infini Analytics se pasa tal cual al siguiente nodo del workflow. Si el evento no se puede registrar, la salida es `{ "error": "<mensaje>" }`, con un aviso en el nodo, y el workflow sigue.

## 11. Solución de problemas comunes

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| La credencial no se guarda / test falla | Bearer Token inválido, revocado o caducado | Genera/copia un token nuevo desde tu cuenta en analytics.infini.es |
| El evento no aparece en el dashboard | `Automation ID` o `Execution ID` incorrectos, token caducado o error de red | Revisa la salida del nodo (campo `error` si existe) y verifica los IDs contra tu cuenta de Infini Analytics |
| El `execution_id` no coincide entre eventos de la misma ejecución | Cada nodo Infini Analytics genera su propio valor en vez de leer el nodo `execution_id` compartido | Crea el nodo `execution_id` una única vez, justo antes del primer `Start`, y en el resto de nodos Infini usa `{{ $('execution_id').item.json.execution_id }}` |
| El nodo no aparece al buscarlo | La instancia no ha recargado la lista de community nodes, o están deshabilitados | Reinicia n8n; en self-hosted, comprueba que `N8N_COMMUNITY_PACKAGES_ENABLED` no esté a `false` |
| Un fallo de Infini Analytics interrumpe mi workflow de negocio | El nodo se añadió con la versión 0.2.2 o anterior, o tiene activado **Stop Workflow if Not Registered** | En la pestaña **Settings**, pon **On Error** en **Continue**, o desactiva la opción |

## 12. Recursos y enlaces

- Plataforma Infini Analytics: https://analytics.infini.es
- Web de Infini: https://infini.es
- Documentación de community nodes de n8n: https://docs.n8n.io/integrations/community-nodes/
- Guía de instalación de community nodes: https://docs.n8n.io/integrations/community-nodes/installation/
- Paquete en npm: `n8n-nodes-infini-analytics`
- Soporte: analytics@infini.es
