"""Exercise vehicle defaults, garage steering settings, and scheduled lighting."""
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
    page.get_by_role("button", name="Make private collection", exact=True).click()
    page.locator("#collection-name").fill("Garage test")
    page.get_by_role("button", name="Create Collection", exact=True).click()
    page.wait_for_function("window.activeNurseryGame?.persistence?.enabled")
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
        return signatures.size===7&&d.tuning.shape==='classic'&&d.controlSensitivity===100&&
            models.lampMaterials.front[1].emissiveIntensity<1&&d.beams.every(({light})=>light.intensity<3&&light.distance<37)&&
            !d.car.lamps.on&&!d.car.lamps.braking;
    }""")
    print("PASS the classic coupe starts with softer headlights and seven distinct lamp layouts still work", flush=True)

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

    sensitivity = garage.get_by_role("slider",name="Control Sensitivity")
    assert sensitivity.input_value()=="100"
    turn = """key => {
        const saved=d.snapshot();
        d.position.set(5,.035,9);d.car.root.rotation.y=0;d.speed=5;d.steering=0;
        d.keys.add('KeyW');d.keys.add(key);
        d.surfaceStep(.06,true,performance.now());
        const heading=d.heading;
        d.stop();d.position.fromArray(saved.position);d.car.root.rotation.y=saved.heading;
        return heading;
    }"""
    sensitivity.press("Home")
    assert sensitivity.get_attribute("aria-valuetext")=="40%"
    left_low=page.evaluate(turn, "KeyA")
    right_low=page.evaluate(turn, "KeyD")
    sensitivity.press("End")
    assert sensitivity.get_attribute("aria-valuetext")=="160%"
    left_high=page.evaluate(turn, "KeyA")
    right_high=page.evaluate(turn, "KeyD")
    assert left_high>left_low*3>0 and right_high<right_low*3<0
    assert page.evaluate("a.market.balanceCents")==wallet
    assert garage.get_by_role("button", name="Apply changes", exact=False).is_disabled()

    page.wait_for_function("game.gameData.nurseryState?.city?.neighborhood?.car?.controlSensitivity===160")
    assert page.evaluate("""async () => {
        const save=await CollectionStore.read(game.gameData.slotIndex);
        const savedCar=save.nurseryState.city.neighborhood.car;
        const {controlSensitivity,...oldCar}=savedCar;
        d.restore({...oldCar,tuning:{...oldCar.tuning,shape:'supra'}});
        if(d.controlSensitivity!==100||d.tuning.shape!=='supra')return false;
        d.restore(savedCar);
        return d.controlSensitivity===160&&d.tuning.shape==='classic';
    }""")
    assert page.evaluate("CityDriving.plateAt(new Date(2026,11,18,8,30,45)) === '083045'")
    initial_plate=page.evaluate("d.tuning.plate")
    assert len(initial_plate)==6 and initial_plate.isascii() and initial_plate.isdigit()
    plate=garage.get_by_role("textbox",name="License Plate")
    assert plate.input_value()==initial_plate
    plate.fill("A!")
    assert plate.input_value()=="A"
    assert garage.get_by_role("button",name="Apply changes",exact=True).is_disabled()
    custom_plate="AB"+initial_plate[2:]
    plate.fill(custom_plate.lower())
    assert plate.input_value()==custom_plate
    assert page.evaluate("n.garage.previewVehicle.root.userData.licensePlate")==custom_plate
    page.evaluate("a.market.balanceCents=3000;a.market.updateWallet()")
    garage.get_by_role("button",name="Apply changes · 10 coins",exact=True).click()
    assert page.evaluate("a.market.balanceCents")==2000
    assert page.evaluate("""number => {
        d.car.root.updateMatrixWorld(true);
        return d.car.root.userData.licensePlate===number&&[d.car.plate.front,d.car.plate.rear].every(face=>{
            const target=face.getWorldPosition(new THREE.Vector3());
            const outward=new THREE.Vector3(0,0,1).applyQuaternion(face.getWorldQuaternion(new THREE.Quaternion()));
            const ray=new THREE.Raycaster(target.clone().addScaledVector(outward,3),outward.negate());
            return ray.intersectObject(d.car.shell,true)[0]?.object===face;
        });
    }""", custom_plate)
    page.wait_for_function("""number => {
        const car=game.gameData.nurseryState?.city?.neighborhood?.car;
        return car?.tuning.plate===number&&car.tuning.plateCustomized;
    }""", arg=custom_plate, polling=100)
    assert page.evaluate("""number => {
        d.setRoomJoinPlate();
        return d.tuning.plate===number;
    }""", custom_plate)
    garage.get_by_role("button",name="Close garage").click()
    print("PASS the garage lamp switch and sensitivity setting are free, and steering sensitivity saves", flush=True)
    print("PASS zero-padded default, legible front and rear plate faces, per-character pricing, and custom plate persistence", flush=True)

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
    assert page.evaluate("""() => {
        const e=n.encounters,p=n.residents.walkers[0].person,now=performance.now();
        d.stop();d.driving=true;d.moveVehicleTo('surface');
        d.car.root.rotation.y=0;
        const clearStreet=[[74,42],[74,34],[98,42],[98,34]].find(([x,z])=>{
            d.position.set(x,.035,z);
            return !d.blocked(new THREE.Vector3(x,.035,z+.7),0);
        });
        if(!clearStreet)throw Error('No clear stretch of road for the test');
        for(const other of n.residents.civilians)other.root.visible=other===p;
        p.root.position.set(d.position.x,.15,d.position.z+d.car.long+.37);
        d.speed=4;d.keys.add('KeyW');
        n.airport.health=100;n.airport.adjustHealth(0);d.damage=0;
        d.surfaceStep(.08,true,now);
        if(e.civilianBumps.get(p)?.phase!=='fall')throw Error('No moving-car civilian impact');
        e.updateCivilianBumps('surface',.1,now+450);
        if(p.body.rotation.x> -1.4||d.damage!==0)throw Error('The civilian must fall before retaliation');
        e.updateCivilianBumps('surface',.1,now+1400);
        d.position.z+=12;d.speed=4;
        const before=p.root.position.clone();
        e.updateCivilianBumps('surface',.1,now+1500);
        if(Math.abs(before.distanceTo(p.root.position)-.5)>.015)throw Error('Incorrect 1.25× pursuit speed');
        d.position.set(p.root.position.x,.035,p.root.position.z-d.car.long-.5);
        e.updateCivilianBumps('surface',.1,now+1600);
        if(e.civilianBumps.get(p)?.phase!=='hit'||d.damage!==5||n.airport.health!==99)throw Error('Retaliation damage is wrong');
        e.updateCivilianBumps('surface',.1,now+1800);
        if(d.damage!==5||n.airport.health!==99)throw Error('Retaliation repeated');
        const curb=e.civilianBumps.get(p).home.clone();
        for(let i=0;i<100&&e.civilianBumps.has(p);i++)e.updateCivilianBumps('surface',.1,now+2200+i*100);
        if(e.civilianBumps.has(p)||p.root.position.distanceTo(curb)>.24)throw Error('The civilian did not walk back to the sidewalk');
        return true;
    }""")
    assert not errors, errors
    print("PASS lights turn on at 8:00 PM and off at 8:00 AM, including after a manual override", flush=True)
    print("PASS a moving car knocks civilians down, they catch up at 1.25× speed, hit once, and walk back", flush=True)
    browser.close()
