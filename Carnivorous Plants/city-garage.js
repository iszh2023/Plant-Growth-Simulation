class CityGarage {
    constructor(neighborhood) {
        this.n=neighborhood;this.city=neighborhood.city;this.market=this.city.market;this.driving=neighborhood.driving;
        this.job=null;
        this.tech=neighborhood.residents.mechanic;this.rig=this.city.residents;
        const hand=this.tech.arms.find(limb=>limb.side===1).elbow;
        this.wrench=new THREE.Group();this.wrench.position.set(.025,-.264,.091);hand.add(this.wrench);
        const m=neighborhood.models,steel=m.materials.alloy;
        m.box(this.wrench,steel,0,-.12,0,.032,.26,.038);
        m.box(this.wrench,steel,0,-.26,0,.104,.04,.037);
        for(const side of [-1,1])m.box(this.wrench,steel,side*.045,-.293,0,.029,.062,.037);
        this.wrench.visible=false;
        this.options={
            shape:['Body style',Object.fromEntries(Object.entries(CITY_CAR_STYLES).map(([id,style])=>[id,style.name]))],
            size:['Size',{compact:'Compact',standard:'Standard',large:'Large'}],
            speed:['Speed',{stock:'Stock',sport:'Sport',track:'Track'}],
            acceleration:['Acceleration',{stock:'Stock',sport:'Quick',track:'Launch tune'}],
            deceleration:['Deceleration',{stock:'Stock',sport:'Strong engine braking',track:'Track brakes'}],
            grip:['Grip',{stock:'Standard tires',road:'Performance tires',rally:'Rally tires'}],
            strength:['Strength',{stock:'Stock body',reinforced:'Reinforced body',armored:'Heavy-duty body'}],
            color:['Paint',null]
        };
        this.modal=document.createElement('div');this.modal.className='home-shop-modal garage-modal';this.modal.hidden=true;
        this.modal.innerHTML='<section class="home-shop-panel garage-panel" role="dialog" aria-modal="true" aria-labelledby="garage-title">'+
            '<button type="button" class="exploration-close" aria-label="Close garage">×</button>'+
            '<h2 id="garage-title">Market Street Auto</h2><p>Most changes cost 10 coins. The heavy-duty body costs 30 coins.</p>'+
            '<div class="garage-content"><div class="garage-preview"></div><div class="garage-options"></div></div>'+
            '<div class="garage-actions"><button type="button" class="garage-apply"></button>'+
            '<button type="button" class="garage-lights" aria-pressed="false">Car lights · Off</button>'+
            '<button type="button" class="garage-warranty"></button></div><p class="garage-coverage">Lifetime warranty covers 50% of every future repair.</p>'+
            '<p class="home-shop-status" role="status"></p></section>';
        neighborhood.display.append(this.modal);this.feedback=this.modal.querySelector('[role=status]');
        this.previewHost=this.modal.querySelector('.garage-preview');
        this.apply=this.modal.querySelector('.garage-apply');this.warranty=this.modal.querySelector('.garage-warranty');
        this.lightsButton=this.modal.querySelector('.garage-lights');
        this.apply.onclick=()=>this.install();this.warranty.onclick=()=>this.purchaseWarranty();
        this.lightsButton.onclick=()=>{this.driving.toggleLights();this.refreshLights();};
        this.modal.querySelector('.exploration-close').onclick=()=>this.close(true);
        this.modal.addEventListener('click',event=>{if(event.target===this.modal)this.close(true);});
        this.fields={};
        const options=this.modal.querySelector('.garage-options');
        for(const [key,[label,values]] of Object.entries(this.options)){
            const row=document.createElement('label'),text=document.createElement('span');
            const field=document.createElement(values?'select':'input');field.name=key;
            text.textContent=label;row.append(text,field);
            if(values)for(const [value,name] of Object.entries(values))field.add(new Option(name,value));
            else field.type='color';
            field.oninput=()=>{this.refresh();this.renderPreview();};
            this.fields[key]=field;options.append(row);
        }
        options.insertAdjacentHTML('beforeend','<div class="garage-plate">'+
            '<label for="garage-license-plate">License Plate</label>'+
            '<input id="garage-license-plate" name="plate" type="text" maxlength="6" autocomplete="off" spellcheck="false" aria-describedby="garage-plate-price">'+
            '<small id="garage-plate-price">6 letters or digits · 5 coins per character changed</small></div>');
        const plate=this.fields.plate=options.querySelector('#garage-license-plate');
        plate.oninput=()=>{
            const number=plate.value.replace(/[^a-z0-9]/gi,'').toUpperCase();
            if(plate.value!==number)plate.value=number;
            this.refresh();
            if(this.previewVehicle){
                this.n.models.setPlate(this.previewVehicle,CITY_LICENSE_PLATE.test(number)?number:this.driving.tuning.plate);
                this.renderer.render(this.preview,this.previewCamera);
            }
        };
        const {min,max,defaultValue}=CITY_CONTROL_SENSITIVITY;
        options.insertAdjacentHTML('beforeend','<div class="garage-sensitivity">'+
            '<label for="garage-control-sensitivity">Control Sensitivity</label><output for="garage-control-sensitivity"></output>'+
            '<input id="garage-control-sensitivity" type="range" min="'+min+'" max="'+max+'" value="'+defaultValue+'"></div>');
        this.sensitivity=options.querySelector('#garage-control-sensitivity');
        this.sensitivityValue=options.querySelector('.garage-sensitivity output');
        this.sensitivity.oninput=()=>{
            this.driving.controlSensitivity=this.sensitivity.valueAsNumber;
            this.refreshSensitivity();
        };
        this.sensitivity.onchange=()=>window.activeNurseryGame?.persistence?.queueSave();
        document.addEventListener('keydown',event=>{
            if(!this.open||event.code!=='Escape')return;
            event.preventDefault();event.stopImmediatePropagation();this.close(false);
        },true);
    }

    get open(){return !this.modal.hidden;}

    tryOpen() {
        if(this.n.playerLayer()!=='surface')return false;
        const g=this.n.buildings.garage,p=this.city.camera.position;
        const inside=Math.abs(p.x-g.x)<g.w/2&&Math.abs(p.z-g.z)<g.d/2&&p.y<4;
        if(this.driving.driving?!this.driving.atMechanic():!inside)return false;
        if(this.job){this.city.notice('Mechanic','Service is underway.');return true;}
        this.show();return true;
    }

    show() {
        const {menus,controls,stopMovement}=this.n;
        this.driving.stop();stopMovement();menus.closeOtherPanels();menus.closeTravel(false);menus.toggleHelp(false);
        controls.unlock();
        for(const [key,field] of Object.entries(this.fields))field.value=this.driving.tuning[key];
        this.refreshSensitivity();
        this.modal.hidden=false;this.feedback.textContent='';this.refresh();this.renderPreview();
        this.modal.querySelector('.exploration-close').focus();
    }

    close(relock=false) {
        if(!this.open)return;
        this.modal.hidden=true;this.n.stopMovement();document.activeElement?.blur();
        if(relock)this.n.controls.lock();
    }

    selected() {
        return {...this.driving.tuning,...Object.fromEntries(Object.entries(this.fields).map(([key,elem])=>[key,elem.value]))};
    }

    edits(tuning) {return Object.keys(this.fields).filter(key=>tuning[key]!==this.driving.tuning[key]);}

    editCost(tuning,edits){
        return edits.reduce((sum,key)=>{
            if(key==='plate')return sum+500*[...tuning.plate].filter((character,i)=>character!==this.driving.tuning.plate[i]).length;
            return sum+(key==='strength'&&tuning.strength==='armored'?3000:1000);
        },0);
    }

    refresh() {
        const tuning=this.selected(),edits=this.edits(tuning),p=this.market;
        const validPlate=CITY_LICENSE_PLATE.test(tuning.plate);
        this.fields.plate.setAttribute('aria-invalid',String(!validPlate));
        this.apply.textContent=validPlate?'Apply changes · '+p.money(p.price(this.editCost(tuning,edits))):'Apply changes';
        this.apply.disabled=!validPlate||edits.length===0;
        this.warranty.disabled=this.driving.tuning.warranty;
        this.warranty.textContent=this.warranty.disabled?'Lifetime warranty active':'Lifetime warranty · '+p.money(p.price(10000));
        this.warranty.title='50% off every future repair';
        this.refreshLights();
    }

    refreshSensitivity() {
        const value=this.driving.controlSensitivity;
        this.sensitivity.value=value;
        this.sensitivityValue.value=value+'%';
        this.sensitivity.setAttribute('aria-valuetext',value+'%');
    }

    refreshLights() {
        const on=this.driving.lightsOn(),pressed=String(on);
        if(this.lightsButton.getAttribute('aria-pressed')!==pressed){
            this.lightsButton.setAttribute('aria-pressed',pressed);
            this.lightsButton.textContent='Car lights · '+(on?'On':'Off');
        }
        if(this.previewVehicle&&this.previewVehicle.lamps.on!==on){
            this.n.models.setLights(this.previewVehicle,on);
            this.renderer.render(this.preview,this.previewCamera);
        }
    }

    install() {
        const tuning=this.selected(),edits=this.edits(tuning);
        if(!edits.length||this.job||!CITY_LICENSE_PLATE.test(tuning.plate))return false;
        const price=this.editCost(tuning,edits);
        if(!this.market.spend(price)){
            this.feedback.textContent='You need '+this.market.money(price)+' for these changes.';return false;
        }
        if(edits.includes('plate'))tuning.plateCustomized=true;
        this.driving.configure(tuning);this.refresh();this.feedback.textContent='Changes installed.';
        window.activeNurseryGame?.persistence?.save();return true;
    }

    purchaseWarranty() {
        if(this.driving.tuning.warranty)return false;
        if(!this.market.spend(10000)){this.feedback.textContent='The lifetime warranty costs 100 coins.';return false;}
        this.driving.tuning.warranty=true;this.refresh();this.feedback.textContent='Your lifetime warranty covers half of every repair.';
        window.activeNurseryGame?.persistence?.save();return true;
    }

    renderPreview() {
        if(this.previewUnavailable)return;
        if(!this.renderer){
            try {
                this.renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});
                this.renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));this.renderer.setSize(360,228,false);
                this.renderer.domElement.setAttribute('aria-label','Vehicle preview');
                this.previewHost.append(this.renderer.domElement);
                this.preview=new THREE.Scene();this.previewCamera=new THREE.PerspectiveCamera(39,360/228,.1,70);
                this.previewCamera.position.set(4.7,2.73,5.9);this.previewCamera.lookAt(0,.8,0);
                this.preview.add(new THREE.HemisphereLight(0xe2f5ff,0x687166,1.25));
                const key=new THREE.DirectionalLight(0xffe4bd,1.25);key.position.set(4,7,5);this.preview.add(key);
            } catch {
                this.previewUnavailable=true;this.previewHost.hidden=true;return;
            }
        }
        if(this.previewVehicle){
            this.n.models.clearPlate(this.previewVehicle);
            this.preview.remove(this.previewVehicle.root);
            // Shared body, wheel and paint assets live in CityVehicleModels.
            this.previewVehicle.root.traverse(child=>{if(child.isMesh&&child.geometry.type==='PlaneGeometry')child.geometry.dispose();});
        }
        const {shape,color,size,plate}=this.selected();
        this.previewVehicle=this.n.models.car(shape,Number('0x'+color.slice(1)));
        this.n.models.setPlate(this.previewVehicle,CITY_LICENSE_PLATE.test(plate)?plate:this.driving.tuning.plate);
        this.previewVehicle.root.scale.setScalar({compact:.86,standard:1,large:1.17}[size]);
        this.n.models.setLights(this.previewVehicle,this.driving.lightsOn());
        this.preview.add(this.previewVehicle.root);this.renderer.render(this.preview,this.previewCamera);
    }

    requestRepair() {
        const d=this.driving,m=this.market;
        if(this.job){this.city.notice('Mechanic','I’m working on your car.');return false;}
        if(!d.atMechanic()||d.driving){this.city.notice('Mechanic','Park in the service bay and step out with E.');return false;}
        if(!d.damage){this.city.notice('Mechanic','Your car is in good condition.');return false;}
        const fee=m.price(d.repairCost());
        if(!m.spend(fee)){this.city.notice('Mechanic','The repair costs '+m.money(fee)+'.');return false;}
        this.job={fee,elapsed:0,repaired:false};
        this.city.notice('Mechanic','I’ll take a look under the hood. Repair fee '+m.money(fee)+'.');
        window.activeNurseryGame?.persistence?.save();return true;
    }

    positionOnRoute(points,t) {
        const lengths=points.slice(1).map((point,i)=>point.distanceTo(points[i]));
        let distance=lengths.reduce((a,b)=>a+b,0)*THREE.MathUtils.clamp(t,0,1);
        for(const [i,length] of lengths.entries()){
            if(distance<=length||i===lengths.length-1)return points[i].clone().lerp(points[i+1],Math.min(1,distance/length));
            distance-=length;
        }
        return points[0].clone();
    }

    repairRoute() {
        const d=this.driving,g=this.n.buildings.garage,park=d.position,heading=d.heading,scale=d.car.root.scale.x;
        const front=new THREE.Vector3(Math.sin(heading),0,Math.cos(heading));
        const side=new THREE.Vector3(Math.cos(heading),0,-Math.sin(heading));
        const stand=park.clone().addScaledVector(front,d.car.long*scale+.52).setY(.164);
        const aisle=park.clone().addScaledVector(side,(g.technician.x>park.x?1:-1)*Math.sign(side.x||1)*(d.car.wide*scale+.78)).setY(.164);
        const counter=g.technician.clone().add(new THREE.Vector3(2.65,0,0));
        return [g.technician,counter,counter.clone().setZ(aisle.z),aisle,aisle.clone().addScaledVector(front,d.car.long*scale+.52),stand];
    }

    update(dt,now) {
        if(this.open)this.refreshLights();
        const job=this.job,d=this.driving;if(!job)return;
        const route=this.repairRoute(),tech=this.tech;
        job.elapsed+=dt;
        const t=job.elapsed,walk=5.1,open=walk+.9,fix=open+3.5,close=fix+.85,end=close+5.1;
        const moving=t<walk||t>close;
        const fraction=t<walk?t/walk:t>close?1-(t-close)/(end-close):1;
        const point=this.positionOnRoute(route,fraction),next=this.positionOnRoute(route,fraction+(t>close?-.005:.005));
        tech.root.position.copy(point);
        const look=moving?next:d.position;
        if(Math.hypot(look.x-point.x,look.z-point.z)>.01)tech.root.rotation.y=Math.atan2(look.x-point.x,look.z-point.z);
        this.rig.animate(tech,moving,dt,now);
        this.wrench.visible=t<close;
        const arm=tech.arms.find(limb=>limb.side===1);
        const using=t>=open&&t<fix;
        arm.arm.rotation.x=using?-.93+Math.sin(t*13)*.14:-.38;
        arm.elbow.rotation.x=using?-.83+Math.sin(t*13+.7)*.27:-.88;
        this.wrench.rotation.z=using?.34*Math.sin(t*13):0;
        tech.body.rotation.x=using?.24:.025;
        const lid=t<open?THREE.MathUtils.clamp((t-walk)/.9,0,1):THREE.MathUtils.clamp((close-t)/.85,0,1);
        if(d.car.frunk)d.car.frunk.rotation.x=-1.13*lid;
        if(t>=close&&!job.repaired){
            job.repaired=true;d.damage=0;d.models.setGlass(d.car,false);
            this.city.notice('Mechanic','Done. Your car is repaired.');
            window.activeNurseryGame?.persistence?.save();
        }
        if(t<end)return;
        tech.body.rotation.x=0;this.wrench.visible=false;this.job=null;
    }

    snapshot(){return this.job?{...this.job}:null;}
    restore(job){this.job=job||null;}
}
