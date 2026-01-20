import { createServer } from 'http';
import { parse } from 'url';
import next from 'next';
import { Server } from 'socket.io';
import { v4 as uuidv4 } from 'uuid';

const dev = process.env.NODE_ENV !== 'production';
const hostname = 'localhost';
const port = parseInt(process.env.PORT || '3000', 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

interface DrawingPoint {
  x: number;
  y: number;
  pressure?: number;
}

interface DrawingPath {
  id: string;
  userId: string;
  color: string;
  lineWidth: number;
  points: DrawingPoint[];
}

interface User {
  id: string;
  name: string;
  color: string;
  cursor: { x: number; y: number } | null;
}

interface RoomState {
  paths: DrawingPath[];
  users: Map<string, User>;
}

const rooms = new Map<string, RoomState>();

app.prepare().then(() => {
  const httpServer = createServer(async (req, res) => {
    try {
      const parsedUrl = parse(req.url!, true);
      await handle(req, res, parsedUrl);
    } catch (err) {
      console.error('Error occurred handling', req.url, err);
      res.statusCode = 500;
      res.end('internal server error');
    }
  });

  const io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  io.on('connection', (socket) => {
    socket.on('join-room', ({ roomId, userName }: { roomId: string; userName: string }) => {
      socket.join(roomId);
      
      if (!rooms.has(roomId)) {
        rooms.set(roomId, {
          paths: [],
          users: new Map(),
        });
      }

      const room = rooms.get(roomId)!;
      const userColor = `hsl(${Math.floor(Math.random() * 360)}, 70%, 50%)`;
      const user: User = {
        id: socket.id,
        name: userName || `User ${socket.id.slice(0, 6)}`,
        color: userColor,
        cursor: null,
      };

      room.users.set(socket.id, user);

      // Send current room state to the new user
      socket.emit('room-state', {
        paths: room.paths,
        users: Array.from(room.users.values()),
      });

      // Notify others about the new user
      socket.to(roomId).emit('user-joined', user);
    });

    socket.on('draw-start', ({ roomId, pathId, point, color, lineWidth }: { 
      roomId: string;
      pathId: string;
      point: DrawingPoint; 
      color: string; 
      lineWidth: number;
    }) => {
      const room = rooms.get(roomId);
      if (!room) {
        return;
      }

      const path: DrawingPath = {
        id: pathId,
        userId: socket.id,
        color,
        lineWidth,
        points: [point],
      };

      room.paths.push(path);
      socket.to(roomId).emit('draw-start', { path, userId: socket.id });
    });

    socket.on('draw-move', ({ roomId, pathId, point }: { 
      roomId: string; 
      pathId: string; 
      point: DrawingPoint;
    }) => {
      const room = rooms.get(roomId);
      if (!room) {
        return;
      }

      const path = room.paths.find(p => p.id === pathId);
      if (path) {
        path.points.push(point);
        socket.to(roomId).emit('draw-move', { pathId, point, userId: socket.id });
      }
    });

    socket.on('draw-end', ({ roomId, pathId }: { roomId: string; pathId: string }) => {
      socket.to(roomId).emit('draw-end', { pathId, userId: socket.id });
    });

    socket.on('cursor-move', ({ roomId, x, y }: { roomId: string; x: number; y: number }) => {
      const room = rooms.get(roomId);
      if (!room) return;

      const user = room.users.get(socket.id);
      if (user) {
        user.cursor = { x, y };
        socket.to(roomId).emit('cursor-move', { userId: socket.id, x, y });
      }
    });

    socket.on('clear-canvas', ({ roomId }: { roomId: string }) => {
      const room = rooms.get(roomId);
      if (!room) return;

      room.paths = [];
      io.to(roomId).emit('canvas-cleared', { userId: socket.id });
    });

    socket.on('undo', ({ roomId }: { roomId: string }) => {
      const room = rooms.get(roomId);
      if (!room) return;

      const userPaths = room.paths.filter(p => p.userId === socket.id);
      if (userPaths.length > 0) {
        const lastPath = userPaths[userPaths.length - 1];
        room.paths = room.paths.filter(p => p.id !== lastPath.id);
        io.to(roomId).emit('path-removed', { pathId: lastPath.id, userId: socket.id });
      }
    });

    socket.on('disconnect', () => {
      // Remove user from all rooms
      rooms.forEach((room, roomId) => {
        if (room.users.has(socket.id)) {
          room.users.delete(socket.id);
          socket.to(roomId).emit('user-left', { userId: socket.id });
        }
      });
    });
  });

  httpServer
    .once('error', (err) => {
      console.error(err);
      process.exit(1);
    })
    .listen(port, () => {
      console.log(`> Ready on http://${hostname}:${port}`);
    });
});
