const CITY_PETS = {
    dog: {name:'Dog',price:100,zone:'home',w:.95,d:.68,color:0x7e5749,kit:'Dog bed, leash, water bowl, and kibble bowl'},
    cat: {name:'Cat',price:75,zone:'home',w:.78,d:.72,color:0x79917f,kit:'Cat bed, water bowl, food dish, and scratching post'},
    hamster: {name:'Hamster',price:10,w:1.46,d:1.06,color:0xb07a69,kit:'Enclosure, exercise wheel, bedding, hide, and feed'},
    bunny: {name:'Bunny',price:50,w:2.35,d:1.86,color:0xb8ab90,kit:'Covered hutch, hay, feeding bowl, and water bowl'},
    snake: {name:'Snake',price:75,w:2.08,d:1.24,color:0x7b8160,kit:'Terrarium, climbing branches, plants, and feeder tray'},
    parakeet: {name:'Parakeet',price:30,w:1.30,d:1.04,color:0xbbac57,kit:'Birdcage, perch, feeder, and water bowl'},
    parrot: {name:'Parrot',price:100,zone:'home',w:.94,d:.72,color:0x785e40,kit:'Roost, perch, feeding bowl, and water bowl'},
    capybara: {name:'Capybara',price:100,w:3.38,d:2.73,color:0x8b885f,kit:'Paddock, splash pool, hay, and feed bowls'},
    horse: {name:'Horse',price:250,zone:'meadow',w:3.75,d:4,color:0x8b5741,kit:'Stable, saddle, hay, feed bin, and water trough'},
    chicken: {name:'Chicken',price:50,w:2.35,d:2.07,color:0xa96744,kit:'Coop, nesting space, ramp, feed, and water'},
    squirrel: {name:'Squirrel',price:50,w:1.66,d:1.30,color:0x8e7553,kit:'Climbing enclosure, branches, nest, and feeder'},
    turtle: {name:'Turtle',price:75,w:1.86,d:1.24,color:0x5e8d85,kit:'Tank, swimming area, basking rock, lamp, and feed'},
    hamataSmall: {name:'Biting Hamata',variant:'Small',price:5000,w:2.32,d:1.64,color:0x637842,kit:'Heavy planter, insect feeder, and care station'},
    hamataLarge: {name:'Biting Hamata',variant:'Large',price:10000,w:3.31,d:2.47,color:0x546b3f,kit:'Oversized planter, insect feeder, and care station'}
};
const PET_AFK_MILLISECONDS=30000;
const PET_HUNGER_MILLISECONDS=100*60000;

class CityPets {
    static buildLot(buildings,lot) {
        const {row,col,x,z,w,d}=lot,surface=buildings.city;
        const box=(material,dx,y,dz,sx,sy,sz,solid=false)=>surface.box(material,x+dx,y,z+dz,sx,sy,sz,solid);
        if(row===7&&col===8){
            const width=w-3.4,depth=d-3.9;
            buildings.lobby(x,z,width,depth,4);
            buildings.interiors.at(-1).name='Pet Store';
            buildings.petStore={x,z,depth,name:'Pet Store',
                counter:new THREE.Vector3(x-width*.23,1.42,z-depth*.23+.66),
                arrival:new THREE.Vector3(x,2.14,z+depth/2+1.8),
                parking:new THREE.Vector3(x+4.5,.07,lot.front-3.55)};
            box('ivy',0,3.33,0,width+.28,.62,depth+.17);
            box('roof',0,3.71,0,width+.34,.21,depth+.35,true);
            box('yardWalk',0,.118,depth/2+1.32,3.35,.23,2.64);
            surface.sign('PET STORE',x,2.86,z+depth/2+.20,0,5.7);
            surface.sign('PETS & CARE KITS',x+3.45,2.07,z-depth*.31+.35,0,3.65);
            return true;
        }
        if(row===7&&col===6){
            buildings.petYard={x,z,arrival:new THREE.Vector3(x,2.15,z+9.05)};
            box('lawn',0,.145,0,w-.25,.012,d-.25);
            for(const side of [-1,1]){
                box('cedar',side*8.33,.60,0,.12,.92,16.9,true);
                box('cedar',side*5.25,.60,8.46,6.10,.92,.12,true);
                for(let i=-4;i<=4;i++)box('windowWood',side*8.33,.64,i*2.08,.20,1.26,.20,true);
            }
            box('cedar',0,.60,-8.46,16.56,.92,.12,true);
            box('yardWalk',0,.158,0,2.15,.024,17.06);
            surface.sign('YOUR PET YARD',x,2.38,z+7.90,0,5.2);
            return true;
        }
        return false;
    }

    constructor(neighborhood) {
        this.n=neighborhood;this.city=neighborhood.city;this.market=this.city.market;
        this.shop=neighborhood.buildings.petStore;this.yard=neighborhood.buildings.petYard;
        this.models=new CityPetModels(neighborhood.models);
        this.entries=[];this.keys=new Set();this.nextId=1;
        this.habitats=new THREE.Group();this.habitats.name='Pet habitats';this.city.surface.root.add(this.habitats);
        this.actors=new THREE.Group();this.actors.name='Owned pets';this.market.scene.add(this.actors);
        this.installHungerClock();
        this.setupShop();
        this.hud=document.createElement('aside');this.hud.className='pet-riding-hud';this.hud.hidden=true;
        this.hud.innerHTML='<strong></strong><meter min="0" max="100" value="100" aria-label="Horse hunger"></meter><small>WASD ride · Shift gallop · E dismount</small>';
        neighborhood.display.append(this.hud);
    }

    get open(){return this.dialog.open;}

    installHungerClock() {
        this.pauseHunger();
        const activity=event=>{
            if(event.isTrusted&&this.canTrackHunger())this.noteHungerActivity(performance.now());
        };
        for(const type of ['keydown','pointerdown','pointermove','wheel'])
            document.addEventListener(type,activity,{capture:true,passive:true});
        document.addEventListener('visibilitychange',()=>this.pauseHunger());
        for(const type of ['blur','focus','offline','online'])
            window.addEventListener(type,()=>this.pauseHunger());
    }

    canTrackHunger() {
        const game=window.activeNurseryGame;
        return game?.city.neighborhood?.pets===this&&!game.paused&&navigator.onLine&&
            !document.hidden&&document.hasFocus();
    }

    pauseHunger(now=performance.now()) {
        this.hungerUpdatedAt=this.hungerActiveUntil=now;
    }

    noteHungerActivity(now) {
        if(now>=this.hungerActiveUntil)this.hungerUpdatedAt=now;
        this.hungerActiveUntil=now+PET_AFK_MILLISECONDS;
    }

    updateHunger(now) {
        const previous=this.hungerUpdatedAt;
        this.hungerUpdatedAt=now;
        if(!this.canTrackHunger()||now-previous>3000)return;
        const active=Math.max(0,Math.min(now,this.hungerActiveUntil)-previous);
        if(!active||!this.entries.length)return;
        const expired=[];
        for(const pet of this.entries){
            pet.hunger=Math.max(0,pet.hunger-active/PET_HUNGER_MILLISECONDS);
            if(pet.hunger<=1e-9)expired.push(pet);
        }
        if(!expired.length)return;
        for(const pet of expired)this.removePet(pet);
        const message=expired.length===1?expired[0].name+' ran out of food and left.':expired.length+' pets ran out of food and left.';
        this.city.notice('Pet left',message);
        if(this.open)this.refreshOrder();
        window.activeNurseryGame?.persistence?.queueSave();
    }

    setupShop() {
        const {x,z,counter}=this.shop,rig=this.n.residents;
        this.clerk=rig.makePerson(769);
        this.clerk.root.name='Pet Store attendant';this.clerk.root.position.copy(counter).add(new THREE.Vector3(0,-1.27,-1.27));
        this.clerk.root.rotation.y=0;
        this.showroom=['hamster','turtle','parakeet'].map((species,i)=>{
            const kit=this.models.kit(species,CITY_PETS[species]),animal=this.models.make(species);
            kit.root.position.set(x+5.15,.15,z+1.9-i*2.35);
            animal.root.position.set(0,kit.petY,0);kit.root.add(animal.root);this.habitats.add(kit.root);
            return animal;
        });
        const dialog=document.createElement('dialog');this.dialog=dialog;
        dialog.className='city-multiplayer-panel pet-shop';
        dialog.setAttribute('aria-labelledby','pet-shop-title');
        dialog.innerHTML=`
            <header><h2 id="pet-shop-title">Pet Store</h2><button type="button" data-close aria-label="Close pet store">×</button></header>
            <div class="pet-shop-layout">
                <div class="pet-catalog" role="group" aria-label="Pets for sale"></div>
                <form class="pet-order">
                    <h3 data-name></h3>
                    <p data-kit></p>
                    <p data-coat-note hidden>Each pet comes in one of five randomly selected looks.</p>
                    <p data-location></p>
                    <label data-pet-name>Pet name <input name="petName" maxlength="20" autocomplete="off"></label>
                    <button type="submit"></button>
                    <p role="status"></p>
                </form>
            </div>`;
        this.n.display.append(dialog);
        this.form=dialog.querySelector('form');this.status=this.form.querySelector('[role=status]');
        this.catalog=dialog.querySelector('.pet-catalog');
        for(const [id,spec] of Object.entries(CITY_PETS)){
            const button=document.createElement('button');button.type='button';button.dataset.pet=id;
            const name=document.createElement('strong'),price=document.createElement('span');
            name.textContent=this.title(spec);price.textContent=this.market.money(spec.price*100);
            button.append(name,price);
            button.onclick=()=>this.select(id);
            this.catalog.append(button);
        }
        this.form.onsubmit=event=>{
            event.preventDefault();
            this.buy(this.selected,this.form.elements.petName.value);
        };
        dialog.querySelector('[data-close]').onclick=()=>this.close(true);
        dialog.addEventListener('cancel',event=>{event.preventDefault();this.close(true);});
    }

    title(spec){return spec.name+(spec.variant?' · '+spec.variant:'');}

    show() {
        if(this.open)return;
        const {menus,controls}=this.n;
        this.relock=controls.isLocked;menus.closeOtherPanels();menus.closeTravel(false);
        menus.toggleHelp(false);this.n.stopMovement();controls.unlock();
        this.select(this.selected??'dog');this.dialog.showModal();
        this.catalog.querySelector('[aria-pressed=true]').focus();
    }

    close(relock=false) {
        if(!this.open)return;
        this.dialog.close();
        if(relock&&this.relock)this.n.controls.lock();
    }

    select(id) {
        this.selected=id;
        for(const button of this.catalog.children)button.setAttribute('aria-pressed',String(button.dataset.pet===id));
        this.form.elements.petName.value='';
        this.status.textContent='';
        this.refreshOrder();
    }

    refreshOrder() {
        const id=this.selected,spec=CITY_PETS[id],placement=this.findPlacement(id);
        this.form.querySelector('[data-name]').textContent=this.title(spec);
        this.form.querySelector('[data-kit]').textContent=spec.kit+' included.';
        this.form.querySelector('[data-coat-note]').hidden=!CITY_PET_COATS[id];
        this.form.querySelector('[data-location]').textContent=placement?
            'Kit location · '+this.location(placement):spec.zone==='meadow'&&!this.ownedPlots().length?
                'Buy a plot of land in Meadow City first.':'All kit spaces for this pet are occupied.';
        this.form.querySelector('[data-pet-name]').hidden=id.startsWith('hamata');
        const buy=this.form.querySelector('[type=submit]');
        buy.textContent='Buy '+spec.name+' · '+this.market.money(this.market.price(spec.price*100));
        buy.disabled=!placement;
    }

    ownedPlots(){return this.n.meadow.lots.filter(lot=>this.n.meadow.owned.has(lot.id));}

    location(placement) {
        if(placement.area==='home')return 'Your house';
        if(placement.area==='yard')return 'Your pet yard';
        return this.n.meadow.lots.find(lot=>lot.id===placement.area)?.name??'Meadow City';
    }

    spaces(species) {
        const spec=CITY_PETS[species],home=this.n.buildings.home;
        if(spec.zone==='home'){
            const offsets={
                dog:[[-.87,-5.24],[1.10,-1.72],[-1.22,-1.55]],
                cat:[[-3.65,2.04],[-5.88,2.45],[-3.48,5.44]],
                parrot:[[1.72,-5.46],[1.71,-2.21],[-1.63,-1.51]]
            }[species];
            return offsets.map(([x,z],slot)=>({area:'home',slot,point:new THREE.Vector3(home.x+x,.165,home.z+z)}));
        }
        if(spec.zone==='meadow')return this.ownedPlots().flatMap(lot=>
            [[-2.75,-3.25],[2.75,-3.25],[-2.75,2.41],[2.75,2.41]].map(([x,z],slot)=>({
                area:lot.id,slot,point:new THREE.Vector3(lot.x+x,.025,lot.z+z)
            })));
        const {x,z}=this.yard;
        return Array.from({length:16},(_,slot)=>({
            area:'yard',slot,point:new THREE.Vector3(x+[-6.25,-2.89,2.89,6.25][slot%4],.155,z+(-5.85+Math.floor(slot/4)*3.76))
        }));
    }

    findPlacement(species) {
        return this.spaces(species).find(space=>!this.entries.some(pet=>
            pet.area===space.area&&pet.slot===space.slot&&(space.area!=='home'||pet.species===species)));
    }

    buy(species,name='') {
        const spec=CITY_PETS[species];if(!spec)return false;
        const placement=this.findPlacement(species);
        if(!placement)return false;
        const price=spec.price*100;
        if(!this.market.spend(price)){
            this.status.textContent='You need '+this.market.money(price)+' for this pet and its kit.';return false;
        }
        const label=species.startsWith('hamata')?this.title(spec):name.trim().slice(0,20)||spec.name;
        const coatId=this.models.randomCoat(species);
        const pet=this.addPet({id:this.nextId++,species,name:label,coatId,area:placement.area,slot:placement.slot},placement);
        this.form.elements.petName.value='';
        const look=CITY_PET_COATS[species]?.[coatId];
        const description=look?pet.name+' ('+look.name+')':pet.name;
        this.status.textContent=description+' and the care kit are at '+this.location(pet)+'.';
        this.refreshOrder();window.activeNurseryGame?.persistence?.save();
        return true;
    }

    addPet(data,placement,plant=null) {
        const spec=CITY_PETS[data.species],kit=this.models.kit(data.species,spec);
        kit.root.position.copy(placement.point);this.habitats.add(kit.root);
        const pet={...data,coatId:this.models.coatId(data.species,data.coatId),kit,home:placement.point,mode:data.mode==='follow'?'follow':'home',
            hunger:THREE.MathUtils.clamp(data.hunger??1,0,1),nextMove:0};
        pet.actor=pet.species.startsWith('hamata')?this.makeHamata(pet,plant):this.models.make(pet.species,pet.coatId);
        this.actors.add(pet.actor.root);
        if(pet.species==='dog'){
            const points=[new THREE.Vector3(),new THREE.Vector3()];
            pet.leash=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0x57382b}));
            pet.leash.frustumCulled=false;pet.leash.visible=false;this.actors.add(pet.leash);
        }
        pet.tag=this.createTag();pet.tag.position.set(0,1.86,0);kit.root.add(pet.tag);
        pet.followTag=new THREE.Sprite(pet.tag.material);
        pet.followTag.scale.copy(pet.tag.scale);pet.followTag.position.y=pet.plant?1.9:pet.species==='horse'?2.55:1.22;
        pet.followTag.visible=false;pet.actor.root.add(pet.followTag);
        this.refreshHungerTag(pet);
        this.entries.push(pet);
        this.returnHome(pet);
        if(data.mode==='follow'&&pet.species!=='cat'){pet.mode='follow';pet.needsRecall=true;}
        if(Array.isArray(data.foodPoint))this.placeFood(pet,new THREE.Vector3().fromArray(data.foodPoint));
        return pet;
    }

    makeHamata(pet,savedPlant) {
        const restored=Boolean(savedPlant&&savedPlant.parent?.userData.pottedPlant===savedPlant);
        const root=restored?savedPlant.parent:this.market.makePlant('hamata');
        const plant=root.userData.pottedPlant;
        if(!restored){
            this.city.biting.transform(plant);
            plant.userData.bitingMeals=this.city.biting.mealsToMature;
            plant.userData.bitingSize=pet.species==='hamataLarge'?1:0;
            plant.userData.owned=true;
        }
        const scale=pet.species==='hamataLarge'?2.12:1.13;
        plant.userData.petBitingScale=scale;
        const biting=this.city.biting.decorate(plant);
        biting.scale=scale;biting.root.scale.setScalar(scale);
        pet.plant=plant;
        return {root};
    }

    createTag() {
        const canvas=document.createElement('canvas');canvas.width=384;canvas.height=112;
        const material=new THREE.SpriteMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,depthWrite:false});
        const sprite=new THREE.Sprite(material);sprite.scale.set(1.82,.53,1);return sprite;
    }

    hungerPercent(pet) {return Math.max(0,Math.ceil(pet.hunger*100-1e-8));}

    refreshHungerTag(pet) {
        const hunger=this.hungerPercent(pet);
        if(pet.displayedHunger===hunger)return;
        pet.displayedHunger=hunger;
        const map=pet.tag.material.map,canvas=map.image;
        const ctx=canvas.getContext('2d');
        ctx.fillStyle='#13271e';ctx.fillRect(0,0,384,112);
        ctx.strokeStyle='#91ad8f';ctx.lineWidth=4;ctx.strokeRect(2,2,380,108);
        ctx.fillStyle='#fff0ce';ctx.font='bold 30px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillText(pet.name,192,28,345);
        ctx.font='23px system-ui';ctx.fillText('Hunger '+hunger+'%',192,64);
        ctx.fillStyle='#405345';ctx.fillRect(26,85,332,11);
        ctx.fillStyle=hunger<=25?'#db9165':'#a6c88b';ctx.fillRect(26,85,332*hunger/100,11);
        map.needsUpdate=true;
    }

    removePet(pet) {
        if(pet===this.mounted)this.dismount();
        this.actors.remove(pet.actor.root);this.habitats.remove(pet.kit.root);
        if(pet.dish)this.actors.remove(pet.dish.root);
        if(pet.leash){
            this.actors.remove(pet.leash);pet.leash.geometry.dispose();pet.leash.material.dispose();
        }
        pet.tag.material.map.dispose();pet.tag.material.dispose();
        if(pet.plant){
            const garden=this.city.garden;
            garden.livingPlants=garden.livingPlants.filter(plant=>plant!==pet.plant);
            garden.growingPlants=garden.growingPlants.filter(state=>state.plant!==pet.plant);
        }
        this.entries.splice(this.entries.indexOf(pet),1);
    }

    kitTarget(pet) {
        const height=pet.species==='horse'?1.45:['parakeet','parrot','squirrel'].includes(pet.species)?1.45:1.09;
        return pet.home.clone().add(new THREE.Vector3(0,height,CITY_PETS[pet.species].d*.31));
    }

    targets(add,layer) {
        if(layer!=='surface'||this.mounted)return;
        const visible=(point,kind,label,range,pet)=>{
            if(this.city.camera.position.distanceToSquared(point)<=range*range&&this.market.seedSystem.clearLine(point,false))
                add(point,kind,label,range,pet);
        };
        visible(this.shop.counter,'pet-shop','E · Browse pets and care kits',3.35);
        for(const pet of this.entries){
            const action=pet.species==='cat'?'Call over':pet.mode==='follow'?'Send home':pet.species==='dog'?'Go for a walk':'Call to your side';
            const hunger=this.hungerPercent(pet);
            visible(this.kitTarget(pet),'pet-kit','E · '+action+' · '+pet.name+' · Hunger '+hunger+'% · G feed',3.65,pet);
            if(pet.species==='horse')visible(pet.actor.root.position.clone().add(new THREE.Vector3(0,1.37,0)),
                'pet-mount','E · Ride '+pet.name,3.18,pet);
        }
    }

    interact(target) {
        if(target.kind==='pet-shop'){this.show();return;}
        const pet=target.data;
        if(target.kind==='pet-mount'){this.mount(pet);return;}
        if(pet.species==='cat'){
            pet.goal=this.playerSide(0,'surface');pet.goal.y=pet.home.y;
            pet.nextMove=performance.now()+5000;
            this.city.notice(pet.name,'Called your cat over.');return;
        }
        if(pet.mode==='follow'){
            this.returnHome(pet);
            this.city.notice(pet.name,'Back at the care kit.');
        }else{
            pet.mode='follow';
            pet.actor.root.position.copy(this.playerSide(0,'surface'));
            if(pet.species==='parrot')this.positionParrot(pet);
            this.city.notice(pet.name,pet.species==='parrot'?'Perched with you.':'Following you.');
        }
        window.activeNurseryGame?.persistence?.queueSave();
    }

    returnHome(pet) {
        pet.mode='home';pet.nextMove=0;pet.goal=null;
        pet.actor.root.position.copy(pet.home).y+=pet.kit.petY;
    }

    feed(layer) {
        if(layer!=='surface'||!this.entries.length||this.mounted)return false;
        const target=this.city.target(layer);
        const kitPet=target?.kind==='pet-kit'?target.data:null;
        const {camera}=this.city,forward=camera.getWorldDirection(new THREE.Vector3());
        const groundPet=forward.y<-.19&&this.entries.find(pet=>
            ['cat','dog'].includes(pet.species)&&pet.actor.root.position.distanceToSquared(camera.position)<10);
        const pet=kitPet||groundPet;
        if(!pet)return false;
        const now=performance.now();
        if(pet.plant){
            const ate=this.city.garden.feedPlant(pet.plant,now,{prey:{big:false},boostSeconds:3});
            if(ate)pet.hunger=1;
            this.city.notice(pet.name,ate?'Snap! It ate an insect.':'Its last meal is still digesting.');
        }else{
            const ground=['dog','cat'].includes(pet.species);
            if(ground){
                const from=camera.position.clone();
                from.y=this.n.buildings.floorAt(camera.position,2)+.026;
                const ahead=forward.setY(0).normalize().multiplyScalar(.95);
                const point=from.clone().add(ahead);
                this.resolveGround(from,point,.22);
                this.placeFood(pet,point);
            }else this.placeFood(pet,pet.kit.bowl.root.getWorldPosition(new THREE.Vector3()));
            this.city.notice(pet.name,ground?'Food is on the ground.':'The feeder is full.');
        }
        window.activeNurseryGame?.persistence?.queueSave();
        return true;
    }

    placeFood(pet,point) {
        pet.foodPoint=point;
        if(['dog','cat'].includes(pet.species)){
            pet.dish??=this.models.bowl(this.actors,0,0,0,CITY_PETS[pet.species].color);
            pet.dish.root.position.copy(point);pet.dish.root.visible=pet.dish.meal.visible=true;
        }else pet.kit.bowl.meal.visible=true;
    }

    playerSide(index,layer) {
        const {camera}=this.city,point=camera.position.clone();
        const forward=camera.getWorldDirection(new THREE.Vector3()).setY(0);
        if(forward.lengthSq()<.01)forward.set(0,0,1);
        forward.normalize();
        const side=new THREE.Vector3(-forward.z,0,forward.x);
        const sign=index%2?-1:1;
        point.addScaledVector(forward,-(.78+Math.floor(index/2)*.61)).addScaledVector(side,sign*(1.02+(index%3)*.21));
        const basin=layer==='surface'?this.n.meadow.whiteglass.water.active:null;
        if(basin){
            point.x=THREE.MathUtils.clamp(point.x,basin.minX+.32,basin.maxX-.32);
            point.z=THREE.MathUtils.clamp(point.z,basin.minZ+.32,basin.maxZ-.32);
            point.y=THREE.MathUtils.clamp(camera.position.y-.48,basin.base+.22,basin.waterY-.16);
        }else if(layer==='ocean'){
            const ocean=this.city.ocean;
            const dx=point.x-ocean.center.x,dz=point.z-ocean.center.z,reach=Math.hypot(dx,dz);
            if(reach>ocean.radius-1.25){
                const scale=(ocean.radius-1.25)/reach;
                point.x=ocean.center.x+dx*scale;point.z=ocean.center.z+dz*scale;
            }
            point.y=THREE.MathUtils.clamp(camera.position.y-.62,ocean.bottomY+.27,ocean.topY-.45);
        }else if(layer==='surface'){
            this.n.airport.constrain(point);
            const height=this.n.buildings.floorAt(point,2);
            point.y=Math.max(.04,height+.03);
        }else point.y-=1.82;
        return point;
    }

    positionParrot(pet) {
        const root=pet.actor.root,{camera}=this.city;
        const forward=camera.getWorldDirection(new THREE.Vector3());
        root.position.copy(camera.localToWorld(new THREE.Vector3(.61,-.83,-.74)));
        root.rotation.y=Math.atan2(forward.x,forward.z);
    }

    walkPet(pet,target,dt,speed,layer,solid) {
        const p=pet.actor.root.position,delta=target.clone().sub(p);
        const flat=Math.hypot(delta.x,delta.z),step=Math.min(flat,speed*dt);
        if(flat>.008){
            const heading=Math.atan2(delta.x,delta.z),turn=heading-pet.actor.root.rotation.y;
            pet.actor.root.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*10);
            const next=p.clone().addScaledVector(delta.setY(0),step/flat);
            if(solid&&layer==='surface')this.resolveGround(p,next,.22);
            p.x=next.x;p.z=next.z;
        }
        p.y=THREE.MathUtils.lerp(p.y,target.y,Math.min(1,dt*5));
        return flat>.05;
    }

    resolveGround(previous,next,radius) {
        const garden=this.city.surface.garden;
        const y=previous.y+1.05,from=previous.clone().setY(y),to=next.clone().setY(y);
        const boxes=garden.colliders.filter(box=>!box.isEmpty()&&box.max.y>previous.y+.14&&box.min.y<y&&
            box.max.x>=Math.min(from.x,to.x)-radius&&box.min.x<=Math.max(from.x,to.x)+radius&&
            box.max.z>=Math.min(from.z,to.z)-radius&&box.min.z<=Math.max(from.z,to.z)+radius);
        WorldCollision.resolveMovement(from,to,boxes,garden.greenhouses,radius,1.05);
        next.x=to.x;next.z=to.z;
    }

    homeTarget(pet,now) {
        const {actor,home,kit,species}=pet,p=actor.root.position;
        if(species==='turtle'){
            const progress=(now*.000092+pet.id*.13)%1;
            const bask=progress>.72;
            const x=bask?.36:Math.cos(progress*8)*.26-.43;
            return {point:home.clone().add(new THREE.Vector3(x,bask?.91:.82,Math.sin(progress*7)*.31)),swimming:!bask,speed:.36};
        }
        if(now>=pet.nextMove||!pet.goal||p.distanceToSquared(pet.goal)<.055){
            if(now<pet.nextMove&&pet.goal)return {point:pet.goal,speed:1};
            pet.nextMove=now+2600+Math.random()*3000;
            if(['dog','cat','parrot'].includes(species)){
                const homeSite=this.n.buildings.home;
                const spots=species==='parrot'?[[1.71,1.46,-5.46],[1.79,.86,-3.32],[-1.35,.91,-3.41],[.81,1.33,-2.32]]:
                    species==='cat'?[[-3.46,.165,2.03],[-3.32,.165,3.17],[-5.3,.165,1.31],[-4.6,.165,1.48]]:
                        [[.76,.165,-2.32],[-.75,.165,-4.81],[1.01,.165,-4.61],[.29,.165,-1.54]];
                pet.waypoint=((pet.waypoint??pet.slot)+1)%spots.length;
                const [x,y,z]=spots[pet.waypoint];
                pet.goal=new THREE.Vector3(homeSite.x+x,y,homeSite.z+z);
            }else{
                const spec=CITY_PETS[species],angle=Math.random()*Math.PI*2;
                const rise=['parakeet','squirrel'].includes(species)&&Math.random()<.55?.30:0;
                pet.goal=home.clone().add(new THREE.Vector3(Math.cos(angle)*spec.w*.30,kit.petY+rise,Math.sin(angle)*spec.d*.30));
            }
        }
        return {point:pet.goal,speed:species==='parrot'?1.6:species==='horse'?1.2:.78};
    }

    updatePet(pet,index,travel,dt,now) {
        const {layer,environment,inCar}=travel;
        const {actor,home,kit,species}=pet,p=actor.root.position;
        this.refreshHungerTag(pet);
        kit.root.visible=layer==='surface';
        pet.tag.visible=home.distanceToSquared(this.city.camera.position)<16*16;
        if(pet===this.mounted){pet.followTag.visible=false;return;}
        const following=pet.mode==='follow';
        if(following&&inCar){
            actor.root.visible=false;pet.needsRecall=true;
            if(pet.leash)pet.leash.visible=false;
            return;
        }
        const swimmingWithPlayer=environment==='pool'||layer==='ocean';
        const onShoulder=following&&species==='parrot'&&!swimmingWithPlayer&&environment!=='cabin';
        actor.root.visible=Boolean(layer&&(following||layer==='surface'));
        pet.followTag.visible=following&&!onShoulder&&actor.root.visible;
        if(pet.leash)pet.leash.visible=following&&layer==='surface'&&!swimmingWithPlayer&&!this.mounted;
        if(pet.dish)pet.dish.root.visible=layer==='surface'&&Boolean(pet.foodPoint);
        if(!actor.root.visible||!following&&home.distanceToSquared(this.city.camera.position)>65*65)return;
        if(onShoulder){this.positionParrot(pet);this.models.animate(actor,dt,false);return;}
        let flying=false,swimming=false,moving=false,eating=false;
        if(following&&(pet.needsRecall||pet.environment!==environment||p.distanceToSquared(this.city.camera.position)>17*17)){
            p.copy(this.playerSide(index,layer));pet.needsRecall=false;
        }
        pet.environment=environment;
        if(pet.foodPoint&&layer==='surface'&&(!following||pet.dish&&p.distanceToSquared(pet.foodPoint)<36&&!swimmingWithPlayer)){
            const target=pet.foodPoint.clone();
            if(!pet.dish)target.y=home.y+kit.petY;
            moving=this.walkPet(pet,target,dt,1.25,layer,Boolean(pet.dish));
            if(Math.hypot(p.x-target.x,p.z-target.z)<.29){
                eating=true;pet.eatingFor=(pet.eatingFor??0)+dt;
                if(pet.eatingFor>=1.4){
                    pet.foodPoint=null;pet.hunger=1;pet.eatingFor=0;
                    if(pet.dish)pet.dish.root.visible=pet.dish.meal.visible=false;
                    kit.bowl.meal.visible=false;
                    window.activeNurseryGame?.persistence?.queueSave();
                }
            }
        }else if(following){
            const point=this.playerSide(index,layer);
            swimming=swimmingWithPlayer;
            flying=!swimming&&['parakeet','parrot'].includes(species);
            if(flying)point.y+=environment==='cabin'?.70:1.06;
            moving=this.walkPet(pet,point,dt,Math.max(2.35,p.distanceTo(point)*2.3),layer,!flying&&!swimming);
        }else if(!pet.plant){
            const goal=this.homeTarget(pet,now);
            flying=species==='parrot'||species==='parakeet'&&Math.abs(p.y-goal.point.y)>.1;
            swimming=Boolean(goal.swimming);
            moving=this.walkPet(pet,goal.point,dt,goal.speed,layer,['dog','cat'].includes(species));
            if(species==='parrot'&&p.distanceToSquared(goal.point)<.065)flying=false;
        }
        if(!pet.plant)this.models.animate(actor,dt,moving,{flying,swimming,working:eating});
        if(pet.leash?.visible){
            actor.root.updateWorldMatrix(true,false);
            this.city.camera.updateWorldMatrix(true,false);
            const collar=actor.root.localToWorld(new THREE.Vector3(0,.67,.33));
            const hand=this.city.camera.localToWorld(new THREE.Vector3(.38,-.66,-.46));
            const line=pet.leash.geometry.attributes.position;
            line.setXYZ(0,collar.x,collar.y,collar.z);line.setXYZ(1,hand.x,hand.y,hand.z);line.needsUpdate=true;
        }
    }

    mount(pet) {
        if(pet.species!=='horse'||this.mounted||this.n.driving.driving)return;
        this.n.stopMovement();this.mounted=pet;this.rideSpeed=0;this.keys.clear();pet.mode='follow';
        pet.foodPoint=null;pet.kit.bowl.meal.visible=false;
        this.hud.hidden=false;this.rideCamera(1);
    }

    dismount() {
        if(!this.mounted)return;
        const root=this.mounted.actor.root,p=root.position;
        const side=new THREE.Vector3(Math.cos(root.rotation.y),0,-Math.sin(root.rotation.y));
        const foot=p.clone().addScaledVector(side,1.30);
        this.resolveGround(p,foot,.34);
        this.city.camera.position.copy(foot).y+=2;
        this.city.camera.lookAt(p.clone().setY(this.city.camera.position.y));
        this.mounted.mode='follow';this.mounted=null;this.hud.hidden=true;
        this.n.stopMovement();this.keys.clear();
        window.activeNurseryGame?.persistence?.queueSave();
    }

    keyDown(event) {
        if(event.code==='KeyE'&&!event.repeat)this.dismount();
        else if(event.code==='Escape'){this.keys.clear();this.n.controls.unlock();}
        else if(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight'].includes(event.code))this.keys.add(event.code);
        event.preventDefault();
    }

    rideCamera(dt) {
        const {camera}=this.city,{position,rotation}=this.mounted.actor.root;
        const behind=new THREE.Vector3(Math.sin(rotation.y),0,Math.cos(rotation.y));
        const view=position.clone().addScaledVector(behind,-4.9).add(new THREE.Vector3(0,3.32,0));
        camera.position.lerp(view,Math.min(1,dt*8));
        camera.lookAt(position.clone().addScaledVector(behind,1.6).add(new THREE.Vector3(0,1.13,0)));
    }

    rideTravel(point) {
        this.mounted.actor.root.position.copy(point);
        this.rideSpeed=0;this.keys.clear();this.rideCamera(1);
    }

    stableArrival() {
        const horse=this.mounted??this.entries.find(pet=>pet.species==='horse');
        return horse?.home.clone().add(new THREE.Vector3(0,1.8,2.1));
    }

    updateRide(dt,locked) {
        const pet=this.mounted,root=pet.actor.root,pressed=key=>locked&&this.keys.has(key);
        const forward=Number(pressed('KeyW'))-Number(pressed('KeyS'));
        const steer=Number(pressed('KeyA'))-Number(pressed('KeyD'));
        const gallop=pressed('ShiftLeft')||pressed('ShiftRight');
        this.rideSpeed=THREE.MathUtils.lerp(this.rideSpeed,forward>0?(gallop?13:8.7):forward<0?-2.55:0,Math.min(1,dt*4.3));
        root.rotation.y+=steer*dt*1.68*(this.rideSpeed<-.18?-1:1);
        const distance=this.rideSpeed*dt,position=root.position;
        const next=position.clone().add(new THREE.Vector3(Math.sin(root.rotation.y)*distance,0,Math.cos(root.rotation.y)*distance));
        this.resolveGround(position,next,.60);
        const inLake=this.n.driving.overLake(next,.42);
        const airportArea=this.n.airport.constrain(next);
        if(inLake||!airportArea&&Math.max(Math.abs(next.x),Math.abs(next.z))>this.city.surface.boundary){
            this.rideSpeed=0;
        }else{
            if(next.distanceToSquared(position)<distance*distance*.10)this.rideSpeed*=.5;
            position.copy(next);
        }
        this.models.animate(pet.actor,dt,Math.abs(this.rideSpeed)>.25);
        this.hud.querySelector('strong').textContent=pet.name+' · '+Math.round(Math.abs(this.rideSpeed)*3.6)+' km/h';
        this.hud.querySelector('meter').value=this.hungerPercent(pet);
        this.rideCamera(dt);
    }

    update(layer,dt,now,locked) {
        this.updateHunger(now);
        const parent=layer==='ocean'?this.city.ocean.root:this.market.scene;
        if(this.actors.parent!==parent)parent.add(this.actors);
        this.actors.visible=Boolean(layer);
        if(this.mounted&&layer==='surface')this.updateRide(dt,locked&&!this.n.menus.blocking);
        const shopNear=layer==='surface'&&this.shop.counter.distanceToSquared(this.city.camera.position)<31*31;
        this.clerk.root.visible=shopNear;
        if(shopNear){
            this.city.residents.animate(this.clerk,false,dt,now);
            for(const animal of this.showroom)this.models.animate(animal,dt,false);
        }
        const environment=layer==='surface'?(this.n.meadow.whiteglass.water.active?'pool':
            this.n.airport.region(this.city.camera.position)==='cabin'?'cabin':'surface'):layer;
        const travel={layer,environment,inCar:this.n.driving.driving};
        let follower=0;
        for(const pet of this.entries)this.updatePet(pet,pet.mode==='follow'?follower++:0,travel,dt,now);
    }

    snapshot(save) {
        return {hungerVersion:1,nextId:this.nextId,entries:this.entries.map(pet=>({
            id:pet.id,species:pet.species,name:pet.name,coatId:pet.coatId,area:pet.area,slot:pet.slot,mode:pet.mode,hunger:pet.hunger,
            foodPoint:pet.foodPoint?.toArray(),plant:pet.plant&&save?save.id(pet.plant):null
        }))};
    }

    restore(data,save) {
        if(!data)return;
        this.actors.clear();
        for(const pet of this.entries)this.habitats.remove(pet.kit.root);
        this.entries=[];this.mounted=null;this.keys.clear();this.hud.hidden=true;
        this.nextId=data.nextId||1;
        for(const info of data.entries||[]){
            if(!CITY_PETS[info.species])continue;
            const placement=this.spaces(info.species).find(space=>space.area===info.area&&space.slot===info.slot);
            if(placement)this.addPet({...info,hunger:data.hungerVersion===1?info.hunger:1},placement,save?.plants.get(info.plant));
        }
    }
}
