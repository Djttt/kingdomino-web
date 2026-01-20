package main

import (
	"encoding/json"
	"log"
	"net/http"
	"strconv"
	"sync"
	"time"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
)

type Message struct {
	Type    string          `json:"type"`
	Payload json.RawMessage `json:"payload"`
}

type JoinPayload struct {
	RoomID   string `json:"roomId"`
	PlayerID string `json:"playerId"`
	Name     string `json:"name"`
}

type PlayerInfo struct {
	PlayerID  string `json:"playerId"`
	Name      string `json:"name"`
	Connected bool   `json:"connected"`
}

type RoomState struct {
	RoomID  string          `json:"roomId"`
	Players []PlayerInfo    `json:"players"`
	State   json.RawMessage `json:"state"`
}

type Client struct {
	conn     *websocket.Conn
	send     chan []byte
	roomID   string
	playerID string
	name     string
}

type Room struct {
	id      string
	clients map[*Client]bool
	players map[string]*PlayerInfo
	state   json.RawMessage
	mu      sync.Mutex
}

type Hub struct {
	rooms map[string]*Room
	mu    sync.RWMutex
}

func newHub() *Hub {
	return &Hub{rooms: make(map[string]*Room)}
}

func (h *Hub) getRoom(roomID string) *Room {
	h.mu.Lock()
	defer h.mu.Unlock()
	room, ok := h.rooms[roomID]
	if !ok {
		room = &Room{
			id:      roomID,
			clients: make(map[*Client]bool),
			players: make(map[string]*PlayerInfo),
		}
		h.rooms[roomID] = room
	}
	return room
}

func (h *Hub) deleteRoom(roomID string) {
	h.mu.Lock()
	defer h.mu.Unlock()
	delete(h.rooms, roomID)
}

func (h *Hub) listRooms() []RoomState {
	h.mu.RLock()
	defer h.mu.RUnlock()
	rooms := make([]RoomState, 0, len(h.rooms))
	for _, room := range h.rooms {
		rooms = append(rooms, room.snapshot())
	}
	return rooms
}

func (h *Hub) getRoomSnapshot(roomID string) (RoomState, bool) {
	h.mu.RLock()
	defer h.mu.RUnlock()
	room, ok := h.rooms[roomID]
	if !ok {
		return RoomState{}, false
	}
	return room.snapshot(), true
}

func (r *Room) addClient(c *Client, playerID, name string) {
	r.mu.Lock()
	defer r.mu.Unlock()
	c.roomID = r.id
	c.playerID = playerID
	c.name = name
	r.clients[c] = true
	player, ok := r.players[playerID]
	if !ok {
		player = &PlayerInfo{PlayerID: playerID, Name: name, Connected: true}
		r.players[playerID] = player
	} else {
		player.Name = name
		player.Connected = true
	}
}

func (r *Room) removeClient(c *Client) {
	r.mu.Lock()
	defer r.mu.Unlock()
	delete(r.clients, c)
	if c.playerID != "" {
		if player, ok := r.players[c.playerID]; ok {
			player.Connected = false
		}
	}
}

func (r *Room) isEmpty() bool {
	r.mu.Lock()
	defer r.mu.Unlock()
	return len(r.clients) == 0
}

func (r *Room) snapshot() RoomState {
	r.mu.Lock()
	defer r.mu.Unlock()
	players := make([]PlayerInfo, 0, len(r.players))
	for _, p := range r.players {
		players = append(players, *p)
	}
	return RoomState{
		RoomID:  r.id,
		Players: players,
		State:   r.state,
	}
}

func (r *Room) setState(state json.RawMessage) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.state = state
}

func (r *Room) broadcast(message []byte) {
	r.mu.Lock()
	defer r.mu.Unlock()
	for client := range r.clients {
		select {
		case client.send <- message:
		default:
			close(client.send)
			delete(r.clients, client)
		}
	}
}

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin: func(r *http.Request) bool {
		return true
	},
}

func main() {
	router := gin.Default()
	router.Use(cors.New(cors.Config{
		AllowAllOrigins: true,
		AllowMethods:    []string{"GET", "POST", "OPTIONS"},
		AllowHeaders:    []string{"Origin", "Content-Type", "Accept"},
		MaxAge:          12 * time.Hour,
	}))

	hub := newHub()

	router.GET("/health", func(c *gin.Context) {
		c.JSON(200, gin.H{"ok": true})
	})

	router.GET("/rooms", func(c *gin.Context) {
		c.JSON(200, gin.H{"rooms": hub.listRooms()})
	})

	router.GET("/rooms/:id", func(c *gin.Context) {
		roomID := c.Param("id")
		if roomID == "" {
			c.JSON(400, gin.H{"error": "missing_room_id"})
			return
		}
		room, ok := hub.getRoomSnapshot(roomID)
		if !ok {
			c.JSON(404, gin.H{"error": "room_not_found"})
			return
		}
		c.JSON(200, room)
	})

	router.GET("/ws", func(c *gin.Context) {
		conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
		if err != nil {
			log.Printf("upgrade error: %v", err)
			return
		}

		client := &Client{conn: conn, send: make(chan []byte, 256)}
		go writePump(client)

		roomID := c.Query("roomId")
		playerID := c.Query("playerId")
		name := c.Query("name")
		if roomID != "" && playerID != "" {
			room := hub.getRoom(roomID)
			room.addClient(client, playerID, name)
			broadcastRoomState(room)
		}

		readPump(client, hub)
	})

	addr := ":3001"
	log.Printf("Kingdomino backend listening on %s", addr)
	if err := router.Run(addr); err != nil {
		log.Fatal(err)
	}
}

func readPump(c *Client, hub *Hub) {
	defer func() {
		if c.roomID != "" {
			room := hub.getRoom(c.roomID)
			room.removeClient(c)
			broadcastRoomState(room)
			if room.isEmpty() {
				hub.deleteRoom(c.roomID)
			}
		}
		_ = c.conn.Close()
	}()

	c.conn.SetReadLimit(1024 * 64)
	for {
		_, data, err := c.conn.ReadMessage()
		if err != nil {
			return
		}

		var msg Message
		if err := json.Unmarshal(data, &msg); err != nil {
			sendError(c, "invalid_message")
			continue
		}

		switch msg.Type {
		case "ping":
			sendEnvelope(c, "pong", json.RawMessage(`{"ts":`+int64ToString(time.Now().UnixMilli())+`}`))
		case "join_room":
			var payload JoinPayload
			if err := json.Unmarshal(msg.Payload, &payload); err != nil {
				sendError(c, "invalid_join_payload")
				continue
			}
			if payload.RoomID == "" || payload.PlayerID == "" {
				sendError(c, "missing_room_or_player")
				continue
			}
			room := hub.getRoom(payload.RoomID)
			room.addClient(c, payload.PlayerID, payload.Name)
			broadcastRoomState(room)
		case "leave_room":
			if c.roomID == "" {
				continue
			}
			room := hub.getRoom(c.roomID)
			room.removeClient(c)
			broadcastRoomState(room)
			if room.isEmpty() {
				hub.deleteRoom(c.roomID)
			}
			c.roomID = ""
		case "state_update":
			if c.roomID == "" {
				sendError(c, "not_in_room")
				continue
			}
			room := hub.getRoom(c.roomID)
			room.setState(msg.Payload)
			room.broadcast(buildEnvelope("state_update", msg.Payload))
		case "action":
			if c.roomID == "" {
				sendError(c, "not_in_room")
				continue
			}
			room := hub.getRoom(c.roomID)
			room.broadcast(buildEnvelope("action", msg.Payload))
		default:
			sendError(c, "unknown_type")
		}
	}
}

func writePump(c *Client) {
	for msg := range c.send {
		if err := c.conn.WriteMessage(websocket.TextMessage, msg); err != nil {
			return
		}
	}
}

func broadcastRoomState(room *Room) {
	state := room.snapshot()
	payload, _ := json.Marshal(state)
	room.broadcast(buildEnvelope("room_state", payload))
}

func sendEnvelope(c *Client, messageType string, payload json.RawMessage) {
	c.send <- buildEnvelope(messageType, payload)
}

func buildEnvelope(messageType string, payload json.RawMessage) []byte {
	msg := Message{Type: messageType, Payload: payload}
	data, _ := json.Marshal(msg)
	return data
}

func sendError(c *Client, code string) {
	payload := json.RawMessage(`{"code":"` + code + `"}`)
	sendEnvelope(c, "error", payload)
}

func int64ToString(value int64) string {
	return strconv.FormatInt(value, 10)
}
