
# Project Overview

Encore is a free, open source desktop app that lets you hand off tasks to AI teammates. You describe a task in plain words, pick a teammate, and it works on the task for you. Each teammate can run on whatever model you choose, using your own API key.

We’re building Encore because most AI agent apps are paid and locked to one provider. Students and freelancers end up paying for a tool they can’t customize, and they can’t switch models when a cheaper or better one comes out. Encore gives them control over which model they use, what accounts the AI can access, and where their data lives.

The main things a user can do in Encore:

* Create AI teammates with a name, a role, and a chosen model
* Assign tasks to a teammate and see each task’s status and output
* Connect outside accounts like Google so a teammate can work with their email and other services
* Let tasks keep running in the background without watching them

## Architecture Overview

Encore is a client-server app. The Electron desktop app talks to a backend API, and the backend’s agent calls model providers and MCP servers on the user’s behalf.

![Component Diagram](/docs/diagrams/Component%20Diagram.png)

### Components Table

| Component | Responsibility |
| ----- | ----- |
| Frontend UI | Task prompt box, teammate and model settings screens, and the task list and detail view with the step log |
| Electron main process | Runs the Google sign-in (OAuth loopback flow) and hands the tokens to the backend |
| Backend API | REST routes for users, teammates, tasks, and connected accounts |
| Encryption helper | Encrypts API keys and Google refresh tokens before they’re saved, and decrypts them only when needed |
| Agent | Runs a task: sends the prompt and tool list to the model, calls tools when the model asks, and logs every step |
| MCP client | Loads tools from any configured MCP server and calls them for the agent |
| Database | Stores users, teammates, model settings, tasks, task runs, and connected accounts |
| Model providers | Outside APIs (Claude, OpenAI, free models through OpenCode) reached through one shared sendPrompt |
| MCP servers | Outside tool servers. Gmail is the first one; others like Calendar or GitHub can be added later |

### Architectural Patterns

Encore uses a client-server pattern between the desktop app and the backend.

## Architectural Decision Log

| \# | Decision | Instead of | Why | Tradeoff |
| ----- | ----- | ----- | ----- | ----- |
| AD-01 | Electron desktop app | Web app | Reuses our web frontend, can run tasks in the background, ships installers for Mac, Windows, and Linux | Bigger download, three platforms to maintain |
| AD-02 | Users bring their own API keys, stored encrypted | Hosting and paying for one provider | Keeps Encore free and lets users pick any model | Users need their own provider account; we’re responsible for key security |
| AD-03 | One shared sendPrompt for all providers | Calling each provider’s API directly | We can add providers without changing feature code | Features unique to one provider may not fit |
| AD-04 | MCP for agent tools | Writing a custom tool per service | New services (Calendar, GitHub) are a config change, not new code | Less control over how each server behaves |
| AD-05 | Log every step of an agent run | Saving only the final output | Powers the step log now and task reuse | More storage; logs can hold personal data like email snippets |
| AD-06 | RxDB database | External Database solution | To limit the amount of dependencies outside of the app’s direct control | Bigger binary once compiled and shipped |

## Class Diagrams

### UI

![UI Class Diagram](/docs/diagrams/UI%20Class%20Diagram.png)

### Data/Logic

![Data/Logic Diagram](/docs/diagrams/Data%20and%20Logic%20Class%20Diagram.png)

### Design Choices

We split the class diagram into two parts, UI and Data/Logic, so the frontend team and backend team can each work from their own view without one huge diagram.

Teammate is separate from User. A user can have many teammates, and each teammate has its own name, role, and model settings. This lets one person set up a cheap model for simple tasks and a stronger one for harder work.

Task and TaskRun are separate classes. A Task is what the user asked for. A TaskRun is one attempt at doing it. When a task fails and the user retries, we create a new run instead of overwriting the old one, so the history of what went wrong is kept.

Each run stores a list of steps. Every prompt, tool call, and result is saved as its own step. This is what powers the step log in the task detail view (AD-05).

Task status is an enum. Status is limited to Queued, Running, WaitingOnTool, Completed, Failed, and Cancelled, which match the states in ST-01. Using fixed values stops typos and makes it easy to filter the task list.

All model providers share one interface. Claude, OpenAI, and OpenCode classes all implement the same sendPrompt method. The Agent only talks to that interface, so adding a new provider doesn’t change the Agent (AD-03).

ConnectedAccount is its own class. Google is the first one, but storing the provider type on the account means adding something like GitHub later doesn’t need a new table or class.

Encryption is handled by one helper class. Only the EncryptionHelper can encrypt and decrypt API keys and refresh tokens. Other classes never handle the raw values unless they’re running a task, which keeps the sensitive code in one place (AD-02).

## Sequence Diagrams

### SD-01: Assign a Task to an AI Teammate

![Assign A Task](/docs/diagrams/Assign%20Task%20Sequence%20Diagram.png)

### SD-02: Agent Summarizes the Inbox Through MCP

![Agent Summary](/docs/diagrams/Agent%20Summary%20Through%20MCP%20Sequence%20Diagram.png)

## State Diagrams

### ST-01: Task Lifecycle

![Task Lifecycle](/docs/diagrams/Task%20Lifecycle%20State%20Diagram.png)

### ST-02: Google Connection

![Google Connection](/docs/diagrams/Google%20Connection%20State%20Diagram.png)
