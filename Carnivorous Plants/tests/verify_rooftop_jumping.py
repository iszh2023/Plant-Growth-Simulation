"""Check rooftop jumps and long falls through the normal game controls."""
import os

from playwright.sync_api import sync_playwright


URL = os.environ.get("TEST_BASE_URL", "http://127.0.0.1:3000").rstrip("/") + "/"

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 1280, "height": 870})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""
        let locked = null;
        Object.defineProperty(document, 'pointerLockElement', { get: () => locked });
        Element.prototype.requestPointerLock = function () {
            locked = this;
            document.dispatchEvent(new Event('pointerlockchange'));
        };
        document.exitPointerLock = () => {
            locked = null;
            document.dispatchEvent(new Event('pointerlockchange'));
        };
        window.addEventListener('DOMContentLoaded', () => {
            const Renderer = THREE.WebGLRenderer;
            THREE.WebGLRenderer = function (options) {
                const renderer = new Renderer(options);
                renderer.render = (_scene, camera) => { window.peak = Math.max(window.peak ?? 0, camera.position.y); };
                return renderer;
            };
        });
    """)
    page.goto(URL, timeout=60000)
    page.locator("#start-game-btn").click()
    page.wait_for_function("!!window.activeNurseryGame?.persistence")
    page.locator("#three-canvas").click(position={"x": 375, "y": 275})
    page.evaluate("""
        window.a=activeNurseryGame;
        window.groundedAt=y=>Math.abs(a.camera.position.y-y)<.04 && !a.persistence.player.capture().vertical;
        a.camera.position.set(5,2,8);
        window.peak=2;
    """)
    page.keyboard.press("Space")
    page.wait_for_function("peak > 9.2")
    page.wait_for_function("groundedAt(2)")
    assert 7.4 < page.evaluate("peak-2") < 7.9
    print("PASS the default jump is 50% higher", flush=True)

    page.evaluate("""() => {
        window.garage=a.city.surface.buildings.garage;
        a.camera.position.set(garage.x,2,garage.z+garage.d/2+1.9);
        a.camera.lookAt(garage.x,2,garage.z);
    }""")
    page.keyboard.press("Space")
    page.wait_for_function("a.camera.position.y > 6.7")
    page.keyboard.down("w")
    page.wait_for_function("a.camera.position.z < garage.z+garage.d/2-.4")
    page.keyboard.up("w")
    page.wait_for_function("groundedAt(6.205)")
    page.keyboard.press("Space")
    page.wait_for_function("a.camera.position.y > 7.4")
    page.wait_for_function("groundedAt(6.205)")
    print("PASS the mechanic roof supports a jump from the ground and another jump from the roof", flush=True)

    roof = page.evaluate("""() => {
        const g=a.garden.greenhouses[0];
        a.camera.position.set(g.x,g.height+g.rise+5,g.z);
        return g.height+g.rise+.07+2;
    }""")
    page.wait_for_function("roof => groundedAt(roof)", arg=roof)
    page.keyboard.press("Space")
    page.wait_for_function("roof => a.camera.position.y > roof+1", arg=roof)
    page.wait_for_function("roof => groundedAt(roof)", arg=roof)
    print("PASS a pitched greenhouse roof also supports repeated jumps", flush=True)

    roof = page.evaluate("""() => {
        a.teleport('overflow');
        const backup=a.market.backup;
        const top=backup.floor+NurseryLayout.overflow.roofHeight+.08;
        a.camera.position.set(backup.x,top+5,backup.z);
        return top+2;
    }""")
    page.wait_for_function("roof => groundedAt(roof)", arg=roof)
    page.keyboard.press("Space")
    page.wait_for_function("roof => a.camera.position.y > roof+1", arg=roof)
    page.wait_for_function("roof => groundedAt(roof)", arg=roof)
    print("PASS the underground greenhouse roof works in world coordinates", flush=True)

    page.evaluate("a.teleport('greenhouse');a.camera.position.set(5,34,8)")
    page.wait_for_function("a.camera.position.y < 30 && a.camera.position.y > 9")
    page.wait_for_function("groundedAt(2)")
    page.wait_for_timeout(3200)
    assert page.evaluate("a.camera.position.distanceTo(new THREE.Vector3(5,2,8))<.04")
    assert page.get_by_text("try not to go so high next time", exact=False).count() == 0
    assert not errors, errors
    print("PASS a long fall lands in place without the popup or respawn", flush=True)
    browser.close()
