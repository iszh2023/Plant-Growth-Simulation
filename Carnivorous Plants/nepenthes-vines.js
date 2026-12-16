// Developmental rather than uniform-scale growth. Reference morphology:
// https://www.nparks.gov.sg/florafaunaweb/flora/1/4/1459
// https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:77100721-1/general-information
class NepenthesVines {
    constructor(garden,market,jungle) {
        this.garden=garden;this.scene=garden.scene;this.market=market;this.jungle=jungle;
        this.supports=[];this.reach=3.8;
        this.stemMaterial=new THREE.MeshStandardMaterial({color:0x597348,roughness:.82});
        this.woodyMaterial=new THREE.MeshStandardMaterial({color:0x837055,roughness:.96});
        for(const trunk of jungle.trunks)this.supports.push({type:'tree',center:new THREE.Vector3(trunk.x,0,trunk.z).add(market.root.position),radius:trunk.radius+.045,top:market.root.position.y+trunk.collider.max.y});
        garden.scene.traverse(object=>{
            if(object.name!=='natural-palm-tree')return;
            const center=object.getWorldPosition(new THREE.Vector3());
            this.supports.push({type:'tree',center,radius:.28,top:center.y+6.5});
        });
        for(let i=-2;i<=2;i++)for(const side of [-1,1])this.supports.push({type:'lamp',center:new THREE.Vector3(i*25,0,side*5).add(market.root.position),radius:.13,top:market.root.position.y+3.4});
        const walls=[...garden.colliders.map(box=>({box,offset:new THREE.Vector3()})),
            ...market.colliders.map(box=>({box,offset:market.root.position}))];
        for(const {box,offset} of walls) {
            const size=box.getSize(new THREE.Vector3());
            if(size.y<2.5||Math.min(size.x,size.z)>.35||Math.max(size.x,size.z)<2)continue;
            this.supports.push({type:'wall',box:box.clone().translate(offset),top:box.max.y+offset.y});
        }
    }

    isNepenthes(plant) {return !plant.userData.bitingHamata&&['nepenthes','gaya','miranda','hamata'].includes(plant.userData.growthSpecies);}
    carried(plant) {for(let node=plant.parent;node;node=node.parent)if(node.isCamera)return true;return false;}

    findSupport(origin) {
        let best=null,distance=this.reach;
        for(const support of this.supports) {
            if((support.top<-8)!==(origin.y<-8)||support.top<origin.y+.6)continue;
            let anchor,normal;
            if(support.type==='wall') {
                const b=support.box;
                anchor=new THREE.Vector3(THREE.MathUtils.clamp(origin.x,b.min.x,b.max.x),origin.y,THREE.MathUtils.clamp(origin.z,b.min.z,b.max.z));
                normal=origin.clone().sub(anchor).setY(0).normalize();
                if(normal.lengthSq()<.01)continue;anchor.addScaledVector(normal,.07);
            } else {
                normal=origin.clone().sub(support.center).setY(0).normalize();if(normal.lengthSq()<.01)normal.set(1,0,0);
                anchor=support.center.clone().addScaledVector(normal,support.radius);anchor.y=origin.y;
            }
            const d=Math.hypot(anchor.x-origin.x,anchor.z-origin.z);
            if(d<distance){distance=d;best={...support,anchor,normal};}
        }
        return best;
    }

    ensure(state) {
        const plant=state.plant,origin=plant.getWorldPosition(new THREE.Vector3());
        if(!state.vine) {
            state.vine={origin:origin.clone(),support:null,lastGeometryAt:0,signature:'',seed:plant.id*.731};
            const mesh=new THREE.Mesh(new THREE.BufferGeometry(),this.stemMaterial);mesh.visible=false;mesh.name='living-layered-nepenthes-vine';plant.add(mesh);state.vine.mesh=mesh;
            const base=new THREE.Mesh(new THREE.BufferGeometry(),this.woodyMaterial);base.visible=false;base.name='woody-nepenthes-vine-base';plant.add(base);state.vine.base=base;
        }
        const vine=state.vine;
        if(vine.origin.distanceTo(origin)>.35||!vine.searched) {
            vine.origin.copy(origin);vine.support=this.carried(plant)?null:this.findSupport(origin);vine.searched=true;vine.signature='';
            plant.userData.climbingSupport=vine.support?.type||null;
        }
        return vine;
    }

    node(state,sequence) {
        const vine=this.ensure(state),plant=state.plant;
        const height=.10+sequence*.235,seed=vine.seed;
        const nominal=new THREE.Vector3(Math.sin(sequence*.8+seed)*.035,height,Math.cos(sequence*.9+seed)*.035);
        const support=vine.support;
        if(!support) {
            if(sequence>7) {
                const length=(sequence-7)*.23,heading=seed%6.283;
                nominal.x=Math.sin(heading)*length;nominal.z=Math.cos(heading)*length;
                nominal.y=Math.max(.25,1.7-(sequence-7)*.035)+Math.sin(sequence*.7)*.08;
            }
            return nominal;
        }
        const origin=plant.getWorldPosition(new THREE.Vector3()),worldScale=plant.getWorldScale(new THREE.Vector3());
        const growthScale=state.seedling?Math.max(.18,.18+.82*Math.pow(plant.userData.seedGrowth||0,1.6)):1;
        const adultScale=worldScale.clone().divideScalar(growthScale);
        const inverse=plant.getWorldQuaternion(new THREE.Quaternion()).invert();
        const fromWorld=point=>point.clone().sub(origin).applyQuaternion(inverse).divide(adultScale);
        const contact=fromWorld(support.anchor),approach=THREE.MathUtils.smoothstep(height,.35,1.9);
        const maxHeight=(support.top-origin.y-.18)/Math.max(.1,adultScale.y);
        nominal.y=Math.min(height,Math.max(.4,maxHeight));
        if(support.type==='wall') {
            const along=new THREE.Vector3(-support.normal.z,0,support.normal.x).applyQuaternion(inverse);
            nominal.x=contact.x*approach+along.x*Math.sin(sequence*.45)*.16*approach;
            nominal.z=contact.z*approach+along.z*Math.sin(sequence*.45)*.16*approach;
        } else {
            const angle=Math.atan2(support.normal.z,support.normal.x)+(height-1.4)*1.6;
            const wrapped=support.center.clone().add(new THREE.Vector3(Math.cos(angle)*support.radius,0,Math.sin(angle)*support.radius));wrapped.y=origin.y;
            const point=fromWorld(wrapped);
            nominal.x=point.x*approach;nominal.z=point.z*approach;
        }
        return nominal;
    }

    prepareBud(state,bud,index) {
        const sequence=state.seedling?index:index+8;
        // Maintain a finite adult vine. Replacement leaves cycle through its
        // established nodes instead of extending kilometres across the map.
        bud.vineSequence=sequence<=16?sequence:5+(sequence-17)%12;
        bud.baseNodeHeight=this.node(state,bud.vineSequence).y;
        this.positionBud(state,bud);
    }

    positionBud(state,bud) {
        if(bud.vineSequence===undefined)return;
        const point=this.node(state,bud.vineSequence),progress=state.seedling?.06+.94*(state.plant.userData.seedGrowth||0):1;
        bud.root.position.copy(point).multiplyScalar(progress);
        // Keep the leaves facing away from their support so pitchers hang freely.
        const support=state.vine.support;
        if(support&&bud.vineSequence>6) {
            const world=state.plant.localToWorld(bud.root.position.clone());
            const outward=support.type==='wall'?support.normal.clone():world.sub(support.center).setY(0).normalize();
            outward.applyQuaternion(state.plant.getWorldQuaternion(new THREE.Quaternion()).invert());
            bud.root.rotation.y=Math.atan2(outward.x,outward.z)+Math.sin(bud.vineSequence*2.4)*.3;
        }
    }

    detach(plant) {
        if(!plant.growthState?.vine)return;
        const vine=plant.growthState.vine;vine.support=null;vine.searched=false;vine.signature='';
        plant.userData.climbingSupport=null;
    }

    update(now=performance.now()) {
        for(const plant of this.garden.livingPlants) {
            if(!this.isNepenthes(plant)||!this.garden.isConnected(plant)||plant.userData.dead||plant.userData.inStorage)continue;
            const state=plant.growthState,vine=this.ensure(state);
            if(plant.vineStem)plant.vineStem.visible=false;if(state.seedStem)state.seedStem.visible=false;
            for(const bud of state.buds)this.positionBud(state,bud);
            let visible=true;for(let parent=plant;parent;parent=parent.parent)if(!parent.visible){visible=false;break;}
            if(!visible||now-vine.lastGeometryAt<450)continue;
            const progress=state.seedling?.06+.94*(plant.userData.seedGrowth||0):1;
            const highest=Math.max(state.seedling?0:7,...state.buds.map(b=>b.vineSequence||0));
            const newest=state.buds[state.buds.length-1],growth=newest?.root.userData.growth||0;
            const top=Math.max(state.seedling?.1:7,highest-1+THREE.MathUtils.smoothstep(growth,0,.55));
            if(plant.flower)plant.flower.root.position.copy(this.node(state,top)).multiplyScalar(progress);
            const signature=[top.toFixed(2),progress.toFixed(3),plant.scale.x.toFixed(2),vine.support?.type||'free'].join(':');
            if(signature===vine.signature)continue;
            vine.signature=signature;vine.lastGeometryAt=now;
            const points=[new THREE.Vector3(0,.015,0)];
            for(let i=0;i<=Math.ceil(top*3);i++)points.push(this.node(state,Math.min(top,i/3)).multiplyScalar(progress));
            if(points.length<3)points.push(new THREE.Vector3(0,.04,0));
            const curve=new THREE.CatmullRomCurve3(points),geometry=new THREE.TubeGeometry(curve,Math.min(120,Math.max(12,Math.ceil(top*8))),state.seedling?.012:.019,6);
            vine.mesh.geometry.dispose();vine.mesh.geometry=geometry;
            vine.mesh.visible=true;vine.base.visible=true;
            const baseCurve=new THREE.CatmullRomCurve3([points[0],points[Math.min(points.length-1,2)],points[Math.min(points.length-1,4)]]);
            vine.base.geometry.dispose();vine.base.geometry=new THREE.TubeGeometry(baseCurve,10,.024,6);
            plant.userData.vineNodes=Math.floor(top)+1;
        }
    }
}
