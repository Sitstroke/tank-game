/**
 * local server entry file, for local development
 */
import app from './app.js';
import colyseus from 'colyseus';
import { createServer } from 'http';
import { ArenaRoom } from './rooms/ArenaRoom.js';
const { Server } = colyseus;
const PORT = Number(process.env.PORT || 3001);
const server = createServer(app);
const gameServer = new Server({
    server,
});
gameServer.define('arena', ArenaRoom);
gameServer.listen(PORT).then(() => {
    console.log(`Server ready on port ${PORT}`);
});
/**
 * close server
 */
process.on('SIGTERM', () => {
    console.log('SIGTERM signal received');
    gameServer.gracefullyShutdown().then(() => {
        console.log('Server closed');
        process.exit(0);
    });
});
process.on('SIGINT', () => {
    console.log('SIGINT signal received');
    gameServer.gracefullyShutdown().then(() => {
        console.log('Server closed');
        process.exit(0);
    });
});
export default app;
