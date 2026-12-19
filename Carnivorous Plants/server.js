'use strict';

const { createHmac, randomBytes } = require('node:crypto');
const { readFile } = require('node:fs/promises');
const { createServer } = require('node:http');
const path = require('node:path');
const express = require('express');
const { Server } = require('socket.io');
const { item, registerRoomActions, release } = require('./room-actions-server');
const { registerRoomItems } = require('./room-items-server');
const NurseryLayout = require('./nursery-layout');

const ROOM_CAPACITY = 12;
const ROOM_LIMIT = 64;
const PUBLIC_DIRECTORY = 'public-directory';
const LAYERS = new Set(['surface', 'lower', 'ocean']);
const CAR_STYLES = new Set(['supra', 'mustang', 'honda', 'ferrari', 'bugatti', 'classic', 'jeep', 'sedan', 'wagon', 'truck']);
const CAR_SIZES = new Set(['compact', 'standard', 'large']);
const SCRIPTS = '<script src="/socket.io/socket.io.js" defer></script>\n    <script src="/room-control-keys.js?v=summon-car-v-1" defer></script>\n    <script src="/multiplayer-play.js?v=watering-1" defer></script>\n    <script src="/multiplayer-items.js?v=public-item-contact-1" defer></script>\n    <script src="/multiplayer.js?v=license-plate-1" defer></script>';

function cleanedText(value, limit) {
    return typeof value === 'string'
        ? value.normalize('NFKC').replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, limit)
        : '';
}

function point(value) {
    if (!Array.isArray(value) || value.length !== 3 || !value.every(Number.isFinite)) return null;
    const [x, y, z] = value;
    if (Math.abs(x) > 12000 || Math.abs(z) > 12000 || y < -160 || y > 2000) return null;
    return value.map(coordinate => Math.round(coordinate * 1000) / 1000);
}

function angle(value) {
    return Number.isFinite(value) ? Math.atan2(Math.sin(value), Math.cos(value)) : 0;
}

function normalizeState(value) {
    if (!value || !LAYERS.has(value.layer)) return null;
    const position = point(value.position);
    if (!position || !Number.isFinite(value.heading)) return null;

    const incomingCar = value.car;
    const carPosition = point(incomingCar?.position);
    const car = carPosition && LAYERS.has(incomingCar.layer) ? {
        position: carPosition,
        layer: incomingCar.layer,
        heading: angle(incomingCar.heading),
        pitch: Math.max(-Math.PI, Math.min(Math.PI, angle(incomingCar.pitch))),
        style: CAR_STYLES.has(incomingCar.style) ? incomingCar.style : 'classic',
        plate: typeof incomingCar.plate === 'string' && /^[A-Z0-9]{6}$/.test(incomingCar.plate) ? incomingCar.plate : null,
        paint: typeof incomingCar.paint === 'string' && /^#[a-f0-9]{6}$/i.test(incomingCar.paint) ? incomingCar.paint : '#367a73',
        size: CAR_SIZES.has(incomingCar.size) ? incomingCar.size : 'standard',
        strength: ['reinforced','armored'].includes(incomingCar.strength) ? incomingCar.strength : 'stock',
        condition: Number.isFinite(incomingCar.condition) ? Math.round(Math.min(100, Math.max(0, incomingCar.condition))) : 0,
        glass: incomingCar.glass === true,
        lights: incomingCar.lights === true,
        braking: value.driving === true && incomingCar.layer === value.layer && incomingCar.braking === true
    } : null;

    const viewPosition = point(value.view?.position);
    const rotation = value.view?.rotation;
    const view = viewPosition && Array.isArray(rotation) && rotation.length === 4 &&
        rotation.every(Number.isFinite) && Math.abs(Math.hypot(...rotation) - 1) < .01 &&
        Math.hypot(...viewPosition.map((axis,index) => axis - position[index])) < 5 ?
        { position: viewPosition, rotation } : null;

    const held = item(value.held);
    return {
        layer: value.layer, position, heading: angle(value.heading),
        crouched: value.crouched === true, moving: value.moving === true,
        driving: Boolean(value.driving === true && car && car.layer === value.layer), car, view,
        held: NurseryLayout.privateAt(position) ? null : held,
        waterGun: held?.tool === 'watering' && held.mode === 'gun'
    };
}

function mayConnect(request, accept) {
    const origin = request.headers.origin;
    if (!origin) return accept(null, true);
    try {
        const { host, protocol } = new URL(origin);
        accept(null, (protocol === 'https:' || protocol === 'http:') && host === request.headers.host);
    } catch {
        accept(null, false);
    }
}

function createGameServer() {
    const app = express();
    const server = createServer(app);
    const io = new Server(server, { maxHttpBufferSize: 48 * 1024, allowRequest: mayConnect });
    const rooms = new Map();
    app.disable('x-powered-by');

    app.get('/healthz', (_request, response) => response.json({ status: 'ok' }));
    app.get(['/', '/index.html'], async (_request, response) => {
        const html = await readFile(path.join(__dirname, 'index.html'), 'utf8');
        response.type('html').send(html.replace('<!-- online multiplayer -->', SCRIPTS));
    });

    // Serve browser assets only. The repository also contains the server and local tools.
    app.use('/images', express.static(path.join(__dirname, 'images'), { index: false, redirect: false }));
    app.get('/:file', (request, response, next) => {
        const file = request.params.file;
        if (!/^[a-z0-9][a-z0-9-]*\.(js|css)$/i.test(file) || /(?:^|-)server\.js$/i.test(file)) return next();
        response.sendFile(file, { root: __dirname, dotfiles: 'deny' }, error => {
            if (error) next(error);
        });
    });

    function roomSummary(room) {
        return { code: room.code, name: room.name, count: room.players.size, capacity: ROOM_CAPACITY };
    }

    function publicRooms() {
        return [...rooms.values()].filter(room => room.public && room.players.size).map(roomSummary);
    }

    function publishPublicRooms() {
        io.to(PUBLIC_DIRECTORY).emit('rooms:updated', publicRooms());
    }

    function leave(socket, announce = true) {
        const room = socket.data.room;
        if (!room) return;
        socket.data.room = null;
        if (room.hostId === socket.id || room.controlled === socket.id) release(io, room);
        room.players.delete(socket.id);
        if (room.hostId === socket.id) {
            room.hostId = room.players.keys().next().value ?? null;
            io.to(room.channel).emit('room:host', room.hostId);
        }
        socket.leave(room.channel);
        io.to(room.channel).emit('player:left', socket.id);
        if (!room.players.size) rooms.delete(room.code);
        if (announce && room.public) publishPublicRooms();
    }

    function join(socket, room, nickname) {
        const previous = socket.data.room;
        if (room.removed.has(socket.data.memberKey)) return { error: 'The room admin removed you from this server.' };
        if (previous !== room) {
            if (room.players.size >= ROOM_CAPACITY) return { error: 'This room is full.' };
            leave(socket, false);
            socket.join(room.channel);
            socket.data.room = room;
        }

        room.hostId ??= socket.id;
        const ownerId = createHmac('sha256', room.itemKey).update(socket.data.memberKey).digest('hex');
        const player = { id: socket.id, nickname, ownerId, admin: room.admins.has(socket.data.memberKey),
            state: room.players.get(socket.id)?.state ?? null };
        room.players.set(socket.id, player);
        socket.to(room.channel).emit('player:joined', player);
        if (previous !== room && (previous?.public || room.public)) publishPublicRooms();
        const now = Date.now();
        return { room: roomSummary(room), age: now - room.createdAt,
            clockElapsed: now - (room.clockStartedAt ?? room.createdAt), hostId: room.hostId, ownerId,
            admin: player.admin, impacts: room.impacts, items: [...room.items.values()],
            players: [...room.players.values()].filter(peer => peer.id !== socket.id) };
    }

    io.on('connection', socket => {
        let lastState = -Infinity;
        let lastChat = -Infinity;
        let lastCreate = -Infinity;
        const key = socket.handshake.auth?.session;
        socket.data.memberKey = typeof key === 'string' && /^[a-z0-9-]{24,60}$/i.test(key) ? key : socket.id;
        registerRoomActions(io, socket, { point, leave, nicknameOf: member => member?.nickname || 'Admin' });
        registerRoomItems(io, socket, { point, item });

        socket.on('rooms:list', callback => {
            if (typeof callback === 'function') callback(publicRooms());
        });

        socket.on('rooms:subscribe', () => {
            socket.join(PUBLIC_DIRECTORY);
            socket.emit('rooms:updated', publicRooms());
        });

        socket.on('room:create', (values, callback) => {
            if (typeof callback !== 'function') return;
            if (Date.now() - lastCreate < 1500) return callback({ error: 'Wait a moment before creating another room.' });
            const nickname = cleanedText(values?.nickname, 20);
            if (!nickname) return callback({ error: 'Enter a player name.' });
            if (rooms.size >= ROOM_LIMIT) return callback({ error: 'The server is full. Join an existing room.' });
            lastCreate = Date.now();

            let code;
            do { code = randomBytes(5).toString('hex').toUpperCase(); } while (rooms.has(code));

            const room = {
                code, channel: 'city:' + code, name: cleanedText(values?.name, 36) || nickname + '’s city',
                createdAt: Date.now(), public: values?.public === true, players: new Map(),
                hostId: socket.id, controlled: null, admins: new Set(), removed: new Set(), impactId: 0, impacts: [],
                itemKey: randomBytes(32), items: new Map()
            };
            rooms.set(code, room);
            callback(join(socket, room, nickname));
        });

        socket.on('room:join', (values, callback) => {
            if (typeof callback !== 'function') return;
            const nickname = cleanedText(values?.nickname, 20);
            if (!nickname) return callback({ error: 'Enter a player name.' });
            const room = rooms.get(cleanedText(values?.code, 12).toUpperCase());
            callback(room ? join(socket, room, nickname) : { error: 'Room code not found.' });
        });

        socket.on('room:leave', (value, callback) => {
            if (typeof callback !== 'function') return leave(socket);
            const room = socket.data.room;
            if (room && value?.code !== room.code) return callback({ left: false });
            if (room?.players.size === 1 && value.end !== true) return callback({ confirmEnd: true });
            leave(socket);
            callback({ left: true });
        });
        socket.on('disconnect', () => leave(socket));

        socket.on('player:update', value => {
            const room = socket.data.room;
            const now = Date.now();
            if (!room || now - lastState < 45) return;
            lastState = now;
            const state = normalizeState(value);
            if (!state) return;

            room.players.get(socket.id).state = state;
            socket.to(room.channel).emit('player:update', { id: socket.id, state });
        });

        socket.on('player:away', () => {
            const room = socket.data.room;
            if (!room) return;
            if (room.controlled === socket.id || room.hostId === socket.id) release(io, room);
            room.players.get(socket.id).state = null;
            socket.to(room.channel).emit('player:update', { id: socket.id, state: null });
        });

        socket.on('room:chat', (value, callback) => {
            const room = socket.data.room;
            const text = cleanedText(value, 180);
            if (typeof callback !== 'function') return;
            if (!room || !text || room.controlled === socket.id) return callback(false);
            const now = Date.now();
            if (now - lastChat < 800) return callback(false);
            lastChat = now;

            const author = room.players.get(socket.id);
            io.to(room.channel).emit('room:chat', { id: socket.id, nickname: author.nickname, text });
            callback(true);
        });
    });

    return { server, io };
}

if (require.main === module) {
    const port = Number(process.env.PORT || 3000);
    const { server, io } = createGameServer();
    server.listen(port, '0.0.0.0', () => console.log('City Life Sim listening on port ' + server.address().port));
    process.once('SIGTERM', () => io.close());
    process.once('SIGINT', () => io.close());
}

module.exports = { createGameServer };
