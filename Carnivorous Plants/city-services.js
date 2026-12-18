class CityServices {
    static buildLot(buildings,lot){
        const key=lot.row+','+lot.col;
        const types={'7,5':'police','8,6':'fire','7,7':'construction'};
        const type=types[key];
        if(!type)return false;
        const {x,z}=lot,surface=buildings.city;
        const box=(mat,dx,y,dz,w,h,d,solid=false)=>surface.box(mat,x+dx,y,z+dz,w,h,d,solid);
        if(type==='construction'){
            buildings.construction={point:new THREE.Vector3(x,1.2,z+4),road:new THREE.Vector3(x,.04,lot.front)};
            box('concrete',0,.12,0,12,.24,10);
            for(const level of [0,3.1,6.2]){
                box('stone',0,level+.22,0,12,.30,10,level>0);
                for(const dx of [-5.5,0,5.5])for(const dz of [-4.65,4.65])box('trim',dx,level+1.7,dz,.31,3,.31,true);
            }
            for(const crane of [-1,1]){
                box('concrete',crane*7,.32,crane*3.1,2.05,.64,2.05,true);
                const baseX=x+crane*7,baseZ=z+crane*3.1,height=crane<0?14:11;
                const beam=(ax,ay,az,bx,by,bz,w)=>{
                    const a=new THREE.Vector3(ax,ay,az),b=new THREE.Vector3(bx,by,bz);
                    const mesh=new THREE.Mesh(surface.boxGeometry,surface.materials.light);
                    mesh.position.copy(a).lerp(b,.5);
                    mesh.scale.set(w,a.distanceTo(b),w);
                    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.sub(a).normalize());
                    surface.root.add(mesh);
                };
                for(const leg of [-1,1]){
                    box('light',crane*7+leg*.39,height/2,crane*3.1,.17,height,.17);
                    for(let y=.5;y<height-1;y+=1.35)beam(baseX-.39,y,baseZ,baseX+.39,y+1.25,baseZ,.10);
                }
                box('light',crane*3.9,height,crane*3.1,12,.30,.33);
                beam(baseX,height+2,baseZ,baseX-crane*8,height,baseZ,.12);
                beam(baseX,height+2,baseZ,baseX+crane*2.7,height,baseZ,.12);
                box('trim',crane*.3,height-2.65,crane*3.1,.035,5.15,.035);
                box('trim',crane*.3,height-5.28,crane*3.1,.34,.19,.18);
            }
            for(const dx of [-7,-4,-1,2,5,7])box('light',dx,.65,6.7,.52,1.3,.17);
            box('trim',0,1.06,6.7,15,.13,.12);
            surface.sign('CONSTRUCTION SITE',x,2.23,z+6.85,0,6.0);
            return true;
        }

        const fire=type==='fire',direction=fire?-1:1,name=fire?'Lantern City Fire Station':'Lantern City Police Station';
        buildings[type+'Station']={name,arrival:new THREE.Vector3(x,2,z+7.8*direction),
            bay:new THREE.Vector3(x,.06,z+3.9*direction),road:new THREE.Vector3(x,.06,fire?lot.back:lot.front),direction};
        box('concrete',0,.07,0,14.1,.14,12.7);
        box(fire?'red':'blue',0,2,-6.3*direction,14.1,4,.25,true);
        for(const s of [-1,1]){
            box('stone',s*7,2,0,.25,4,12.6,true);
            box(fire?'red':'blue',s*5.24,2,6.3*direction,3.55,4,.25,true);
            box('glass',s*5.05,1.97,6.44*direction,2.51,1.52,.08);
        }
        box('trim',0,3.69,6.3*direction,7,1,.26,true);
        box('roof',0,4.26,0,14.6,.44,13.14,true);
        box('concrete',0,.088,7.35*direction,7.25,.17,3.9);
        box('walk',0,.052,4.55*direction,6.92,.10,3.6);
        surface.sign(name.toUpperCase(),x,3.83,z+6.48*direction,fire?Math.PI:0,10.8);
        return true;
    }

    constructor(neighborhood){
        this.n=neighborhood;this.city=neighborhood.city;
        const {models,buildings}=neighborhood;
        this.station=buildings.fireStation;
        this.site=buildings.construction;
        this.root=new THREE.Group();this.city.surface.root.add(this.root);
        this.truck=models.car('fire',0xbc3837);this.root.add(this.truck.root);
        this.truck.root.position.copy(this.station.bay);this.truck.root.rotation.y=Math.PI;
        this.patrol=models.car('mustang',0x26384b);this.root.add(this.patrol.root);
        this.patrol.root.position.copy(buildings.policeStation.bay);
        this.beacons=[];
        for(const side of [-1,1]){
            models.box(this.truck.shell,models.materials.iron,side*.89,2.24,-.3,.15,.14,3);
            this.beacons.push(models.box(this.truck.shell,models.materials.tail,side*.66,2.63,.94,.46,.15,.24));
            models.box(this.patrol.shell,models.materials.glass,side*.29,1.47,-.21,.44,.12,.22);
        }
        for(let z=-1.62;z<1.1;z+=.32)models.box(this.truck.shell,models.materials.iron,0,2.39,z,1.8,.052,.07);
        const sphere=new THREE.SphereGeometry(1,9,7);
        const flame=new THREE.MeshBasicMaterial({color:0xff8930,transparent:true,opacity:.88});
        const smoke=new THREE.MeshStandardMaterial({color:0x403c39,transparent:true,opacity:.42,depthWrite:false});
        const water=new THREE.MeshBasicMaterial({color:0xaadaff,transparent:true,opacity:.73});
        const particles=(material,count)=>Array.from({length:count},()=>{
            const mesh=new THREE.Mesh(sphere,material);mesh.visible=false;this.root.add(mesh);return mesh;
        });
        this.flames=particles(flame,8);this.smoke=particles(smoke,10);this.water=particles(water,14);
        this.lastFire=0;this.elapsed=null;
        this.route=new THREE.CurvePath();
        const road=this.station.road.clone().setZ(this.station.road.z+.9);
        const stop=this.site.road.clone().setZ(road.z).setX(this.site.road.x+2);
        this.route.add(new THREE.LineCurve3(this.station.bay,road));
        this.route.add(new THREE.LineCurve3(road,stop));
    }

    update(dt,now){
        const day=this.city.day(now);
        const scheduled=day-day%5;
        if(scheduled>this.lastFire&&this.elapsed===null){
            this.lastFire=scheduled;this.elapsed=0;
            if(this.city.camera.position.distanceTo(this.site.point)<80)this.city.notice('Fire dispatch','Fire reported at the construction site.');
        }
        const active=this.elapsed!==null;
        this.truck.root.visible=true;
        this.patrol.root.visible=!this.n.streets?.police.car.root.visible;
        if(active){
            this.elapsed+=dt;
            const t=this.elapsed,progress=t<9?t/9:t<22?1:Math.max(0,1-(t-22)/9);
            const position=this.route.getPointAt(progress);
            this.n.models.roll(this.truck,this.truck.root.position.distanceTo(position));
            this.truck.root.position.copy(position);
            const forward=this.route.getTangentAt(Math.min(progress,.999));
            this.truck.root.rotation.y=Math.atan2(forward.x,forward.z)+(t>=22?Math.PI:0);
            if(t>=31){this.elapsed=null;this.truck.root.rotation.y=Math.PI;this.truck.root.position.copy(this.station.bay);}
        }
        this.beacons.forEach((light,i)=>{light.visible=active&&Math.floor(now/160)%2===i;});
        const t=this.elapsed??32,heat=THREE.MathUtils.clamp((21-t)/9,0,1);
        for(const [i,mesh] of this.flames.entries()){
            mesh.visible=heat>0;
            if(mesh.visible){
                const phase=(now*.003+i*.24)%1;
                mesh.position.copy(this.site.point).add(new THREE.Vector3(Math.cos(i*2.4)*1.45,phase*2.3,Math.sin(i*2.4)*1.33));
                mesh.scale.setScalar((.43+(1-phase)*.62)*heat);
                mesh.scale.y*=1.65;
            }
        }
        for(const [i,mesh] of this.smoke.entries()){
            mesh.visible=t<23;
            if(mesh.visible){
                const phase=(now*.00037+i*.1)%1;
                mesh.position.copy(this.site.point).add(new THREE.Vector3(phase*3.6,1.4+phase*8,Math.sin(i*2.2)*1.38));
                mesh.scale.setScalar(.43+phase*1.74);
            }
        }
        for(const [i,mesh] of this.water.entries()){
            mesh.visible=t>=9&&t<21;
            if(mesh.visible){
                const phase=(now*.0018+i/this.water.length)%1;
                mesh.position.copy(this.truck.root.position).add(new THREE.Vector3(0,2.6,0)).lerp(this.site.point,phase);
                mesh.position.y+=Math.sin(phase*Math.PI)*1.75;
                mesh.scale.set(.10,.075,.13);
            }
        }
    }

    snapshot(){return {lastFire:this.lastFire,elapsed:this.elapsed};}
    restore(state){
        if(!state)return;
        this.lastFire=state.lastFire??0;this.elapsed=state.elapsed??null;
    }
}
