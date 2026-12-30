# Workflow templates

Three workflows to import in n8n: in the menu of a new workflow (the three dots), select **Import JSON**. In older versions it is **Import from File**. They have no credentials: choose yours in each node after importing. All of them use the verified node `n8n-nodes-infini-analytics`.

| File | Use it when | Needs |
|---|---|---|
| [log-scheduled-workflow-runs.json](log-scheduled-workflow-runs.json) | You want to know how each run of a scheduled workflow went | Infini Analytics |
| [alert-when-workflows-stop-running.json](alert-when-workflows-stop-running.json) | You want to know when a workflow has not run, also if n8n is down | Infini Analytics, Slack and an n8n API key |
| [collect-failures-in-one-error-workflow.json](collect-failures-in-one-error-workflow.json) | You have many workflows and want one history of failures without editing them | Infini Analytics and Slack |

## Log the start, warnings, end and errors of a scheduled workflow

Every morning it downloads a list of customers, leaves out the ones without an email address and registers the run: start, a warning with the number of rows left out, and end. An Error Trigger in the same workflow registers the failures, with the node that failed and its message, in that same execution. Leave **Error workflow** empty in the settings of the workflow, or n8n ignores its Error Trigger. Replace the three sample steps with your own.

## Alert when a workflow has not run, even if n8n is down

An error workflow does not run when the execution never started. This one asks the n8n API every hour for the last successful production run of each workflow in a list and compares it with a limit in hours. Runs by hand and those of an Error Trigger do not count. The late ones go to a Slack channel, once a day while they are still late, and are registered as a warning.

If n8n stops, so does this workflow. That is why it registers its own runs: with an hourly periodicity in Infini Analytics, the notification comes from outside when they stop arriving.

The n8n API is not available in the free trial of n8n Cloud. The watched workflows have to save their successful executions.

## Collect the failures of all your workflows

One error workflow for all of them. It finds the automation of the workflow that failed and registers the error with the node, the message and the link to the execution. If the workflow has no automation, or the event could not be registered, the failure goes to Slack instead.

## Before publishing one in the n8n library

n8n asks for a test of the exact file in a real instance, following its own setup steps, and for an image of the workflow, because it uses a community node. Its rules are in the [submission guidelines](https://docs.n8n.io/contribute/create-templates/submission-guidelines) and the [sticky note guidelines](https://docs.n8n.io/contribute/create-templates/sticky-note-guidelines).
