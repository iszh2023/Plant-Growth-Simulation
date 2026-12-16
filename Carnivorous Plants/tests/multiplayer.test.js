'use strict';

const assert = require('node:assert/strict');
const { once } = require('node:events');
const { test } = require('node:test');
const { io: client } = require('socket.io-client');
const { createGameServer } = require('../server');

const request = (socket, event, ...args) => socket.timeout(2000).emitWithAck(event, ...args);

function receive(socket, name) {
    return new Promise((resolve, reject) => {
        const listener = value => {
            clearTimeout(timer);
            resolve(value);
        };
        const timer = setTimeout(() => {
            socket.off(name, listener);
            reject(new Error('Missing ' + name));
        }, 2000);
        socket.once(name, listener);
    });
}

test('players can join rooms, move, drive, chat, leave, and reconnect', async t => {
    const { server, io } = createGameServer();
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const url = 'http://127.0.0.1:' + server.address().port;
    const sockets = [];
    t.after(async () => {
        for (const socket of sockets) socket.disconnect();
        await io.close();
    });

    async function connect() {
        const socket = client(url, { transports: ['websocket'], reconnection: false });
        sockets.push(socket);
        await receive(socket, 'connect');
        return socket;
    }

    const page = await fetch(url + '/index.html?city-life=1');
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, /\/socket\.io\/socket\.io\.js/);
    assert.match(html, /\/multiplayer\.js/);
    assert.equal((await fetch(url + '/styles.css')).status, 200);
    assert.equal((await fetch(url + '/SERVER.js')).status, 404);
    assert.equal((await fetch(url + '/serve_local.py')).status, 404);
    assert.equal((await fetch(url + '/images/city-life-cityscape.webp')).status, 200);
    assert.deepEqual(await (await fetch(url + '/healthz')).json(), { status: 'ok' });
    assert.equal((await fetch(url + '/socket.io/?EIO=4&transport=polling', {
        headers: { Origin: 'https://example.invalid' }
    })).status, 403);

    const host = await connect();
    const friend = await connect();
    const visitor = await connect();
    const directory = await connect();
    const emptyDirectory = receive(directory, 'rooms:updated');
    directory.emit('rooms:subscribe');
    assert.deepEqual(await emptyDirectory, []);
    const created = await request(host, 'room:create', { nickname: ' Rowan ', name: 'Fern Garden' });
    assert.equal(created.room.name, 'Fern Garden');
    assert.match(created.room.code, /^[0-9A-F]{10}$/);
    assert.deepEqual(await request(visitor, 'rooms:list'), []);
    assert.match((await request(friend, 'room:join', { nickname: 'Casey', code: 'wrong' })).error, /not found/);
    const joinedNotice = receive(host, 'player:joined');
    const joined = await request(friend, 'room:join', { nickname: 'Casey', code: created.room.code.toLowerCase() });
    assert.equal(joined.room.count, 2);
    assert.equal(joined.players[0].nickname, 'Rowan');
    assert.equal((await joinedNotice).nickname, 'Casey');
    const listed = receive(directory, 'rooms:updated');
    const publicRoom = await request(visitor, 'room:create', { nickname: 'Visitor', name: 'Park', public: true });
    assert.deepEqual(await listed, [publicRoom.room]);
    assert.deepEqual((await request(host, 'rooms:list')).map(room => room.code), [publicRoom.room.code]);

    let receivedByOtherRoom = 0;
    visitor.on('room:chat', () => receivedByOtherRoom++);
    visitor.on('player:update', () => receivedByOtherRoom++);
    const walking = receive(friend, 'player:update');
    host.emit('player:update', { layer: 'surface', position: [75.1234, 0, 9], heading: 0, moving: true });
    assert.deepEqual((await walking).state.position, [75.123, 0, 9]);

    await new Promise(resolve => setTimeout(resolve, 50));
    const driving = receive(friend, 'player:update');
    host.emit('player:update', {
        layer: 'lower', position: [12, -19, -31], heading: Math.PI, driving: true,
        car: { layer: 'lower', position: [9, -21, -31], heading: -1, pitch: .2, style: 'mustang', paint: '#e16060', size: 'large' }
    });
    const carUpdate = await driving;
    const car = carUpdate.state;
    assert.equal(carUpdate.id, host.id);
    assert.equal(car.driving, true);
    assert.deepEqual(car.car, {
        layer: 'lower', position: [9, -21, -31], heading: -1, pitch: .19999999999999998,
        style: 'mustang', paint: '#e16060', size: 'large'
    });

    const message = receive(friend, 'room:chat');
    assert.equal(await request(host, 'room:chat', ' Meet at the café! '), true);
    assert.deepEqual(await message, { nickname: 'Rowan', text: 'Meet at the café!' });
    assert.equal(await request(host, 'room:chat', 'Too soon'), false);
    assert.equal(receivedByOtherRoom, 0);

    const spoofed = receive(host, 'player:update');
    friend.emit('player:update', {
        id: host.id, layer: 'surface', position: [5, 0, 2], heading: 0,
        car: { ownerId: host.id, layer: 'surface', position: [8, 0, 5] },
        inventory: { plants: ['hamata'] }, droppedItems: ['shovel']
    });
    const update = await spoofed;
    assert.equal(update.id, friend.id);
    assert.equal(update.state.car.ownerId, undefined);
    assert.equal(update.state.inventory, undefined);
    assert.equal(update.state.droppedItems, undefined);

    const publicJoin = receive(directory, 'rooms:updated');
    await request(directory, 'room:join', { nickname: 'Newcomer', code: publicRoom.room.code });
    assert.deepEqual(await publicJoin, [{ ...publicRoom.room, count: 2 }]);
    const publicLeave = receive(directory, 'rooms:updated');
    visitor.disconnect();
    assert.deepEqual(await publicLeave, [publicRoom.room]);
    const publicClose = receive(directory, 'rooms:updated');
    directory.emit('room:leave');
    assert.deepEqual(await publicClose, []);

    const away = receive(friend, 'player:update');
    host.emit('player:away');
    assert.equal((await away).state, null);
    const left = receive(friend, 'player:left');
    host.emit('room:leave');
    assert.equal(await left, host.id);

    friend.disconnect();
    const returning = await connect();
    const rejoined = await request(returning, 'room:join', { code: created.room.code, nickname: 'Casey' });
    assert.equal(rejoined.room.count, 1);
    assert.ok(rejoined.age >= 50);
});
