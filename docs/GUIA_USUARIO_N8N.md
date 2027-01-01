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

La instalación la hace un propietario o administrador de la instancia, una sola vez para todos.

**Qué versión tienes.** El panel de nodos instala la última versión que n8n ha verificado, que es la 0.2.2 hasta que verifique la 0.3.0. En una instancia self-hosted también se puede instalar la 0.3.0 desde npm, en **Settings > Community nodes**, con el nombre `n8n-nodes-infini-analytics`. Cambian estas cosas:

| | 0.2.2 | 0.3.0 |
|---|---|---|
| Al guardar la credencial | Dice que la prueba falla aunque el token sea correcto | Comprueba el token |
| Campo **API URL** en la credencial | No existe | Se deja como está |
| Si un evento no se puede registrar | El workflow se para, salvo que **On Error** esté en **Continue** | El workflow sigue |
| Opción **Stop Workflow if Not Registered** | No existe | Desactivada |

> Si no aparece en el buscador: en instancias self-hosted, un administrador debe tener habilitados los *community nodes* (variable `N8N_COMMUNITY_PACKAGES_ENABLED` distinta de `false`). Esto no aplica a n8n Cloud. Más info: https://docs.n8n.io/integrations/community-nodes/installation/

## 4. Configurar las credenciales

El nodo necesita una credencial de tipo **Infini Analytics API** con tu token de registro. En la 0.3.0 tiene además la dirección de la API, que ya viene puesta.

1. Entra en [analytics.infini.es](https://analytics.infini.es) y abre la página **Organización**, pestaña **Tokens de registro**. Copia uno, o crea uno para n8n: puede tener fecha de caducidad y limitarse a algunas automatizaciones.
2. En n8n, crea una credencial nueva y busca **Infini Analytics API**.
3. Pega el token en el campo **Bearer Token** y guarda. Si aparece **API URL**, déjala como está, salvo que uses otro entorno.

Con la 0.3.0, n8n comprueba el token al guardar, sin registrar ningún evento. Con la 0.2.2, la prueba falla siempre, también con un token correcto: guarda la credencial igualmente y comprueba que llegan los eventos.

> Los otros dos identificadores que necesita el nodo, **Automation ID** y **Execution ID**, no se configuran en la credencial: se indican en cada nodo, porque identifican la automatización y la ejecución concretas, no tu cuenta. El **Automation ID** se copia desde la página de la automatización en Infini Analytics.

## 5. El Execution ID

El **Execution ID** identifica una ejecución concreta de principio a fin. **Todos** los nodos Infini Analytics de un mismo workflow (Start, Event, Warning, Error, End) deben enviar **el mismo** valor, para que Infini Analytics agrupe esos eventos en una única ejecución. Si cada nodo genera el suyo, en el panel verás ejecuciones sueltas en lugar de una traza completa.

n8n ya da un identificador a cada ejecución. Escribe esta expresión en el campo **Execution ID** de todos los nodos, sin ningún nodo adicional:

```
{{ $execution.id }}
```

Es el mismo número que aparece en la lista de ejecuciones de n8n, así que es fácil pasar de un sitio al otro.

Solo hay un caso distinto: detrás de un **Error Trigger** se usa `{{ $json.execution.id }}`, que es la ejecución que ha fallado. Ahí, `{{ $execution.id }}` sería la del propio Error Trigger. Está explicado en la [sección 8](#8-patrones-de-uso-recomendados).

> Si tus workflows ya crean su identificador con un nodo **Edit Fields (Set)** y lo leen con `{{ $('execution_id').first().json.execution_id }}`, siguen funcionando. No hace falta cambiarlos.

## 6. Campos del nodo — Register Event

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| **Event Type** | Lista | Sí | `Start` · `Event` · `Warning` · `Error` · `End` |
| **Automation ID** | Texto | Sí | Se copia de tu automatización en Infini Analytics Web, p. ej. `3f0c1b52-6f0e-4a53-9a57-0c6f3f1a2b4d` |
| **Execution ID** | Texto (expresión) | Sí | El mismo valor en todos los nodos: `{{ $execution.id }}`. Ver la [sección 5](#5-el-execution-id) |
| **Description** | Texto (admite expresiones) | Sí | Texto libre, p. ej. `Processed {{ $json.count }} records` |
| **Error ID** *(solo si Event Type = Error)* | Texto | Sí | Código corto del error, p. ej. `e0001` |
| **Error Description** *(solo si Event Type = Error)* | Texto | Sí | Detalle del error, p. ej. `TypeError: Cannot read property of undefined` |

**Description** admite hasta 2000 caracteres, **Error ID** hasta 255 y **Error Description** hasta 5000. Si un texto puede ser más largo, recórtalo en la expresión, por ejemplo con `.slice(0, 2000)`: la API rechaza el evento.

**Error ID** y **Error Description** solo se usan (y solo aparecen en el nodo) cuando **Event Type = Error**; para el resto de tipos de evento no existen ni hace falta rellenarlos.

## 7. Tipos de evento y dónde colocarlos

| Event Type | Cuándo usarlo |
|---|---|
| **Start** | Al principio de la ejecución, justo después del disparador |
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

**Monitorización básica.** Envuelve el workflow con Start y End:

1. El disparador de tu workflow.
2. Infini Analytics, tipo **Start**.
3. Los nodos de tu workflow, con un **Event** en los puntos que quieras ver.
4. Infini Analytics, tipo **End**.

**Registrar cualquier fallo.** En el mismo workflow, sin conectarlo con lo anterior, añade un **Error Trigger** seguido de un nodo Infini Analytics de tipo **Error** con estos valores:

| Campo | Valor |
|---|---|
| **Automation ID** | El mismo que en los demás nodos |
| **Execution ID** | `{{ $json.execution.id }}` |
| **Error ID** | `{{ $json.execution.lastNodeExecuted }}`, el nodo que ha fallado |
| **Error Description** | `{{ $json.execution.error.message }}` |

Dos límites de n8n: el Error Trigger no se ejecuta cuando lanzas el workflow a mano desde el editor, y n8n lo ignora si el workflow tiene un **Error workflow** en sus ajustes. En ese caso, pon el nodo de tipo **Error** en ese otro workflow, con los mismos valores.

**Seguir después de un fallo.** Si quieres que el workflow continúe cuando falla un nodo, pon su **On Error** en **Continue (using error output)** y conecta esa salida a un nodo Infini Analytics de tipo **Error**, con `{{ $execution.id }}` como **Execution ID**. Si después se registra el **End**, la ejecución queda como finalizada con error.

Consejos:

- **Que un evento sin registrar no pare tu workflow.** Con los nodos añadidos desde la 0.3.0 ya es así, aunque **On Error** esté en su valor de fábrica, **Stop Workflow**. Si prefieres que se pare, activa **Stop Workflow if Not Registered**. Los nodos añadidos con la versión 0.2.2 o anterior sí paran el workflow, también después de actualizar: en su pestaña **Settings**, pon **On Error** en **Continue**.
- **Cuánto espera.** Desde la 0.3.0, cada petición espera 10 segundos como máximo. Si el nodo recibe varios elementos y la API no contesta al primero, no lo intenta con el resto.
- **Un evento por elemento.** El nodo registra un evento por cada elemento que recibe: con 200 facturas, 200 eventos. Activa **Execute Once** en **Settings** cuando solo quieras uno, como en Start y End.

En la carpeta [templates](../templates/README.md) hay tres workflows completos para importar.

## 9. Ejemplo de workflow (JSON exportable de n8n)

Ejemplo ilustrativo con disparador manual, evento `Start`, un paso de negocio y evento `End`. Sirve para las dos versiones del nodo. Puedes pegarlo en n8n con Ctrl+V, o con **Import JSON** en el menú del flujo (recuerda seleccionar tu propia credencial tras importar, ya que el `id` de credencial no se transfiere entre instancias):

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
        "eventType": "START",
        "automationId": "3f0c1b52-6f0e-4a53-9a57-0c6f3f1a2b4d",
        "executionId": "={{ $execution.id }}",
        "description": "Automatización iniciada"
      },
      "id": "1f2a3b4c-0000-4000-8000-000000000002",
      "name": "Infini Analytics: Start",
      "type": "n8n-nodes-infini-analytics.infiniAnalytics",
      "typeVersion": 1,
      "position": [460, 300],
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
      "position": [680, 300]
    },
    {
      "parameters": {
        "eventType": "END",
        "automationId": "3f0c1b52-6f0e-4a53-9a57-0c6f3f1a2b4d",
        "executionId": "={{ $execution.id }}",
        "description": "Automatización finalizada correctamente"
      },
      "id": "1f2a3b4c-0000-4000-8000-000000000004",
      "name": "Infini Analytics: End",
      "type": "n8n-nodes-infini-analytics.infiniAnalytics",
      "typeVersion": 1,
      "position": [900, 300],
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

**Endpoint:** `POST https://api.analytics.infini.es/v1/register/`, o la dirección que tenga **API URL** en la credencial.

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
  "execution_id": "1024",
  "event": "START",
  "description": "Automatización iniciada"
}
```

**Body — evento Error** (incluye dos campos adicionales):

```json
{
  "automation_id": "3f0c1b52-6f0e-4a53-9a57-0c6f3f1a2b4d",
  "execution_id": "1024",
  "event": "ERROR",
  "description": "Fallo al procesar el pedido",
  "error_id": "e0001",
  "error_description": "TypeError: Cannot read property 'total' of undefined"
}
```

**Salida del nodo:** el JSON que devuelve la API de Infini Analytics se pasa tal cual al siguiente nodo del workflow. Si el evento no se puede registrar y el workflow sigue, la salida es `{ "error": "<mensaje>" }`; desde la 0.3.0, también con un aviso en el nodo. Para usar datos anteriores en los nodos siguientes, tómalos del nodo que los tiene: `{{ $('Nombre del nodo').item.json.campo }}`.

## 11. Solución de problemas comunes

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| La prueba de la credencial falla | Con la 0.2.2 falla siempre. Con la 0.3.0, el token no existe o ha caducado | Con la 0.2.2, guárdala y sigue. Con la 0.3.0, copia o crea un token en **Organización**, pestaña **Tokens de registro** |
| El nodo devuelve un 401 y la credencial es correcta | El token está limitado a otras automatizaciones | Cambia su alcance, o usa otro token |
| La salida del nodo tiene `"registered": false` | La automatización está archivada: el evento no se guarda | Desarchívala, o usa el **Automation ID** de otra |
| El evento no aparece en el dashboard | `Automation ID` o `Execution ID` incorrectos, token caducado o error de red | Revisa la salida del nodo (campo `error` si existe) y verifica los IDs contra tu cuenta de Infini Analytics |
| Los eventos de una misma ejecución aparecen en ejecuciones distintas | Los nodos no envían el mismo **Execution ID** | Usa `{{ $execution.id }}` en todos, y `{{ $json.execution.id }}` detrás de un Error Trigger |
| Un fallo no aparece como error | No hay Error Trigger, el workflow se lanzó a mano o tiene un **Error workflow** en sus ajustes | Revisa la [sección 8](#8-patrones-de-uso-recomendados) |
| El nodo no aparece al buscarlo | La instancia no ha recargado la lista de community nodes, o están deshabilitados | Reinicia n8n; en self-hosted, comprueba que `N8N_COMMUNITY_PACKAGES_ENABLED` no esté a `false` |
| Un fallo de Infini Analytics interrumpe mi workflow de negocio | El nodo se añadió con la versión 0.2.2 o anterior, o tiene activado **Stop Workflow if Not Registered** | En la pestaña **Settings**, pon **On Error** en **Continue**. Si es por la opción, desactívala |

## 12. Recursos y enlaces

- Plataforma Infini Analytics: https://analytics.infini.es
- Web de Infini: https://infini.es
- Documentación de community nodes de n8n: https://docs.n8n.io/integrations/community-nodes/
- Guía de instalación de community nodes: https://docs.n8n.io/integrations/community-nodes/installation/
- Paquete en npm: `n8n-nodes-infini-analytics`
- Soporte: analytics@infini.es
