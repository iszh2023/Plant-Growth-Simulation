'use strict';

const assert = require('node:assert/strict');
const { once } = require('node:events');
const { test } = require('node:test');
const { io: client } = require('socket.io-client');
const { dateCode } = require('../city-admin-code');
const { createGameServer } = require('../server');
const WorldClock = require('../world-clock');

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
    assert.equal((await fetch(url + '/room-actions-server.js')).status, 404);
    assert.equal((await fetch(url + '/room-items-server.js')).status, 404);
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
        car: { layer: 'lower', position: [9, -21, -31], heading: -1, pitch: .2, style: 'mustang', paint: '#e16060', size: 'large',
            lights: true, braking: true, plate: '083045' }
    });
    const carUpdate = await driving;
    const car = carUpdate.state;
    assert.equal(carUpdate.id, host.id);
    assert.equal(car.driving, true);
    assert.deepEqual(car.car, {
        layer: 'lower', position: [9, -21, -31], heading: -1, pitch: .19999999999999998,
        style: 'mustang', plate: '083045', paint: '#e16060', size: 'large', strength: 'stock', condition: 0, glass: false,
        lights: true, braking: true
    });

    const message = receive(friend, 'room:chat');
    assert.equal(await request(host, 'room:chat', ' Meet at the café! '), true);
    assert.deepEqual(await message, { id: host.id, nickname: 'Rowan', text: 'Meet at the café!' });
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
    assert.deepEqual(await request(directory, 'room:leave', { code: publicRoom.room.code }), { confirmEnd: true });
    assert.deepEqual(await request(directory, 'rooms:list'), [publicRoom.room]);
    const publicClose = receive(directory, 'rooms:updated');
    assert.deepEqual(await request(directory, 'room:leave', { code: publicRoom.room.code, end: true }), { left: true });
    assert.deepEqual(await publicClose, []);
    assert.match((await request(directory, 'room:join', { code: publicRoom.room.code, nickname: 'Newcomer' })).error, /not found/);

    const away = receive(friend, 'player:update');
    host.emit('player:away');
    assert.equal((await away).state, null);
    const left = receive(friend, 'player:left');
    assert.deepEqual(await request(host, 'room:leave', { code: created.room.code }), { left: true });
    assert.equal(await left, host.id);

    friend.disconnect();
    const returning = await connect();
    const rejoined = await request(returning, 'room:join', { code: created.room.code, nickname: 'Casey' });
    assert.match(rejoined.error, /not found/);
});

test('shared actions use room membership, proximity, and host permissions', async t => {
    const {server, io} = createGameServer();
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    const url='http://127.0.0.1:'+server.address().port;
    const peers=[];
    t.after(async()=>{
        for(const socket of peers)socket.disconnect();
        await io.close();
    });
    async function connect(session){
        const socket=client(url,{transports:['websocket'],reconnection:false,auth:{session}});
        peers.push(socket);
        await receive(socket,'connect');
        return socket;
    }
    const host=await connect('test-room-host-session-0123456');
    const guest=await connect('test-room-guest-session-012345');
    const {room}=await request(host,'room:create',{nickname:'Rowan'});
    const joined=await request(guest,'room:join',{code:room.code,nickname:'Casey'});
    assert.equal(joined.hostId,host.id);
    assert.equal(await request(guest,'room:admin-enable'),false);
    const badge=receive(guest,'player:badge');
    assert.equal(await request(host,'room:admin-enable'),true);
    assert.deepEqual(await badge,{id:host.id,admin:true});
    assert.equal(await request(guest,'room:admin-login','000000'),false);
    const guestBadge=receive(host,'player:badge');
    assert.equal(await request(guest,'room:admin-login',dateCode()),true);
    assert.deepEqual(await guestBadge,{id:guest.id,admin:true});
    assert.equal(await request(guest,'room:admin-control',host.id),false);
    assert.equal(await request(guest,'room:admin-remove',host.id),false);

    const hostState=receive(guest,'player:update'),guestState=receive(host,'player:update');
    host.emit('player:update',{layer:'surface',position:[0,0,0],heading:0,
        held:{kind:'plant',species:'hamata',biting:true,size:.8},
        car:{layer:'surface',position:[22,0,22],strength:'stock'}});
    guest.emit('player:update',{layer:'surface',position:[2,0,0],heading:0,
        view:{position:[2,2,0],rotation:[0,0,0,1]},
        car:{layer:'surface',position:[20,0,19],strength:'armored'}});
    assert.equal((await hostState).state.held.biting,true);
    assert.deepEqual((await guestState).state.view,{position:[2,2,0],rotation:[0,0,0,1]});

    const punch=receive(guest,'room:combat');
    assert.equal(await request(host,'room:combat',{kind:'player',target:guest.id}),true);
    assert.equal((await punch).target,guest.id);
    assert.equal(await request(host,'room:combat',{kind:'car',target:guest.id}),false);
    const impact=receive(guest,'room:impact');
    const pane={kind:'glass',layer:'surface',origin:[0,2,0],hit:[0,2,2],direction:[0,0,1]};
    assert.equal(await request(host,'room:impact',pane),true);
    const brokenWindow=await impact;
    assert.equal(brokenWindow.kind,'glass');
    assert.equal(brokenWindow.attacker,host.id);
    const later=await connect('test-room-later-session-012345');
    const result=await request(later,'room:join',{code:room.code,nickname:'Visitor'});
    assert.equal(result.impacts.length,1);
    assert.equal(await request(later,'room:admin-time',1350),false);
    assert.equal(await request(host,'room:admin-time',1440),false);
    const time=receive(guest,'room:time');
    assert.equal(await request(host,'room:admin-time',1350),true);
    assert.equal(WorldClock.minutesAt((await time).elapsed/1000),1350);
    assert.equal(WorldClock.minutesAt((await request(later,'room:join',{code:room.code,nickname:'Visitor'})).clockElapsed/1000),1350);

    const gift=receive(guest,'room:gift-receive');
    let receivedGift;
    guest.on('room:gift-receive',(data,ack)=>{receivedGift=data;ack(true);});
    assert.equal(await request(host,'room:gift',{target:guest.id,item:{kind:'plant',species:'hamata',biting:true,meals:8}}),true);
    await gift;
    assert.equal(receivedGift.item.meals,8);
    assert.equal(receivedGift.nickname,'Rowan');

    const statsRequest=(socket,target,changes=null)=>request(socket,'room:admin-player-stats',{target,changes});
    const stats={health:80,healthLimit:100,hunger:.6,wallet:9500};
    guest.on('room:player-stats',(changes,ack)=>{Object.assign(stats,changes);ack(stats);});
    assert.equal(await statsRequest(host,guest.id),null);
    const control=receive(guest,'room:control');
    assert.equal(await request(host,'room:admin-control',guest.id),true);
    assert.equal((await control).nickname,'Rowan');
    assert.deepEqual(await statsRequest(host,guest.id),stats);
    assert.equal(await statsRequest(later,guest.id,{wallet:0}),null);
    assert.equal(await statsRequest(host,later.id,{wallet:0}),null);
    assert.equal(await statsRequest(host,guest.id,{wallet:-1}),null);
    assert.equal(await statsRequest(host,guest.id,{health:151,hunger:2}),null);
    assert.equal(stats.wallet,9500);
    assert.deepEqual(await statsRequest(host,guest.id,{health:35,hunger:0,wallet:4567}),
        {health:35,healthLimit:100,hunger:0,wallet:4567});
    const input=receive(guest,'room:input');
    host.emit('room:admin-input',{yaw:.3,pitch:.15});
    assert.deepEqual(await input,{yaw:.3,pitch:.15});
    const key=receive(guest,'room:key');
    host.emit('room:admin-key',{code:'Space',down:true,shift:false});
    assert.deepEqual(await key,{code:'Space',down:true,shift:false});
    assert.equal(await request(later,'room:admin-reject'),false);
    const rejected=receive(host,'room:controlling');
    const released=receive(guest,'room:control');
    assert.equal(await request(guest,'room:admin-reject'),true);
    assert.equal(await released,null);
    assert.equal(await rejected,null);
    assert.equal(await statsRequest(host,guest.id,{wallet:0}),null);
    assert.equal(await request(host,'room:admin-control',guest.id),true);
    const exited=receive(guest,'room:control');
    assert.equal(await request(host,'room:admin-control',null),true);
    assert.equal(await exited,null);

    await new Promise(resolve=>setTimeout(resolve,500));
    const driving=receive(guest,'player:update');
    host.emit('player:update',{layer:'surface',position:[22,0,22],heading:0,driving:true,
        car:{layer:'surface',position:[22,0,22],strength:'stock'}});
    await driving;
    const crash=receive(guest,'room:combat');
    assert.equal(await request(host,'room:combat',{kind:'crash',target:guest.id,speed:14}),true);
    const bump=await crash;
    assert.equal(bump.damage,1);
    assert.ok(bump.selfDamage>1);
    assert.equal(bump.glass,true);

    const guestLeft=receive(host,'player:left');
    const guestId=guest.id;
    guest.disconnect();
    assert.equal(await guestLeft,guestId);
    const returning=await connect('test-room-guest-session-012345');
    const returned=await request(returning,'room:join',{code:room.code,nickname:'Casey'});
    assert.equal(returned.admin,true);
    assert.equal(await request(returning,'room:admin-remove',host.id),false);

    assert.equal(await request(host,'room:admin-remove',returning.id),false);
    assert.equal((await request(returning,'room:join',{code:room.code,nickname:'Casey'})).admin,true);
    assert.equal(await request(returning,'room:admin-remove',later.id),false);

    const removed=receive(later,'room:removed');
    assert.equal(await request(host,'room:admin-remove',later.id),true);
    assert.equal(await removed,'Rowan');
    assert.match((await request(later,'room:join',{code:room.code,nickname:'Visitor'})).error,/removed/);
    assert.equal((await request(later,'room:create',{nickname:'Visitor'})).admin,false);
});

test('only a nearby player with the water gun can splash someone in the room', async t => {
    const {server,io}=createGameServer();
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    const url='http://127.0.0.1:'+server.address().port;
    const shooter=client(url,{transports:['websocket'],reconnection:false});
    const recipient=client(url,{transports:['websocket'],reconnection:false});
    t.after(async()=>{
        shooter.disconnect();
        recipient.disconnect();
        await io.close();
    });
    await Promise.all([receive(shooter,'connect'),receive(recipient,'connect')]);
    const {room}=await request(shooter,'room:create',{nickname:'Rowan'});
    await request(recipient,'room:join',{code:room.code,nickname:'Casey'});
    let received=0;
    recipient.on('room:splash',()=>received++);
    async function place(player,observer,layer,position,held) {
        const update=receive(observer,'player:update');
        player.emit('player:update',{layer,position,heading:0,held});
        return (await update).state;
    }
    const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    const aim={target:recipient.id};
    const tool={kind:'tool',tool:'watering',mode:'can'};
    await place(shooter,recipient,'surface',[0,0,0],tool);
    await place(recipient,shooter,'surface',[0,0,7]);
    shooter.emit('room:splash',aim);
    await pause(60);
    assert.equal(received,0);

    tool.mode='gun';
    assert.equal((await place(shooter,recipient,'surface',[0,0,0],tool)).held.mode,'gun');
    await place(recipient,shooter,'surface',[0,0,50]);
    shooter.emit('room:splash',aim);
    await pause(60);
    assert.equal(received,0);

    await place(recipient,shooter,'ocean',[0,0,7]);
    shooter.emit('room:splash',aim);
    await pause(60);
    assert.equal(received,0);

    await place(recipient,shooter,'surface',[0,0,7]);
    const splash=receive(recipient,'room:splash');
    shooter.emit('room:splash',aim);
    assert.deepEqual(await splash,{attacker:shooter.id,target:recipient.id,layer:'surface',
        from:[0,1.42,0],at:[0,1.42,7]});
    shooter.emit('room:splash',aim);
    await pause(60);
    assert.equal(received,1);
});

test('room placements keep their form and enforce ownership across gifts and reconnects', async t => {
    const { server, io } = createGameServer();
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const url = 'http://127.0.0.1:' + server.address().port;
    const sockets = [];
    t.after(async () => {
        for (const socket of sockets) socket.disconnect();
        await io.close();
    });

    async function connect(session) {
        const socket = client(url, { transports: ['websocket'], reconnection: false, auth: { session } });
        sockets.push(socket);
        await receive(socket, 'connect');
        return socket;
    }

    const host = await connect('1'.repeat(32));
    const guest = await connect('2'.repeat(32));
    const onlooker = await connect('3'.repeat(32));
    const outsider = await connect('4'.repeat(32));
    const made = await request(host, 'room:create', { nickname: 'Rowan' });
    const room = made.room.code;
    const joined = await request(guest, 'room:join', { code: room, nickname: 'Casey' });
    await request(outsider, 'room:create', { nickname: 'Elsewhere' });
    const hostSeen = receive(guest, 'player:update'), guestSeen = receive(host, 'player:update');
    host.emit('player:update', { layer: 'surface', position: [0, 0, 0], heading: 0 });
    guest.emit('player:update', { layer: 'surface', position: [1, 0, 0], heading: 0 });
    await Promise.all([hostSeen, guestSeen]);

    const pose = { p: [0, .42, 0], q: [0, 0, 0, 1], s: [.68, .68, .68], visible: true };
    const value = {
        id: 'a'.repeat(32), layer: 'surface', position: [.7, .04, 0], rotation: [0, 0, 0, 1], scale: [.8, .8, .8],
        item: { kind: 'plant', species: 'hamata', seedling: true, variegated: true },
        form: { container: 'pot', pose, node: { ...pose, p: [0, 0, 0] },
            state: { seedling: true, startedAt: -82000, growthRate: .2 },
            data: { seedGrowth: .58, origin: 'harvested', variegated: true, feedCount: 4 }, buds: [], pitchers: [] }
    };
    for (const [index, position] of [[5, -17, -35], [0, -17, -88]].entries()) {
        await new Promise(resolve => setTimeout(resolve, 50));
        const hidden = { ...value, id: (index + 7).toString().repeat(32), position };
        const state = receive(guest, 'player:update');
        host.emit('player:update', { layer: 'lower', position, heading: 0, held: value.item });
        assert.equal((await state).state.held, null);
        assert.equal(await request(host, 'room:item:place', { ...hidden, layer: 'lower' }), false);
        assert.equal(await request(host, 'room:item:place', hidden), false);
    }
    await new Promise(resolve => setTimeout(resolve, 50));
    const returnedToSurface = receive(guest, 'player:update');
    host.emit('player:update', { layer: 'surface', position: [0, 0, 0], heading: 0 });
    await returnedToSurface;
    const visible = once(guest, 'room:item:placed');
    assert.equal(await request(host, 'room:item:place', value), true);
    const [code, placed] = await visible;
    assert.equal(code, room);
    assert.equal(placed.ownerName, 'Rowan');
    assert.equal(placed.ownerId, made.ownerId);
    assert.deepEqual(placed.form.pose, pose);
    const late = await request(onlooker, 'room:join', { code: room, nickname: 'Late' });
    assert.equal(late.items[0].id, value.id);
    assert.equal((await request(outsider, 'room:join', { code: room, nickname: 'Elsewhere' })).items.length, 1);
    assert.equal(await request(guest, 'room:item:take', value.id), null);
    assert.equal(await request(guest, 'room:item:remove', value.id), false);
    assert.equal(await request(guest, 'room:item:place', { ...value, ownerId: made.ownerId }), false);
    assert.equal(await request(guest, 'room:item:gift', { id: value.id, target: host.id }), false);

    const changed = once(onlooker, 'room:item:placed');
    assert.equal(await request(host, 'room:item:gift', { id: value.id, target: guest.id }), true);
    const [, gifted] = await changed;
    assert.equal(gifted.ownerId, joined.ownerId);
    assert.equal(gifted.ownerName, 'Casey');
    assert.deepEqual(gifted.form, placed.form);
    assert.deepEqual(gifted.position, placed.position);
    assert.equal(await request(host, 'room:item:take', value.id), null);
    guest.disconnect();
    const back = await connect('2'.repeat(32));
    const rejoined = await request(back, 'room:join', { code: room, nickname: 'Casey' });
    assert.equal(rejoined.ownerId, joined.ownerId);
    assert.equal(rejoined.items[0].ownerId, rejoined.ownerId);
    const canTake = receive(host, 'player:update');
    back.emit('player:update', { layer: 'surface', position: [1, 0, 0], heading: 0 });
    await canTake;
    assert.equal((await request(back, 'room:item:take', value.id)).id, value.id);
    assert.equal(await request(back, 'room:item:take', value.id), null);

    const mound = { ...value, id: 'b'.repeat(32), item: { kind: 'seed-marker', species: 'hamata' }, form: null };
    const sown = once(back, 'room:item:placed');
    assert.equal(await request(host, 'room:item:place', mound), true);
    assert.equal((await sown)[1].item.kind, 'seed-marker');
    assert.equal(await request(host, 'room:item:take', mound.id), null);
    const germinated = once(back, 'room:item:placed');
    assert.equal(await request(host, 'room:item:place', { ...value, id: mound.id }), true);
    assert.equal((await germinated)[1].item.kind, 'plant');

    const removed = once(back, 'room:item:removed');
    assert.equal(await request(host, 'room:item:place', { ...value, id: mound.id, position: [5, -17, -35] }), false);
    assert.deepEqual(await removed, [room, mound.id]);

    for (const [layer, position] of [
        ['surface', [5, .04, -35]],
        ['lower', [10, -17, -63]],
        ['lower', [14, -11.45, -35]],
        ['ocean', [0, -75, -88]]
    ]) {
        const outsideNurseries = once(back, 'room:item:placed');
        assert.equal(await request(host, 'room:item:place', { ...value, id: mound.id, layer, position }), true);
        assert.deepEqual((await outsideNurseries)[1].position, position);
        assert.equal(await request(host, 'room:item:remove', mound.id), true);
    }
});
