"""Check shared interactions in two browser contexts on the Node server."""
import os
from uuid import uuid4

from playwright.sync_api import sync_playwright

URL = os.environ.get("TEST_BASE_URL", "http://127.0.0.1:3000").rstrip("/") + "/"
INIT = """
let locked = null;
const fillText = CanvasRenderingContext2D.prototype.fillText;
CanvasRenderingContext2D.prototype.fillText = function(text, ...args) {
    if (this.canvas.width === 384 && this.canvas.height === 72)
        this.canvas.nameplate = {text, color: this.fillStyle};
    return fillText.call(this, text, ...args);
};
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
    live_servers = friend.get_by_role("region", name="Live servers")
    live_servers.wait_for()
    host.get_by_role("button", name="Start New Collection", exact=True).click()
    host.locator("#collection-name").fill("Rowan")
    host.select_option("#difficulty", "easy")
    host.get_by_role("button", name="Create Collection", exact=True).click()
    host.wait_for_function("!!window.activeNurseryGame?.multiplayer")
    host.get_by_role("button", name="Multiplayer", exact=True).click()
    host.get_by_role("dialog", name="Multiplayer").get_by_label("Player name").fill("Rowan")
    host.wait_for_function("activeNurseryGame.multiplayer.socket.connected")
    host.get_by_label("Room name").fill(room_name)
    host.get_by_label("List this room publicly").check()
    host.get_by_role("button", name="Create room").click()
    host.wait_for_function("!!activeNurseryGame.multiplayer.room")
    code = host.evaluate("activeNurseryGame.multiplayer.room.code")

    live_servers.get_by_role("button", name="Join " + room_name).wait_for()
    assert live_servers.get_by_text("1 of 12 players").is_visible()
    live_servers.get_by_label("Player name").fill("Casey")
    live_servers.get_by_role("button", name="Join " + room_name).click()
    friend.wait_for_function(
        "(code) => window.activeNurseryGame?.multiplayer?.room?.code === code "
        "&& !activeNurseryGame.multiplayer.open",
        arg=code,
    )
    friend.wait_for_function("activeNurseryGame.multiplayer.peers.size === 1")
    host.wait_for_function("activeNurseryGame.multiplayer.peers.size === 1")
    print("PASS a public room appears live and joins from the main menu", flush=True)

    host.get_by_role("button", name="Close multiplayer").click()
    for page, z in ((host, 8), (friend, 10.2)):
        page.evaluate("""z => {
            const a=activeNurseryGame;
            a.camera.position.set(5,2,z);a.camera.lookAt(5,2,z+2);
        }""", z)
        page.locator("#three-canvas").click(position={"x": 370, "y": 280})
    host.keyboard.press("/")
    host.get_by_role("textbox", name="Room chat").fill("Ready to trade")
    host.get_by_role("textbox", name="Room chat").press("Enter")
    friend.get_by_role("log", name="Live chat").get_by_text("Rowan: Ready to trade", exact=True).wait_for()
    friend.wait_for_function("[...activeNurseryGame.multiplayer.peers.values()][0].bubble?.sprite.visible")
    friend.keyboard.press("Backslash")
    friend.get_by_role("textbox", name="Room chat").fill("I see you")
    friend.get_by_role("textbox", name="Room chat").press("Enter")
    host.get_by_role("log", name="Live chat").get_by_text("Casey: I see you", exact=True).wait_for()

    host.evaluate("""() => {
        const a=activeNurseryGame,food=a.city.neighborhood.food;
        food.hold(food.makeItem({label:'Apple',type:'food',restoration:.1}));
        a.camera.lookAt(5,1.25,10.2);
    }""")
    friend.wait_for_function("""() => {
        const p=[...activeNurseryGame.multiplayer.peers.values()][0];
        return p.state?.held?.label==='Apple' && !!p.heldModel;
    }""")
    host.keyboard.press("x")
    friend.wait_for_function("activeNurseryGame.city.neighborhood.food.held?.label === 'Apple'")
    host.wait_for_function("!activeNurseryGame.city.neighborhood.food.held && !activeNurseryGame.multiplayer.play.pendingGift")
    print("PASS both chat shortcuts, banner, bubble, held model, and X gift transfer", flush=True)

    friend.evaluate("activeNurseryGame.city.neighborhood.airport.health=100")
    host.keyboard.press("q")
    host.keyboard.press("q")
    friend.wait_for_function("activeNurseryGame.city.neighborhood.airport.health===90")
    friend.wait_for_function("!activeNurseryGame.city.neighborhood.encounters.push")
    print("PASS a bat swing hits the other player", flush=True)

    for page in (host, friend):
        page.evaluate("""() => {
            const a=activeNurseryGame;
            const greenhouse=a.garden.greenhouses[0];
            const pane=greenhouse.group.children.find(child=>child.impactCollider);
            const target=pane.getWorldPosition(new THREE.Vector3());
            a.camera.position.copy(target).add(new THREE.Vector3(-1.65,0,0));
            a.camera.lookAt(target);window.sharedPane=pane;
        }""")
    # Move the second avatar clear of the swing while keeping the window visible.
    friend.evaluate("activeNurseryGame.camera.position.z+=5")
    host.wait_for_function("!activeNurseryGame.multiplayer.play.nearestPeer(3.7)")
    host.keyboard.press("q")
    host.wait_for_function("!sharedPane.visible")
    friend.wait_for_function("!sharedPane.visible")
    print("PASS greenhouse glass shatters in both browsers", flush=True)

    for page, z in ((host, 12), (friend, 21)):
        page.evaluate("""z => {
            const a=activeNurseryGame,d=a.city.neighborhood.driving;
            d.position.set(18,.035,z);d.car.root.rotation.y=0;d.updateParkedBox();
            a.camera.position.set(18,2,z-5);
        }""", z)
    host.wait_for_function("[...activeNurseryGame.multiplayer.peers.values()][0].state?.car.position[2] === 21")
    host.evaluate("activeNurseryGame.city.neighborhood.driving.enter()")
    host.keyboard.down("w")
    host.wait_for_function("activeNurseryGame.city.neighborhood.driving.damage>0")
    host.keyboard.up("w")
    friend.wait_for_function("activeNurseryGame.city.neighborhood.driving.damage>0")
    host.evaluate("activeNurseryGame.city.neighborhood.driving.exit()")
    print("PASS live collisions damage both cars", flush=True)

    assert host.evaluate("""() => {
        const a=activeNurseryGame,d=a.city.neighborhood.driving,p=[...a.multiplayer.peers.values()][0];
        if(d.driving)return false;
        const [x,y,z]=p.state.car.position;
        d.position.set(x+8,y,z-8);
        a.camera.position.set(x+2.55,y+1.42,z);a.camera.lookAt(x,y+1.12,z);
        const action=a.multiplayer.play.pickCombat(a.camera.getWorldDirection(new THREE.Vector3()),'surface');
        if(action?.kind!=='car')return false;
        window.strikeOtherCar=action;
        return true;
    }""")
    host.wait_for_timeout(500)
    host.evaluate("activeNurseryGame.multiplayer.play.sendCombat(strikeOtherCar)")
    friend.wait_for_function("activeNurseryGame.city.neighborhood.driving.car.root.userData.multiplayerGlass === true")
    host.wait_for_function("[...activeNurseryGame.multiplayer.peers.values()][0].car.model.root.userData.multiplayerGlass")
    print("PASS cracked car glass appears for its owner and the other player", flush=True)

    for page, offset in ((host, 0), (friend, 5)):
        page.evaluate("""offset => {
            const a=activeNurseryGame,h=a.city.neighborhood.meadow.whiteglass;
            const fountain=h.vip.fountain.spray.parent,center=fountain.getWorldPosition(new THREE.Vector3());
            a.camera.position.copy(center).add(new THREE.Vector3(offset,1.25,2.7));
            a.camera.lookAt(center.clone().add(new THREE.Vector3(0,.53,0)));
            window.sharedFountain=fountain;window.fountainParent=fountain.parent;
        }""",offset)
    friend.wait_for_function("""() => {
        const a=activeNurseryGame,peer=[...a.multiplayer.peers.values()][0];
        return Math.abs(peer?.state?.position[0]-sharedFountain.getWorldPosition(new THREE.Vector3()).x)<.1;
    }""")
    assert host.evaluate("""() => {
        const a=activeNurseryGame,n=a.city.neighborhood,h=n.meadow.whiteglass;
        const center=sharedFountain.getWorldPosition(new THREE.Vector3());
        a.camera.position.copy(center).add(new THREE.Vector3(0,1.25,2.7));
        a.camera.lookAt(center.clone().add(new THREE.Vector3(0,.53,0)));
        const direction=a.camera.getWorldDirection(new THREE.Vector3()),hit=n.encounters.impacts.target(direction,'surface');
        return hit?.object?.label==='Fountain'&&a.multiplayer.play.shipImpact(hit,direction,'surface');
    }""")
    for page in (host, friend):
        page.wait_for_function("sharedFountain.parent!==fountainParent",timeout=5000)
    print("PASS moving a fountain is visible in both browser worlds", flush=True)

    assert host.evaluate("""() => {
        const a=activeNurseryGame,model=a.market.makePlant('hamata'), plant=model.userData.pottedPlant;
        a.scene.add(model);model.position.set(19,0,15);
        a.city.biting.transform(plant);plant.userData.bitingMeals=12;
        a.camera.position.set(19,3,15);
        for(let i=0;i<100;i++) a.city.biting.update(performance.now());
        const platform=a.city.biting.platforms.find(box=>box.max.y>2);
        if(!platform)return false;
        const center=platform.getCenter(new THREE.Vector3());
        a.camera.position.copy(center).setY(platform.max.y+2);
        return a.city.biting.floorAt(a.camera.position,2,0)===platform.max.y ||
            a.city.biting.floorAt(a.camera.position,2,0)>2;
    }""")
    print("PASS grown Biting Hamata surfaces support the player", flush=True)

    host.keyboard.press("j")
    host.get_by_role("button", name="Enable room admin").click()
    friend.wait_for_function("[...activeNurseryGame.multiplayer.peers.values()][0].admin")
    friend.evaluate("""() => {
        const a=activeNurseryGame,n=a.city.neighborhood;
        n.meadow.whiteglass.water.leave();
        n.setPlayerLayer('surface',performance.now());
        a.camera.position.set(5,2,8);
    }""")
    host.evaluate("activeNurseryGame.camera.lookAt(activeNurseryGame.camera.position.clone().add(new THREE.Vector3(0,0,10)))")
    host.get_by_role("button", name="Control Casey").click()
    friend.get_by_text("admin: Rowan is controlling you. loser! lol 😝", exact=True).wait_for()
    friend.keyboard.down("w")
    friend.wait_for_timeout(250)
    friend.keyboard.up("w")
    assert abs(friend.evaluate("activeNurseryGame.camera.position.z")-8)<.2
    host.keyboard.down("w")
    friend.wait_for_function("activeNurseryGame.camera.position.z > 8.5")
    host.keyboard.up("w")
    host.keyboard.press("j")
    host.get_by_role("button", name="Release player").click()
    friend.wait_for_function("!activeNurseryGame.multiplayer.play.controlledBy")
    nameplate = "[...activeNurseryGame.multiplayer.peers.values()][0].label.material.map.image.nameplate"
    assert host.evaluate(nameplate) == {"text": "Casey", "color": "#f8f1dd"}
    assert friend.evaluate(nameplate) == {"text": "Rowan · Admin", "color": "#ff7777"}
    friend.locator("#game-admin-btn").click()
    friend.get_by_label("Type code here").fill(friend.evaluate("CityAdmin.dateCode()"))
    friend.get_by_role("button", name="Unlock", exact=True).click()
    host.wait_for_function(nameplate + ".text === 'Casey · Admin'")
    assert host.evaluate(nameplate) == {"text": "Casey · Admin", "color": "#ff7777"}
    friend.get_by_role("button", name="Turn off", exact=True).click()
    assert host.evaluate(nameplate) == {"text": "Casey · Admin", "color": "#ff7777"}
    host.get_by_role("button", name="Remove Casey").click()
    friend.wait_for_function("!activeNurseryGame.multiplayer.room")
    assert not errors,errors
    print("PASS red admin names persist after exit from admin mode, and room moderation works", flush=True)
    browser.close()
