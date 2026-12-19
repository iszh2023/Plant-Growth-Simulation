'use strict';

const CityAdminCode = require('./city-admin-code');
const { appearance } = require('./room-items-server');
const RoomControlKeys = require('./room-control-keys');
const WorldClock = require('./world-clock');

const SPECIES = new Set(['dionaea','nepenthes','sarracenia','gaya','miranda','hamata','pinguicula','drosera','purpurea','cephalotus','darlingtonia','fern','monstera','palm','bromeliad']);
const KINDS = new Set(['plant','seeds','bug','tray','tool','food','balloon','suitcase','bat']);
const LAYERS = new Set(['surface','lower','ocean']);
const STAT_LIMITS = { health: 150, hunger: 1, wallet: Number.MAX_SAFE_INTEGER };
const clamp = (value, min, max) => Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : min;
const distance = (a, b) => a && b ? Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]) : Infinity;

function validPlayerStats(stats) {
    if (!stats || typeof stats !== 'object') return false;
    const entries = Object.entries(stats);
    return entries.length > 0 && entries.every(([key, value]) => Object.hasOwn(STAT_LIMITS, key) &&
        Number.isFinite(value) && value >= 0 && value <= STAT_LIMITS[key] &&
        (key !== 'wallet' || Number.isSafeInteger(value)));
}

function item(value) {
    if (!KINDS.has(value?.kind)) return null;
    const result = { kind: value.kind };
    if (['plant','seeds','tray','tool'].includes(value.kind)) {
        if (!SPECIES.has(value.species) && value.kind !== 'tool') return null;
        result.species = SPECIES.has(value.species) ? value.species : 'hamata';
    }
    switch (value.kind) {
        case 'plant':
            Object.assign(result, {
                biting: value.biting === true && result.species === 'hamata',
                seedling: value.seedling === true, age: clamp(value.age,0,900),
                meals: Math.round(clamp(value.meals,0,1000)), size: clamp(value.size,0,1),
                variegated: value.variegated === true, vigor: value.vigor === 1.5 ? 1.5 : 1,
                origin: ['clone','harvested','complimentary','retail-seed','wild'].includes(value.origin) ? value.origin : 'retail-seed',
                blooms: Math.round(clamp(value.blooms,0,40)), flowering: clamp(value.flowering,-1,75),
                feedCount: Math.round(clamp(value.feedCount,0,1000)),
                nurserySeconds: clamp(value.nurserySeconds,0,31536000),
                hamataFatal: value.hamataFatal===true, failureAge: clamp(value.failureAge,0,3600),
                pestInfested: value.pestInfested===true
            });
            break;
        case 'seeds':
            result.complimentary = value.complimentary === true;
            result.biting = !result.complimentary && value.biting === true && result.species === 'hamata';
            result.count = Number.isFinite(value.count) ? Math.round(clamp(value.count,1,6)) :
                result.biting ? 2 : result.complimentary ? 3 : 6;
            break;
        case 'tool':
            result.tool = ['pesticide','watering'].includes(value.tool) ? value.tool : 'shovel';
            if (result.tool === 'watering') result.mode = value.mode === 'gun' ? 'gun' : 'can';
            result.uses = Math.round(clamp(value.uses,0,20));
            break;
        case 'bug': result.big = value.big === true; break;
        case 'tray':
            result.count = Math.round(clamp(value.count,1,5));
            result.ready = value.ready === true;
            break;
        case 'food':
            if (typeof value.label !== 'string' || !value.label.trim()) return null;
            result.label = value.label.trim().slice(0,64);
            result.drink = value.drink === true;
            result.hunger = clamp(value.hunger,0,.5);
            result.health = Number.isFinite(value.health) ? clamp(value.health,0,100) : 10;
            break;
        case 'balloon': result.color = Math.round(clamp(value.color,0,0xffffff)); break;
    }
    return result;
}

function combatDamage(strength, speed) {
    const severity = clamp((speed-2.3)/16.7,0,1);
    return strength === 'armored' ? 1 : strength === 'reinforced' ? Math.round(5+15*severity) : Math.round(10+20*severity);
}

function release(io, room) {
    if (!room.controlled) return;
    io.to(room.controlled).emit('room:control', null);
    io.to(room.hostId).emit('room:controlling', null);
    room.controlled = null;
}

function registerRoomActions(io, socket, { point, leave, nicknameOf }) {
    const current = () => socket.data.room;
    const player = () => current()?.players.get(socket.id);
    const admin = () => current()?.hostId === socket.id && player()?.admin;
    const target = id => typeof id === 'string' && id !== socket.id ? current()?.players.get(id) : null;
    let lastCombat = 0, lastWorld = 0, lastControl = 0, lastGift = 0, lastSplash = 0;
    let keyWindow = 0, keyCount = 0;
    let gifting = false;
    let statsPending = false;

    function markAdmin(room, member) {
        if (member.admin) return;
        member.admin = true;
        room.admins.add(socket.data.memberKey);
        io.to(room.channel).emit('player:badge', { id: socket.id, admin: true });
    }

    socket.on('room:admin-enable', callback => {
        if (typeof callback !== 'function') return;
        const room = current(), member = player();
        if (!room || room.hostId !== socket.id || !member) return callback(false);
        markAdmin(room, member);
        callback(true);
    });

    socket.on('room:admin-login', (code, callback) => {
        const room = current(), member = player();
        const valid = Boolean(room && member && CityAdminCode.accepts(code));
        if (valid) markAdmin(room, member);
        if (typeof callback === 'function') callback(valid);
    });

    socket.on('room:admin-control', (id, callback) => {
        if (typeof callback !== 'function') return;
        if (!admin() || (id !== null && !target(id)?.state)) return callback(false);
        const room = current();
        release(io, room);
        if (id !== null) {
            room.controlled = id;
            io.to(id).emit('room:control', { id: socket.id, nickname: nicknameOf(player()) });
            socket.emit('room:controlling', { id, nickname: nicknameOf(target(id)) });
        }
        callback(true);
    });

    socket.on('room:admin-reject', callback => {
        if (typeof callback !== 'function') return;
        const room = current();
        if (room?.controlled !== socket.id || !player()?.admin) return callback(false);
        release(io, room);
        callback(true);
    });

    socket.on('room:admin-input', value => {
        const room = current(), now = Date.now();
        if (!admin() || !room.controlled || now - lastControl < 40 ||
            !Number.isFinite(value?.yaw) || !Number.isFinite(value?.pitch)) return;
        lastControl = now;
        io.to(room.controlled).emit('room:input', {
            yaw: clamp(value.yaw,-Math.PI,Math.PI), pitch: clamp(value.pitch,-Math.PI,Math.PI)
        });
    });

    socket.on('room:admin-key', value => {
        const room = current(), now = Date.now();
        if (!admin() || !room.controlled || !RoomControlKeys.has(value?.code) || typeof value.down !== 'boolean') return;
        if (now - keyWindow >= 1000) { keyWindow = now; keyCount = 0; }
        if (++keyCount > 80 && value.down) return;
        io.to(room.controlled).emit('room:key', { code: value.code, down: value.down, shift: value.shift === true });
    });

    socket.on('room:admin-player-stats', (value, callback) => {
        if (typeof callback !== 'function') return;
        const room = current(), id = value?.target, changes = value?.changes;
        const peer = admin() && target(id) && room.controlled === id && io.sockets.sockets.get(id);
        if (!peer || statsPending || (changes !== null && !validPlayerStats(changes))) return callback(null);
        statsPending = true;
        peer.timeout(2000).emit('room:player-stats', changes, (error, stats) => {
            statsPending = false;
            if (error || current() !== room || !admin() || room.controlled !== id) return callback(null);
            const { health, healthLimit, hunger, wallet } = stats ?? {};
            if (!validPlayerStats({ health, hunger, wallet }) || ![100, 150].includes(healthLimit) || health > healthLimit)
                return callback(null);
            callback({ health, healthLimit, hunger, wallet });
        });
    });

    socket.on('room:admin-time', (minutes, callback) => {
        if (typeof callback !== 'function') return;
        const room = current();
        if (!player()?.admin || room.controlled === socket.id || !Number.isInteger(minutes) || minutes < 0 || minutes >= 1440)
            return callback(false);
        const now = Date.now();
        const seconds = WorldClock.atTime((now - (room.clockStartedAt ?? room.createdAt)) / 1000, minutes);
        room.clockStartedAt = now - seconds * 1000;
        io.to(room.channel).emit('room:time', { code: room.code, elapsed: seconds * 1000 });
        callback(true);
    });

    socket.on('room:admin-remove', (id, callback) => {
        if (typeof callback !== 'function') return;
        const member = target(id), peer = member && io.sockets.sockets.get(id);
        if (!admin() || !peer || member.admin) return callback(false);
        current().removed.add(peer.data.memberKey);
        leave(peer);
        peer.emit('room:removed', nicknameOf(player()));
        callback(true);
    });

    socket.on('room:splash', value => {
        const room = current(), shooter = player()?.state, recipient = target(value?.target)?.state;
        const now = Date.now();
        if (!room || !shooter?.waterGun || !recipient || room.controlled === socket.id ||
            shooter.driving || recipient.driving || shooter.layer !== recipient.layer ||
            now-lastSplash < 600 || distance(shooter.position,recipient.position) > 12.5) return;
        lastSplash = now;
        const chest = state => [state.position[0],state.position[1]+(state.crouched?1.0:1.42),state.position[2]];
        io.to(room.channel).emit('room:splash', {
            attacker: socket.id, target: value.target, layer: shooter.layer,
            from: chest(shooter), at: chest(recipient)
        });
    });

    socket.on('room:combat', (value, callback) => {
        if (typeof callback !== 'function') return;
        const room = current(), attacker = player()?.state, victim = target(value?.target)?.state;
        const now = Date.now();
        if (!room || !attacker || !victim || room.controlled === socket.id || now-lastCombat < 450) return callback(false);
        const kind = value?.kind;
        let damage = 0, selfDamage = 0, at = victim.position;
        if (kind === 'player') {
            if (attacker.driving || victim.driving || attacker.layer !== victim.layer ||
                distance(attacker.position, victim.position) > 3.6) return callback(false);
        } else if (kind === 'car') {
            if (attacker.driving || attacker.layer !== victim.car?.layer ||
                distance(attacker.position, victim.car.position) > 6.4) return callback(false);
            damage = combatDamage(victim.car.strength, 2.6);
            at = victim.car.position;
        } else if (kind === 'crash') {
            if (!attacker.driving || !attacker.car || attacker.car.layer !== victim.car?.layer ||
                distance(attacker.car.position, victim.car.position) > 7.2 || clamp(value?.speed,0,33) < 2.3) return callback(false);
            const speed = clamp(value.speed,2.3,33);
            damage = combatDamage(victim.car.strength, speed);
            selfDamage = combatDamage(attacker.car.strength, speed);
            at = victim.car.position;
        } else return callback(false);
        const glass = kind === 'car' ? !victim.car.glass : kind === 'crash' && value.speed >= 11;
        if (glass) {
            victim.car.glass = true;
            if (kind === 'crash') attacker.car.glass = true;
        }
        lastCombat = now;
        io.to(room.channel).emit('room:combat', {
            kind, attacker: socket.id, target: value.target, nickname: player().nickname,
            from: attacker.position, at, layer: kind === 'player' ? victim.layer : victim.car.layer,
            damage, selfDamage, glass
        });
        callback(true);
    });

    socket.on('room:impact', (value, callback) => {
        if (typeof callback !== 'function') return;
        const room = current(), state = player()?.state, now = Date.now();
        const origin = point(value?.origin), hit = point(value?.hit), direction = point(value?.direction);
        if (!room || !state || state.driving || room.controlled === socket.id || now-lastWorld < 300 ||
            !LAYERS.has(value?.layer) || state.layer !== value.layer || distance(state.position,origin) > 4 ||
            distance(origin,hit) > 4.4 || !direction || Math.abs(Math.hypot(...direction)-1) > .02 ||
            !['glass','prop','water'].includes(value.kind)) return callback(false);
        lastWorld = now;
        const entry = { id: ++room.impactId, attacker: socket.id, kind: value.kind, layer: value.layer, origin, direction, hit };
        room.impacts.push(entry);
        if (room.impacts.length > 160) room.impacts.shift();
        io.to(room.channel).emit('room:impact', entry);
        callback(true);
    });

    socket.on('room:gift', (value, callback) => {
        if (typeof callback !== 'function') return;
        const room = current(), sender = player()?.state, receiver = target(value?.target)?.state;
        const peer = receiver && io.sockets.sockets.get(value.target), gift = item(value?.item);
        const now = Date.now();
        if (!room || !sender || !peer || gifting || now-lastGift < 500 || !gift ||
            room.controlled === socket.id || room.controlled === peer.id ||
            sender.driving || receiver.driving || sender.layer !== receiver.layer ||
            (gift.complimentary && sender.layer !== 'lower') ||
            distance(sender.position, receiver.position) > 4.1) return callback(false);
        lastGift = now;
        gifting = true;
        const id = socket.id + ':' + now;
        const form = appearance(value.form, gift);
        peer.timeout(3500).emit('room:gift-receive', { id, item: gift, form, nickname: player().nickname }, (error, accepted) => {
            gifting = false;
            callback(!error && accepted === true);
        });
    });
}

module.exports = { item, registerRoomActions, release };
