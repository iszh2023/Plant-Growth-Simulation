"""Check shared interactions in two browser contexts on the Node server."""
import os
from uuid import uuid4

from playwright.sync_api import expect, sync_playwright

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
        renderer.render = (_scene, camera) => { window.lastRenderedCamera = camera; };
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
    friend.get_by_role("button", name="Join server", exact=True).click()
    live_servers = friend.get_by_role("region", name="Live servers")
    live_servers.wait_for()
    host.get_by_role("button", name="Make private collection", exact=True).click()
    host.locator("#collection-name").fill("Rowan")
    host.select_option("#difficulty", "easy")
    host.get_by_role("button", name="Create Collection", exact=True).click()
    host.wait_for_function("!!window.activeNurseryGame?.multiplayer")
    host.get_by_role("button", name="Multiplayer", exact=True).click()
    host.get_by_role("dialog", name="Multiplayer").get_by_label("Player name").fill("Rowan")
    host.wait_for_function("activeNurseryGame.multiplayer.socket.connected")
    host.evaluate("CityDriving.plateAt = CityDriving.plateAt.bind(CityDriving, new Date(2026,11,18,8,30,45))")
    host.get_by_label("Room name").fill(room_name)
    host.get_by_label("List this room publicly").check()
    host.get_by_role("button", name="Create room").click()
    host.wait_for_function("!!activeNurseryGame.multiplayer.room")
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
    print("PASS a public room appears live and joins from the main menu", flush=True)
    friend.wait_for_function("[...activeNurseryGame.multiplayer.peers.values()][0]?.car?.model.root.userData.licensePlate === '083045'")
    host.evaluate("""() => {
        const driving=activeNurseryGame.city.neighborhood.driving;
        driving.configure({...driving.tuning,plate:'CITY42',plateCustomized:true});
    }""")
    friend.wait_for_function("[...activeNurseryGame.multiplayer.peers.values()][0]?.car?.model.root.userData.licensePlate === 'CITY42'")
    print("PASS the join-time plate and its customization appear on the other player's car", flush=True)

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

    friend.keyboard.press("z")
    host.evaluate("""() => {
        const a=activeNurseryGame,m=a.market,now=performance.now();
        const model=m.makePlant('hamata',{seedling:true,now}),plant=model.userData.pottedPlant;
        a.garden.provenance.assign(plant,'harvested',true);
        plant.growthState.startedAt=now-93000;
        plant.growthState.hamataFatal=false;
        plant.userData.feedCount=4;
        a.camera.add(model);
        m.held={paid:true,grown:true,item:{species:'hamata',plant,model,state:'owned'}};
        a.garden.updatePlantGrowth(now);
        a.camera.lookAt(5,.38,9.4);
        m.placeHeldPlant(new THREE.Vector3(5,.03,9.4));
    }""")
    friend.wait_for_function("""() => [...activeNurseryGame.multiplayer.items.items.values()].some(
        view=>view.entry?.plant?.userData.variegated)""")
    shared_id = friend.evaluate("[...activeNurseryGame.multiplayer.items.items.keys()][0]")
    assert friend.evaluate("""id => {
        const view=activeNurseryGame.multiplayer.items.items.get(id);
        return view.label.material.map.image.nameplate.text==='Rowan’s item' &&
            view.entry.plant.userData.feedCount===4 && view.entry.plant.userData.seedGrowth>.4 &&
            view.entry.model.getWorldPosition(new THREE.Vector3()).distanceTo(new THREE.Vector3(5,.03,9.4))<.01;
    }""", shared_id)
    friend.evaluate("activeNurseryGame.camera.lookAt(5,.30,9.4)")
    friend.keyboard.press("e")
    assert friend.evaluate("""id => !activeNurseryGame.market.held &&
        activeNurseryGame.multiplayer.items.items.get(id).record.ownerName==='Rowan'""", shared_id)
    host.keyboard.press("x")
    host.get_by_role("button", name="Give to Casey").click()
    friend.wait_for_function("""id => activeNurseryGame.multiplayer.items.items.get(id)?.record.ownerName==='Casey'""",
                             arg=shared_id)
    host.wait_for_function("""id => !activeNurseryGame.multiplayer.items.native.has(id) &&
        !activeNurseryGame.market.placedPots.some(model => model.userData.pottedPlant.userData.variegated)""",
                           arg=shared_id)
    assert friend.evaluate("""id => activeNurseryGame.multiplayer.items.items.get(id).label.material.map.image.nameplate.text
        ==='Casey’s item'""", shared_id)
    friend.keyboard.press("e")
    friend.wait_for_function("""activeNurseryGame.market.held?.item.plant.userData.feedCount===4 &&
        activeNurseryGame.market.held.item.plant.userData.variegated""")
    host.wait_for_function("id => !activeNurseryGame.multiplayer.items.items.has(id)", arg=shared_id)
    friend.keyboard.press("z")
    print("PASS a variegated Hamata keeps its form and owner tag, rejects other players, and changes ownership in place", flush=True)

    host.evaluate("""() => {
        const a=activeNurseryGame,food=a.city.neighborhood.food;
        food.hold(food.makeItem({label:'Orange juice',type:'drink',restoration:.15}));
    }""")
    host.keyboard.press("d")
    friend.wait_for_function("""[...activeNurseryGame.multiplayer.items.items.values()].some(
        view=>view.entry?.data?.label==='Orange juice' && view.record.ownerName==='Rowan')""")
    loose_id = friend.evaluate("[...activeNurseryGame.multiplayer.items.items.keys()][0]")
    assert friend.evaluate("""id => {
        const a=activeNurseryGame, items=a.multiplayer.items;
        const view=items.items.get(id), box=view.solidBounds, center=box.getCenter(new THREE.Vector3());
        a.camera.position.set(center.x,2,box.max.z+1);
        a.camera.lookAt(center.x,2,center.z);
        const approach=center.clone().setY(2);
        const blocked=a.garden.resolveMovement(a.camera.position,approach,2,items.solidBoxes('surface',approach));
        return blocked.z && approach.z>box.max.z && !items.solidBoxes('lower',approach).length;
    }""", loose_id)
    friend.keyboard.press("Space")
    friend.wait_for_function("""id => {
        const a=activeNurseryGame, box=a.multiplayer.items.items.get(id).solidBounds;
        if(a.camera.position.y < box.max.y+2.4)return false;
        const center=box.getCenter(new THREE.Vector3());
        a.camera.position.x=center.x;
        a.camera.position.z=center.z;
        return true;
    }""", arg=loose_id)
    friend.wait_for_function("""id => {
        const a=activeNurseryGame, box=a.multiplayer.items.items.get(id).solidBounds;
        return Math.abs(a.camera.position.y-(box.max.y+2))<.008;
    }""", arg=loose_id)
    assert friend.evaluate("""async id => {
        const a=activeNurseryGame, box=a.multiplayer.items.items.get(id).solidBounds;
        await new Promise(resolve => setTimeout(resolve,180));
        return Math.abs(a.camera.position.y-(box.max.y+2))<.008;
    }""", loose_id)
    friend.keyboard.press("e")
    assert friend.evaluate("!activeNurseryGame.city.neighborhood.food.held")
    host.keyboard.press("e")
    host.wait_for_function("activeNurseryGame.city.neighborhood.food.held?.label === 'Orange juice'")
    friend.wait_for_function("id => !activeNurseryGame.multiplayer.items.items.has(id)", arg=loose_id)
    friend.wait_for_function("Math.abs(activeNurseryGame.camera.position.y-2)<.01")
    host.keyboard.press("z")
    print("PASS a guest can jump onto a dropped drink, only its owner can retrieve it, and its collision clears", flush=True)

    for destination in ("nursery", "overflow"):
        for page in (host, friend):
            assert page.evaluate("""destination => {
                const a=activeNurseryGame,m=a.market;
                if(a.teleport(destination))return false;
                const table=destination==='overflow'?m.overflowTables[0]:m.plantingTables[0];
                window.testSlot=table.slots[0];
                a.camera.position.copy(testSlot.point).add(new THREE.Vector3(0,.92,-(table.overflow?2.2:1.7)));
                a.camera.lookAt(testSlot.point);
                return !testSlot.occupant && m.plantingTarget(table.species||'hamata',1,true)?.slots[0]===testSlot;
            }""", destination)
        assert host.evaluate("""() => {
            const a=activeNurseryGame,m=a.market,species=testSlot.table.species||'hamata';
            const model=m.makePlant(species,{seedling:true,now:performance.now()});
            a.camera.add(model);
            m.held={paid:true,grown:true,item:{species,model,plant:model.userData.pottedPlant,state:'owned'}};
            if(!m.placeHeldPlant() || testSlot.occupant!==model || model.userData.roomItemId)return false;
            const impacts=a.city.neighborhood.encounters.impacts;
            const origin=testSlot.point.clone().add(new THREE.Vector3(0,.22,-.7));
            const direction=new THREE.Vector3(0,0,1);
            return impacts.target(direction,'lower',origin)?.object?.root===model &&
                impacts.target(direction,'lower',origin,true)?.object?.root!==model;
        }""")
        assert friend.evaluate("""() => {
            const a=activeNurseryGame;
            if(testSlot.occupant || a.multiplayer.items.items.size) return false;
            a.seeds.giveSeeds(testSlot.table.species||'gaya');
            a.seeds.heldSeeds.count=1;
            return a.seeds.scatter(true) && testSlot.occupant?.name.startsWith('sown-') && !testSlot.occupant.userData.roomItemId;
        }""")
        friend.wait_for_function("testSlot.occupant?.userData.plantedByPlayer === true")
        assert host.evaluate("testSlot.occupant.userData.pottedPlant && !activeNurseryGame.multiplayer.items.items.size")
        assert friend.evaluate("!activeNurseryGame.multiplayer.items.items.size")
    print("PASS each nursery lets both players independently grow in the same spot with no shared plant", flush=True)

    for page, z in ((host, 8), (friend, 10.2)):
        assert page.evaluate("""z => {
            const a=activeNurseryGame;
            if(a.teleport('greenhouse'))return false;
            a.camera.position.set(5,2,z);a.camera.lookAt(5,.03,9.3);
            return true;
        }""", z)
    assert host.evaluate("""() => {
        const a=activeNurseryGame;
        a.seeds.giveSeeds('gaya');
        a.seeds.heldSeeds.count=1;
        return a.seeds.scatter(false) && a.seeds.sownSeeds.some(seed=>seed.layer==='surface' && seed.marker.userData.roomItemId);
    }""")
    friend.wait_for_function("""[...activeNurseryGame.multiplayer.items.items.values()]
        .some(view=>view.record.ownerName==='Rowan' && view.entry?.kind==='seed-marker')""")
    friend.wait_for_function("""[...activeNurseryGame.multiplayer.items.items.values()]
        .some(view=>view.record.ownerName==='Rowan' && view.entry?.plant?.userData.plantedByPlayer)""")
    assert host.evaluate("""() => {
        const a=activeNurseryGame,plant=a.seeds.planted.find(entry=>entry.layer==='surface').plant;
        return a.market.takeGrownPlant(plant);
    }""")
    host.wait_for_function("activeNurseryGame.market.held?.item.species==='gaya'")
    friend.wait_for_function("!activeNurseryGame.multiplayer.items.items.size")
    host.keyboard.press("z")
    host.evaluate("activeNurseryGame.camera.lookAt(5,1.25,10.2)")
    print("PASS a public seed is visible as a mound and a sprout until the owner lifts it", flush=True)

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

    host.locator("#game-admin-btn").click()
    host.get_by_label("Type code here").fill(host.evaluate("CityAdmin.dateCode()"))
    host.get_by_role("button", name="Unlock", exact=True).click()
    friend.wait_for_function("[...activeNurseryGame.multiplayer.peers.values()][0].admin")
    host.get_by_label("World time").fill("11:30")
    host.get_by_label("AM or PM").select_option("PM")
    host.get_by_role("button", name="Set time", exact=True).click()
    for page in (host, friend):
        page.wait_for_function("""() => {
            const state=activeNurseryGame.atmosphere.state, minutes=WorldClock.minutesAt(state.seconds);
            return state.daylight<.05 && minutes>=1410 && minutes<1430;
        }""")
    host.get_by_label("World time").fill("10:15")
    host.get_by_label("AM or PM").select_option("AM")
    host.get_by_role("button", name="Set time", exact=True).click()
    for page in (host, friend):
        page.wait_for_function("""() => {
            const state=activeNurseryGame.atmosphere.state, minutes=WorldClock.minutesAt(state.seconds);
            return state.daylight>.95 && minutes>=615 && minutes<635;
        }""")

    host.get_by_label("Player jump height").fill("4")
    host.locator("#game-admin-btn").click()
    assert host.evaluate("activeNurseryGame.city.admin.jumpVelocity > 1")
    host.locator("#game-admin-btn").click()
    host.get_by_role("button", name="Turn off", exact=True).click()
    host.evaluate("""() => {
        const a=activeNurseryGame;
        a.city.neighborhood.setPlayerLayer('surface',performance.now());
        a.camera.position.set(5,2,5);a.camera.lookAt(5,2,16);
    }""")
    host.locator("#three-canvas").click(position={"x":370,"y":280})
    host.keyboard.press("Space")
    host.wait_for_function("activeNurseryGame.camera.position.y > 9")
    host.wait_for_function("Math.abs(activeNurseryGame.camera.position.y-2)<.03")
    print("PASS setting AM or PM updates both room clocks and turning admin mode off keeps the selected jump height", flush=True)

    friend.evaluate("""() => {
        const a=activeNurseryGame,n=a.city.neighborhood;
        n.meadow.whiteglass.water.leave();
        n.setPlayerLayer('surface',performance.now());
        a.camera.position.set(5,2,8);a.camera.lookAt(5,2,18);
    }""")
    host.wait_for_function("[...activeNurseryGame.multiplayer.peers.values()][0].state?.view?.position[2] === 8")
    host.locator("#game-admin-btn").click()
    host.get_by_label("Type code here").fill(host.evaluate("CityAdmin.dateCode()"))
    host.get_by_role("button", name="Unlock", exact=True).click()
    host.evaluate("activeNurseryGame.city.admin.applyPlayerStats({health:32,hunger:.25})")
    toolbar = host.locator(".admin-toolbar")
    toolbar.get_by_role("button", name="Restore health", exact=True).click()
    toolbar.get_by_role("button", name="Restore hunger", exact=True).click()
    assert host.evaluate("""() => {
        const {health,hunger}=activeNurseryGame.city.admin.playerStats();
        return health===100 && hunger>.99;
    }""")
    host.locator(".admin-toolbar").get_by_role("button", name="Control player", exact=True).click()
    host.get_by_label("Player to control").select_option(label="Casey")
    host.get_by_role("dialog", name="Multiplayer").get_by_role("button", name="Control player", exact=True).click()
    friend.get_by_text("admin: Rowan is controlling you. loser! lol 😝", exact=True).wait_for()
    host.wait_for_function("""() => {
        const a=activeNurseryGame,view=a.multiplayer.play.spectator;
        return view && lastRenderedCamera===view && Math.abs(view.position.z-8)<.1 &&
            Math.abs(a.camera.position.z-5)<.1;
    }""")
    friend.keyboard.press("y")
    friend.keyboard.down("w")
    friend.wait_for_timeout(200)
    friend.keyboard.up("w")
    assert friend.evaluate("activeNurseryGame.multiplayer.play.controlledBy && Math.abs(activeNurseryGame.camera.position.z-8)<.2")
    host.keyboard.down("w")
    friend.wait_for_function("activeNurseryGame.camera.position.z > 8.5")
    host.keyboard.up("w")
    host.keyboard.press("Space")
    friend.wait_for_function("activeNurseryGame.camera.position.y > 3")
    friend.wait_for_function("Math.abs(activeNurseryGame.camera.position.y-2)<.03")
    host.keyboard.press("f")
    friend.wait_for_function("activeNurseryGame.atmosphere.flashlightEnabled")
    host.evaluate("""() => {
        const event=new MouseEvent('mousemove',{bubbles:true});
        Object.defineProperty(event,'movementY',{value:150});
        document.dispatchEvent(event);
    }""")
    friend.wait_for_function("activeNurseryGame.camera.getWorldDirection(new THREE.Vector3()).y < -.2")
    host.wait_for_function("lastRenderedCamera.getWorldDirection(new THREE.Vector3()).y < -.2")
    friend.evaluate("activeNurseryGame.city.admin.applyPlayerStats({health:82,hunger:.64,wallet:4567})")
    host_wallet = host.evaluate("activeNurseryGame.market.balanceCents")
    host.keyboard.press("w")
    stats = host.get_by_role("dialog", name="Player stats for Casey")
    health = stats.get_by_role("slider", name="Health")
    hunger = stats.get_by_role("slider", name="Hunger")
    wallet = stats.get_by_role("spinbutton", name="Wallet in coins")
    expect(health).to_have_value("82")
    expect(hunger).to_have_value("64")
    expect(wallet).to_have_value("45.67")
    health.fill("37")
    hunger.fill("0")
    wallet.fill("-1")
    stats.get_by_role("button", name="Apply changes").click()
    assert wallet.evaluate("(input) => !input.validity.valid")
    assert friend.evaluate("activeNurseryGame.market.balanceCents") == 4567
    wallet.fill("")
    wallet.press_sequentially("125.50")
    stats.get_by_role("button", name="Apply changes").click()
    stats.get_by_text("Player stats updated.", exact=True).wait_for()
    friend.wait_for_function("""() => {
        const {health,hunger,wallet}=activeNurseryGame.city.admin.playerStats();
        return health===37 && hunger===0 && wallet===12550;
    }""")
    assert host.evaluate("activeNurseryGame.market.balanceCents") == host_wallet
    stats.get_by_role("button", name="Resume control").click()
    expect(stats).not_to_be_visible()
    host.keyboard.press("w")
    expect(stats).to_be_visible()
    host.keyboard.press("Escape")
    expect(stats).not_to_be_visible()
    friend.wait_for_function("!activeNurseryGame.multiplayer.play.controlledBy")
    host.wait_for_function("!activeNurseryGame.multiplayer.play.controlling && lastRenderedCamera===activeNurseryGame.camera")
    assert abs(host.evaluate("activeNurseryGame.camera.position.z")-5)<.15
    print("PASS live control, personal restore buttons, remote stats, negative-wallet validation, and Escape to return", flush=True)

    nameplate = "[...activeNurseryGame.multiplayer.peers.values()][0].label.material.map.image.nameplate"
    assert host.evaluate(nameplate) == {"text": "Casey", "color": "#f8f1dd"}
    assert friend.evaluate(nameplate) == {"text": "Rowan · Admin", "color": "#ff7777"}
    host.locator("#game-admin-btn").click()
    host.locator(".admin-toolbar").get_by_role("button", name="Remove player", exact=True).click()
    moderation = host.get_by_role("dialog", name="Multiplayer")
    removal_picker = moderation.get_by_label("Player to remove")
    expect(removal_picker).to_be_focused()
    expect(removal_picker.locator("option")).to_have_text(["Choose a player", "Casey"])
    removal_picker.select_option(label="Casey")
    friend.locator("#game-admin-btn").click()
    friend.get_by_label("Type code here").fill(friend.evaluate("CityAdmin.dateCode()"))
    friend.get_by_role("button", name="Unlock", exact=True).click()
    host.wait_for_function(nameplate + ".text === 'Casey · Admin'")
    assert host.evaluate(nameplate) == {"text": "Casey · Admin", "color": "#ff7777"}
    expect(removal_picker.locator("option")).to_have_text(["No non-admin players to remove"])
    expect(removal_picker).to_be_disabled()
    moderation.get_by_role("button", name="Close multiplayer").click()
    friend.get_by_role("button", name="Turn off", exact=True).click()
    assert friend.evaluate("activeNurseryGame.teleport('plaza') === null")
    host.wait_for_function("[...activeNurseryGame.multiplayer.peers.values()][0].state?.layer === 'lower'")
    host.keyboard.press("j")
    host.get_by_label("Player to control").select_option(label="Casey")
    host.get_by_role("dialog", name="Multiplayer").get_by_role("button", name="Control player", exact=True).click()
    friend.get_by_text("admin: Rowan is controlling you. loser! lol 😝", exact=True).wait_for()
    host.wait_for_function("""() => {
        const {camera,multiplayer}=activeNurseryGame;
        return multiplayer.play.spectatorLayer==='lower' && lastRenderedCamera.position.y < -10 && camera.position.y>0;
    }""")
    assert "reject" not in friend.locator("[data-room-control]").inner_text().lower()
    friend.keyboard.press("y")
    friend.wait_for_function("!activeNurseryGame.multiplayer.play.controlledBy")
    host.wait_for_function("!activeNurseryGame.multiplayer.play.controlling && lastRenderedCamera===activeNurseryGame.camera")
    assert host.evaluate(nameplate) == {"text": "Casey · Admin", "color": "#ff7777"}
    host.locator("#game-admin-btn").click()
    host.locator(".admin-toolbar").get_by_role("button", name="Remove player", exact=True).click()
    host.evaluate("""async code => {
        const visitor = io({forceNew:true, auth:{session:crypto.randomUUID()}});
        visitor.once('room:removed', name => {
            window.removedBy = name;
            visitor.disconnect();
        });
        const joined = await visitor.timeout(5000).emitWithAck('room:join', {code, nickname:'Visitor'});
        if (joined.error) throw new Error(joined.error);
    }""", code)
    expect(removal_picker.locator("option")).to_have_text(["Choose a player", "Visitor"])
    removal_picker.select_option(label="Visitor")
    moderation.get_by_role("button", name="Remove player", exact=True).click()
    host.wait_for_function("window.removedBy === 'Rowan'")
    moderation.get_by_text("Visitor was removed.", exact=True).wait_for()
    assert friend.evaluate("activeNurseryGame.multiplayer.room.code") == code
    friend.keyboard.press("j")
    friend.get_by_role("button", name="Leave server", exact=True).click()
    friend.wait_for_function("!activeNurseryGame.multiplayer.room")
    expect(removal_picker.locator("option")).to_have_text(["Wait until a player joins"])
    expect(removal_picker).to_be_disabled()
    assert not errors,errors
    print("PASS the hidden admin rejection restores both views, and removal lists only eligible players", flush=True)
    browser.close()
