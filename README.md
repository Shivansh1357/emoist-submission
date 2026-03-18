# Emotist — Therapist API

A lightweight Node.js/Express backend that serves therapist data from an in-memory store.

## Prerequisites

- **Node.js** ≥ 18

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Start the server
npm start
```

The server starts on **http://localhost:3000** by default.  
Set a custom port with the `PORT` environment variable:

```bash
PORT=8080 npm start
```

For development with auto-reload (Node ≥ 18.11):

```bash
npm run dev
```

## API Reference

### `GET /therapists`

Returns all therapists.

**Response `200`**

```json
[
  { "id": 1, "name": "Dr. Sarah Johnson", "specialization": "Anxiety" },
  { "id": 2, "name": "Dr. Michael Lee", "specialization": "Depression" }
]
```

### `GET /therapists?id={id}`

Returns a single therapist by ID.

**Response `200`**

```json
{ "id": 1, "name": "Dr. Sarah Johnson", "specialization": "Anxiety" }
```

**Response `404`** — when the ID does not exist

```json
{ "error": "Therapist not found" }
```

## Project Structure

```
emoist/
├── src/
│   ├── server.js   # Express app & route definitions
│   ├── data.js     # In-memory therapist data
│   └── logger.js   # Simple request logger
├── package.json
├── README.md
└── SOLUTIONS.md    # Task 2 — scenario answers
```
