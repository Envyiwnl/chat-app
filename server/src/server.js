require('dotenv').config();
const http = require('http');
const createApp = require('./app');
const connectDB = require('./config/db');
const { initSocket } = require('./sockets');


(async () => {
try {
await connectDB();
const app = createApp();
const server = http.createServer(app);
initSocket(server);


const PORT = process.env.PORT || 4000;
server.listen(PORT, () => console.log(`Server listening on :${PORT}`));
} catch (e) {
console.error('Fatal:', e);
process.exit(1);
}
})();