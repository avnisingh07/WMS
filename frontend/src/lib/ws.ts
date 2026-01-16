export const connectWebSocket = (onMessage: (data: any) => void) => {
  const ws = new WebSocket("ws://localhost:8000/ws");

  ws.onmessage = (event) => {
    onMessage(JSON.parse(event.data));
  };

  ws.onerror = (err) => {
    console.error("WebSocket error", err);
  };

  return ws;
};
