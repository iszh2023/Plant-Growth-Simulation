// Walkable departments, real plant variants and species-specific pest care.
class NurseryShop {
    constructor(market) {
        this.m=market;this.g=market.botanicals;this.sections=[];this.pending=[];this.initialized=false;this.nextVisualAt=0;
        this.recurrenceRandom=()=>Math.random();this.lastPestUpdate=performance.now();
        market.treatmentUses={};market.pestsTreated=0;market.treatmentPurchases=0;market.mysteryPurchases=0;
        this.definitions=[
            ['flytraps','VENUS FLYTRAPS',['dionaea','dionaea','dionaea','dionaea'],{}],
            ['variegated','VARIEGATED · SEED GROWN',['gaya','pinguicula','cephalotus','dionaea'],{seedGrown:true,variegated:true}],
            ['hamata','NEPENTHES HAMATA',['hamata','hamata','hamata','hamata'],{}],
            ['cephalotus','CEPHALOTUS',['cephalotus','cephalotus','cephalotus','cephalotus'],{}],
            ['flowering','FLOWERING · +15 COINS',['dionaea','pinguicula','purpurea','darlingtonia'],{flowering:true}],
            ['babies','BABY PLANTS',['dionaea','gaya','pinguicula','cephalotus'],{baby:true}],
            ['vines','VINES & LARGE MATURE PLANTS',['nepenthes','miranda','gaya','hamata'],{large:true}],
            ['pests','PEST RESCUE · HALF PRICE',['hamata','gaya','dionaea','pinguicula'],{infested:true}],
            ['seed','SEED GROWN · +5 COINS',['gaya','hamata','monstera','miranda'],{seedGrown:true}],
            ['tropical','TROPICAL FOLIAGE · NON-CARNIVOROUS',['fern','monstera','palm','bromeliad'],{}],
            ['bog','COOL BOG & COBRA LILIES',['purpurea','purpurea','darlingtonia','sarracenia'],{}],
            ['sticky','BUTTERWORTS & SUNDEWS',['pinguicula','pinguicula','drosera','drosera'],{}]
        ];
    }
    build() {
        const m=this.m,h=m.shop;
        this.roomGlass=new THREE.MeshStandardMaterial({color:0x95c6bd,transparent:true,opacity:.17,roughness:.12,metalness:.12,side:THREE.DoubleSide,depthWrite:false});
        for(const [i,[id,title,species,profile]] of this.definitions.entries()) {
            const x=h.x+(i%3-1)*15,z=h.front-17-Math.floor(i/3)*12;
            const section={id,title,x,z,species,profile,slots:[],levels:[.78,2.13,3.48]};this.sections.push(section);
            this.buildRoom(section);
            const shelfZ=z-2.7;
            for(const y of section.levels)m.box(x,y-.10,shelfZ,10,.16,1.7,this.g.materials.wood);
            for(const side of [-1,1])for(const end of [-1,1])m.box(x+side*4.8,1.85,shelfZ+end*.70,.10,3.7,.10,this.g.materials.frame,false);
            if(id==='vines') {
                for(let j=1;j<=5;j++)m.box(x,j,shelfZ-.78,10,.055,.07,this.g.materials.frame,false);
                for(let j=-4;j<=4;j++)m.box(x+j,2.5,shelfZ-.78,.045,5,.045,this.g.materials.frame,false);
                m.colliders.push(new THREE.Box3(new THREE.Vector3(x-5,0,shelfZ-.84),new THREE.Vector3(x+5,5,shelfZ-.74)));
            }
            m.sign(title,x,4.72,z+4.59,10,'#e8e3b6');
            for(let j=0;j<12;j++) {
                const tier=Math.floor(j/4),displayScale=profile.large?[.40,.34,.29][tier]:[.62,.53,.46][tier];
                section.slots.push({id:id+'-'+j,section:id,species:species[j%4],profile:{...profile},tier,displayScale,
                    home:new THREE.Vector3(x-3.6+(j%4)*2.4,section.levels[tier],shelfZ+.38),item:null,restockAt:0});
            }
        }
        // Preserve the original twelve stock identities/order for existing v1 saves.
        const legacy=['dionaea','nepenthes','sarracenia','pinguicula','purpurea','cephalotus','gaya','miranda','hamata','drosera','purpurea','darlingtonia'];
        const sectionFor={dionaea:'flytraps',nepenthes:'vines',sarracenia:'bog',pinguicula:'sticky',purpurea:'bog',cephalotus:'cephalotus',gaya:'seed',miranda:'vines',hamata:'hamata',drosera:'sticky',darlingtonia:'bog'};
        const used=new Set();
        for(const species of legacy) {
            const section=this.sections.find(s=>s.id===sectionFor[species]);
            const slot=section.slots.find(s=>s.species===species&&!used.has(s));used.add(slot);m.stock.push(slot);m.restock(slot);
        }
        for(const section of this.sections)for(const slot of section.slots)if(!used.has(slot))this.pending.push(slot);
        m.cashDesk=new THREE.Vector3(h.x+.8,1,h.front-4);
        m.box(m.cashDesk.x,.62,m.cashDesk.z,4.8,1.24,1.25,this.g.materials.wood);
        m.cashier=m.npc('Iris · Cashier',m.cashDesk.x,m.cashDesk.z-1.5,0x61774c);
        m.sign('CHECKOUT · E TO PAY',m.cashDesk.x,3.5,m.cashDesk.z,3.5);
        m.treatmentDesk=new THREE.Vector3(h.x+11,1,h.front-5);
        m.box(m.treatmentDesk.x,.63,m.treatmentDesk.z,7,1.26,1.7,this.g.materials.wood);
        const bottleMaterial=new THREE.MeshStandardMaterial({color:0xc9dfd2,roughness:.35});
        for(let i=0;i<15;i++) {
            const x=m.treatmentDesk.x-2.8+(i%8)*.78,z=m.treatmentDesk.z+Math.floor(i/8)*.50-.25;
            m.mesh(new THREE.CylinderGeometry(.10,.12,.37,12),bottleMaterial,m.root,x,1.46,z);
            m.mesh(new THREE.BoxGeometry(.15,.09,.12),this.g.materials.frame,m.root,x,1.70,z);
        }
        m.sign('SPECIES PEST CARE · E · 2 USES: 15 / 4 USES: 20 COINS',m.treatmentDesk.x,2.8,m.treatmentDesk.z,8);
        m.sign('12 GLASS ROOMS · 3 SHELVES / 12 PLANTS EACH',h.x,4.6,h.front-.2,12);
        this.buildMystery();
    }
    buildRoom(section) {
        const m=this.m,{x,z}=section,trim=this.g.materials.frame;
        section.room={width:12,depth:9,height:5,doorWidth:4,front:z+4.5,panels:[],doorLeaves:[]};
        const panel=(px,pz,width,depth)=>section.room.panels.push(m.box(px,2.5,pz,width,4.9,depth,this.roomGlass));
        panel(x,z-4.5,12,.10);
        for(const side of [-1,1]) {
            panel(x+side*6,z,.10,9);
            panel(x+side*4,z+4.5,4,.10);
            for(const end of [-1,1])m.box(x+side*6,2.5,z+end*4.5,.10,5,.10,trim,false);
            m.box(x+side*2,2.1,z+4.5,.12,4.2,.14,trim);
        }
        // A true open portal: side jambs and lintel, never a door leaf or a
        // continuous invisible wall across the four-metre opening.
        m.box(x,4.6,z+4.5,4.12,.8,.14,trim);
        for(const end of [-1,1])m.box(x,5,z+end*4.5,12,.10,.12,trim,false);
        for(const side of [-1,1])m.box(x+side*6,5,z,.12,.10,9,trim,false);
    }
    buildMystery() {
        const m=this.m,h=m.shop;
        // In the entrance's forward field of view, before the first glass rooms;
        // leave the checkout and the main walking lane clear.
        this.dealDesk=new THREE.Vector3(h.x-6,1,h.front-8.5);
        m.box(this.dealDesk.x,.5,this.dealDesk.z,3.2,1,2.3,this.g.materials.wood);
        const gift=new THREE.Group();gift.name='Deal of the week · glowing turquoise mystery gift';
        gift.position.set(this.dealDesk.x,2,this.dealDesk.z);m.root.add(gift);this.gift=gift;
        const turquoise=new THREE.MeshStandardMaterial({color:0x24e2dc,emissive:0x087970,emissiveIntensity:.8,roughness:.25,metalness:.18});
        const magenta=new THREE.MeshStandardMaterial({color:0xf520c4,emissive:0xa40877,emissiveIntensity:.7,roughness:.25});
        m.mesh(new THREE.BoxGeometry(1.25,1.15,1.25),turquoise,gift,0,0,0);
        m.mesh(new THREE.BoxGeometry(1.34,.16,1.34),turquoise,gift,0,.59,0);
        m.mesh(new THREE.BoxGeometry(.19,1.33,1.36),magenta,gift,0,.04,0);
        m.mesh(new THREE.BoxGeometry(1.36,1.33,.19),magenta,gift,0,.04,0);
        for(const side of [-1,1]) {
            const bow=m.mesh(new THREE.TorusGeometry(.25,.055,8,24),magenta,gift,side*.21,.87,0);
            bow.rotation.y=side*.3;bow.rotation.z=side*.55;bow.scale.set(1.15,.65,1);
        }
        this.g.batchMeshes(gift);
        const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
        const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(32,32,2,32,32,32);
        gradient.addColorStop(0,'rgba(63,255,238,.55)');gradient.addColorStop(.4,'rgba(30,224,218,.18)');gradient.addColorStop(1,'rgba(30,224,218,0)');
        ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
        const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
        halo.scale.set(3.8,3.8,1);gift.add(halo);this.giftHalo=halo;
        m.sign('DEAL OF THE WEEK! · MYSTERY PLANT · 15 COINS',this.dealDesk.x,3.8,this.dealDesk.z,9,'#ffb7ec','#153e42');
        m.sign('E TO UNWRAP · YOURS TO KEEP',this.dealDesk.x,1.15,this.dealDesk.z+1.2,3.2,'#8dfff2');
    }
    purchaseMystery() {
        const m=this.m;
        if(m.held||m.seedSystem?.heldSeeds||m.bugs?.heldBug||m.propagation?.heldTray||m.city?.heldTool){m.notify('Mystery plant','Free your hands first. No coins spent.');return false;}
        const price=m.price(1500);
        if(m.balanceCents<price){m.notify('Deal of the week','You need 15 coins to unwrap a mystery plant. No coins spent.');return false;}
        const species=m.nurserySpecies[Math.floor(Math.random()*m.nurserySpecies.length)],model=m.makePlant(species),plant=model.userData.pottedPlant;
        this.g.provenance.assign(plant,'clone');plant.userData.owned=true;plant.userData.mysteryGift=true;
        m.camera.add(model);model.position.set(.5,-.55,-1.15);model.rotation.set(0,-.3,0);model.scale.setScalar(.48);
        m.held={item:{species,plant,model,state:'sold'},paid:true,grown:true};m.spend(price);m.mysteryPurchases++;
        m.notify('Mystery unwrapped!',m.catalog[species].name+'! Paid '+m.money(price)+'. Press G to place it or Z to store it.');
        window.activeNurseryGame?.persistence?.save();return true;
    }
    populate() {
        if(this.initialized)return [];this.initialized=true;
        const added=[];
        for(const slot of this.pending) {
            this.m.stock.push(slot);this.m.restock(slot);
            const plant=slot.item.model.userData.pottedPlant;plant.userData.saveId='retail-'+slot.id;added.push(plant);
        }
        for(const slot of this.m.stock) {
            this.configure(slot.item.model.userData.pottedPlant,slot,true);
            const price=this.m.buyPrice(slot.item);
            this.m.sign(this.m.catalog[slot.species].name+' · '+this.m.money(price)+(slot.profile.seedGrown?' · SEED GROWN':' · CLONED'),
                slot.home.x,slot.home.y-.13,slot.home.z+.50,2.2,'#ecf0de');
        }
        return added;
    }
    growPreview(plant,age) {
        const g=this.g,s=plant.growthState,now=performance.now();
        s.startedAt=now-age*1000;s.lastGrowthAt=now;
        const previous=g.growingPlants,living=g.livingPlants;g.growingPlants=[s];g.livingPlants=[plant];g.updatePlantGrowth(now);g.growingPlants=previous;g.livingPlants=living;
    }
    configure(plant,slot,initial=false) {
        const p=slot.profile||{},u=plant.userData,now=performance.now();
        initial=initial&&!u.retailConfigured;
        u.shopStock=true;u.onRetailShelf=slot.item?.state==='shelf';u.retailSection=slot.section;
        if(initial||u.shopSeedGrown===undefined) {
            u.shopSeedGrown=Boolean(p.seedGrown);u.shopBaby=Boolean(p.baby);u.shopLarge=Boolean(p.large);
            this.g.provenance.assign(plant,p.variegated?'harvested':p.seedGrown?'retail-seed':'clone',Boolean(p.variegated));
            if(p.seedGrown)u.seedVigor=Math.random()<.5?1.5:1;
            if(p.infested)u.pestInfested=true;
        }
        if(p.large&&(initial||u.onRetailShelf&&plant.growthState.next<16)) {
            const s=plant.growthState;s.limit=16;s.startedAt=now-900000;s.lastGrowthAt=now;
            this.growPreview(plant,900);u.shopLarge=true;
        }
        if(p.flowering&&u.onRetailShelf)this.shelfFlower(plant,now);
        if(!u.owned)this.g.provenance.assign(plant,p.variegated?'harvested':p.seedGrown?'retail-seed':'clone',Boolean(p.variegated));
        u.retailConfigured=true;
        this.pestVisual(plant);
    }
    shelfFlower(plant,now) {
        if(!plant.flower)this.g.varieties.sproutFlower(plant,now-6000);
        Object.assign(plant.flower,{startedAt:now-6000,bloomAt:now-1000,blackAt:now+9000});
        this.g.varieties.updateFlower(plant,now);
    }
    pestVisual(plant) {
        if(!plant.userData.pestInfested){if(plant.pestVisual){plant.pestVisual.parent?.remove(plant.pestVisual);plant.pestVisual.traverse(o=>{if(o.isMesh)o.geometry.dispose();});plant.pestVisual=null;}return;}
        if(plant.pestVisual)return;
        if(!this.pestMaterial)this.pestMaterial=new THREE.MeshStandardMaterial({color:0x453b2b,roughness:.9});
        const group=new THREE.Group();group.name='Visible aphids and pest residue';plant.add(group);plant.pestVisual=group;
        for(let i=0;i<12;i++) {
            const angle=i*2.39996,r=.20+(i%4)*.065,y=.12+(i%3)*.10;
            const body=this.g.mesh(new THREE.SphereGeometry(.027,7,5),this.pestMaterial,group,Math.sin(angle)*r,y,Math.cos(angle)*r);
            body.scale.set(1,.6,1.4);
            for(const side of [-1,1])for(let leg=-1;leg<=1;leg++)this.g.beam(group,body.position.clone().add(new THREE.Vector3(0,0,leg*.015)),body.position.clone().add(new THREE.Vector3(side*.043,-.01,leg*.027)),.004,this.pestMaterial);
        }
        this.g.batchMeshes(group);
    }
    update(now) {
        if(this.gift){this.gift.rotation.y=now*.00048;this.gift.position.y=2+Math.sin(now*.0012)*.18;this.giftHalo.material.opacity=.8+Math.sin(now*.002)*.15;}
        const dt=Math.max(0,(now-this.lastPestUpdate)/1000);this.lastPestUpdate=now;
        for(const plant of this.g.livingPlants) {
            const u=plant.userData;
            if(!u.owned||u.inStorage||u.dead||!this.g.isConnected(plant))continue;
            if(u.pestTreatmentCount>=3){u.pestReturnRemaining=0;continue;}
            if(!(u.pestReturnRemaining>0)||u.pestInfested)continue;
            u.pestReturnRemaining=Math.max(0,u.pestReturnRemaining-dt);
            if(u.pestReturnRemaining===0){u.pestInfested=true;this.pestVisual(plant);this.m.notify('Pests returned',this.m.catalog[u.growthSpecies].name+' needs another matching treatment. E near the plant to apply.');}
        }
        if(now<this.nextVisualAt)return;this.nextVisualAt=now+200;
        for(const slot of this.m.stock)if(slot.item?.state==='shelf') {
            const plant=slot.item.model.userData.pottedPlant;
            if(slot.profile?.flowering)this.shelfFlower(plant,now);
            if(slot.profile?.baby){plant.growthState.startedAt=now-15000;plant.growthState.lastGrowthAt=now;}
        }
        for(const plant of this.g.livingPlants) {
            if(!plant.userData.pestInfested&&!plant.pestVisual)continue;
            this.pestVisual(plant);if(plant.pestVisual)plant.pestVisual.rotation.y=Math.sin(now*.0006)*.12;
        }
    }
    connect({display,controls,menus,stopMovement,canUse}) {
        Object.assign(this,{controls,menus,stopMovement,canUse});menus.shop=this;
        this.modal=document.createElement('div');this.modal.className='pest-care-modal';this.modal.hidden=true;
        this.modal.innerHTML='<section role="dialog" aria-modal="true" aria-labelledby="pest-care-heading" class="pest-care-panel"><button class="exploration-close" aria-label="Close pest care">×</button><h2 id="pest-care-heading">Species-specific pest care</h2><p>E near an infested owned plant to apply its matching treatment. Open Z to equip a bottle from your belt, then press Z again to stow it. Return risk: first treatment 25%, second 10%, third 0%. Returning pests appear after 45 seconds; reapply to heal.</p><div class="pest-care-products"></div><p class="pest-care-feedback" role="status"></p></section>';
        display.append(this.modal);this.feedback=this.modal.querySelector('.pest-care-feedback');
        this.modal.querySelector('button').onclick=()=>this.close(true);
        this.modal.addEventListener('click',event=>{if(event.target===this.modal)this.close(true);});
        document.addEventListener('keydown',event=>{
            if(!this.open)return;
            if(event.code==='Escape'){event.preventDefault();event.stopImmediatePropagation();this.close(false);}
            else if(event.code==='Tab') {
                const buttons=[...this.modal.querySelectorAll('button')],i=buttons.indexOf(document.activeElement);
                event.preventDefault();event.stopImmediatePropagation();buttons[(i+(event.shiftKey?-1:1)+buttons.length)%buttons.length].focus();
            }
        },true);
    }
    get open(){return Boolean(this.modal&&!this.modal.hidden);}
    show() {
        if(!this.modal||!this.canUse())return;
        this.menus.closeTravel(false);this.menus.storage?.close(false);this.menus.toggleHelp(false);this.stopMovement();this.controls.unlock();
        this.modal.hidden=false;this.feedback.textContent='';this.renderProducts();this.modal.querySelector('button').focus();
    }
    renderProducts() {
        const host=this.modal.querySelector('.pest-care-products');host.replaceChildren();
        for(const [species,entry] of Object.entries(this.m.catalog)) {
            const card=document.createElement('article'),name=document.createElement('strong'),uses=document.createElement('p');
            name.textContent=entry.name+' treatment';uses.textContent=(this.m.treatmentUses[species]||0)+' uses on your belt';card.append(name,uses);
            for(const [count,price] of [[2,1500],[4,2000]]) {
                const button=document.createElement('button');button.textContent=count+' uses · '+this.m.money(this.m.price(price));button.dataset.treatment=species;button.dataset.uses=count;
                button.onclick=()=>this.purchaseTreatment(species,count);card.append(button);
            }
            host.append(card);
        }
    }
    purchaseTreatment(species,uses) {
        if(!this.m.catalog[species]||![2,4].includes(uses))return false;
        const price=this.m.price(uses===2?1500:2000);
        if(!this.m.spend(price)){if(this.feedback)this.feedback.textContent='Not enough coins. You need '+this.m.money(price)+'.';return false;}
        this.m.treatmentUses[species]=(this.m.treatmentUses[species]||0)+uses;this.m.treatmentPurchases++;
        if(this.open){this.renderProducts();this.feedback.textContent='Bought '+uses+' uses of '+this.m.catalog[species].name+' treatment.';}
        this.m.notify('Pest care','Bought '+uses+' matching treatment uses. E near an infested owned '+this.m.catalog[species].name+' to cure it.');
        window.activeNurseryGame?.persistence?.save();return true;
    }
    treat(plant) {
        if(!plant?.userData.owned||!plant.userData.pestInfested||plant.userData.inStorage||plant.userData.dead||plant.userData.onRetailShelf)return false;
        const species=plant.userData.growthSpecies,tool=this.m.city?.heldTool;
        if(tool&&tool.kind!=='pesticide')return false;
        const bottle=tool?.species===species?tool:null;
        if((tool&&!bottle)||!(bottle?.uses??this.m.treatmentUses[species])){
            this.m.notify('Pest care','This plant needs '+this.m.catalog[species].name+' pesticide.');return true;
        }
        const remaining=bottle?--bottle.uses:--this.m.treatmentUses[species];
        if(bottle&&!remaining){this.m.city.disposeTool(bottle);this.m.city.heldTool=null;}
        const u=plant.userData;
        this.m.pestsTreated++;u.pestInfested=false;
        u.pestTreatmentCount=(u.pestTreatmentCount||0)+1;
        const risk=u.pestTreatmentCount===1?.25:u.pestTreatmentCount===2?.10:0;
        u.pestReturnRemaining=risk>0&&this.recurrenceRandom()<risk?45:0;
        this.pestVisual(plant);
        this.m.notify('Pest care',this.m.catalog[species].name+' cured. '+remaining+' matching uses remain. '+(risk?(risk*100)+'% chance pests return; reapply if needed.':'Third treatment: protected from pest recurrence.')+' Normal growth and value restored.');return true;
    }
    tryTreat() {
        const m=this.m;
        if(m.bugs?.heldBug||m.seedSystem?.heldSeeds||m.propagation?.heldTray||(m.active&&m.interactionTarget(m.localPosition())))return false;
        const forward=m.camera.getWorldDirection(new THREE.Vector3());let target=null,best=Infinity;
        for(const plant of this.g.livingPlants) {
            if(!plant.userData.pestInfested||!plant.userData.owned||plant.userData.inStorage||!this.g.isConnected(plant))continue;
            const point=plant.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,.3,0)),delta=point.clone().sub(m.camera.position),distance=delta.length();
            const reach=plant.userData.tableSlot||plant.parent?.userData.tableSlot?5.5:3.3;
            if(distance<reach&&distance<best&&delta.normalize().dot(forward)>.5&&m.seedSystem.clearLine(point,point.y<-8)){target=plant;best=distance;}
        }
        return target?this.treat(target):false;
    }
    migrateObstructed(node) {
        const m=this.m,world=node.getWorldPosition(new THREE.Vector3()),local=world.clone().sub(m.root.position);
        if(local.y<-.5||local.y>10)return false;
        const blocked=point=>m.colliders.some(b=>!b.isEmpty()&&point.x>b.min.x-.25&&point.x<b.max.x+.25&&point.z>b.min.z-.25&&point.z<b.max.z+.25&&point.y<=b.max.y&&point.y+1>b.min.y);
        if(!blocked(local))return false;
        const table=m.overflowTables[0],slot=table.slots.find(s=>!s.occupant);
        let point=slot?.point.clone();
        if(!point)for(let n=0;n<72;n++) {
            const candidate=new THREE.Vector3(table.x-11+(n%12)*2,.05,table.z-5-Math.floor(n/12)*2);
            const worldCandidate=candidate.clone().add(m.root.position);
            if(!blocked(candidate)&&m.placedPots.every(p=>p===node||p.getWorldPosition(new THREE.Vector3()).distanceTo(worldCandidate)>.9)){point=worldCandidate;break;}
        }
        if(!point)return false;
        m.scene.add(node);node.position.copy(point);
        if(slot){slot.occupant=node;node.userData.tableSlot=slot;}
        this.migratedPlants=(this.migratedPlants||0)+1;return true;
    }
    close(relock=false){if(!this.open)return;this.modal.hidden=true;this.stopMovement();document.activeElement?.blur();if(relock&&!window.activeNurseryGame?.paused)this.controls.lock();}
}
