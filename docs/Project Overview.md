
# Project Overview

Encore is a free, open source desktop app that lets you hand off tasks to AI teammates. You describe a task in plain words, pick a teammate, and it works on the task for you. Each teammate can run on whatever model you choose, using your own API key or a free model running on your computer.

We’re building Encore because most AI agent apps are paid and locked to one provider. Students and freelancers end up paying for a tool they can’t customize, and they can’t switch models when a cheaper or better one comes out. Encore gives them control over which model they use, what accounts the AI can access, and where their data lives.

The main things a user can do in Encore:

* Create AI teammates with a name, a role, and a chosen model, and edit or delete them later
* Assign tasks to a teammate and see each task’s status, output and the steps the agent took
* Cancel a running task, or retry a failed one
* Connect a Google account so a teammate can search and read their Gmail
* Save a finished task as a script and rerun it on new data with any teammate
* Let tasks keep running in the background without watching them

## Architecture Overview

Encore is a single Electron desktop app with no separate server. The React UI runs in Electron’s renderer process and keeps the app’s data in a local store. Anything that needs secrets or outside access runs in Electron’s main process: decrypting API keys, Google sign-in, the agent, and the MCP servers. The UI reaches the main process through a small bridge (`window.encore`) that `preload.js` exposes over IPC.

![Component Diagram](/docs/diagrams/Component%20Diagram.png)

### Components Table

| Component | Responsibility |
| ----- | ----- |
| Frontend UI | Task prompt box, task list and detail view with the step log, teammate and model settings screens (React, in the renderer process) |
| App data store | `store.tsx` holds providers, teammates and tasks, starts task runs, and is the only part of the UI that talks to the database |
| Database | `db.ts` is the contract the store uses (live queries, insert, update, delete). Today an in-memory store implements it; the RxDB module in `backend/src/database` is built and tested but not connected yet |
| IPC bridge | `preload.js` and `ipc.js` expose `window.encore`: run a task, encrypt a key, list models, connect and disconnect Google |
| Encryption helper | `secrets.js` encrypts API keys with the OS keychain (Electron safeStorage) before they’re saved, and decrypts them only in the main process when a task runs |
| Google sign-in | `google-auth.js` runs the OAuth loopback flow in the main process and keeps the tokens in memory |
| Agent | `agent.js` runs a task: sends the prompt and tool list to the model, calls tools when the model asks, and records every step. It can also replay a saved script |
| MCP client | `mcp-client.js` starts MCP servers over stdio, lists their tools and calls them for the agent |
| Model providers | Any OpenAI-compatible API, reached through one shared `sendPrompt`. Presets for Ollama, LM Studio, OpenRouter and OpenAI, or any custom URL |
| MCP servers | Outside tool servers. Gmail (`gmail-mcp-server.js`, tools `search_threads` and `get_thread`) is the first one; others like Calendar or GitHub can be added later |

### Architectural Patterns

* **Process separation (Electron main and renderer).** The UI never sees a plain API key or a Google token. It stores only the encrypted key, and the main process decrypts it when it runs a task.
* **Single data contract.** The UI talks to the database only through the functions in `db.ts`, and `convert.ts` is the one place where database documents (snake_case) are turned into UI objects (camelCase). This let the frontend be built while the database module was still in progress.
* **Adapter for model providers.** Every provider speaks the OpenAI-compatible API, so one `sendPrompt` covers all of them (AD-03).
* **Plugin tools through MCP.** The agent doesn’t know about Gmail; it only sees the tools MCP servers offer (AD-04).

## Architectural Decision Log

| \# | Decision | Instead of | Why | Tradeoff |
| ----- | ----- | ----- | ----- | ----- |
| AD-01 | Electron desktop app | Web app | Reuses our web frontend, can run tasks in the background, and can ship installers for Mac, Windows, and Linux | Bigger download, three platforms to maintain. Installers are not packaged yet |
| AD-02 | Users bring their own API keys, stored encrypted | Hosting and paying for one provider | Keeps Encore free and lets users pick any model | Users need their own provider account (or a local model); we’re responsible for key security |
| AD-03 | One shared sendPrompt for all OpenAI-compatible providers | Calling each provider’s API directly | We can add providers without changing feature code, and local models (Ollama, LM Studio) work the same way as paid ones | Features unique to one provider may not fit |
| AD-04 | MCP for agent tools | Writing a custom tool per service | New services (Calendar, GitHub) are a config change, not new code | Less control over how each server behaves |
| AD-05 | Log every step of an agent run | Saving only the final output | Powers the step log and task reuse: saved scripts replay these steps | More storage; logs can hold personal data like email snippets |
| AD-06 | RxDB database | External Database solution | To limit the amount of dependencies outside of the app’s direct control | Bigger binary once compiled and shipped. The module is built and tested but not connected to the app yet (see Known Limitations) |
| AD-07 | Run the agent in the Electron main process | Running it in the UI | Only the main process can decrypt keys, hold Google tokens and start MCP servers | Cancelling is soft: the UI stops waiting, but the main process finishes the model request and discards the result |
| AD-08 | Build the UI against a database contract with an in-memory stand-in | Waiting for the database before building the UI | Frontend and database work could happen in parallel, and swapping the store changes one file | Data is lost when the app closes until the real database is connected |

## Class Diagrams

### UI

![UI Class Diagram](/docs/diagrams/UI%20Class%20Diagram.png)

### Data/Logic

![Data/Logic Diagram](/docs/diagrams/Data%20and%20Logic%20Class%20Diagram.png)

### Design Choices

We split the class diagram into two parts, UI and Data/Logic, so the frontend team and backend team can each work from their own view without one huge diagram.

Teammates are separate from providers. A provider is a connection to a model service, and each teammate has its own name, role, and model on one of those providers. This lets one person set up a cheap or local model for simple tasks and a stronger one for harder work. Encore is a single-user desktop app, so there is no User class.

A task keeps its history in one record. When a task fails and the user retries it, the same task goes back to pending and runs again with the teammate’s current settings, so fixing a setting and retrying just works.

Each task stores a list of steps. Every tool call the agent makes is saved with its arguments and result, along with the number of model calls and tokens used. This powers the step log in the task detail view and saved scripts (AD-05).

A saved script is a finished task marked `savedScript`. Rerunning it creates a new task with `fromScriptId` pointing back to it. The tools run again on new data and the model is asked only once, using the script’s first answer as an example.

Task status is a fixed set of values: pending, running, done, and failed, which match the states in ST-01. A cancelled task is stored as failed with the message “Cancelled by user.” so it can be retried. Using fixed values stops typos and makes it easy to group the task list.

All model providers share one interface. Every provider is called through the same OpenAI-compatible `sendPrompt`, so adding a new provider doesn’t change the Agent (AD-03).

Encryption is handled by one helper. Only `secrets.js` can encrypt and decrypt API keys, and decryption happens only in the main process. If the operating system’s secure storage isn’t available, saving a key fails instead of storing it in plain text (AD-02).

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

## Key Challenges and How We Resolved Them

| Challenge | How we resolved it |
| ----- | ----- |
| Keeping API keys safe in an app whose UI is a web page | Keys are encrypted with the OS keychain as soon as they’re entered. The UI only ever stores the encrypted value, and only the main process can decrypt it when a task runs. If secure storage isn’t available, saving fails rather than storing plain text |
| Supporting many model providers with different error formats | One OpenAI-compatible `sendPrompt` for every provider, with clear messages for the common failures: no key sent vs. key rejected, wrong model, rate limit (with the wait time), timeout, and server offline |
| Agents that never stop calling tools, or ask for tools that don’t exist | The agent stops after 8 rounds with a clear error, and an unknown tool name goes back to the model as text instead of crashing the task |
| Local models on a laptop can take over a minute to answer | Each model call gets a 120 second timeout, and a running task can be cancelled from the task detail panel |
| Building the UI and the database at the same time | The UI was built against a single database contract with an in-memory stand-in, so the two could be developed in parallel (AD-08) |
| Rerunning a task without paying for the whole agent loop again | Saved scripts replay the recorded tool calls on new data and ask the model only once, using the first answer as an example |
| Loading the built app from disk inside Electron | Relative asset paths in the Vite build and a hash router, so routes and assets work from `file://` |
| A CI build step that didn’t actually build anything | The pipeline now installs both packages, builds the frontend, and runs every test suite on each pull request |

## Lessons Learned

* **Agree on the data contract early, and integrate early too.** The shared contract let the UI and database be built in parallel, but the database module drifted from it (different field and status names) and there wasn’t time left to connect it.
* **Small pull requests with a review each kept `main` stable.** After the initial setup, all 22 changes reached `main` through reviewed pull requests, and once CI was added each one had to build and pass its tests first.
* **Test the risky parts first.** Unit tests on key encryption and the agent loop caught edge cases (tampered keys, runaway tool loops) before they reached the UI.
* **Keep the design document in step with the code.** The first HLD described a REST backend, a User class and separate task runs that the app never needed. Updating it every sprint would have been easier than one big update at the end.

## Future Improvements

* Connect the RxDB module so providers, teammates and tasks are saved between restarts
* Store the Google refresh token encrypted and refresh access tokens automatically
* Package installers for Mac, Windows and Linux
* Make cancelling stop the model request in the main process, not just in the UI
* Add more MCP servers, such as Calendar and GitHub
* Keep a history of each attempt when a task is retried
* Split the frontend bundle, which is over the 500 kB size warning

## Known Limitations

* Data isn’t saved between restarts: providers, teammates and tasks live in memory until the RxDB module is connected
* Google sign-in lasts one session: tokens are kept in memory and expire after about an hour or when the app closes
* No installer: the app runs from source with `npm start`
* Saved scripts and Gmail tools only work in the desktop app, not in the browser dev server

## Change Log

| Change Made | Sprint | Date |
| ----- | ----- | ----- |
| Create the HLD | 02 | Oct. 23, 2026 |
| Add Database decision reasoning | 03 | Dec. 03, 2026 |
| Match the final app: architecture, components, design choices and AD-07, AD-08. Add challenges, lessons learned, future improvements and known limitations | Final | Dec. 04, 2026 |
