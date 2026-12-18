"""Exercise manual lights, the brake bar, model shapes and scheduled lighting."""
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
            const Renderer=THREE.WebGLRenderer;
            THREE.WebGLRenderer=function(options){
                const renderer=new Renderer(options);
                renderer.render=()=>{};
                return renderer;
            };
        });
    """)
    page.goto(URL, timeout=60000)
    page.locator("#start-game-btn").click()
    page.wait_for_function("!!window.activeNurseryGame?.persistence")
    page.locator("#three-canvas").click(position={"x": 375, "y": 275})
    assert page.evaluate("""() => {
        window.a=activeNurseryGame;
        window.n=a.city.neighborhood;
        window.d=n.driving;
        const models=n.models, signatures=new Set();
        for(const style of Object.keys(CITY_CAR_STYLES)){
            const car=models.car(style,0x555c64),{front,rear,brake}=car.lamps;
            const shape=lens=>[lens.geometry.type,...lens.scale.toArray()];
            signatures.add(JSON.stringify([front.map(shape),rear.map(shape)]));
            models.setLights(car,true,true);
            car.root.updateMatrixWorld(true);
            const eye=new THREE.Vector3(0,3.67,-6);
            const ray=new THREE.Raycaster(eye,brake.position.clone().sub(eye).normalize());
            if(!front.every(lens=>lens.material===models.lampMaterials.front[1])||
                !rear.every(lens=>lens.material===models.lampMaterials.rear[1])||
                brake.position.z>=0||brake.material!==models.lampMaterials.brake[1]||
                ray.intersectObject(car.shell,true)[0]?.object!==brake)return false;
        }
        return signatures.size===7&&!d.car.lamps.on&&!d.car.lamps.braking;
    }""")
    print("PASS seven distinct lamp layouts glow independently", flush=True)

    page.evaluate("""() => {
        d.position.set(5,.035,9);
        d.car.root.rotation.y=0;
        d.enter();
    }""")
    page.keyboard.press("f")
    page.wait_for_function("d.car.lamps.on && d.headlightBeams.visible")
    page.keyboard.down("s")
    page.wait_for_function("d.speed < -.1 && d.car.lamps.braking")
    page.keyboard.up("s")
    page.wait_for_function("!d.car.lamps.braking && d.car.lamps.on")
    page.keyboard.press("f")
    page.wait_for_function("!d.car.lamps.on && !d.headlightBeams.visible")
    page.keyboard.down("s")
    page.wait_for_function("d.car.lamps.braking && !d.car.lamps.on")
    page.keyboard.up("s")
    page.wait_for_function("!d.car.lamps.braking")
    print("PASS F toggles both sets of lamps and S lights the rear-window bar independently", flush=True)

    wallet=page.evaluate("d.stop(); d.position.copy(n.buildings.garage.service); a.market.balanceCents")
    page.keyboard.press("g")
    garage=page.get_by_role("dialog",name="Market Street Auto")
    garage.get_by_role("button",name="Car lights · Off",exact=True).click()
    assert garage.get_by_role("button",name="Car lights · On",exact=True).get_attribute("aria-pressed")=="true"
    assert page.evaluate("d.car.lamps.on && n.garage.previewVehicle.lamps.on")
    assert page.evaluate("a.market.balanceCents")==wallet
    assert page.evaluate("d.snapshot().lightOverride?.on === true")
    garage.get_by_role("button",name="Close garage").click()
    print("PASS the garage button switches the actual car and preview without a purchase", flush=True)

    assert page.evaluate("""() => {
        const clock=(minute,day=0)=>{
            a.atmosphere.update(false,false,false,WorldClock.atTime(day*WorldClock.cycleSeconds,minute));
            d.updateLights('surface');
            return d.car.lamps.on;
        };
        d.car.lamps.override=null;
        const boundaries=[1199,1200,0,449,450,479].map(minute=>clock(minute));
        if(boundaries.join(',')!=='false,true,true,true,true,true'||clock(480,1))return false;
        clock(1240,1);d.toggleLights();
        return !clock(1420,1)&&!clock(4,1)&&!clock(479,1)&&!clock(480,2)&&clock(1200,2);
    }""")
    assert not errors, errors
    print("PASS lights turn on at 8:00 PM and off at 8:00 AM, including after a manual override", flush=True)
    browser.close()
