// Lower-map-only treasures. Silver/gold use a flood-filled walkable spawn graph;
// the magical egg deliberately ignores solid objects, but stays in the jungle.
class LowerCollectibles {
    constructor(scene,camera,market,jungle,tiger) {
        this.scene=scene;this.camera=camera;this.market=market;this.jungle=jungle;this.tiger=tiger;
        this.root=new THREE.Group();this.root.name='Lower map treasures';this.root.position.copy(market.root.position);scene.add(this.root);
        this.lastUpdate=performance.now();this.lastPlayer=null;this.lastActive=false;this.toastUntil=0;
        this.toast=document.getElementById('coin-reward');market.rewards=this;
        this.confetti=document.createElement('canvas');this.confetti.id='egg-confetti';this.confetti.hidden=true;
        this.confetti.setAttribute('aria-hidden','true');document.getElementById('simulator-display').append(this.confetti);
        this.confettiUntil=0;this.confettiPieces=[];
        this.staticBoxes=market.colliders.filter(box=>box!==tiger.bodyBox&&!box.isEmpty()).map(box=>box.clone());
        this.step=2.5;this.buildReachableMap();
        this.silverMaterial=new THREE.MeshStandardMaterial({color:0xc8d6de,metalness:.8,roughness:.25,emissive:0x17212a});
        this.goldMaterial=new THREE.MeshStandardMaterial({color:0xe8b83e,metalness:.75,roughness:.25,emissive:0x392303});
        this.items=[];
        for(let i=0;i<5;i++)this.items.push(this.createCoin('silver',i));
        for(let i=0;i<3;i++)this.items.push(this.createCoin('gold',i));
        for(const coin of this.items)this.place(coin);
        this.egg=this.createEgg();this.placeEgg();this.root.visible=false;
    }

    safePoint(x,z) {
        if(Math.hypot(x,z)>this.market.radius-7)return false;
        if(this.market.buildings.some(b=>Math.abs(x-b.x)<b.width/2+1.2&&Math.abs(z-b.z)<b.depth/2+1.2))return false;
        if(this.market.buildings.some(b=>Math.abs(x-b.x)<b.doorWidth/2+1&&z>b.front-1&&z<b.front+b.doorWidth+1))return false;
        if(this.staticBoxes.some(b=>x>b.min.x-.85&&x<b.max.x+.85&&z>b.min.z-.85&&z<b.max.z+.85&&b.max.y>.15&&b.min.y<2.2))return false;
        if(this.jungle.trunks.some(t=>Math.hypot(x-t.x,z-t.z)<t.radius+1.3))return false;
        // Raised entrance flower beds belong to the world mesh, not the physics list.
        for(const [bx,bz] of [[-4.5,-4],[4.5,-4],[-4.5,4],[4.5,4],[-16,-12],[0,-19],[16,-12],[-19,5],[19,5],[-38,5],[38,5]]) {
            if(Math.abs(x-bx)<3.3&&Math.abs(z-bz)<2.3)return false;
        }
        // The decorative plaza lamps have no physics boxes; still keep pickups clear.
        for(let i=-2;i<=2;i++)for(const side of [-1,1])if(Math.hypot(x-i*25,z-side*5)<.9)return false;
        return true;
    }

    buildReachableMap() {
        const radius=this.market.radius,n=Math.ceil(radius*2/this.step)+1;
        this.gridSize=n;this.gridOrigin=-radius;this.walkable=new Uint8Array(n*n);this.visited=new Uint8Array(n*n);
        let start=-1,best=Infinity;
        for(let z=0;z<n;z++)for(let x=0;x<n;x++) {
            const wx=-radius+x*this.step,wz=-radius+z*this.step,index=z*n+x;
            if(!this.safePoint(wx,wz))continue;this.walkable[index]=1;
            const distance=wx*wx+wz*wz;if(distance<best){best=distance;start=index;}
        }
        if(start<0)throw Error('No reachable lower-world treasure spawn');
        const queue=new Int32Array(n*n);let read=0,write=1;queue[0]=start;this.visited[start]=1;this.spawnPoints=[];
        while(read<write) {
            const index=queue[read++],x=index%n,z=Math.floor(index/n);
            this.spawnPoints.push(new THREE.Vector3(-radius+x*this.step,.66,-radius+z*this.step));
            for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]) {
                const nx=x+dx,nz=z+dz;if(nx<0||nz<0||nx>=n||nz>=n)continue;
                const next=nz*n+nx;if(!this.walkable[next]||this.visited[next])continue;
                if(dx&&dz&&(!this.walkable[z*n+nx]||!this.walkable[nz*n+x]))continue;
                this.visited[next]=1;queue[write++]=next;
            }
        }
    }

    isReachable(point) {
        const x=Math.round((point.x-this.gridOrigin)/this.step),z=Math.round((point.z-this.gridOrigin)/this.step);
        return x>=0&&z>=0&&x<this.gridSize&&z<this.gridSize&&!!this.visited[z*this.gridSize+x]&&this.safePoint(point.x,point.z);
    }

    haloTexture() {
        const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');
        const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,245,154,.72)');g.addColorStop(.35,'rgba(255,211,80,.25)');g.addColorStop(1,'rgba(255,211,80,0)');
        x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);
    }

    createCoin(kind,index) {
        const model=new THREE.Group();model.name=kind+'-collectible-coin-'+index;
        const material=kind==='silver'?this.silverMaterial:this.goldMaterial;
        const disk=new THREE.Mesh(new THREE.CylinderGeometry(.27,.27,.065,40),material);disk.rotation.x=Math.PI/2;model.add(disk);
        for(const side of [-1,1]) {
            const rim=new THREE.Mesh(new THREE.TorusGeometry(.245,.016,6,48),material);rim.position.z=side*.039;model.add(rim);
            const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');
            x.fillStyle=kind==='silver'?'#687a87':'#865814';x.font='bold 80px Georgia';x.textAlign='center';x.textBaseline='middle';x.fillText(kind==='silver'?'1':'5',64,69);
            const face=new THREE.Mesh(new THREE.PlaneGeometry(.37,.37),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false}));
            face.position.z=side*.043;if(side<0)face.rotation.y=Math.PI;model.add(face);
        }
        const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:this.haloTexture(),transparent:true,depthWrite:false,opacity:kind==='silver'?.35:.65}));halo.scale.setScalar(.95);model.add(halo);
        this.root.add(model);return {kind,model,available:true,respawnAt:0,phase:index*2.39996};
    }

    place(item) {
        const player=this.camera.position.clone().sub(this.root.position);
        let candidate=null;
        for(let attempt=0;attempt<300;attempt++) {
            const point=this.spawnPoints[Math.floor(Math.random()*this.spawnPoints.length)].clone();
            point.x+=(Math.random()-.5)*.25;point.z+=(Math.random()-.5)*.25;
            if(!this.isReachable(point)||Math.hypot(point.x-player.x,point.z-player.z)<4)continue;
            if(this.items.some(other=>other!==item&&other.available&&Math.hypot(point.x-other.model.position.x,point.z-other.model.position.z)<3))continue;
            candidate=point;break;
        }
        if(!candidate)candidate=this.spawnPoints.find(point=>Math.hypot(point.x-player.x,point.z-player.z)>5&&
            !this.items.some(other=>other!==item&&other.available&&other.model.position.distanceTo(point)<3))?.clone();
        if(!candidate)throw Error('No free reachable treasure position');
        item.model.position.copy(candidate);item.available=true;item.model.visible=true;item.respawnAt=0;
    }

    createEgg() {
        const model=new THREE.Group();model.name='wandering-glowing-jungle-egg';
        const geo=new THREE.SphereGeometry(1,32,24),p=geo.attributes.position;
        for(let i=0;i<p.count;i++){const taper=.90-.12*p.getY(i);p.setX(i,p.getX(i)*taper);p.setZ(i,p.getZ(i)*taper);}geo.computeVertexNormals();
        const shell=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0xb9ffd4,emissive:0x388b69,emissiveIntensity:1.15,roughness:.23,metalness:.22}));
        shell.scale.set(.32,.45,.32);model.add(shell);
        for(let i=0;i<3;i++) {
            const ring=new THREE.Mesh(new THREE.TorusGeometry(.29-i*.025,.013,6,40),this.goldMaterial);ring.rotation.x=Math.PI/2;ring.position.y=(i-1)*.17;model.add(ring);
        }
        const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:this.haloTexture(),color:0x98ffbc,transparent:true,depthWrite:false,opacity:.7}));glow.scale.setScalar(1.65);model.add(glow);
        // Keep the light in the scene with a stable shader-light count. Collecting
        // the egg should not force every botanical material to recompile.
        this.eggLight=new THREE.PointLight(0xbaffba,0,4);this.scene.add(this.eggLight);this.root.add(model);
        return {model,available:true,respawnAt:0,heading:Math.random()*Math.PI*2,turnAt:0,speed:8.25};
    }

    placeEgg(now=performance.now()) {
        const egg=this.egg,angle=Math.random()*Math.PI*2,r=.25+Math.random()*.55;
        egg.model.position.set(this.jungle.center.x+Math.cos(angle)*this.jungle.radii.x*r,1.05,this.jungle.center.y+Math.sin(angle)*this.jungle.radii.y*r);
        egg.available=true;egg.model.visible=true;egg.respawnAt=0;egg.turnAt=now+1800;
    }

    showEarnings(coins,source='') {
        this.lastRewardCoins=coins;this.renderRewardBalance();
        this.toast.title=source;this.toast.hidden=false;this.toastUntil=performance.now()+3500;this.positionToast();
        this.toast.classList.remove('coin-reward-pop');void this.toast.offsetWidth;this.toast.classList.add('coin-reward-pop');
    }

    renderRewardBalance() {
        const coins=this.lastRewardCoins;
        this.toast.replaceChildren(document.createTextNode('+'+Number(coins.toFixed(2))+' coins! You now have: '+Number((this.market.balanceCents/100).toFixed(2))+' coins '));
        const icon=document.createElement('span');icon.className='gold-pixel-coin';icon.setAttribute('aria-label','gold coin');icon.setAttribute('role','img');this.toast.append(icon);
        this.toastBalanceCents=this.market.balanceCents;
    }

    positionToast() {
        const display=document.getElementById('simulator-display'),w=display.clientWidth,h=display.clientHeight;
        const width=this.toast.offsetWidth,height=this.toast.offsetHeight,origin=display.getBoundingClientRect();
        const blockers=[...display.querySelectorAll('[role="status"],.market-hud,.market-prompt,.game-fullscreen-btn')]
            .filter(el=>el!==this.toast&&!el.hidden&&getComputedStyle(el).display!=='none').map(el=>el.getBoundingClientRect());
        let best=null;
        for(const [x,y] of [[16,48],[16,h-height-18],[w-width-16,h-height-18],[w-width-16,48]]) {
            const rect={left:origin.left+x,top:origin.top+y,right:origin.left+x+width,bottom:origin.top+y+height};
            const score=blockers.reduce((sum,b)=>sum+Math.max(0,Math.min(rect.right,b.right)-Math.max(rect.left,b.left))*Math.max(0,Math.min(rect.bottom,b.bottom)-Math.max(rect.top,b.top)),0);
            if(!best||score<best.score)best={x,y,score};
        }
        this.toast.style.left=Math.max(8,best.x)+'px';this.toast.style.top=Math.max(8,best.y)+'px';
    }

    celebrateEgg(now=performance.now()) {
        this.confettiStartedAt=now;this.confettiUntil=now+3000;this.confetti.hidden=false;
        const colors=['#00ffff','#ff27e8','#b4ff20','#fffb00','#ff6e24','#9070ff','#ffffff'];
        this.confettiPieces=Array.from({length:170},(_,i)=>({x:Math.random(),y:-Math.random()*.9,
            speed:.42+Math.random()*.42,sway:Math.random()*6.28,rotation:Math.random()*6.28,
            size:4+Math.random()*5,color:colors[i%colors.length]}));
        this.updateConfetti(now);
    }

    updateConfetti(now) {
        if(now>=this.confettiUntil){this.confetti.hidden=true;return;}
        const parent=this.confetti.parentElement,w=parent.clientWidth,h=parent.clientHeight;
        if(this.confetti.width!==w||this.confetti.height!==h){this.confetti.width=w;this.confetti.height=h;}
        const ctx=this.confetti.getContext('2d'),seconds=(now-this.confettiStartedAt)/1000;
        ctx.clearRect(0,0,w,h);ctx.globalAlpha=Math.min(1,(this.confettiUntil-now)/180);
        for(const p of this.confettiPieces) {
            const y=((p.y+seconds*p.speed)%1.6)*h;
            ctx.save();ctx.translate(p.x*w+Math.sin(seconds*2.8+p.sway)*22,y);ctx.rotate(p.rotation+seconds*(1+p.speed));
            ctx.fillStyle=p.color;ctx.shadowColor=p.color;ctx.shadowBlur=12;
            ctx.fillRect(-p.size/2,-p.size/3,p.size,Math.max(2,p.size*.6*Math.abs(Math.cos(seconds*5+p.sway))));ctx.restore();
        }
        ctx.globalAlpha=1;
    }

    update(active,falling,now=performance.now()) {
        this.updateConfetti(now);
        const dt=Math.min(.1,Math.max(0,(now-this.lastUpdate)/1000));this.lastUpdate=now;this.root.visible=active||falling;
        const player=this.camera.position.clone().sub(this.root.position);
        const previous=this.lastActive&&this.lastPlayer&&Math.abs(this.lastPlayer.y-player.y)<3?this.lastPlayer:player;
        const segment=new THREE.Line3(previous,player);
        const touching=point=>Math.hypot(player.x-point.x,player.z-point.z)<.9||
            segment.closestPointToPoint(new THREE.Vector3(point.x,player.y,point.z),true,new THREE.Vector3()).distanceTo(new THREE.Vector3(point.x,player.y,point.z))<.9;
        for(const item of this.items) {
            if(!item.available) {if(now>=item.respawnAt)this.place(item);else continue;}
            item.model.rotation.y=now*.0016+item.phase;item.model.position.y=.66+Math.sin(now*.002+item.phase)*.10;
            if(active&&!falling&&Math.abs(player.y-item.model.position.y)<2.9&&touching(item.model.position)) {
                this.market.credit(item.kind==='silver'?100:500,item.kind+' coin');
                item.available=false;item.model.visible=false;
                if(item.kind==='silver')this.place(item);else item.respawnAt=now+60000;
            }
        }
        const egg=this.egg;
        if(!egg.available&&now>=egg.respawnAt)this.placeEgg(now);
        if(egg.available) {
            if(now>=egg.turnAt){egg.heading+=(Math.random()-.5)*1.8;egg.turnAt=now+1500+Math.random()*1600;}
            let x=egg.model.position.x+Math.sin(egg.heading)*egg.speed*dt,z=egg.model.position.z+Math.cos(egg.heading)*egg.speed*dt;
            if(this.jungle.regionDistance(x,z)>.90) {
                egg.heading=Math.atan2(this.jungle.center.x-egg.model.position.x,this.jungle.center.y-egg.model.position.z);
                x=egg.model.position.x+Math.sin(egg.heading)*egg.speed*dt;z=egg.model.position.z+Math.cos(egg.heading)*egg.speed*dt;
            }
            egg.model.position.set(x,1.05+Math.sin(now*.003)*.12,z);egg.model.rotation.y+=dt*.8;
            if(active&&!falling&&Math.abs(player.y-egg.model.position.y)<2.9&&touching(egg.model.position)) {
                this.market.credit(1500,'Glowing jungle egg');egg.available=false;egg.model.visible=false;egg.respawnAt=now+60000;
                this.celebrateEgg(now);
            }
        }
        this.eggLight.position.copy(this.root.position).add(egg.model.position);
        this.eggLight.intensity=(active||falling)&&egg.available?.8:0;
        this.lastPlayer=player;this.lastActive=active&&!falling;
        this.toast.hidden=!active||now>=this.toastUntil;
        if(!this.toast.hidden&&this.toastBalanceCents!==this.market.balanceCents)this.renderRewardBalance();
        if(!this.toast.hidden&&now>=(this.nextToastLayoutAt||0)){this.positionToast();this.nextToastLayoutAt=now+250;}
    }
}
