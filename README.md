# n8n-nodes-infini-analytics

This is an n8n community node. It lets you use [Infini Analytics](https://analytics.infini.es) in your n8n workflows.

Infini Analytics is a monitoring and observability platform for your n8n automations and AI agents. It lets you register lifecycle events (start, checkpoints, warnings, and end) during a workflow execution, giving you a full audit trail of every run directly in your Infini Analytics dashboard.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/reference/license/) workflow automation platform.

[Installation](#installation)  
[Operations](#operations)  
[Credentials](#credentials)  
[Compatibility](#compatibility)  
[Usage](#usage)  
[Development](#development)  
[Resources](#resources)  

## Installation

The node is [verified by n8n](https://n8n.io/integrations/infini-analytics/), so an owner or admin of the instance installs it from the editor, also in n8n Cloud:

1. Open the nodes panel and search for **Infini Analytics**.
2. Open the one with the verified mark and select **Install node**.

The nodes panel installs the last version that n8n has verified: 0.2.2, until it verifies 0.3.0. This page describes 0.3.0, and says what is different in 0.2.2.

If your instance hides the verified nodes, or to have 0.3.0 already in a self-hosted one, install the package `n8n-nodes-infini-analytics` as the [n8n documentation](https://docs.n8n.io/integrations/community-nodes/installation/) explains.

## Operations

The node supports a single **Register Event** operation. It sends an event to Infini Analytics for the given automation run.

Supported event types:

| Event Type | When to use |
|---|---|
| **Start** | At the beginning of an automation run |
| **Event** | At key checkpoints during execution |
| **Warning** | When a non-critical issue is detected |
| **Error** | When an error occurs; registers the execution as failed |
| **End** | At the completion of an automation run |

## Credentials

You need an [Infini Analytics](https://analytics.infini.es) account. Create a credential of the type **Infini Analytics API** in n8n with:

| Field | Description |
|---|---|
| **Bearer Token** | A registration token of your organization, from the **Registration tokens** tab of the **Organization** page |
| **API URL** | The address of the API. Leave it as it is unless you use another environment. Version 0.2.2 does not have it |

When you save it, n8n checks the token. The check registers no event. In 0.2.2 this check always fails, also with a correct token: save the credential and go on.

## Compatibility

Tested against n8n **1.x** and above. Minimum recommended version: `1.0.0`.

## Usage

Put a **Start** event after the trigger and an **End** event as the last step. Add **Event** or **Warning** in between where you want to leave a trace.

| Field | What to write |
|---|---|
| **Automation ID** | The ID of the automation, copied from its page in Infini Analytics |
| **Execution ID** | The same value in all the nodes of a run. `{{ $execution.id }}` works without any other node |
| **Description** | The text you will read in the execution. It accepts expressions |
| **Error ID** and **Error Description** | Only with the type **Error**: a short code and the detail |

Four things to know:

- **If an event cannot be registered, your workflow goes on**, also with **On Error** in its default value, **Stop Workflow**. Each request waits 10 seconds at most, and if the API does not answer for one item, the node does not try the rest. Its output has the reason in `error` and a notice. This is also what happens with an expired token. To stop the workflow instead, turn on **Stop Workflow if Not Registered**.
- **The nodes added with version 0.2.2 or earlier do stop the workflow**, also after updating. Open **Settings** in each one and set **On Error** to **Continue**, or add the node again.
- **The node registers one event per item.** If several items reach it, turn on **Execute Once** in its settings.
- **Its output is the answer of the API**, not the data it received. To use earlier data in the next nodes, refer to the node that has it, for example `{{ $('Fetch customers').item.json.name }}`.

To register failures, add an **Error Trigger** to the same workflow, followed by an Infini Analytics node of the type **Error** with `{{ $json.execution.id }}` as the execution ID. It only runs in production executions, and n8n ignores it if the workflow has an **Error workflow** in its settings: in that case, register the failure in that other workflow.

[templates](templates/README.md) has three workflows ready to import.

## Development

`npm test` builds the node and runs its tests, which open no connection. `npm run lint` checks the rules of n8n for community nodes. To try the node against another environment, change **API URL** in the credential: the default one is production.

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/community-nodes/)
- [Infini Analytics platform](https://analytics.infini.es)
- [Infini website](https://infini.es)

## Maintenance

This node is developed and maintained by the [Infini](https://infini.es) team. It is not open to external contributions. For support or issues, contact [analytics@infini.es](mailto:analytics@infini.es).
