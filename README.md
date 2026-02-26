# Bitespeed Identity Reconciliation

A Node.js + TypeScript REST service that reconciles customer identities across
multiple purchases by linking contacts sharing the same email or phone number.

## Live Endpoint

```
POST https://<your-render-url>/identify
```

## Stack

- **Runtime**: Node.js 20 + TypeScript
- **Framework**: Express
- **Database**: PostgreSQL (hosted on Render / Supabase)

## Project Structure

```
src/
├── index.ts                    # Server entry point
├── app.ts                      # Express app factory
├── routes/
│   └── index.ts                # Route definitions
├── controllers/
│   └── identify.controller.ts  # Request / response handling
├── services/
│   └── identity.service.ts     # Core reconciliation logic
├── models/
│   ├── contact.model.ts        # TypeScript interfaces & types
│   └── contact.repository.ts   # All SQL queries
├── middleware/
│   └── errorHandler.ts         # Global error middleware
└── db/
    ├── pool.ts                  # pg connection pool
    └── migrate.ts               # Table creation script
tests/
└── identify.test.ts             # Integration tests (supertest)
```

## Local Setup

```bash
cp .env.example .env        # fill in DATABASE_URL
npm install
npm run migrate             # create the Contact table
npm run dev                 # start with hot-reload
```

## API

### `POST /identify`

**Request body** (at least one field required):
```json
{ "email": "doc@hillvalley.edu", "phoneNumber": "123456" }
```

**Response 200**:
```json
{
  "contact": {
    "primaryContatctId": 1,
    "emails": ["doc@hillvalley.edu"],
    "phoneNumbers": ["123456"],
    "secondaryContactIds": []
  }
}
```

## Key Business Rules

| Scenario | Behaviour |
|---|---|
| No match found | Create new **primary** contact |
| Match found, no new info | Return existing cluster |
| Match found, new email/phone | Create new **secondary** linked to the oldest primary |
| Two separate primaries linked by request | Older one stays primary; newer is demoted to secondary |
