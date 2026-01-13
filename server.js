import 'dotenv/config.js';
import http from 'http';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { Server } from 'socket.io';
import app from './app.js';
import projectModel from './database/models/ProjectModel.js';
import { generateResult } from './services/aiservice.js';
import { saveMessage } from './services/chatservice.js';

const port = process.env.PORT || 3000


const server = http.createServer(app)
const io = new Server(server, {
    cors: {
        origin: '*',
        credentials: true,
    },
});


io.use(async (socket, next) => {
    try {
        const authHeader = socket.handshake.auth?.token || socket.handshake.headers['authorization'];
        const projectId = socket.handshake.query.projectId;
        let token;

        if (authHeader && authHeader.startsWith('Bearer ')) {
            token = authHeader.split(' ')[1];
        } else {
            token = authHeader;
        }

        if (!mongoose.Types.ObjectId.isValid(projectId)) {
            return next(new Error('Invalid Project ID'));
        }

        socket.project = await projectModel.findById(projectId);

        if (!token) {
            return next(new Error('Not authorized, token is required'));
        }

        const decoded = jwt.verify(token, process.env.JWT_SCRECT);

        if (!decoded) {
            return next(new Error('Invalid token'));
        }

        socket.user = { email: decoded.email };
        next();

    } catch (error) {
        next(error);
    }
})

io.on('connection', socket => {
    console.log('User Connection Established');

    socket.roomId = socket.project._id.toString();

    socket.join(socket.roomId)

    socket.on('project-message', async data => {

        const project = await projectModel.findById(socket.roomId)

        const userId = data.sender._id;

        const isMember = project.users.some(id => id.toString() === userId.toString());

        if (!isMember) {
            socket.emit("error", "Access Denied");
            socket.disconnect();
            return;
        }

        const message = data.message;

        const storeChat = await saveMessage(
            socket.roomId,
            data.sender._id,
            data.sender.name,
            data.message
        )

        const aiIsPresentInMessage = message.includes('@ai')

        if (aiIsPresentInMessage) {

            // -----------------------------------------------------------
            // FIX: Use broadcast here so the sender doesn't get it back
            // (The sender's frontend already displayed this message)
            // -----------------------------------------------------------
            socket.broadcast.to(socket.roomId).emit('project-message', data)

            const prompt = message.replace('@ai', ' ')

            let result;

            try {
                result = await generateResult(prompt);
                console.log('Primary AI Result:', result);
            } catch (err) {
                console.error('generateResult failed:', err.message || err);
            }

            const ai_id = "696692aef1c3dfbc1a9344ca"

            // Keep io.to here because everyone (including you) needs to see the AI's reply
            io.to(socket.roomId).emit('project-message', {
                message: result,
                sender: {
                    _id: ai_id,
                    name: 'J.A.R.V.I.S'
                }
            })

            const storeChat = await saveMessage(
                socket.roomId,
                ai_id,
                'J.A.R.V.I.S',
                result
            )

            if (storeChat) {
                console.log('Ai Chat saved successfully')
            }

            return
        }

        socket.broadcast.to(socket.roomId).emit('project-message', data)
    })

    // socket.on('code-change', (code) => {
    //     // Broadcast updated code to all others in the same room
    //     console.log(code)
    //     socket.broadcast.to(socket.roomId).emit('receive-code', code);
    // });

    socket.on('code-change', ({ userId, code }) => {
        // Store/update user-specific code state if needed
        console.log(userId, code)
        socket.to(socket.roomId).emit('receive-code', { userId, code });
    });

    socket.on('event', data => { /* _ */ });
    socket.on('disconnect', () => {
        console.log('User disconnected');
        socket.leave(socket.roomId);
    });
});

process.on('SIGINT', () => {
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});

server.listen(port, () => {
    console.log(`Server is running on port ${port}`)
})

server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
        console.error(`Port ${port} is already in use. Trying a different port...`);
        const newPort = 3001; // Increment the port number
        server.listen(newPort, () => {
            console.log(`Server is now running on http://localhost:${newPort}`);
        });
    } else {
        console.error("An unexpected error occurred:", error);
        process.exit(1); // Exit process if the error is not recoverable
    }
});