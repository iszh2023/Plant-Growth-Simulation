// Room membership and presence live on the server. The nursery simulation stays local.
class CityMultiplayer {
    constructor({ game, display, controls, stopMovement, capture }) {
        Object.assign(this, { game, display, controls, stopMovement, capture });
        const { city, surfaceWorld, market, ocean } = game;
        this.models = city.neighborhood.models;
        this.rig = city.residents;
        this.layers = Object.fromEntries(Object.entries({
            surface: surfaceWorld, lower: market.root, ocean: ocean.root
        }).map(([layer, parent]) => {
            const root = new THREE.Group();
            root.name = 'Multiplayer avatars and vehicles';
            parent.add(root);
            return [layer, root];
        }));
        this.peers = new Map();
        this.since = 0;
        this.lastSent = -Infinity;
        this.request = 0;
        let session;
        try { session = sessionStorage.getItem('city-room-session'); } catch {}
        if (!session) {
            session = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
        }
        try { sessionStorage.setItem('city-room-session', session); } catch {}
        this.socket = window.io({ autoConnect: false, reconnectionDelay: 1000, reconnectionDelayMax: 8000, auth: {session} });
        this.makePanel();
        this.play = new CityMultiplayerPlay(this);
        this.items = new CityMultiplayerItems(this);
        this.listen();
    }

    get open() { return this.dialog.open || Boolean(this.play?.open || this.items?.dialog.open); }

    makePanel() {
        this.button = document.createElement('button');
        this.button.className = 'game-travel-btn game-multiplayer-btn';
        this.button.type = 'button';
        this.button.textContent = 'Multiplayer';
        this.button.title = 'Open multiplayer (J)';
        this.button.addEventListener('click', () => this.openPanel());
        this.display.append(this.button);

        this.dialog = document.createElement('dialog');
        this.dialog.className = 'city-multiplayer-panel';
        this.dialog.setAttribute('aria-labelledby', 'city-multiplayer-title');
        this.dialog.innerHTML = `
            <header><h2 id="city-multiplayer-title">Multiplayer</h2><button type="button" data-close aria-label="Close multiplayer">×</button></header>
            <div data-lobby>
                <label>Player name <input data-name maxlength="20" placeholder="Your name" autocomplete="nickname"></label>
                <form data-create>
                    <label>Room name <input data-room-name maxlength="36" placeholder="Optional"></label>
                    <label class="multiplayer-check"><input type="checkbox" data-public> List this room publicly</label>
                    <button type="submit">Create room</button>
                </form>
                <form data-join class="multiplayer-inline">
                    <label>Room code <input data-code maxlength="10" placeholder="Enter a code" autocomplete="off" spellcheck="false"></label>
                    <button type="submit">Join room</button>
                </form>
                <section aria-label="Public rooms">
                    <div class="multiplayer-inline"><h3>Public rooms</h3><button type="button" data-refresh>Refresh</button></div>
                    <ul data-rooms></ul>
                </section>
            </div>
            <div data-room hidden>
                <div class="multiplayer-inline">
                    <p data-room-label></p><button type="button" data-copy>Copy invite link</button>
                </div>
                <p data-roster></p>
                <div class="multiplayer-chat" data-chat role="log" aria-label="Room chat" tabindex="0"></div>
                <form data-message class="multiplayer-inline">
                    <label>Message <input data-text maxlength="180" autocomplete="off"></label>
                    <button type="submit">Send</button>
                </form>
                <section data-room-admin aria-label="Room admin" hidden></section>
                <button type="button" data-leave>Leave room</button>
            </div>
            <p data-status role="status"></p>`;
        this.display.append(this.dialog);

        const get = query => this.dialog.querySelector(query);
        this.lobby = get('[data-lobby]');
        this.roomPanel = get('[data-room]');
        this.status = get('[data-status]');
        this.roomList = get('[data-rooms]');
        this.chat = get('[data-chat]');
        this.nickname = get('[data-name]');
        this.code = get('[data-code]');
        this.message = get('[data-text]');
        try { this.nickname.value = localStorage.getItem('city-multiplayer-name') || ''; } catch {}
        const invite = new URLSearchParams(location.search).get('room') || '';
        if (/^[A-F0-9]{10}$/i.test(invite)) {
            this.code.value = invite.toUpperCase();
            this.button.textContent = 'Join invited room';
        }

        get('[data-close]').onclick = () => this.close(true);
        get('[data-refresh]').onclick = () => this.refreshRooms();
        get('[data-copy]').onclick = () => this.copyInvite();
        get('[data-leave]').onclick = () => this.leaveRoom();
        get('[data-create]').onsubmit = event => {
            event.preventDefault();
            this.enterRoom('room:create', { name: get('[data-room-name]').value, public: get('[data-public]').checked });
        };
        get('[data-join]').onsubmit = event => {
            event.preventDefault();
            this.enterRoom('room:join', { code: this.code.value.trim() });
        };
        get('[data-message]').onsubmit = event => {
            event.preventDefault();
            this.sendChat();
        };
        this.dialog.addEventListener('cancel', event => {
            event.preventDefault();
            this.close(true);
        });
        document.addEventListener('keydown', event => {
            if (event.code !== 'KeyJ' || event.repeat || this.open || this.game.paused ||
                this.game.menus.blocking || event.target.matches?.('input, textarea, select')) return;
            event.preventDefault();
            this.openPanel();
        });
        if (invite) this.status.textContent = 'Enter your name to join the invited room.';
    }

    openPanel() {
        if (this.open || this.game.paused) return;
        this.game.menus.closeOtherPanels();
        this.game.menus.closeTravel(false);
        this.game.menus.toggleHelp(false);
        this.relock = this.controls.isLocked;
        this.stopMovement();
        this.controls.unlock();
        this.dialog.showModal();
        (this.room ? this.message : this.nickname).focus();
        if (!this.socket.connected) {
            this.status.textContent = 'Connecting to multiplayer…';
            this.socket.connect();
        } else if (!this.room) this.refreshRooms();
    }

    close(relock) {
        this.items?.closeGift(relock);
        if (this.play?.open) this.play.close(relock);
        if (!this.dialog.open) return;
        this.dialog.close();
        if (relock && this.relock) this.controls.lock();
    }

    listen() {
        this.socket.on('connect', () => {
            if (this.pendingMenuJoin) this.completeMenuJoin();
            else if (this.joined) this.enterRoom('room:join', this.joined, { reconnect: true });
            else {
                this.status.textContent = 'Create a room or join friends with a room code.';
                if (this.open) this.refreshRooms();
            }
        });
        this.socket.on('connect_error', () => {
            this.status.textContent = 'Multiplayer is connecting. The server may still be starting.';
        });
        this.socket.on('disconnect', () => {
            this.status.textContent = this.joined ? 'Connection interrupted. Trying to rejoin…' : 'Disconnected from multiplayer.';
            this.play.clearRoom();
            this.items.clear();
            this.clearPeers();
            this.updateRoster();
        });
        this.socket.on('player:joined', player => {
            this.addPeer(player);
            this.updateRoster();
        });
        this.socket.on('player:left', id => {
            this.removePeer(id);
            this.updateRoster();
        });
        this.socket.on('player:update', update => {
            const peer = this.peers.get(update.id);
            if (peer) peer.state = update.state;
        });
        this.socket.on('room:time', ({code, elapsed}) => {
            if (code === this.room?.code) this.since = performance.now() - elapsed;
        });
        this.socket.on('room:chat', ({ nickname, text }) => {
            const line = document.createElement('p');
            const author = document.createElement('strong');
            author.textContent = nickname + ' · ';
            line.append(author, document.createTextNode(text));
            this.chat.append(line);
            if (this.chat.childElementCount > 40) this.chat.firstElementChild.remove();
            this.chat.scrollTop = this.chat.scrollHeight;
        });
    }

    joinFromMenu(code, nickname) {
        this.nickname.value = nickname;
        this.code.value = code;
        this.pendingMenuJoin = { code, nickname };
        this.openPanel();
        if (this.socket.connected) this.completeMenuJoin();
    }

    completeMenuJoin() {
        const values = this.pendingMenuJoin;
        this.pendingMenuJoin = null;
        this.enterRoom('room:join', values, { fromMenu: true });
    }

    enterRoom(event, values, { reconnect = false, fromMenu = false } = {}) {
        if (!this.socket.connected) {
            this.status.textContent = 'Connecting to multiplayer…';
            this.socket.connect();
            return;
        }
        const nickname = (values.nickname ?? this.nickname.value).trim();
        if (!nickname) {
            this.status.textContent = 'Enter a player name.';
            this.nickname.focus();
            return;
        }
        const request = ++this.request;
        this.status.textContent = reconnect ? 'Rejoining your room…' : 'Opening room…';
        this.socket.timeout(5000).emit(event, { ...values, nickname }, (error, result) => {
            if (request !== this.request) return;
            if (error || result?.error || !result?.room) {
                if (reconnect && result?.error) {
                    this.joined = null;
                    this.room = null;
                    this.renderRoom();
                    if (this.open) this.refreshRooms();
                }
                this.status.textContent = result?.error ?? 'Room request timed out. Try again.';
                return;
            }
            if (!reconnect) { this.chat.replaceChildren();this.play.clearRoom(); }
            this.room = result.room;
            this.items.join(result.ownerId, result.items || []);
            this.hostId = result.hostId;
            this.admin = result.admin;
            if (!this.admin) this.game.city.admin.reportLogin();
            for (const effect of result.impacts || []) this.play.addImpact(effect);
            this.joined = { code: this.room.code, nickname };
            this.since = performance.now() - (result.clockElapsed ?? result.age);
            this.lastSent = -Infinity;
            this.clearPeers();
            for (const player of result.players) this.addPeer(player);
            try { localStorage.setItem('city-multiplayer-name', nickname); } catch {}
            this.status.textContent = 'Connected.';
            this.renderRoom();
            if (fromMenu) this.close(false);
        });
    }

    leaveRoom(notify = true) {
        this.request++;
        if (notify) this.socket.emit('room:leave');
        this.play.clearRoom();
        this.items.clear();
        this.room = null;
        this.joined = null;
        this.clearPeers();
        this.renderRoom();
        this.status.textContent = 'Left the room.';
        if (this.open) this.refreshRooms();
    }

    async copyInvite() {
        if (!this.room) return;
        const link = new URL(location.pathname, location.origin);
        link.searchParams.set('room', this.room.code);
        try {
            await navigator.clipboard.writeText(link.href);
            this.status.textContent = 'Invite link copied.';
        } catch {
            this.status.textContent = 'Share room code ' + this.room.code + '.';
        }
    }

    sendChat() {
        const text = this.message.value.trim();
        if (!text || !this.room || !this.socket.connected) return;
        this.socket.timeout(3000).emit('room:chat', text, (error, sent) => {
            if (error || !sent) this.status.textContent = 'Message was not sent. Wait a moment and try again.';
            else if (this.message.value.trim() === text) this.message.value = '';
            if (!error && sent) this.status.textContent = 'Connected.';
        });
    }

    refreshRooms() {
        if (!this.socket.connected) return;
        this.socket.timeout(4000).emit('rooms:list', (error, rooms) => {
            if (error || this.room) return;
            this.roomList.replaceChildren();
            if (!rooms.length) {
                const item = document.createElement('li');
                item.textContent = 'No public rooms are open.';
                this.roomList.append(item);
            }
            for (const room of rooms) {
                const item = document.createElement('li'), button = document.createElement('button');
                button.type = 'button';
                button.textContent = room.name + ' · ' + room.count + '/' + room.capacity;
                button.disabled = room.count >= room.capacity;
                button.onclick = () => this.enterRoom('room:join', { code: room.code });
                item.append(button);
                this.roomList.append(item);
            }
        });
    }

    renderRoom() {
        this.lobby.hidden = Boolean(this.room);
        this.roomPanel.hidden = !this.room;
        this.button.textContent = this.room ? 'Room ' + this.room.code : 'Multiplayer';
        this.dialog.querySelector('[data-room-label]').textContent = this.room ?
            this.room.name + ' · ' + this.room.code : '';
        this.updateRoster();
        if (this.dialog.open) (this.room ? this.message : this.nickname).focus();
    }

    updateRoster() {
        this.play?.renderAdmin();
        if (!this.room) return;
        const names = [...this.peers.values()].map(peer => peer.nickname);
        this.dialog.querySelector('[data-roster]').textContent = 'In this room · You' + (names.length ? ', ' + names.join(', ') : '');
    }

    addPeer(player) {
        this.removePeer(player.id);
        const seed = [...player.id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
        const avatar = this.rig.person([0xdbad87, 0x8c5a40, 0xb77f56, 0xf0cbae][seed % 4],
            0x47392d, [0x5e8a81, 0x786786, 0x567994, 0xaa684b, 0x9c8849][seed % 5], 1.76, seed);
        this.rig.allPeople.delete(avatar);
        avatar.root.name = player.nickname;
        avatar.root.userData.remotePlayerId = player.id;
        avatar.root.visible = false;

        const label = this.nameplate(player.nickname, player.admin);
        avatar.root.add(label);
        label.position.y = 2.13;
        this.peers.set(player.id, {
            id: player.id, nickname: player.nickname, admin: Boolean(player.admin), state: player.state, chosenLayer: null, avatar, label, car: null
        });
    }

    updateBadge(id, admin) {
        const peer = this.peers.get(id);
        if (!peer || peer.admin === admin) return;
        const old = peer.label, label = this.nameplate(peer.nickname,admin);
        (old.parent || peer.avatar.root).add(label);
        label.position.copy(old.position);
        old.parent?.remove(old);old.material.map.dispose();old.material.dispose();
        peer.label = label;peer.admin = admin;
    }

    nameplate(text, admin = false) {
        if (admin) text += ' · Admin';
        const canvas = document.createElement('canvas');
        canvas.width = 384;
        canvas.height = 72;
        const ctx = canvas.getContext('2d');
        ctx.font = '600 34px system-ui, sans-serif';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#152e29';
        const width = Math.min(canvas.width, ctx.measureText(text).width + 28);
        ctx.fillRect((canvas.width - width) / 2, 7, width, 58);
        ctx.fillStyle = admin ? '#ff7777' : '#f8f1dd';
        ctx.fillText(text, canvas.width / 2, 36, width - 24);
        const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), depthWrite: false }));
        label.scale.set(2.6, .49, 1);
        return label;
    }

    makeCar(style, owner, nickname) {
        const model = this.models.car(style, 0xffffff);
        model.root.userData.remotePlayerId = owner;
        const base = this.models.paint(0xffffff);
        const paint = base.clone();
        const shared = new Set([this.models.unit, this.models.wheel, this.models.hub]);
        for (const profiles of [this.models.profiles, this.models.styled]) {
            if (profiles) for (const shapes of profiles.values()) {
                for (const geometry of Object.values(shapes)) shared.add(geometry);
            }
        }
        model.root.traverse(object => {
            if (object.material === base) object.material = paint;
        });
        const label = this.nameplate(nickname + '’s car');
        label.position.y = 2.5;
        model.root.add(label);
        return { model, paint, shared, style, label, layer: null };
    }

    dropCar(peer) {
        if (!peer.car) return;
        const { model, paint, shared, label } = peer.car;
        model.root.parent?.remove(model.root);
        model.root.traverse(object => {
            if (object.isMesh && !shared.has(object.geometry)) object.geometry.dispose();
        });
        paint.dispose();
        label.material.map.dispose();
        label.material.dispose();
        peer.car = null;
    }

    removePeer(id) {
        const peer = this.peers.get(id);
        if (!peer) return;
        this.dropCar(peer);
        this.play?.clearHeldVisual(peer);
        this.play?.dropBubble(peer);
        peer.avatar.root.parent?.remove(peer.avatar.root);
        peer.label.material.map.dispose();
        peer.label.material.dispose();
        this.peers.delete(id);
    }

    clearPeers() {
        for (const id of this.peers.keys()) this.removePeer(id);
    }

    place(root, parent, coordinates, heading, blend, snap) {
        const goal = new THREE.Vector3().fromArray(coordinates);
        parent.updateWorldMatrix(true, false);
        parent.worldToLocal(goal);
        if (root.parent !== parent) { parent.add(root); snap = true; }
        if (snap || root.position.distanceToSquared(goal) > 36) {
            root.position.copy(goal);
            root.rotation.y = heading;
        } else {
            root.position.lerp(goal, blend);
            const turn = heading - root.rotation.y;
            root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * blend;
        }
    }

    renderPeer(peer, layer, dt, now) {
        const { state, avatar, label } = peer;
        avatar.root.visible = Boolean(state && state.layer === layer && !state.driving && peer.id !== this.play.controlling?.id);
        if (avatar.root.visible) {
            const changingLayer = peer.chosenLayer !== state.layer;
            this.place(avatar.root, this.layers[state.layer], state.position, state.heading, 1 - Math.exp(-15 * dt), changingLayer);
            peer.chosenLayer = state.layer;
            avatar.root.scale.y = state.crouched ? .73 : 1;
            this.rig.animate(avatar, state.moving, dt, now);
        }

        const parked = state?.car;
        const seeCar = Boolean(parked && parked.layer === layer);
        if (!seeCar) {
            if (peer.car) peer.car.model.root.visible = false;
            if (label.parent !== avatar.root) {
                avatar.root.add(label);
                label.position.y = 2.13;
            }
            return;
        }
        if (peer.car?.style !== parked.style) {
            this.dropCar(peer);
            peer.car = this.makeCar(parked.style, peer.id, peer.nickname);
        }
        const { model, paint, label: parkedLabel } = peer.car, root = model.root;
        parkedLabel.visible = !state.driving;
        model.bumper.rotation.z = (parked.condition||0)*.0042;
        this.models.setGlass(model, Boolean(parked.glass));
        paint.color.set(parked.paint);
        root.scale.setScalar({ compact: .86, standard: 1, large: 1.17 }[parked.size]);
        root.visible = true;
        const previous = root.position.clone();
        const newLayer = peer.car.layer !== parked.layer;
        this.place(root, this.layers[parked.layer], parked.position, parked.heading, 1 - Math.exp(-15 * dt), newLayer);
        peer.car.layer = parked.layer;
        root.rotation.x = parked.pitch;
        if (!newLayer) {
            const dx = root.position.x - previous.x, dz = root.position.z - previous.z;
            const rolling = Math.sin(root.rotation.y) * dx + Math.cos(root.rotation.y) * dz;
            if (Math.abs(rolling) < 2) this.models.roll(model, rolling);
        }
        const labelParent = state.driving ? root : avatar.root;
        if (label.parent !== labelParent) labelParent.add(label);
        label.position.y = state.driving ? 2.5 : 2.13;
    }

    roomSeconds(now) {
        return this.room && this.socket.connected ? Math.max(0, (now - this.since) / 1000) : null;
    }

    setAway() {
        if (this.room && this.socket.connected) this.socket.emit('player:away');
        this.lastSent = -Infinity;
    }

    update(layer, dt, now) {
        if (!this.room || !this.socket.connected) return;
        if (!layer && this.lastSent !== -Infinity) this.setAway();
        if (layer && now - this.lastSent >= 83) {
            this.lastSent = now;
            this.socket.volatile.emit('player:update', this.capture(layer));
        }
        const displayLayer = this.play.viewedPlayer?.layer || layer;
        for (const peer of this.peers.values()) {
            this.renderPeer(peer, displayLayer, dt, now);
            this.play.renderPeer(peer, now);
        }
        this.play.update(layer, now);
        this.items.update(now);
    }
}


class CityPublicServers {
    constructor(menu, section) {
        this.menu = menu;
        this.section = section;
        this.status = section.querySelector('[data-directory-status]');
        this.list = section.querySelector('[data-directory-rooms]');
        this.nickname = section.querySelector('#server-player-name');
        this.joining = false;
        this.rooms = [];
        this.socket = window.io({ autoConnect: false, reconnectionDelay: 1000, reconnectionDelayMax: 8000 });

        section.hidden = false;
        document.getElementById('public-servers-link').hidden = false;

        this.socket.on('connect', () => this.socket.emit('rooms:subscribe'));
        this.socket.on('rooms:updated', rooms => {
            this.rooms = rooms;
            this.renderRooms();
        });
        const unavailable = () => {
            if (this.menu.classList.contains('hidden')) return;
            this.rooms = [];
            this.renderRooms();
            this.status.textContent = 'Connecting to multiplayer…';
        };
        this.socket.on('disconnect', unavailable);
        this.socket.on('connect_error', unavailable);
        const observer = new MutationObserver(() => this.updateConnection());
        observer.observe(menu, { attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
        this.updateConnection();
    }

    updateConnection() {
        if (this.menu.hidden || getComputedStyle(this.menu).display === 'none') {
            this.socket.disconnect();
            this.rooms = [];
            return;
        }
        if (this.socket.active) return;
        try { this.nickname.value = localStorage.getItem('city-multiplayer-name') || this.nickname.value; } catch {}
        this.status.textContent = 'Connecting to multiplayer…';
        this.list.replaceChildren();
        this.socket.connect();
    }

    renderRooms() {
        const focus = this.list.contains(document.activeElement) ? document.activeElement.dataset.roomCode : null;
        this.list.replaceChildren();
        this.status.textContent = this.joining ? 'Starting the game…' : this.rooms.length ? '' : 'No public servers are open.';
        for (const room of this.rooms) {
            const item = document.createElement('li');
            const name = document.createElement('h3');
            const count = document.createElement('p');
            const button = document.createElement('button');
            name.textContent = room.name;
            count.textContent = room.count + ' of ' + room.capacity + ' players';
            button.type = 'button';
            button.dataset.roomCode = room.code;
            button.textContent = room.count >= room.capacity ? 'Full' : 'Join';
            button.setAttribute('aria-label', button.textContent + ' ' + room.name);
            button.disabled = this.joining || room.count >= room.capacity;
            button.onclick = () => this.join(room.code);
            item.append(name, count, button);
            this.list.append(item);
            if (focus === room.code && !button.disabled) button.focus({ preventScroll: true });
        }
    }

    async join(code) {
        if (this.joining) return;
        const nickname = this.nickname.value.trim();
        if (!nickname) {
            this.status.textContent = 'Enter a player name to join.';
            this.nickname.focus();
            return;
        }
        this.joining = true;
        this.renderRooms();
        let multiplayer;
        try {
            if (await window.startQuickGame()) multiplayer = window.activeNurseryGame?.multiplayer;
        } catch (error) {
            console.error('Could not start a multiplayer game:', error);
        } finally {
            this.joining = false;
            this.renderRooms();
        }
        if (multiplayer) multiplayer.joinFromMenu(code, nickname);
        else this.status.textContent = 'Could not open the game. Try joining again.';
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const menu = document.getElementById('main-menu'), section = document.getElementById('public-servers');
    if (window.io && menu && section) new CityPublicServers(menu, section);
});
