# Kingdomino LAN Backend (Gin + WebSocket)

## Run

1. From this folder, install dependencies:
   - `go mod tidy`
2. Start the server:
   - `go run .`

The server listens on `:3001` and exposes:
- `GET /health`
- `GET /rooms`
- `GET /rooms/:id`
- `WS /ws?roomId=ROOM&playerId=PLAYER&name=NAME`

## WebSocket protocol

All messages use the envelope:

```json
{
  "type": "...",
  "payload": { }
}
```

Server messages:
- `room_state`: `{ roomId, players, state }`
- `state_update`: passthrough payload
- `action`: passthrough payload
- `error`: `{ code }`
- `pong`: `{ ts }`

Client messages:
- `join_room`: `{ roomId, playerId, name }`
- `leave_room`: `{}`
- `state_update`: any JSON payload (stored + broadcast)
- `action`: any JSON payload (broadcast)
- `ping`: `{}`
