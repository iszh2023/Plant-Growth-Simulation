"""Run against the Node server with Python Playwright installed."""
import os
from uuid import uuid4

from playwright.sync_api import sync_playwright

URL = os.environ.get("TEST_BASE_URL", "http://127.0.0.1:3000").rstrip("/") + "/"
INIT = """
let locked = null;
Object.defineProperty(document, 'pointerLockElement', { get: () => locked });
Element.prototype.requestPointerLock = function () {
    locked = this;
    document.dispatchEvent(new Event('pointerlockchange'));
    return Promise.resolve();
};
document.exitPointerLock = () => {
    locked = null;
    document.dispatchEvent(new Event('pointerlockchange'));
};
window.addEventListener('DOMContentLoaded', () => {
    const Renderer = THREE.WebGLRenderer;
    THREE.WebGLRenderer = function (options) {
        const renderer = new Renderer(options);
        renderer.render = () => {};
        return renderer;
    };
});
"""

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(args=["--enable-unsafe-swiftshader"])
    errors = []
    def open_menu():
        ctx = browser.new_context(viewport={"width": 1280, "height": 870})
        ctx.add_init_script(INIT)
        page = ctx.new_page()
        page.on("pageerror", lambda error: errors.append(error.stack))
        page.on("console", lambda message: print(message.text, flush=True) if "Game load failed" in message.text else None)
        page.goto(URL, timeout=60000)
        return page

    host = open_menu()
    friend = open_menu()
    room_name = "Fern Garden test " + uuid4().hex[:6]
    for label in ("Create server", "Join server", "Make private collection", "Load private collection"):
        assert host.get_by_role("button", name=label, exact=True).is_visible()
    friend.get_by_role("button", name="Join server", exact=True).click()
    live_servers = friend.get_by_role("region", name="Live servers")
    live_servers.wait_for()
    host.get_by_role("button", name="Create server", exact=True).click()
    server_setup = host.get_by_role("dialog", name="Create server")
    server_setup.get_by_label("Player name").fill("Rowan")
    server_setup.get_by_label("Server name").fill(room_name)
    server_setup.get_by_label("List this server publicly").check()
    server_setup.get_by_role("button", name="Create server").click()
    host.wait_for_function("!!window.activeNurseryGame?.multiplayer?.room")
    code = host.evaluate("activeNurseryGame.multiplayer.room.code")

    live_servers.get_by_role("button", name="Join " + room_name).wait_for()
    assert live_servers.get_by_text("1 of 12 players").is_visible()
    friend.get_by_role("dialog", name="Join server").get_by_label("Player name").fill("Casey")
    live_servers.get_by_role("button", name="Join " + room_name).click()
    friend.wait_for_function(
        "(code) => window.activeNurseryGame?.multiplayer?.room?.code === code "
        "&& !activeNurseryGame.multiplayer.open",
        arg=code,
    )
    friend.wait_for_function("activeNurseryGame.multiplayer.peers.size === 1")
    host.wait_for_function("activeNurseryGame.multiplayer.peers.size === 1")
    friend.get_by_role("button", name="Room " + code).click()
    print("PASS the four menu buttons are visible, and a server created from the menu appears for another player", flush=True)

    host.get_by_label("Message").fill("Meet at the greenhouse")
    host.get_by_role("button", name="Send", exact=True).click()
    friend.get_by_role("log", name="Room chat").get_by_text("Meet at the greenhouse", exact=False).wait_for()
    friend.get_by_role("button", name="Close multiplayer").click()
    host.get_by_role("button", name="Close multiplayer").click()

    safe_spot = "activeNurseryGame.camera.position.set(5,2,8);activeNurseryGame.camera.lookAt(5,2,6)"
    host.evaluate(safe_spot)
    host.locator("#three-canvas").click(position={"x": 368, "y": 290})
    friend.wait_for_function("""() => {
        const peer=[...activeNurseryGame.multiplayer.peers.values()][0];
        return peer.avatar.root.visible && Math.abs(peer.state.position[2]-8)<.05;
    }""")
    host.keyboard.down("w")
    host.wait_for_function("activeNurseryGame.camera.position.z < 7")
    host.keyboard.up("w")
    friend.wait_for_function("[...activeNurseryGame.multiplayer.peers.values()][0].avatar.root.position.z < 7.2")
    assert abs(host.evaluate("activeNurseryGame.multiplayer.roomSeconds(performance.now())") -
               friend.evaluate("activeNurseryGame.multiplayer.roomSeconds(performance.now())")) < 2
    print("PASS named avatars, chat, walking and shared room time", flush=True)

    assert host.evaluate("""() => {
        const d=activeNurseryGame.city.neighborhood.driving;
        d.position.set(18,.04,14);
        d.car.root.rotation.y=0;
        d.updateParkedBox();
        d.enter();
        return d.driving;
    }""")
    host.keyboard.down("w")
    host.wait_for_function("activeNurseryGame.city.neighborhood.driving.position.z > 14.6")
    host.keyboard.up("w")
    friend.wait_for_function("""() => {
        const peer=[...activeNurseryGame.multiplayer.peers.values()][0];
        return peer.state.driving && !peer.avatar.root.visible && peer.car.model.root.visible &&
            peer.car.model.root.position.z > 14.5;
    }""")
    host.keyboard.press("f")
    friend.wait_for_function("[...activeNurseryGame.multiplayer.peers.values()][0].car?.model.lamps.on")
    host.keyboard.down("s")
    friend.wait_for_function("[...activeNurseryGame.multiplayer.peers.values()][0].car?.model.lamps.braking")
    host.keyboard.up("s")
    friend.wait_for_function("![...activeNurseryGame.multiplayer.peers.values()][0].car?.model.lamps.braking")
    print("PASS a second browser receives and renders the moving vehicle", flush=True)
    host.evaluate("activeNurseryGame.city.neighborhood.driving.exit()")
    friend.wait_for_function("""() => {
        const peer=[...activeNurseryGame.multiplayer.peers.values()][0];
        return !peer.state.driving && peer.car?.label.visible;
    }""")
    assert friend.evaluate("""() => {
        const game=activeNurseryGame, peer=[...game.multiplayer.peers.values()][0];
        const vehicle=peer.car.model, neighborhood=game.city.neighborhood, driving=neighborhood.driving;
        const ownCar=driving.car;
        const canBorrow=driving.borrow(vehicle,0,()=>{});
        const consideredForPlanting=game.seeds.surfaceCandidates().some(mesh=>{
            for(let object=mesh;object;object=object.parent)if(object===vehicle.root)return true;
            return false;
        });
        const canDrag=neighborhood.admin.entities('surface').some(({root})=>root===vehicle.root);
        return vehicle.root.userData.remotePlayerId===peer.id&&!canBorrow&&!consideredForPlanting&&!canDrag&&
            driving.car===ownCar&&!driving.driving;
    }""")
    host.evaluate("""() => {
        const game=activeNurseryGame, model=game.market.makePlant('hamata');
        model.userData.pottedPlant.userData.owned=true;
        game.scene.add(model);model.position.set(92,0,62);game.market.placedPots.push(model);
    }""")
    assert friend.evaluate("""() => {
        const game=activeNurseryGame;
        game.camera.position.set(92,2,64);game.camera.lookAt(92,.5,62);
        return !game.market.grabPlacedPlant()&&!game.market.held;
    }""")
    assert host.evaluate("""activeNurseryGame.market.placedPots.some(pot=>
        pot.position.x===92&&pot.position.z===62&&pot.userData.pottedPlant.userData.owned)""")
    print("PASS another player cannot drive your car or take your plant", flush=True)
    host.keyboard.press("j")
    host.get_by_role("button", name="Leave server").click()
    host.wait_for_function("!activeNurseryGame.multiplayer.room")
    friend.wait_for_function("activeNurseryGame.multiplayer.peers.size === 0")
    questions = []
    def answer(dialog, accept=False):
        questions.append(dialog.message)
        dialog.accept() if accept else dialog.dismiss()

    friend.once("dialog", answer)
    friend.locator(".menu-btn").click()
    friend.wait_for_function("!activeNurseryGame.multiplayer.leaving")
    assert friend.evaluate("!!activeNurseryGame.multiplayer.room && !activeNurseryGame.paused")
    assert questions == ["Are you sure you want to leave this server? Doing so will result in the server ending."]

    host.get_by_role("button", name="Close multiplayer").click()
    host.locator(".menu-btn").click()
    host.get_by_role("button", name="Join server", exact=True).click()
    join_dialog = host.get_by_role("dialog", name="Join server")
    join_dialog.get_by_label("Server code").fill(code)
    join_dialog.get_by_role("button", name="Join server", exact=True).click()
    host.wait_for_function("code => activeNurseryGame.multiplayer.room?.code === code", arg=code)
    host.locator(".menu-btn").click()
    host.get_by_role("button", name="Join server", exact=True).click()
    host.get_by_role("region", name="Live servers").get_by_text(room_name, exact=True).wait_for()

    friend.get_by_role("button", name="Room " + code).click()
    friend.once("dialog", lambda dialog: answer(dialog, True))
    friend.get_by_role("button", name="Leave server").click()
    friend.wait_for_function("!activeNurseryGame.multiplayer.room")
    assert len(questions) == 2
    host.get_by_role("region", name="Live servers").get_by_text(room_name, exact=True).wait_for(state="detached")
    assert not errors, errors
    print("PASS joining by code, leaving while others stay, and both answers to the final-player warning", flush=True)
    browser.close()
