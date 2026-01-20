# Real-Time Collaborative Drawing Canvas

A real-time collaborative drawing canvas built with Next.js, Socket.IO, and HTML5 Canvas. Multiple users can draw together on the same canvas simultaneously, see each other's cursors, and collaborate in real-time.

## Features

- 🎨 **Real-time Drawing**: Draw with customizable colors and brush sizes
- 👥 **Multi-user Collaboration**: Multiple users can draw simultaneously on the same canvas
- 🖱️ **Live Cursors**: See where other users are pointing their cursors
- 🎯 **Room-based Sessions**: Join rooms by ID to collaborate with specific groups
- ✏️ **Drawing Tools**: 
  - Color picker with preset colors
  - Adjustable brush size (1-50px)
  - Undo functionality
  - Clear canvas
  - Export as PNG
- 📱 **Touch Support**: Works on mobile devices with touch input
- 🎭 **User Presence**: See who's currently in the room

## Tech Stack

- **Frontend**: Next.js 16, React 19, TypeScript, Tailwind CSS
- **Real-time**: Socket.IO (WebSockets)
- **Canvas**: HTML5 Canvas API
- **Runtime**: Bun (or Node.js)

## Getting Started

### Prerequisites

- Bun (recommended) or Node.js 18+
- A modern web browser

### Installation

1. Clone the repository:
```bash
git clone <your-repo-url>
cd realtime-canvas
```

2. Install dependencies:
```bash
bun install
# or
npm install
```

3. Start the development server:
```bash
bun dev
# or
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000) in your browser

### Usage

1. **Join a Room**:
   - Enter your name
   - Enter or create a room ID
   - Click "Join Room"

2. **Start Drawing**:
   - Select a color from the palette or use the color picker
   - Adjust brush size with the slider
   - Click and drag on the canvas to draw

3. **Collaborate**:
   - Share the room ID with others
   - They can join the same room to draw together
   - See live cursors and drawings from all users

4. **Tools**:
   - **Undo**: Remove your last drawing stroke
   - **Clear**: Clear the entire canvas (affects all users)
   - **Export PNG**: Download the current canvas as an image

## Project Structure

```
realtime-canvas/
├── server.ts              # Custom Next.js server with Socket.IO
├── src/
│   ├── app/
│   │   ├── page.tsx       # Main page component
│   │   ├── layout.tsx    # Root layout
│   │   └── globals.css   # Global styles
│   ├── components/
│   │   ├── Canvas.tsx    # Canvas drawing component
│   │   ├── Toolbar.tsx   # Drawing tools toolbar
│   │   └── UserList.tsx  # User presence list
│   └── hooks/
│       └── useSocket.ts  # Socket.IO connection hook
└── package.json
```

## How It Works

1. **Server**: The custom `server.ts` file runs both the Next.js app and Socket.IO server
2. **WebSocket Connection**: Clients connect via Socket.IO for real-time communication
3. **Room Management**: Each room maintains its own state (paths, users)
4. **Event Broadcasting**: Drawing events are broadcast to all users in the same room
5. **State Synchronization**: New users receive the current canvas state when joining

## Development

The project uses a custom server that integrates Next.js with Socket.IO. The server handles:
- HTTP requests (Next.js pages)
- WebSocket connections (Socket.IO)
- Room state management
- User presence tracking

## Building for Production

```bash
bun run build
bun start
```

## Environment Variables

You can set the following environment variables:

- `PORT`: Server port (default: 3000)
- `NODE_ENV`: Environment mode (development/production)

## License

MIT

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
