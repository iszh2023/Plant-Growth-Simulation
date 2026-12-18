"""Check window ownership, a patrol's chase speed, and cumulative fines."""
import os

from playwright.sync_api import sync_playwright

URL = os.environ.get("TEST_BASE_URL", "http://127.0.0.1:3000").rstrip("/") + "/index.html?city-life=1"

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 1280, "height": 870})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""
        window.addEventListener('DOMContentLoaded', () => {
            const Renderer = THREE.WebGLRenderer;
            THREE.WebGLRenderer = function(options) {
                const renderer = new Renderer(options);
                renderer.render = () => {};
                return renderer;
            };
        });
    """)
    page.goto(URL, timeout=60000)
    page.get_by_role("button", name="Start game", exact=True).click()
    page.wait_for_function("!!window.activeNurseryGame?.city.neighborhood.streets")
    page.evaluate("""() => {
        const a=activeNurseryGame,n=a.city.neighborhood,streets=n.streets,hits=n.encounters.impacts;
        const parts=a.city.surface.chunks.flatMap(chunk=>chunk.impactParts);
        const direction=new THREE.Vector3(1,0,0);
        const windowOf=root=>{
            let pane;
            root.traverse(mesh=>{if(!pane&&mesh.material?.userData.breakableGlass)pane=mesh;});
            if(!pane)throw Error('Missing test window');
            return pane;
        };
        const strikeMesh=(mesh,report=true)=>{
            hits.strike({mesh,glass:true,point:mesh.getWorldPosition(new THREE.Vector3())},direction,'surface',report);
        };
        const strikePart=(property)=>{
            const part=parts.find(p=>p.glass&&p.glassProperty===property&&!p.removed);
            if(!part)throw Error('Missing building window');
            hits.strike({part,glass:true,point:part.bounds.getCenter(new THREE.Vector3())},direction,'surface');
        };
        const greenhouse=a.garden.greenhouses[0].pivot.parent;
        strikeMesh(windowOf(greenhouse));
        strikeMesh(windowOf(n.driving.car.root));
        strikePart(n.buildings.home);
        strikePart(n.meadow.whiteglass);
        strikePart(n.meadow.whiteglass.rooms[0].unit);
        const cottage=n.meadow.sites[0];
        n.meadow.owned.add(cottage.id);
        strikePart(cottage.suite);
        if(streets.pursuit)throw Error('Exempt glass started a chase');

        const npc=n.traffic.cars[0].car;
        const pane=windowOf(npc.root);
        strikeMesh(pane,false);
        if(streets.pursuit)throw Error('The remote player’s strike was charged locally');
        strikeMesh(windowOf(n.traffic.cars[1].car.root));
        strikePart(n.buildings.houses[0]);
        strikeMesh(pane);
        if(streets.pursuit?.panes!==2||streets.snapshot().wantedPanes!==2)
            throw Error('Eligible glass must count once per pane');

        const d=n.driving,now=performance.now();
        a.market.balanceCents=10000;a.market.updateWallet();
        d.driving=true;d.moveVehicleTo('surface');d.position.set(74,.035,44);d.speed=8;
        streets.updatePursuit('surface',.1,now);
        const patrol=streets.pursuitPatrol;
        if(!patrol?.car.root.visible)throw Error('The patrol did not appear');
        const p=patrol.car.root.position;
        p.set(74,.04,34);
        streets.updatePursuit('surface',.1,now+100);
        if(Math.abs(p.z-35)>.03)throw Error('The patrol must travel at 1.25× driving speed');
        if(a.market.balanceCents!==10000)throw Error('The fine was charged before capture');
        d.driving=false;a.camera.position.set(74,2,44.8);
        streets.updatePursuit('surface',.1,now+200);
        if(Math.abs(p.z-36)>.03)throw Error('The patrol must travel at 1.25× running speed');
        a.camera.position.set(74,2,37.9);
        streets.updatePursuit('surface',.1,now+300);
        if(streets.pursuit||a.market.balanceCents!==8000)throw Error('The fine must be 10 coins per pane');
        streets.updatePursuit('surface',.1,now+400);
        if(a.market.balanceCents!==8000)throw Error('The patrol charged the fine twice');
    }""")
    assert not errors, errors
    print("PASS exempt glass, offender-only reporting, per-pane fines, and 1.25× police pursuit speed")
    browser.close()
