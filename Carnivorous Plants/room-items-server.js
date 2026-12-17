'use strict';

const NurseryLayout = require('./nursery-layout');
const LAYERS = new Set(['surface', 'lower', 'ocean']);
const ITEM_ID = /^[a-f0-9]{32}$/;
const MAX_ITEMS = 256;
// These are the saved growth and appearance fields, without scene objects or local inventory references.
const PLANT_DATA = 'origin variegated seedVigor seedGrowth lifeStage dead dormant dormantFactor seasonChangedAt diedAt adultNurserySeconds plantedByPlayer naturalOffset feedCount growthBoostUntil dormantSince bitingHamata bitingMeals bitingSize bitingQueuedBlooms bitingHamataSeed bitingHamataSeedling pestInfested shopSeedGrown shopBaby shopLarge retailDisplayScale retailGrowthBias basePlantScale giantScale propagationLocked propagationStage bloomEarned dormancyPruned'.split(' ');
const GROWTH = 'seedling startedAt lastGrowthAt boostStartedAt boostUntil next limit interval duration adultAfter growthRate failureAge hamataFatal lastLeafSize stemHeight stemGeometryHeight nurseryLeaves naturalSeconds adultBloomed babyRetryIn growthBoundsVersion growthPoseVersion dormancySeconds dormancyVisualActive baseFoliageShed dormancyShedThrough'.split(' ');
const BUD = 'started targetSize pitcherBirthAt baseNodeHeight basePitcherY basePitcherScale vineSequence'.split(' ');
const FLOWER = 'startedAt bloomAt blackAt seedReady harvested wilted bitingSeeds'.split(' ');

function fields(source, keys) {
    const result = {};
    for (const key of keys) {
        const value = source?.[key];
        if (typeof value === 'boolean' || typeof value === 'string' && value.length <= 36 ||
            Number.isFinite(value) && Math.abs(value) <= 1e9) result[key] = value;
    }
    return result;
}

function transform(value, positionLimit = 24) {
    const vector = (v, size, min, max) => Array.isArray(v) && v.length === size &&
        v.every(n => Number.isFinite(n) && n >= min && n <= max);
    if (!vector(value?.p, 3, -positionLimit, positionLimit) ||
        !vector(value.q, 4, -1.01, 1.01) || Math.abs(Math.hypot(...value.q) - 1) > .02 ||
        !vector(value.s, 3, .000001, 24)) return null;
    return { p: value.p, q: value.q, s: value.s, visible: value.visible !== false };
}

function plantAppearance(value, species) {
    const pose = transform(value?.pose), node = transform(value?.node);
    if (!pose || !node || !['pot', 'clone', 'bare'].includes(value.container)) return null;
    const state = fields(value.state, GROWTH);
    for (const key of GROWTH) if (!Number.isFinite(state[key]) && typeof state[key] !== 'boolean') delete state[key];
    const next = Math.min(5000, Math.max(0, Math.floor(state.next || 0)));
    Object.assign(state, { seedling: state.seedling === true, next,
        limit: Math.min(next + 24, Math.max(next, Math.floor(state.limit || 0))) });
    const buds = Array.isArray(value.buds) ? value.buds.slice(0, 18).flatMap(bud => {
        const pose = transform(bud?.pose);
        return pose && Number.isInteger(bud.i) && bud.i >= 0 && bud.i <= 5000 ?
            [{ i: bud.i, pose, state: fields(bud.state, BUD), dead: bud.dead === true }] : [];
    }) : [];
    const pitchers = Array.isArray(value.pitchers) ? value.pitchers.slice(0, 16).flatMap(pitcher =>
        Number.isFinite(pitcher?.age) && Math.abs(pitcher.age) < 1e9 ?
            [{ age: pitcher.age, dead: pitcher.dead === true }] : []) : [];
    const data = fields(value.data, PLANT_DATA);
    data.owned = true;
    data.bitingHamata = species === 'hamata' && data.bitingHamata === true;
    const flower = value.flower && fields(value.flower, FLOWER);
    const bitePose = data.bitingHamata && transform(value.bite?.pose);
    const bite = bitePose && Array.isArray(value.bite.joints) && value.bite.joints.length === 3 &&
        value.bite.joints.every(n => Number.isFinite(n) && Math.abs(n) <= 10) ? {
            pose: bitePose, joints: value.bite.joints,
            size: Number.isFinite(value.bite.size) ? Math.min(20, Math.max(.01, value.bite.size)) : 1
        } : undefined;
    return {
        species, container: value.container, pose, node, data, model: {}, state, buds, pitchers,
        vineSeed: Number.isFinite(value.vineSeed) ? value.vineSeed : undefined,
        flower: Number.isFinite(flower?.startedAt) && Number.isFinite(flower?.blackAt) ? flower : undefined,
        snap: Number.isFinite(value.snap) && Math.abs(value.snap) < 1e9 ? value.snap : undefined, bite
    };
}

function appearance(value, item) {
    if (item.kind === 'plant') return plantAppearance(value, item.species);
    if (item.kind === 'tray') {
        if (!Array.isArray(value) || value.length !== item.count) return null;
        const clones = value.map(clone => plantAppearance(clone, item.species));
        return clones.every(Boolean) ? clones : null;
    }
    return null;
}

function closeEnough(a, b, reach) {
    return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) <= reach;
}

function registerRoomItems(io, socket, { point, item }) {
    const context = () => {
        const room = socket.data.room;
        return { room, member: room?.players.get(socket.id) };
    };
    const canReach = (member, layer, position, reach) => member?.state &&
        !member.state.driving && member.state.layer === layer && closeEnough(member.state.position, position, reach);
    const broadcast = (room, entry) => io.to(room.channel).emit('room:item:placed', room.code, entry);
    let windowStarted = 0, writes = 0;

    socket.on('room:item:place', (value, reply) => {
        if (typeof reply !== 'function') return;
        const { room, member } = context();
        if (!room || !member || room.controlled === socket.id || typeof value?.id !== 'string' ||
            !ITEM_ID.test(value.id) || !LAYERS.has(value.layer)) return reply(false);
        const now = Date.now();
        if (now - windowStarted >= 1000) { windowStarted = now; writes = 0; }
        if (++writes > 32) return reply(false);
        const previous = room.items.get(value.id);
        if (previous && previous.ownerId !== member.ownerId) return reply(false);
        const position = point(value.position), pose = position && transform({ p: position, q: value.rotation, s: value.scale }, 12000);
        if (position && NurseryLayout.privateAt(position)) {
            if (previous) {
                room.items.delete(value.id);
                io.to(room.channel).emit('room:item:removed', room.code, value.id);
            }
            return reply(false);
        }
        const marker = value.item?.kind === 'seed-marker';
        const details = marker ? item({ kind: 'seeds', species: value.item.species }) : item(value.item);
        if (marker && details) details.kind = 'seed-marker';
        const sprouted = previous?.item.kind === 'seed-marker' && details?.kind === 'plant' &&
            previous.item.species === details.species;
        if (!pose || !details || previous && ((!sprouted && previous.item.kind !== details.kind) || previous.layer !== value.layer) ||
            details.complimentary && value.layer !== 'lower') return reply(false);
        if (!previous && room.items.size >= MAX_ITEMS) return reply(false);
        const form = appearance(value.form, details);
        if (['plant', 'tray'].includes(details.kind) && !form) return reply(false);
        const entry = {
            id: value.id, layer: value.layer, position, rotation: pose.q, scale: pose.s, item: details, form,
            ownerId: member.ownerId, ownerName: member.nickname
        };
        room.items.set(entry.id, entry);
        broadcast(room, entry);
        reply(true);
    });

    socket.on('room:item:take', (id, reply) => {
        if (typeof reply !== 'function') return;
        const { room, member } = context(), entry = room?.items.get(id);
        if (!entry || entry.item.kind === 'seed-marker' || entry.ownerId !== member?.ownerId || room.controlled === socket.id ||
            !canReach(member, entry.layer, entry.position, 5.8)) return reply(null);
        room.items.delete(id);
        io.to(room.channel).emit('room:item:removed', room.code, id);
        reply(entry);
    });

    socket.on('room:item:remove', (id, reply) => {
        if (typeof reply !== 'function') return;
        const { room, member } = context(), entry = room?.items.get(id);
        if (!entry || entry.ownerId !== member?.ownerId) return reply(false);
        room.items.delete(id);
        io.to(room.channel).emit('room:item:removed', room.code, id);
        reply(true);
    });

    socket.on('room:item:gift', (value, reply) => {
        if (typeof reply !== 'function') return;
        const { room, member } = context(), entry = room?.items.get(value?.id);
        const recipient = room?.players.get(value?.target);
        if (!entry || entry.item.kind === 'seed-marker' || entry.ownerId !== member?.ownerId || !recipient || member.ownerId === recipient.ownerId ||
            room.controlled === socket.id || room.controlled === recipient.id ||
            !canReach(member, entry.layer, entry.position, 4) ||
            !canReach(recipient, entry.layer, entry.position, 6) ||
            !closeEnough(member.state.position, recipient.state.position, 5))
            return reply(false);
        entry.ownerId = recipient.ownerId;
        entry.ownerName = recipient.nickname;
        broadcast(room, entry);
        io.to(recipient.id).emit('room:item:received', room.code, member.nickname);
        reply(true);
    });
}

module.exports = { appearance, registerRoomItems };
