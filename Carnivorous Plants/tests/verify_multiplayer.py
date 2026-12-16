"""Run against the Node server with Python Playwright installed."""
import os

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
    def start(name, invite=""):
        ctx = browser.new_context(viewport={"width": 1280, "height": 870})
        ctx.add_init_script(INIT)
        page = ctx.new_page()
        page.on("pageerror", lambda error: errors.append(error.stack))
        page.on("console", lambda message: print(message.text, flush=True) if "Game load failed" in message.text else None)
        page.goto(URL + invite, timeout=60000)
        page.get_by_role("button", name="Start New Collection", exact=True).click()
        page.locator("#collection-name").fill(name)
        page.select_option("#difficulty", "easy")
        page.get_by_role("button", name="Create Collection", exact=True).click()
        page.wait_for_function("!!window.activeNurseryGame?.multiplayer")
        page.get_by_role("button", name="Join invited room" if invite else "Multiplayer", exact=True).click()
        page.get_by_label("Player name").fill(name)
        page.wait_for_function("activeNurseryGame.multiplayer.socket.connected")
        return page

    host = start("Rowan")
    host.get_by_label("Room name").fill("Fern Garden")
    host.get_by_role("button", name="Create room").click()
    host.wait_for_function("!!window.activeNurseryGame?.multiplayer.room")
    code = host.evaluate("activeNurseryGame.multiplayer.room.code")
    friend = start("Casey", "?room=" + code)
    assert friend.get_by_label("Room code").input_value() == code
    friend.get_by_role("button", name="Join room").click()
    friend.wait_for_function("activeNurseryGame.multiplayer.peers.size === 1")
    host.wait_for_function("activeNurseryGame.multiplayer.peers.size === 1")
    host.get_by_label("Message").fill("Meet at the greenhouse")
    host.get_by_role("button", name="Send", exact=True).click()
    assert friend.get_by_role("log").get_by_text("Meet at the greenhouse", exact=False).is_visible()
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
    print("PASS invite code, named avatars, chat, walking and shared room time", flush=True)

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
    print("PASS a second browser receives and renders the moving vehicle", flush=True)
    host.evaluate("activeNurseryGame.city.neighborhood.driving.exit()")
    host.keyboard.press("j")
    host.get_by_role("button", name="Leave room").click()
    friend.wait_for_function("activeNurseryGame.multiplayer.peers.size === 0")
    assert not errors, errors
    print("PASS leaving removes the room member from both browser scenes", flush=True)
    browser.close()
