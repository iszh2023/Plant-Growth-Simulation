// Sandbox controls and room administration.
class CityAdmin {
    constructor(neighborhood) {
        this.n=neighborhood;this.city=neighborhood.city;this.market=this.city.market;
        this.enabled=false;this.editing=false;this.drag=null;this.placePlayer=false;this.ray=new THREE.Raycaster();
        this.jumpHeight=1;
        this.canvas=neighborhood.display.querySelector('canvas');
        this.marker=new THREE.Mesh(new THREE.RingGeometry(.55,.74,26),
            new THREE.MeshBasicMaterial({color:0x92edc0,side:THREE.DoubleSide,depthTest:false}));
        this.marker.rotation.x=-Math.PI/2;this.marker.visible=false;this.marker.renderOrder=8;
        this.market.scene.add(this.marker);
        this.modal=document.createElement('div');this.modal.className='home-shop-modal admin-modal';this.modal.hidden=true;
        this.modal.innerHTML='<form class="home-shop-panel admin-panel" role="dialog" aria-modal="true" aria-labelledby="admin-title">'+
            '<button type="button" class="exploration-close" aria-label="Close admin mode">×</button>'+
            '<h2 id="admin-title">Admin mode</h2><label for="admin-code">Type code here</label>'+
            '<input id="admin-code" type="password" inputmode="numeric" autocomplete="off" maxlength="6" required>'+
            '<button type="submit" class="admin-action">Unlock</button><p class="home-shop-status" role="status"></p></form>';
        neighborhood.display.append(this.modal);
        this.modal.querySelector('.exploration-close').onclick=()=>this.close(true);
        this.modal.querySelector('form').onsubmit=event=>{
            event.preventDefault();
            const code=this.modal.querySelector('input').value.trim();
            if(!CityAdminCode.accepts(code)){
                this.modal.querySelector('[role=status]').textContent='Incorrect code.';return;
            }
            this.enabled=true;this.toolbar.hidden=false;this.close(true);
            this.loginCode=code;
            this.reportLogin();
            this.refreshToolbar();
            this.say('Select Drag objects to move cars or people.');
            this.city.notice('Admin mode','Free purchases and editing controls are active.');
        };
        this.toolbar=document.createElement('aside');this.toolbar.className='admin-toolbar';this.toolbar.hidden=true;
        this.toolbar.innerHTML='<strong>Admin mode</strong><button type="button" data-admin="drag" aria-pressed="false">Drag objects</button>'+
            '<button type="button" data-admin="player" aria-pressed="false">Move player</button><button type="button" data-admin="gate">Open gates</button>'+
            '<button type="button" data-admin="control">Control player</button>'+
            '<button type="button" data-admin="remove" hidden>Remove player</button>'+
            '<button type="button" data-admin="restore-health">Restore health</button>'+
            '<button type="button" data-admin="restore-hunger">Restore hunger</button>'+
            '<form class="admin-clock"><label for="admin-time">World time</label>'+
            '<input id="admin-time" type="text" maxlength="5" placeholder="h:mm" required>'+
            '<select aria-label="AM or PM"><option>AM</option><option>PM</option></select><button type="submit">Set time</button></form>'+
            '<label>Wallet <input type="number" min="0" max="999999" aria-label="Wallet in coins"></label>'+
            '<div class="admin-jump"><label for="admin-jump-height">Player jump height</label><output for="admin-jump-height">1×</output>'+
            '<input id="admin-jump-height" type="range" min="0" max="12" step=".1" value="1">'+
            '<button type="button" data-admin="jump-reset">Reset</button></div>'+
            '<button type="button" data-admin="off">Turn off</button><p role="status"></p>';
        neighborhood.display.append(this.toolbar);
        const field=this.toolbar.querySelector('[aria-label="Wallet in coins"]');
        const jump=this.toolbar.querySelector('#admin-jump-height'),height=this.toolbar.querySelector('output');
        const showJump=()=>{
            this.jumpHeight=jump.valueAsNumber;
            height.value=this.jumpHeight+'×';
            jump.setAttribute('aria-valuetext',this.jumpHeight===0?'Jumping disabled':this.jumpHeight+' times normal height');
        };
        jump.oninput=showJump;
        this.toolbar.querySelector('[data-admin=jump-reset]').onclick=()=>{jump.value=1;showJump();};
        showJump();
        field.onchange=()=>{
            const coins=Number(field.value);
            if(Number.isFinite(coins)&&coins>=0)this.applyPlayerStats({wallet:Math.round(Math.min(coins,999999)*100)});
        };
        this.toolbar.querySelector('[data-admin=restore-health]').onclick=()=>{
            this.applyPlayerStats({health:this.playerStats().healthLimit});
            this.say('Health restored.');
        };
        this.toolbar.querySelector('[data-admin=restore-hunger]').onclick=()=>{
            this.applyPlayerStats({hunger:1});
            this.say('Hunger restored.');
        };
        this.toolbar.querySelector('[data-admin=drag]').onclick=()=>this.toggleDrag();
        this.toolbar.querySelector('[data-admin=player]').onclick=()=>{
            if(this.n.driving.driving||this.n.park.riding){this.say('Step out before moving your player.');return;}
            this.setDragMode('player');
        };
        this.toolbar.querySelector('[data-admin=gate]').onclick=()=>{
            this.city.surface.gateOpen=true;
            for(const house of this.city.surface.buildings.houses)house.door.open=true;
            this.say('The garden gate and neighborhood doors are open.');
        };
        for(const action of ['control','remove'])this.toolbar.querySelector('[data-admin='+action+']').onclick=()=>{
            const multiplayer=this.n.menus.multiplayer;
            if(!multiplayer?.room){this.say('Join a multiplayer room first.');return;}
            if(!multiplayer.play.canModerate){this.say('The room host can '+action+' players.');return;}
            this.toolbar.hidden=true;this.setDragMode(null);
            multiplayer.openPanel();
            const select=multiplayer.dialog.querySelector('[aria-label="Player to '+action+'"]');
            (select?.disabled?select.form:select)?.focus();
        };
        this.toolbar.querySelector('.admin-clock').onsubmit=event=>{
            event.preventDefault();
            this.setTime();
        };
        this.toolbar.querySelector('[data-admin=off]').onclick=()=>this.disable();
        neighborhood.display.querySelector('#game-admin-btn').onclick=()=>{
            if(this.enabled){
                this.toolbar.hidden=!this.toolbar.hidden;
                if(!this.toolbar.hidden){this.refreshToolbar();this.n.controls.unlock();}
                else this.setDragMode(null);
            } else this.show();
        };
        for(const [event,handler] of [['pointerdown',e=>this.startDrag(e)],['pointermove',e=>this.moveDrag(e)],
            ['pointerup',e=>this.endDrag(e)],['pointercancel',e=>this.cancelDrag(e.pointerId)],
            ['lostpointercapture',e=>this.cancelDrag(e.pointerId)]])this.canvas.addEventListener(event,handler,true);
        document.addEventListener('keydown',event=>{
            if((this.open||this.editing)&&event.code==='Escape'){
                event.stopImmediatePropagation();event.preventDefault();
                if(this.open)this.close(false);else this.setDragMode(null);
            }
        },true);
    }

    static dateCode(date) {
        return CityAdminCode.dateCode(date);
    }

    reportLogin() {
        const multiplayer=this.n.menus.multiplayer;
        if(this.enabled&&multiplayer?.room&&multiplayer.socket.connected)
            multiplayer.socket.emit('room:admin-login',this.loginCode);
    }

    get open(){return !this.modal.hidden;}
    get jumpVelocity(){
        const height=this.jumpHeight;
        return .6*Math.sqrt(1.5*height)*(1+Math.max(0,height-1)*.021);
    }
    say(text){this.toolbar.querySelector('[role=status]').textContent=text;}

    playerStats() {
        const airport=this.n.airport;
        return {health:airport.health,healthLimit:airport.currentTier()==='first'?150:100,
            hunger:this.n.food.remaining,wallet:this.market.balanceCents};
    }

    applyPlayerStats({health,hunger,wallet}) {
        if(health!==undefined){
            this.n.airport.health=health;
            this.n.airport.adjustHealth(0);
        }
        if(hunger!==undefined){
            this.n.food.remaining=hunger;
            this.n.food.render();
        }
        if(wallet!==undefined){
            this.market.balanceCents=wallet;
            this.market.updateWallet();
        }
        window.activeNurseryGame?.persistence?.save();
    }

    show() {
        this.n.menus.closeOtherPanels();this.n.menus.closeTravel(false);this.n.stopMovement();this.n.controls.unlock();
        this.modal.hidden=false;this.modal.querySelector('[role=status]').textContent='';
        const input=this.modal.querySelector('input');input.value='';input.focus();
    }

    close(relock=false){
        if(!this.open)return;
        this.modal.hidden=true;document.activeElement?.blur();
        if(relock)this.n.controls.lock();
    }

    disable() {
        this.setDragMode(null);this.enabled=false;this.toolbar.hidden=true;
        this.loginCode=null;
    }

    refreshToolbar() {
        this.toolbar.querySelector('[aria-label="Wallet in coins"]').value=this.market.balanceCents/100;
        this.toolbar.querySelector('[data-admin=remove]').hidden=!this.n.menus.multiplayer?.room;
        const now=performance.now(),at=this.city.atmosphere;
        const seconds=this.n.menus.multiplayer?.roomSeconds(now)??(now-at.startedAt)/1000;
        const minutes=WorldClock.minutesAt(seconds),hour=Math.floor(minutes/60);
        this.toolbar.querySelector('#admin-time').value=(hour%12||12)+':'+String(minutes%60).padStart(2,'0');
        this.toolbar.querySelector('.admin-clock select').value=hour<12?'AM':'PM';
    }

    setTime() {
        if(!this.enabled)return;
        const field=this.toolbar.querySelector('#admin-time');
        const typed=/^(0?[1-9]|1[0-2])(?::([0-5]\d))?$/.exec(field.value.trim());
        if(!typed){this.say('Enter a time from 1:00 to 12:59.');field.focus();return;}
        const pm=this.toolbar.querySelector('.admin-clock select').value==='PM';
        const minutes=(Number(typed[1])%12+(pm?12:0))*60+Number(typed[2]||0);
        const multiplayer=this.n.menus.multiplayer;
        if(multiplayer?.room){
            multiplayer.socket.timeout(3000).emit('room:admin-time',minutes,(error,accepted)=>{
                this.say(!error&&accepted?'Room time updated.':'Could not set the room time.');
            });
        }else{
            const at=this.city.atmosphere,now=performance.now();
            at.startedAt=now-WorldClock.atTime((now-at.startedAt)/1000,minutes)*1000;
            this.say('Time updated.');
            window.activeNurseryGame?.persistence?.save();
        }
    }

    toggleDrag() {
        this.setDragMode(this.editing&&!this.placePlayer?null:'objects');
    }

    setDragMode(mode) {
        if(mode&&!this.enabled)return;
        if(this.editing===Boolean(mode)&&this.placePlayer===(mode==='player'))return;
        this.cancelDrag();
        this.editing=Boolean(mode);this.placePlayer=mode==='player';
        this.toolbar.querySelector('[data-admin=drag]').setAttribute('aria-pressed',String(mode==='objects'));
        this.toolbar.querySelector('[data-admin=player]').setAttribute('aria-pressed',String(this.placePlayer));
        this.canvas.classList.toggle('admin-dragging',this.editing);
        this.n.stopMovement();
        if(this.editing)this.n.controls.unlock();
        this.canvas.style.cursor=this.editing?'grab':'crosshair';
        this.say(this.placePlayer?'Drag to move your character. Press Esc to return to play.':this.editing?'Drag a car or person. Press Esc to return to play.':'Click the world to move.');
    }

    entities(layer) {
        const {driving,traffic,residents,delivery}=this.n,records=[];
        if(layer===driving.layer&&!driving.driving&&!this.n.garage.job)records.push({id:'your-car',root:driving.car.root});
        if(layer==='surface'){
            traffic.cars.forEach((person,i)=>records.push({id:'traffic-'+i,root:person.car.root}));
            residents.walkers.forEach(({person},i)=>records.push({id:'walker-'+i,root:person.root}));
            residents.households.forEach(({person},i)=>records.push({id:'neighbor-'+i,root:person.root}));
            residents.shops.forEach(({staff,patron},i)=>records.push({id:'staff-'+i,root:staff.root},{id:'patron-'+i,root:patron.root}));
            this.n.park.guests.forEach(({person},i)=>records.push({id:'park-guest-'+i,root:person.root}));
            this.n.park.rides.forEach(ride=>ride.line.forEach(({person},i)=>records.push({id:'park-line-'+ride.id+'-'+i,root:person.root})));
            for(const [id,{vehicle}] of this.n.streets.neighborCars){
                if(!driving.driving||vehicle!==driving.car)records.push({id:'parked-car-'+id,root:vehicle.root});
            }
            if(!delivery.chase)records.push({id:'delivery-truck',root:delivery.van.root});
        }
        if(layer==='lower')this.city.residents.visitors.forEach((person,i)=>records.push({id:'customer-'+i,root:person.root}));
        return records;
    }

    setRay(event) {
        const bounds=this.canvas.getBoundingClientRect(),camera=this.city.camera;
        camera.updateMatrixWorld(true);
        const point=new THREE.Vector2((event.clientX-bounds.left)/bounds.width*2-1,1-(event.clientY-bounds.top)/bounds.height*2);
        this.ray.setFromCamera(point,camera);
    }

    startDrag(event) {
        if(!this.editing||this.drag||event.button!==0||this.n.menus.blocking||window.activeNurseryGame?.paused)return;
        const layer=this.n.playerLayer();
        if(!layer)return;
        this.setRay(event);
        const camera=this.city.camera;
        let root, distance, origin;
        if(this.placePlayer){
            if(this.n.driving.driving||this.n.park.riding)return;
            origin=camera.position.clone().add(new THREE.Vector3(0,-2,0));
            const plane=new THREE.Plane(new THREE.Vector3(0,1,0),-origin.y);
            const ground=this.ray.ray.intersectPlane(plane,new THREE.Vector3());
            if(ground&&ground.distanceToSquared(camera.position)<=40*40)origin.copy(ground);
            distance=THREE.MathUtils.clamp(origin.distanceTo(camera.position),5,40);
        } else {
            const records=this.entities(layer).filter(({root})=>root.visible);
            const candidates=new Set(records.map(({root})=>root));
            for(const candidate of candidates)candidate.updateWorldMatrix(true,true);
            for(const hit of this.ray.intersectObjects([...candidates],true)){
                for(let node=hit.object;node?.visible&&!root;node=node.parent){
                    if(candidates.has(node))root=node;
                }
                if(root){distance=hit.distance;break;}
            }
            if(!root){this.say('Pick a visible car or person to drag.');return;}
            origin=root.getWorldPosition(new THREE.Vector3());
        }
        // Screen movement maps to the ground even when the cursor is on or above the horizon.
        const right=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0).setY(0).normalize();
        const forward=new THREE.Vector3(right.z,0,-right.x);
        const scale=2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*distance/this.canvas.getBoundingClientRect().height;
        this.drag={
            root,layer,origin,right,forward,scale,point:origin.clone(),pointerId:event.pointerId,
            startX:event.clientX,startY:event.clientY,wasPinned:root?.userData.adminPinned
        };
        if(root&&root!==this.n.driving.car.root)root.userData.adminPinned=true;
        this.canvas.setPointerCapture(event.pointerId);event.preventDefault();event.stopImmediatePropagation();
        this.canvas.style.cursor='grabbing';this.moveDrag(event);
    }

    clampToLayer(point,layer) {
        if(layer==='surface'){
            const edge=this.city.surface.boundary-2;
            point.x=THREE.MathUtils.clamp(point.x,-edge,edge);point.z=THREE.MathUtils.clamp(point.z,-edge,edge);
            return;
        }
        const ocean=layer==='ocean',world=ocean?this.city.ocean:this.market;
        const center=ocean?world.center:world.root.position;
        const dx=point.x-center.x,dz=point.z-center.z,distance=Math.hypot(dx,dz),radius=world.radius-2;
        if(distance>radius){
            point.x=center.x+dx*radius/distance;
            point.z=center.z+dz*radius/distance;
        }
    }

    moveRoot(root,point) {
        root.position.copy(root.parent.worldToLocal(point.clone()));
        if(root===this.n.driving.car.root)this.n.driving.updateParkedBox();
    }

    moveDrag(event) {
        const drag=this.drag;
        if(!drag||drag.pointerId!==event.pointerId)return;
        if(this.n.playerLayer()!==drag.layer||window.activeNurseryGame?.paused||drag.root&&!drag.root.parent){
            this.cancelDrag(event.pointerId);return;
        }
        const {point,root}=drag;
        point.copy(drag.origin)
            .addScaledVector(drag.right,(event.clientX-drag.startX)*drag.scale)
            .addScaledVector(drag.forward,(drag.startY-event.clientY)*drag.scale);
        this.clampToLayer(point,drag.layer);
        if(root)this.moveRoot(root,point);
        const markerParent=drag.layer==='ocean'?this.city.ocean.root:this.market.scene;
        if(this.marker.parent!==markerParent)markerParent.add(this.marker);
        this.marker.visible=true;this.marker.position.copy(markerParent.worldToLocal(point.clone()));this.marker.position.y+=.12;
        event.preventDefault();event.stopImmediatePropagation();
    }

    releasePointer() {
        const {pointerId}=this.drag;
        this.drag=null;this.marker.visible=false;
        this.canvas.style.cursor=this.editing?'grab':'crosshair';
        if(this.canvas.hasPointerCapture(pointerId))this.canvas.releasePointerCapture(pointerId);
    }

    cancelDrag(pointerId) {
        const drag=this.drag;
        if(!drag||(pointerId!==undefined&&pointerId!==drag.pointerId))return;
        if(drag.root){
            if(drag.root.parent)this.moveRoot(drag.root,drag.origin);
            drag.root.userData.adminPinned=drag.wasPinned;
        }
        this.releasePointer();
    }

    endDrag(event) {
        if(this.drag?.pointerId!==event.pointerId)return;
        this.moveDrag(event);
        const drag=this.drag;
        if(!drag)return;
        if(drag.root&&drag.point.distanceToSquared(drag.origin)<.0001)drag.root.userData.adminPinned=drag.wasPinned;
        if(!drag.root)this.city.camera.position.copy(drag.point).add(new THREE.Vector3(0,2,0));
        this.releasePointer();
        if(!drag.root)this.setDragMode('objects');
        this.n.stopMovement();
        event.preventDefault();event.stopImmediatePropagation();
        window.activeNurseryGame?.persistence?.save();
    }

    snapshot() {
        return ['surface','lower'].flatMap(layer=>this.entities(layer).filter(item=>item.root.userData.adminPinned)
            .map(({id,root})=>({id,layer,position:root.position.toArray()})));
    }

    restore(entries=[]) {
        for(const entry of entries){
            const target=this.entities(entry.layer).find(item=>item.id===entry.id);
            if(target){target.root.position.fromArray(entry.position);target.root.userData.adminPinned=true;}
        }
    }
}
