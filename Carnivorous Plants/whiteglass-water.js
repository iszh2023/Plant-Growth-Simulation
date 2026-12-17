class WhiteglassWater {
    constructor(hotel){
        this.hotel=hotel;
        this.basins=[];
        this.keys=new Set();
        this.speed=8;
        this.buoyancy=0;
        this.active=null;
        this.climb=null;
    }

    add(id,bounds,y,depth){
        const h=this.hotel,s=h.surface,{minX,maxX,bottom,top}=bounds;
        const width=maxX-minX,length=top-bottom,x=(minX+maxX)/2,z=(bottom+top)/2;
        const base=y-depth,waterY=y-.19,spa=id==='spa';
        const tile=spa?'bathTile':'tileFloor';
        h.slab(minX-.26,maxX+.26,bottom-.26,top+.26,base,tile,.29);
        for(const edge of [minX,maxX]){
            h.box(tile,edge+Math.sign(edge-x)*.13,base+depth/2,z,.26,depth,length+.26,true);
            h.box('porcelain',edge,y-.019,z,.28,.047,length+.28);
        }
        for(const edge of [bottom,top]){
            h.box(tile,x,base+depth/2,edge+Math.sign(edge-z)*.13,width+.52,depth,.26,true);
            h.box('porcelain',x,y-.019,edge,width+.34,.047,.28);
        }
        const material=new THREE.MeshPhysicalMaterial({
            color:spa?0x5ad3c0:0x37a9d0,transparent:true,opacity:.52,roughness:.24,
            metalness:.06,side:THREE.DoubleSide,depthWrite:false
        });
        const surface=new THREE.Mesh(new THREE.PlaneGeometry(width,length,16,16),material);
        surface.rotation.x=-Math.PI/2;surface.position.copy(h.at(x,waterY,z));h.root.add(surface);
        const geometry=surface.geometry.getAttribute('position');
        const basin={id,name:spa?'Terrace spa':'Terrace swimming pool',base,waterY,deckY:y,geometry,
            minX:h.x+minX,maxX:h.x+maxX,minZ:h.z+bottom,maxZ:h.z+top,
            ladder:h.at(x,waterY,top-.46),exit:h.at(x,y+2,top+1.14)};
        this.basins.push(basin);
        for(const side of [-1,1]){
            const axis=x+side*.36;
            h.box('stainless',axis,y-depth/2+.41,top-.14,.067,depth+.66,.071);
            h.box('stainless',axis,y+.75,top+.17,.067,.072,.62);
            h.box('stainless',axis,y+.39,top+.46,.067,.76,.071);
        }
        for(let rung=0;rung<Math.floor(depth/.39);rung++)
            h.box('stainless',x,y-.27-rung*.39,top-.14,.78,.054,.072);
        h.sign(spa?'SPA':'SWIMMING POOL',x,y+.82,top+.47,spa?1.85:2.65);
        if(spa){
            basin.bubbles=new THREE.InstancedMesh(new THREE.SphereGeometry(.051,7,5),
                new THREE.MeshBasicMaterial({color:0xc4f7f5,transparent:true,opacity:.66,depthWrite:false}),30);
            basin.bubbles.frustumCulled=false;h.root.add(basin.bubbles);
            basin.pose=new THREE.Object3D();
        }else{
            const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
            const ctx=canvas.getContext('2d');ctx.fillStyle='#d4bf8f';ctx.fillRect(0,0,128,128);
            for(let i=0;i<6500;i++){
                ctx.fillStyle=i%3?'#eddeac66':'#75604344';
                ctx.fillRect((i*47)%128,(i*79+Math.floor(i/97))%128,1,1);
            }
            const texture=new THREE.CanvasTexture(canvas);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(5,5);
            const sand=new THREE.Mesh(new THREE.PlaneGeometry(width,length),new THREE.MeshStandardMaterial({map:texture,roughness:.97}));
            sand.position.copy(h.at(x,base+.018,z));sand.rotation.x=-Math.PI/2;h.root.add(sand);
            for(const side of [-1,1])for(const dz of [bottom+1.78,z,top-1.78])
                h.box('light',side<0?minX+.018:maxX-.018,base+1.04,dz,.039,.19,.51);
        }
        return basin;
    }

    connect(n){
        this.n=n;this.camera=n.city.camera;
        this.hud=document.createElement('div');this.hud.className='ocean-controls';this.hud.hidden=true;
        this.hud.setAttribute('role','status');n.display.append(this.hud);
        const pool=this.basins.find(basin=>basin.id==='pool');
        const center=new THREE.Vector3((pool.minX+pool.maxX)/2,pool.base,(pool.minZ+pool.maxZ)/2);
        pool.life=new OceanLife({root:this.hotel.root,center,bottomY:pool.base,market:n.city.market},pool);

    }

    over(basin,point,margin=0){
        return point.x>=basin.minX+margin&&point.x<=basin.maxX-margin&&point.z>=basin.minZ+margin&&point.z<=basin.maxZ-margin;
    }

    onTerrace(point){
        return this.basins.some(basin=>point.y>=basin.base+.7&&point.y<=basin.deckY+2.9&&this.over(basin,point));
    }

    floorAt(point,feet){
        const basin=this.basins.find(basin=>feet>=basin.base-.5&&this.over(basin,point));
        return basin?.base??null;
    }

    enterAt(from,to){
        if(this.active)return false;
        for(const basin of this.basins){
            const entryY=basin.waterY+.14;
            if(to.y>entryY||to.y<basin.base+.68||!this.over(basin,to,.23))continue;
            if(from.y>entryY){
                const landing=from.clone().lerp(to,(from.y-entryY)/(from.y-to.y));
                if(this.over(basin,landing,.23))to.y=entryY;
            }
            this.enter(basin);
            return true;
        }
        return false;
    }

    enter(basin){
        this.active=basin;
        this.keys.clear();this.buoyancy=0;
        this.n.city.notice(basin.name,'Look and swim with WASD. Space rises, C dives. Use E at the ladder to climb out.',3600);
    }

    leave(){
        this.active=null;this.climb=null;this.keys.clear();this.buoyancy=0;
    }

    keyDown(event){
        if(event.code==='Escape'){this.n.controls.unlock();this.keys.clear();return;}
        if(event.code==='KeyE'&&!event.repeat){
            if(this.active.ladder.distanceTo(this.camera.position)<2.05&&!this.climb){
                const from=this.camera.position.clone(),ledge=from.clone().setY(this.active.exit.y);
                this.climb={from,ledge,to:this.active.exit.clone(),elapsed:0};
                this.keys.clear();
            }else if(!this.climb)this.n.city.notice(this.active.name,'Swim to the ladder and press E to climb out.',2300);
            return;
        }
        if(!['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyC','Space'].includes(event.code))return;
        event.preventDefault();
        this.keys.add(event.code);
    }

    move(dt,locked,roomBoxes=[]){
        const basin=this.active;
        if(!basin)return;
        if(this.climb){
            const climb=this.climb,t=Math.min(1,(climb.elapsed+=dt)/.98);
            const smooth=THREE.MathUtils.smoothstep;
            if(t<.64)this.camera.position.lerpVectors(climb.from,climb.ledge,smooth(t,0,.64));
            else this.camera.position.lerpVectors(climb.ledge,climb.to,smooth(t,.64,1));
            if(t===1)this.leave();
            return;
        }
        if(!locked)return;
        OceanLayer.swimStep(this,dt,this.keys.has('Space'),roomBoxes);
        const pos=this.camera.position,clamp=THREE.MathUtils.clamp;
        pos.x=clamp(pos.x,basin.minX+.29,basin.maxX-.29);
        pos.z=clamp(pos.z,basin.minZ+.29,basin.maxZ-.29);
        pos.y=clamp(pos.y,basin.base+1.5,basin.waterY+.32);
    }

    animate(now,nearby,dt){
        if(!nearby)return;
        for(const basin of this.basins){
            basin.life?.update(dt);
            for(let i=0;i<basin.geometry.count;i++){
                const x=basin.geometry.getX(i),z=basin.geometry.getY(i);
                basin.geometry.setZ(i,.024*Math.sin(x*1.6+now*.002)+.013*Math.sin(z*2.7-now*.0026));
            }
            basin.geometry.needsUpdate=true;
            if(!basin.bubbles)continue;
            const {pose,bubbles}=basin;
            for(let i=0;i<bubbles.count;i++){
                const phase=(now*.0014+i*.39)%1,angle=i*2.39;
                pose.position.set((basin.minX+basin.maxX)/2+Math.cos(angle)*(.85+phase*.22),
                    basin.waterY-1.7+1.85*phase,(basin.minZ+basin.maxZ)/2+Math.sin(angle)*(.85+phase*.22));
                pose.updateMatrix();bubbles.setMatrixAt(i,pose.matrix);
            }
            bubbles.instanceMatrix.needsUpdate=true;
        }
    }

    environment(scene){
        const basin=this.active;
        this.hud.hidden=!basin;
        if(!basin)return;
        const depth=Math.max(0,basin.waterY-this.camera.position.y);
        if(depth>.025){
            scene.fog.color.setHex(basin.id==='spa'?0x318975:0x317d9a);
            scene.fog.near=.85;scene.fog.far=16;
        }
        const message=this.climb?'Climbing out':basin.ladder.distanceTo(this.camera.position)<2.05?'E · Climb out':
            'Look + WASD to swim · C dive · Space rise · Depth '+depth.toFixed(1)+' m';
        const text=basin.name+' · '+message;
        if(this.hud.textContent!==text)this.hud.textContent=text;
    }
}
