class CityLife {
    constructor({market,ocean,atmosphere,surface,display}) {
        Object.assign(this,{market,ocean,atmosphere,surface,camera:market.camera,garden:market.botanicals});
        market.city=this;
        this.residents=new CityResidents(market);
        this.materials={};
        for(const [name,color] of Object.entries({wood:0x885537,iron:0x33444a,brass:0xd4ad57,cloth:0x487477,
            rubber:0x25333c,cream:0xf1e4c9,red:0xa04741,green:0x42695a,sand:0xb39a6c,
            sprayer:0x218687,nozzle:0xf39e4f,tank:0x95d2df})) {
            this.materials[name]=new THREE.MeshStandardMaterial({color,roughness:name==='brass'?.35:.80,metalness:name==='brass'?.55:0});
        }
        this.heldTool=null;
        this.shovelOnRack=false;
        this.auction=null;
        this.missions=null;
        this.auctionResult=null;
        this.noticeUntil=0;
        this.prompt=document.createElement('aside');this.prompt.className='city-interaction';this.prompt.hidden=true;
        this.prompt.innerHTML='<span></span><progress max="1" value="0" hidden aria-label="Digging progress"></progress>';
        this.message=document.createElement('aside');this.message.className='city-notice';this.message.hidden=true;this.message.setAttribute('role','status');
        display.append(this.prompt,this.message);
        this.promptLabel=this.prompt.querySelector('span');this.digProgress=this.prompt.querySelector('progress');
        this.watering=new CityWatering(this,display);
        this.makeFixtures();
        this.treasure=new OceanTreasure(this);
        this.biting=new BitingHamata(this);
    }

    part(parent,material,geometry,x,y,z) {
        const mesh=new THREE.Mesh(geometry,this.materials[material]);
        mesh.position.set(x,y,z);parent.add(mesh);return mesh;
    }

    box(parent,material,x,y,z,w,h,d) {return this.part(parent,material,new THREE.BoxGeometry(w,h,d),x,y,z);}

    local(x,y,z) {return new THREE.Vector3(x,y,z).add(this.market.root.position);}

    makeFixtures() {
        const m=this.market;
        const x=38,z=-10;
        m.box(x,.94,z,3.6,.18,1.52,this.materials.wood);
        this.box(m.root,'cloth',x,1.045,z,3.41,.04,1.32);
        this.box(m.root,'cloth',x,.82,z+.74,2.1,.42,.05);
        for(const side of [-1,1])for(const end of [-1,1])
            this.box(m.root,'wood',x+side*1.55,.43,z+end*.58,.17,.86,.17);
        this.box(m.root,'wood',x+1.04,1.10,z+.28,.43,.08,.38);
        this.box(m.root,'brass',x+1.03,1.19,z+.31,.29,.14,.12);
        const hammer=this.box(m.root,'wood',x+1.08,1.14,z+.48,.05,.05,.30);hammer.rotation.y=.39;
        for(const side of [-1,1])this.box(m.root,'wood',x+side*1.64,1.80,z-.64,.10,1.74,.11);
        m.sign('NURSERY AUCTIONS · E',x,2.65,z-.57,4.3,'#f5e4c0','#2d494c');
        this.auctionPoint=this.local(x,1.25,z);
        this.auctionDisplay=new THREE.Group();this.auctionDisplay.name='Auction display';m.root.add(this.auctionDisplay);
        this.auctionDisplay.position.set(x,1.07,z);
        const boardX=20,boardZ=-9.3;
        m.box(boardX,1.14,boardZ,2.8,2.28,.25,this.materials.wood);
        this.box(m.root,'cream',boardX,1.36,boardZ+.14,2.4,1.28,.04);
        for(let i=0;i<3;i++)this.box(m.root,'cloth',boardX-.6,1.65-i*.26,boardZ+.17,1.08,.05,.025);
        for(let i=0;i<2;i++)this.box(m.root,'red',boardX+.60,1.51-i*.28,boardZ+.17,.68,.05,.025);
        m.sign('DAILY JOBS · E',boardX,2.61,boardZ,3.4,'#fff1cb','#263c41');
        this.board=this.local(boardX,1.55,boardZ+.12);

        const shopX=m.shop.x,shopZ=m.shop.z-m.shop.depth/2+1.2;
        const waterX=shopX+2;
        this.shovelPoint=this.local(shopX,1.38,shopZ);
        this.wateringPoint=this.local(waterX,1.27,shopZ+.20);
        this.box(m.root,'wood',shopX+1,1.14,shopZ-.19,4.5,2.28,.18);
        this.shovelRack=this.makeTool('shovel');
        this.shovelRack.model.position.set(shopX,1.15,shopZ+.03);this.shovelRack.model.scale.setScalar(1.36);
        m.root.add(this.shovelRack.model);
        m.sign('DIGGING SHOVEL · 100 COINS',shopX-.25,2.53,shopZ,2.45,'#fff1cb','#263c41');
        this.box(m.root,'wood',waterX,1.02,shopZ+.27,1.55,.11,.88);
        const wateringDisplay=this.makeTool('watering').model;
        wateringDisplay.position.set(waterX,1.27,shopZ+.29);
        wateringDisplay.rotation.y=-1.75;wateringDisplay.scale.setScalar(1.23);
        m.root.add(wateringDisplay);
        m.sign('WATERING TOOL · 50 COINS',waterX+.28,2.53,shopZ,2.45,'#e7f9e5','#245555');

        this.bins={
            lower:[this.makeBin(m.root,44,0,-9.5),this.makeBin(m.root,43.9,0,-15.6)],
            surface:[this.makeBin(this.surface.root,47,0,3.3),this.makeBin(this.surface.root,76,0,3.5)],
            ocean:[this.makeBin(this.ocean.root,this.ocean.center.x-6,this.ocean.bottomY,this.ocean.center.z+11)]
        };
    }

    makeBin(parent,x,y,z) {
        const bin=new THREE.Group();bin.position.set(x,y,z);parent.add(bin);
        this.part(bin,'iron',new THREE.CylinderGeometry(.44,.36,.88,12),0,.45,0);
        this.part(bin,'green',new THREE.CylinderGeometry(.47,.47,.1,12),0,.92,0);
        this.box(bin,'rubber',0,.971,.09,.47,.018,.27);
        this.box(bin,'cream',0,.60,.437,.39,.16,.02);
        for(let i=0;i<3;i++)this.box(bin,'iron',-.115+i*.115,.60,.452,.049,.049,.018);
        if(parent===this.market.root)this.market.colliders.push(new THREE.Box3(
            new THREE.Vector3(x-.42,0,z-.42),new THREE.Vector3(x+.42,1,z+.42)));
        return new THREE.Vector3(x,y+.94,z).add(parent.position);
    }

    makeTool(kind,details={}) {
        if(kind==='watering'){
            const mode=details.mode==='gun'?'gun':'can';
            return {kind,mode,model:this.watering.model(mode)};
        }
        const model=new THREE.Group();model.name=kind==='shovel'?'Digging shovel':'Pesticide bottle';
        if(kind==='shovel') {
            this.part(model,'wood',new THREE.CylinderGeometry(.031,.035,1.08,10),0,.0,0);
            this.box(model,'rubber',0,.59,0,.26,.08,.075);
            for(const side of [-1,1])this.box(model,'iron',side*.099,.51,0,.052,.17,.062);
            const blade=new THREE.Shape();blade.moveTo(-.12,-.42);blade.lineTo(.12,-.42);blade.lineTo(.16,-.61);
            blade.quadraticCurveTo(.14,-.78,0,-.86);blade.quadraticCurveTo(-.14,-.78,-.16,-.61);blade.closePath();
            this.part(model,'iron',new THREE.ExtrudeGeometry(blade,{depth:.030,bevelEnabled:true,bevelSize:.015,bevelThickness:.012,bevelSegments:2,steps:1}),0,0,0);
            this.box(model,'brass',0,-.48,.037,.058,.15,.029);
        } else {
            this.part(model,'cream',new THREE.CylinderGeometry(.105,.114,.28,14),0,-.027,0);
            this.part(model,'green',new THREE.CylinderGeometry(.111,.114,.11,14),0,-.017,0);
            this.part(model,'iron',new THREE.CylinderGeometry(.063,.063,.048,12),0,.136,0);
            this.box(model,'red',0,.17,-.034,.122,.048,.18);
        }
        return {...details,kind,model};
    }

    toolName(tool) {
        if(tool.kind==='watering')return tool.mode==='gun'?'Water gun':'Watering can';
        return tool.kind==='shovel'?'Digging shovel':this.market.catalog[tool.species].name+' pesticide';
    }

    carryTool(tool) {
        this.heldTool=tool;this.camera.add(tool.model);tool.model.visible=true;
        if(tool.kind==='shovel') {
            tool.model.position.set(.61,-.32,-1.12);tool.model.rotation.set(.29,.18,-.24);tool.model.scale.setScalar(.58);
        } else if(tool.kind==='watering'){
            tool.model.position.set(.48,-.37,-.74);
            tool.model.rotation.set(tool.mode==='gun'?.08:-.24,-.24,-.13);
            tool.model.scale.setScalar(1);
        } else {
            tool.model.position.set(.47,-.48,-.85);tool.model.rotation.set(.13,-.15,-.16);tool.model.scale.setScalar(1);
        }
    }

    disposeTool(tool) {
        this.market.disposePlantModel(tool.model);
    }

    equipPesticide(species) {
        const m=this.market,uses=m.treatmentUses[species];
        if(!uses||!m.storage.handsFree()||!m.storage.canUse())return false;
        this.carryTool(this.makeTool('pesticide',{species,uses}));
        delete m.treatmentUses[species];
        this.notice('Pest care','E to use '+this.toolName(this.heldTool)+' on a matching plant. Z stows the bottle. G clips it back onto your belt.');
        return true;
    }

    grab() {
        const tool=this.heldTool;
        if(!tool)return false;
        if(tool.kind==='pesticide'){
            this.market.treatmentUses[tool.species]=(this.market.treatmentUses[tool.species]||0)+tool.uses;
            this.disposeTool(tool);this.heldTool=null;this.notice('Pest care','Bottle clipped back onto your belt. Equip it again from Z.');
        } else if(tool.kind==='watering'){
            this.notice(this.toolName(tool),'E to use · Y to switch modes · Z to stow');
        } else this.notice('Digging shovel','Z to stow it. Take it to the ocean floor and press E at the buried chest.');
        return true;
    }

    notice(title,message,duration=5200) {
        this.message.textContent=title+' · '+message;this.message.hidden=false;
        this.noticeUntil=performance.now()+duration;
    }

    day(now=performance.now()) {return this.atmosphere.stateAt((now-this.atmosphere.startedAt)/1000).dayIndex+1;}

    plantInHand() {
        const held=this.market.held;
        if(!held?.paid)return null;
        const plant=held.item.plant||held.item.model.userData.pottedPlant;
        return plant&&!plant.userData.dead?plant:null;
    }

    offer(visitor) {
        if(visitor.request==='special')return 'I want a very special pitcher plant…';
        const species=visitor.request,label=species==='gaya'?'Nepenthes t. Gaya':species==='hamata'?'Nepenthes hamata':this.market.catalog[species].name;
        return 'I want a '+label+' for '+this.market.money(visitor.price)+'!';
    }

    talk(visitor) {
        const player=this.market.localPosition(),speaker=visitor.root.position;
        visitor.pause=Math.max(visitor.pause,performance.now()+2400);
        visitor.root.rotation.y=Math.atan2(player.x-speaker.x,player.z-speaker.z);
        const plant=this.plantInHand();
        if(visitor.fulfilledDay===this.day()) {
            this.notice(visitor.name,visitor.request==='special'?'My biting Hamata is thriving. Thank you.':'Thanks for today’s delivery.');return;
        }
        if(visitor.request!=='special'&&plant?.userData.bitingHamata){
            this.notice(visitor.name,'Ren has been asking for a pitcher plant like that.');return;
        }
        if(visitor.request==='special'?plant?.userData.bitingHamata:plant?.userData.growthSpecies===visitor.request){
            const m=this.market,model=m.held.item.model;
            const payout=visitor.request==='special'?m.plantValue(plant):visitor.price;
            m.held=null;m.removeOwnedPlant(model);m.soldCount++;
            if(visitor.request==='special')this.treasure.redeemed=true;
            visitor.fulfilledDay=this.day();
            m.credit(payout,'Delivery to '+visitor.name);
            this.progressMission('orders',1);
            this.notice(visitor.name,'Sold for '+m.money(payout)+'. Thank you!');
        } else this.notice(visitor.name,this.offer(visitor));
    }

    visitBoard() {
        const day=this.day();
        if(this.missions?.day!==day)this.missions={day,feeds:{},feeding:false,orders:0,auction:false};
        const task=this.missions;
        const progress=Math.min(3,Math.max(0,...Object.values(task.feeds)));
        this.notice('Daily jobs',
            'Feed the same plant 3 bugs · '+(task.feeding?'paid':progress+'/3 for 150 coins')+
            '  |  Fill 2 visitor orders · '+(task.orders>=2?'paid':task.orders+'/2 for 75 coins')+
            '  |  Finish an auction · '+(task.auction?'paid':'0/1 for 60 coins')+'. New jobs next in-game day.',9500);
    }

    progressMission(kind,value,now=performance.now()) {
        const task=this.missions,m=this.market;
        if(!task||task.day!==this.day(now))return;
        const award=(coins,label)=>{
            m.credit(coins*100,'Daily job complete');this.notice('Daily job complete',label+' · '+coins+' coins earned.');
        };
        if(kind==='feed'&&!task.feeding) {
            const id=window.activeNurseryGame.persistence.id(value),count=(task.feeds[id]||0)+1;
            task.feeds[id]=count;
            if(count===3){task.feeding=true;award(150,'Three bugs fed to one plant');}
        } else if(kind==='orders'&&task.orders<2) {
            if(++task.orders===2)award(75,'Two visitor orders filled');
        } else if(kind==='auction'&&!task.auction) {
            task.auction=true;award(60,'Auction completed');
        }
    }

    auctionAction(now=performance.now()) {
        const m=this.market;
        if(this.auction) {
            const a=this.auction,count=a.bids.length;
            this.notice('Auction in progress',count+'/5 bids · '+(count?m.money(a.bids[count-1].amount)+' leading':'waiting for the first visitor')+'.');
            return;
        }
        const plant=this.plantInHand();
        if(!plant){this.notice('Nursery auctions','Hold a living plant you own and press E to list it. Five visitors bid before the sale.');return;}
        const base=m.plantValue(plant);
        if(!base){this.notice('Nursery auctions','This plant needs a positive resale value before listing.');return;}
        const held=m.held;m.held=null;plant.userData.inStorage=true;this.garden.vines?.detach(plant);
        const model=held.item.model;this.auctionDisplay.add(model);
        model.position.set(-.37,0,0);model.rotation.set(0,0,0);model.scale.setScalar(.58);
        const roll=Math.random(),multiplier=roll<.48?1.25:roll<.87?1.5:roll<.97?1.75:2;
        const shuffled=this.residents.visitors.slice(0,7).map((_,i)=>i);
        for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
        const duration=45000+Math.random()*24500;
        const appointments=shuffled.slice(0,5).map((visitor,i)=>({
            visitor,at:now+duration*(i+1)/5,done:false
        }));
        this.auction={held,base,multiplier,appointments,bids:[],startedAt:now};
        this.auctionResult=null;
        this.notice('Auction listed',m.catalog[held.item.species].name+' · usual resale '+m.money(base)+' · five bids close the sale.');
    }

    bid(appointment,person) {
        const a=this.auction,m=this.market;
        if(!a||appointment.done)return;
        appointment.done=true;
        const count=a.bids.length+1;
        const plant=a.held.item.plant||a.held.item.model.userData.pottedPlant;
        const limit=plant.userData.bitingHamata?(this.biting.growth(plant)===1?1000000:200000):2*a.base;
        const amount=Math.min(limit,Math.round(a.base*(1+(a.multiplier-1)*count/5)));
        a.bids.push({visitor:person.name,amount});
        person.biddingUntil=performance.now()+1500;
        if(count<5){
            if(this.camera.position.distanceTo(this.auctionPoint)<12)
                this.notice(person.name,'I bid '+m.money(amount)+'.',2500);
            return;
        }
        const winner=a.bids.reduce((best,bid)=>bid.amount>=best.amount?bid:best);
        this.auctionResult={winner:winner.visitor,amount:winner.amount,species:a.held.item.species};
        m.removeOwnedPlant(a.held.item.model);m.credit(winner.amount,'Nursery auction');m.soldCount++;
        this.auction=null;this.progressMission('auction',1);
        this.notice('Auction sold',winner.visitor+' won '+m.catalog[this.auctionResult.species].name+' for '+m.money(winner.amount)+'.',7000);
    }

    target(layer) {
        const candidates=[],forward=this.camera.getWorldDirection(new THREE.Vector3());
        const add=(point,kind,label,range=3.1,data=null)=>{
            const delta=point.clone().sub(this.camera.position),distance=delta.length();
            if(distance>range)return;
            const aim=delta.normalize().dot(forward);
            if(aim>=.59||distance<.85)candidates.push({kind,label,data,score:(1-aim)*3+distance*.14});
        };
        if(this.neighborhood?.driving.driving||this.neighborhood?.pets.mounted)return null;
        for(const bin of this.bins[layer])add(bin,'trash','E · Trash held item',2.8);
        this.neighborhood?.targets(add,layer);
        if(layer==='surface')add(new THREE.Vector3(50,1.55,0),'gate','E · '+(this.surface.gateOpen?'Close':'Open')+' garden gate',4.3);
        if(layer==='ocean')add(this.treasure.target,'chest',this.treasure.prompt(),4.2);
        if(layer==='lower') {
            add(this.shovelPoint,'shovel',this.shovelLabel(),3);
            add(this.wateringPoint,'watering','E · Buy watering tool · '+this.market.money(this.market.price(5000)),3);
            add(this.board,'board','E · Daily jobs');
            const bid=this.auction?.bids.at(-1);
            const label=this.auction?'E · Auction '+this.auction.bids.length+'/5'+(bid?' · '+bid.visitor+' bids '+this.market.money(bid.amount):''):
                this.auctionResult?'E · Auction · Last sale '+this.market.money(this.auctionResult.amount):'E · Auction held plant';
            add(this.auctionPoint,'auction',label,3.7);
            for(const visitor of this.residents.visitors){
                const point=visitor.root.position.clone().add(this.market.root.position).add(new THREE.Vector3(0,1.45,0));
                add(point,'visitor','E · Talk to '+visitor.name,2.75,visitor);
            }
        }
        return candidates.sort((a,b)=>a.score-b.score)[0];
    }

    shovelLabel() {
        if(this.heldTool?.kind==='shovel')return 'E · Return shovel to rack';
        if(this.shovelOnRack)return 'E · Pick up your shovel';
        if(this.shovelRack.model.visible)return 'E · Buy digging shovel · '+this.market.money(this.market.price(10000));
        return 'Digging shovel · Already collected';
    }

    shovelAction() {
        const m=this.market;
        if(this.heldTool?.kind==='shovel'){
            this.disposeTool(this.heldTool);this.heldTool=null;
            this.shovelOnRack=true;this.shovelRack.model.visible=true;
            this.notice('Tool rack','Shovel parked here. Pick it up again for free.');return;
        }
        if(!m.storage.handsFree()){this.notice('Tool rack','Free your hands before picking up the shovel.');return;}
        const stored=m.storage.items.concat(this.neighborhood.drops.items).some(entry=>entry.kind==='tool'&&entry.data.kind==='shovel');
        if(stored){this.notice('Tool rack','Your shovel is in your backpack.');return;}
        if(!this.shovelOnRack&&!m.spend(10000)){this.notice('Tool rack','The digging shovel costs 100 coins.');return;}
        this.shovelOnRack=false;this.shovelRack.model.visible=false;
        this.carryTool(this.makeTool('shovel'));
        this.notice('Digging shovel','Swim down to the buried ocean chest. Press E repeatedly with the shovel in hand.');
    }

    interact(layer) {
        const target=this.target(layer),m=this.market;
        if(target?.kind!=='trash'&&this.watering.use(layer))return true;
        if(layer==='surface'&&this.neighborhood?.streets.silentInteract())return true;
        if(!target)return false;
        switch(target.kind) {
            case 'gate':
                if(this.surface.gateOpen&&Math.abs(this.camera.position.x-50)<.75)
                    this.notice('Garden gate','Step off the threshold before closing the gate.');
                else this.surface.gateOpen=!this.surface.gateOpen;
                break;
            case 'shovel': this.shovelAction();break;
            case 'watering': this.watering.buy();break;
            case 'auction': this.auctionAction();break;
            case 'visitor': this.talk(target.data);break;
            case 'board': this.visitBoard();break;
            case 'chest': this.treasure.interact();break;
            case 'trash': {
                const entry=m.storage.current();
                if(!entry){this.notice('Trash','Bring an item in hand and press E to throw it away.');break;}
                const name=m.storage.name(entry);
                if(m.storage.discardHeld()){
                    if(entry.data?.kind==='shovel')this.shovelRack.model.visible=true;
                    this.notice('Trash',name+' thrown away.');
                }
                break;
            }
            default:this.neighborhood?.interact(target);break;
        }
        return true;
    }

    update(layer,dt,now,locked=false) {
        this.neighborhood?.update(layer,dt,now,locked);
        this.surface.update(dt,layer==='surface'?this.camera:null);
        if(layer==='surface'){
            const {x,z}=this.camera.position;
            const outside=Math.abs(x)>50||Math.abs(z)>50;
            if(outside||this.wasInCity){
                const location=document.getElementById('current-location');
                const district=outside?(Math.abs(x)>=Math.abs(z)?(x>0?'Market Street':'Riverside Avenue'):
                    (z>0?'Lantern Square':'North Quarter')):'Greenhouse district';
                const park=this.surface.adventure;
                const name=this.surface.airport.location(this.camera.position)||(park.inside(this.camera.position)||this.camera.position.distanceTo(park.arrival)<8?
                    'Lantern Pier':this.surface.buildings.location(this.camera.position)||district);
                if(location.textContent!==name)location.textContent=name;
            }
            this.wasInCity=outside;
        } else {
            this.wasInCity=false;
            if(layer==='lower'){
                const label=this.market.backup.inside(this.camera.position)?'Backup greenhouse':'Lower Plant Market';
                const location=document.getElementById('current-location');
                if(location.textContent!==label)location.textContent=label;
            }
        }
        this.residents.update(dt,now,this.auction,(appointment,person)=>this.bid(appointment,person),this.neighborhood?.driving.parkedLowerBox);
        this.treasure.update(dt);
        this.biting.update(now);
        this.watering.update(layer,now);
        const target=layer&&this.target(layer);
        const tool=locked&&layer&&this.watering.tool&&!this.neighborhood.driving.driving&&!this.neighborhood.pets.mounted&&target?.kind!=='trash'?this.watering.tool:null;
        const label=tool?(tool.mode==='gun'?'E · Spray · Y · Watering can':'E · Water · Y · Water gun'):target?.label;
        this.prompt.hidden=!label;this.message.hidden=now>=this.noticeUntil;
        const progress=!tool&&target?.kind==='chest'&&this.treasure.state==='buried';
        this.digProgress.hidden=!progress;
        if(progress)this.digProgress.value=this.treasure.digs/this.treasure.required;
        if(label&&this.promptLabel.textContent!==label)this.promptLabel.textContent=label;
    }

    shiftTime(elapsed) {
        if(this.auction){
            this.auction.startedAt+=elapsed;
            for(const appointment of this.auction.appointments)appointment.at+=elapsed;
        }
        for(const visitor of this.residents.visitors)visitor.pause+=elapsed;
        this.neighborhood?.trunk.shiftTime(elapsed);
    }

    snapshot(save,now) {
        const tool=this.heldTool,auction=this.auction;
        return {gate:this.surface.gateOpen,gateAngle:this.surface.gateAngle,chest:this.treasure.snapshot(),
            neighborhood:this.neighborhood?.snapshot(save),
            shovelOnRack:this.shovelOnRack,tool:tool?{kind:tool.kind,species:tool.species,uses:tool.uses,mode:tool.mode}:null,
            missions:this.missions,auctionResult:this.auctionResult,
            visitors:this.residents.visitors.map(person=>({day:person.fulfilledDay,position:person.root.position.toArray(),
                rotation:person.root.rotation.y,next:person.next,pause:person.pause-now})),
            auction:auction?{...auction,held:save.held(auction.held),startedAt:auction.startedAt-now,
                appointments:auction.appointments.map(a=>({...a,at:a.at-now}))}:null};
    }

    restore(data,save,now) {
        if(!data)return;
        this.surface.gateOpen=Boolean(data.gate);
        this.surface.gateAngle=data.gateAngle??(data.gate?Math.PI/2:0);this.surface.update(0);
        this.treasure.restore(data.chest);this.neighborhood?.restore(data.neighborhood,save,now);
        this.missions=data.missions;this.auctionResult=data.auctionResult;
        this.shovelOnRack=data.shovelOnRack;
        if(data.tool)this.carryTool(this.makeTool(data.tool.kind,data.tool));
        this.shovelRack.model.visible=!this.hasShovel()||Boolean(this.shovelOnRack);
        for(const [i,person] of this.residents.visitors.entries()){
            const v=data.visitors?.[i];if(!v)continue;
            person.fulfilledDay=v.day;person.root.position.fromArray(v.position);
            person.root.rotation.y=v.rotation;person.next=v.next;person.pause=now+v.pause;
        }
        if(data.auction){
            const a=data.auction,held=save.restoreHeld(a.held);
            this.auction={...a,held,startedAt:now+a.startedAt,appointments:a.appointments.map(v=>({...v,at:now+v.at}))};
            this.auctionDisplay.add(held.item.model);
        }
    }

    hasShovel() {
        return this.heldTool?.kind==='shovel'||this.market.storage.items.concat(this.neighborhood?.drops.items||[])
            .some(entry=>entry.kind==='tool'&&entry.data.kind==='shovel');
    }
}
