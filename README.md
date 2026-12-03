# Encore

A free and open source AI agent app. Assign tasks to AI teammates using any model you want, whether that's a paid API key or a free local model.

go to `docs/` for more on design decisions

## Build and Run Instructions

On first pull, run the following commands:

```sh
npm install
cd frontend/ && npm install
```

Then run with:

```sh
npm start
```

Run general tests with:

```sh
npm test
```

Run the frontend component tests with:

```sh
cd frontend
npm test
```

## Project Structure

```sh
encore/
├── backend/     # API routes, database, model integration, API key encryption
├── frontend/    # Task prompt, task list, teammates, and model settings pages
├── docs/        # API routes, database schema, wireframes, team conventions
├── LICENSE
└── README.md
```

## License

See [LICENSE](LICENSE).
