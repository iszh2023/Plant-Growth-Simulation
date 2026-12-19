"""Exercise the store, all care kits, pet controls, and collection saves."""
import os

from playwright.sync_api import expect, sync_playwright

URL = os.environ.get("TEST_BASE_URL", "http://127.0.0.1:3000").rstrip("/") + "/index.html?city-life=1"
CATALOG = {
    "dog": 100, "cat": 75, "hamster": 10, "bunny": 50, "snake": 75,
    "parakeet": 30, "parrot": 100, "capybara": 100, "horse": 250,
    "chicken": 50, "squirrel": 50, "turtle": 75, "hamataSmall": 5000, "hamataLarge": 10000,
}
COATED_SPECIES = {"dog", "cat", "hamster", "bunny", "snake", "parakeet", "parrot", "horse"}
INIT = """
let locked = null;
Object.defineProperty(document, 'pointerLockElement', {get: () => locked});
Element.prototype.requestPointerLock = function() {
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
    THREE.WebGLRenderer = function(options) {
        const renderer = new Renderer(options);
        renderer.render = () => {};
        return renderer;
    };
});
"""

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 1280, "height": 870})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(INIT)
    page.goto(URL, timeout=60000)
    page.get_by_role("button", name="Make private collection", exact=True).click()
    page.locator("#collection-name").fill("Companions test")
    page.get_by_role("button", name="Create Collection", exact=True).click()
    page.wait_for_function("window.activeNurseryGame?.persistence?.enabled")
    page.evaluate("""() => {
        window.a=activeNurseryGame;window.n=a.city.neighborhood;window.p=n.pets;
        a.market.balanceCents=2000000;a.market.updateWallet();
    }""")
    assert page.evaluate("Object.fromEntries(Object.entries(CITY_PETS).map(([id,spec]) => [id,spec.price]))") == CATALOG
    assert set(page.evaluate("Object.keys(CITY_PET_COATS)")) == COATED_SPECIES
    assert page.evaluate("""() => {
        const random=Math.random;
        try {
            return Object.entries(CITY_PET_COATS).every(([species,looks])=>{
                const ids=Object.keys(looks);
                const palettes=ids.map((id,i)=>{
                    Math.random=()=>(i+.5)/5;
                    if(p.models.randomCoat(species)!==id)return null;
                    const materials=[];
                    p.models.make(species,id).root.traverse(part=>{
                        if(part.isMesh)materials.push(part.material.id);
                    });
                    return materials.join(',');
                });
                return ids.length===5&&palettes.every(Boolean)&&new Set(palettes).size===5&&
                    p.models.make(species).coatId===ids[0]&&p.models.make(species,'invalid').coatId===ids[0];
            });
        } finally {
            Math.random=random;
        }
    }""")
    page.locator("#game-travel-btn").click()
    travel = page.get_by_role("dialog", name="Travel · T")
    travel.locator('[data-destination="pet-store"]').click()
    assert page.evaluate("Math.hypot(a.camera.position.x-p.shop.arrival.x,a.camera.position.z-p.shop.arrival.z)<.04")
    page.evaluate("""() => {
        a.camera.position.copy(p.shop.counter).add(new THREE.Vector3(0,.72,1.38));
        a.camera.lookAt(p.shop.counter);n.controls.lock();
    }""")
    page.keyboard.press("e")
    shop = page.get_by_role("dialog", name="Pet Store")
    expect(shop).to_be_visible()
    shop.locator('[data-pet="horse"]').click()
    expect(shop.get_by_role("button", name="Buy Horse", exact=False)).to_be_disabled()
    expect(shop.get_by_text("Buy a plot of land in Meadow City first.")).to_be_visible()
    page.evaluate("n.meadow.purchase(n.meadow.lots[0])")
    for species in CATALOG:
        shop.locator(f'[data-pet="{species}"]').click()
        if species in COATED_SPECIES:
            expect(shop.locator("[data-coat-note]")).to_be_visible()
        else:
            expect(shop.locator("[data-coat-note]")).to_be_hidden()
        if species.startswith("hamata"):
            expect(shop.get_by_label("Pet name")).not_to_be_visible()
        else:
            shop.get_by_label("Pet name").fill("Clover" if species == "horse" else species.title() + " Pal")
        shop.locator('button[type="submit"]').click()
    assert page.evaluate("p.entries.length") == len(CATALOG)
    assert page.evaluate("a.market.balanceCents") == 2000000 - (50 + sum(CATALOG.values())) * 100
    purchased_coats = page.evaluate("""() => Object.fromEntries(p.entries.filter(pet=>pet.coatId).map(pet=>{
        if(pet.actor.coatId!==pet.coatId||!CITY_PET_COATS[pet.species][pet.coatId])throw Error('Missing pet look');
        return [pet.species,pet.coatId];
    }))""")
    assert set(purchased_coats) == COATED_SPECIES
    assert page.evaluate("""() => {
        const small=p.entries.find(pet=>pet.species==='hamataSmall');
        const large=p.entries.find(pet=>pet.species==='hamataLarge');
        return small.plant.userData.bitingHamata && large.plant.userData.bitingHamata &&
            small.plant.userData.petBitingScale < large.plant.userData.petBitingScale &&
            p.entries.every(pet=>pet.kit.root.parent===p.habitats);
    }""")
    shop.get_by_role("button", name="Close pet store").click()
    print("PASS all prices, naming, the plot requirement, purchase deductions, and complete kits", flush=True)

    def aim_at_kit(species):
        page.evaluate("""species => {
            const pet=p.entries.find(pet=>pet.species===species),target=p.kitTarget(pet);
            a.camera.position.copy(target).add(new THREE.Vector3(0,.75,1.22));
            a.camera.lookAt(target);n.controls.lock();
        }""", species)

    aim_at_kit("hamster")
    page.keyboard.press("g")
    page.wait_for_function("p.entries.find(pet=>pet.species==='hamster').kit.bowl.meal.visible")
    page.keyboard.press("e")
    assert page.evaluate("p.entries.find(pet=>pet.species==='hamster').mode") == "follow"
    page.evaluate("a.camera.position.x+=4")
    page.wait_for_function("p.entries.find(pet=>pet.species==='hamster').actor.root.position.distanceTo(a.camera.position)<2.9")
    aim_at_kit("hamster")
    page.keyboard.press("e")
    assert page.evaluate("p.entries.find(pet=>pet.species==='hamster').mode") == "home"
    aim_at_kit("dog")
    page.keyboard.press("g")
    assert page.evaluate("p.entries.find(pet=>pet.species==='dog').dish.root.visible")
    page.keyboard.press("e")
    assert page.evaluate("p.entries.find(pet=>pet.species==='dog').mode") == "follow"
    aim_at_kit("parrot")
    page.keyboard.press("e")
    page.wait_for_function("p.entries.find(pet=>pet.species==='parrot').mode==='follow'")
    assert page.evaluate("""() => {
        const bird=p.entries.find(pet=>pet.species==='parrot');
        p.positionParrot(bird);
        return bird.actor.root.position.distanceTo(a.camera.position)<1.4;
    }""")
    behavior = page.evaluate("""() => {
        const turtle=p.entries.find(pet=>pet.species==='turtle');
        const atPhase=phase=>((phase-turtle.id*.13+100)%1)/.000092;
        const swim=p.homeTarget(turtle,atPhase(.25)),bask=p.homeTarget(turtle,atPhase(.85));
        const bird=p.entries.find(pet=>pet.species==='parrot'),dog=p.entries.find(pet=>pet.species==='dog'),d=n.driving;
        const step=layer=>p.update(layer,.016,performance.now(),true);
        d.position.copy(n.buildings.home.parking);d.enter();step('surface');
        const hidden=d.driving&&[bird,dog].every(pet=>pet.mode==='follow'&&!pet.actor.root.visible);
        d.exit();step('surface');
        const recalled=[bird,dog].every(pet=>pet.actor.root.visible&&pet.actor.root.position.distanceTo(a.camera.position)<3.3);
        const parking=a.camera.position.clone();
        a.camera.position.set(n.airport.cabinCenters.economy,2,0);step('surface');
        const airplane=[bird,dog].every(pet=>pet.actor.root.visible&&pet.environment==='cabin'&&pet.actor.root.position.distanceTo(a.camera.position)<3.3);
        const water=n.meadow.whiteglass.water,pool=water.basins.find(basin=>basin.id==='pool');
        a.camera.position.set((pool.minX+pool.maxX)/2,pool.waterY-.32,(pool.minZ+pool.maxZ)/2);
        water.enter(pool);step('surface');
        const inPool=[bird,dog].every(pet=>pet.actor.root.visible&&pet.environment==='pool'&&
            water.over(pool,pet.actor.root.position)&&pet.actor.root.position.y<pool.waterY);
        water.leave();
        a.ocean.enter();step('ocean');a.ocean.isolate();
        const inOcean=p.actors.parent===a.ocean.root&&p.actors.visible&&[bird,dog].every(pet=>
            pet.actor.root.visible&&pet.environment==='ocean'&&pet.actor.root.position.distanceTo(a.camera.position)<3.3);
        a.ocean.exit();a.camera.position.copy(parking);step('surface');
        p.returnHome(bird);
        const roost=p.homeTarget(bird,performance.now());
        return {hidden,recalled,airplane,inPool,inOcean,roost:roost.point.y,
            swim:swim.swimming,bask:bask.swimming,water:swim.point.y,land:bask.point.y};
    }""")
    assert all(behavior[key] for key in ("hidden", "recalled", "airplane", "inPool", "inOcean")), behavior
    assert behavior["roost"] > .8, behavior
    assert behavior["swim"] and not behavior["bask"] and behavior["land"] > behavior["water"], behavior
    print("PASS pet calls, feeding, car hiding and recall, airplane following, and visible pool and ocean pets", flush=True)

    page.evaluate("""() => {
        n.setPlayerLayer('surface',performance.now());
        a.camera.position.set(5,2,9);a.camera.lookAt(5,2,19);
        window.originalCar=n.driving.position.clone();n.controls.lock();
    }""")
    page.keyboard.press("c")
    assert page.evaluate("a.multiplayer.capture('surface').crouched && n.driving.position.distanceTo(originalCar)<.02")
    page.keyboard.press("v")
    assert page.evaluate("a.multiplayer.capture('surface').crouched && n.driving.position.distanceTo(a.camera.position)<5")
    page.keyboard.press("c")
    assert page.evaluate("!a.multiplayer.capture('surface').crouched")
    print("PASS C toggles crouch and V summons the car", flush=True)

    page.keyboard.press("t")
    travel.locator('[data-destination="stable"]').click()
    page.evaluate("""() => {
        const horse=p.entries.find(pet=>pet.species==='horse');
        a.camera.position.copy(horse.actor.root.position).add(new THREE.Vector3(0,1.92,-1.8));
        a.camera.lookAt(horse.actor.root.position.clone().add(new THREE.Vector3(0,1.35,0)));
        n.controls.lock();
    }""")
    page.keyboard.press("e")
    page.wait_for_function("p.mounted?.name==='Clover'")
    page.evaluate("p.rideTravel(new THREE.Vector3(n.airport.hubs[1].x,.04,-47));p.mounted.actor.root.rotation.y=Math.PI/2")
    start = page.evaluate("p.mounted.actor.root.position.x")
    page.keyboard.down("w")
    page.wait_for_function("start => p.mounted.actor.root.position.x > start+.8", arg=start)
    page.keyboard.up("w")
    page.keyboard.press("t")
    travel.locator('[data-destination="home"]').click()
    assert page.evaluate("p.mounted?.actor.root.position.distanceTo(n.buildings.home.parking)<.08")
    page.keyboard.press("e")
    assert page.evaluate("!p.mounted")
    print("PASS horses mount with E, travel under WASD, ride between cities, and dismount", flush=True)

    assert page.evaluate("a.persistence.flush()")
    page.reload(wait_until="domcontentloaded", timeout=60000)
    page.locator("#start-game-btn").click()
    page.wait_for_function("window.activeNurseryGame?.city.neighborhood.pets.entries.length===14")
    assert page.evaluate("""() => Object.fromEntries(activeNurseryGame.city.neighborhood.pets.entries
        .filter(pet=>pet.actor.coatId).map(pet=>[pet.species,pet.actor.coatId]))""") == purchased_coats
    assert page.evaluate("""() => {
        const pets=activeNurseryGame.city.neighborhood.pets.entries;
        return pets.some(pet=>pet.name==='Clover') &&
            pets.filter(pet=>pet.plant?.userData.bitingHamata&&pet.plant.parent===pet.actor.root).length===2;
    }""")
    page.evaluate("""() => {
        window.a=activeNurseryGame;window.p=a.city.neighborhood.pets;
        window.hungerPet=p.entries.find(pet=>pet.species==='hamster');
    }""")
    page.bring_to_front()
    hunger = page.evaluate("""() => {
        const start=performance.now();
        hungerPet.hunger=1;
        p.pauseHunger(start);
        for(let second=0;second<=60;second++){
            const now=start+second*1000;
            p.updateHunger(now);p.noteHungerActivity(now);
        }
        const afterMinute=p.hungerPercent(hungerPet);
        for(let second=61;second<=95;second++)p.updateHunger(start+second*1000);
        const atIdle=hungerPet.hunger;
        for(let second=96;second<=160;second++)p.updateHunger(start+second*1000);
        const afkStopped=hungerPet.hunger===atIdle;
        p.pauseHunger();
        return {afterMinute,afkStopped};
    }""")
    assert hunger == {"afterMinute": 99, "afkStopped": True}, hunger
    page.context.set_offline(True)
    page.wait_for_function("!navigator.onLine")
    assert page.evaluate("""() => {
        const before=hungerPet.hunger,start=performance.now();
        p.pauseHunger(start);p.noteHungerActivity(start);p.updateHunger(start+1000);
        p.pauseHunger();
        return hungerPet.hunger===before;
    }""")
    page.context.set_offline(False)
    page.wait_for_function("navigator.onLine")
    assert page.evaluate("""() => {
        const now=performance.now();
        const plant=p.entries.find(pet=>pet.species==='hamataLarge');
        const before=p.entries.length;
        hungerPet.hunger=plant.hunger=.00001;
        p.pauseHunger(now);p.noteHungerActivity(now);p.updateHunger(now+1000);
        p.pauseHunger();
        return p.entries.length===before-2&&!hungerPet.actor.root.parent&&!plant.kit.root.parent&&
            !a.garden.livingPlants.includes(plant.plant)&&Boolean(p.findPlacement('hamster'));
    }""")
    print("PASS real-minute hunger, AFK and offline pauses, and departed pets free a kit space", flush=True)
    assert not errors, errors
    print("PASS names, care kits, randomized looks, and both actual Biting Hamatas survive a collection reload", flush=True)
    browser.close()
