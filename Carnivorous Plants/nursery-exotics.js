// Potted versions of the rainforest's ordinary foliage, using the same living
// leaf-by-leaf growth clock as the carnivores rather than static shop decorations.
class NurseryExotics {
    constructor(garden){this.garden=garden;this.labels={fern:'Tropical fern',monstera:'Split-leaf monstera',palm:'Rainforest palm',bromeliad:'Rosette bromeliad'};Object.assign(garden.varieties.labels,this.labels);}
    isSpecies(species){return Object.hasOwn(this.labels,species);}
    organ(species,index,size=1) {
        const g=this.garden,root=new THREE.Group();root.rotation.y=index*2.39996;
        const leaf=(w,l,point,angle=0)=>{const blade=g.leaf(l,w,.035,root);blade.position.copy(point);blade.rotation.x=angle;return blade;};
        if(species==='fern'||species==='palm') {
            const length=species==='palm'?1.55:.95,height=species==='palm'?.7:.38;
            const points=[];for(let i=0;i<=12;i++){const t=i/12;points.push(new THREE.Vector3(0,height*Math.sin(t*Math.PI*.85),length*t));}
            const curve=new THREE.CatmullRomCurve3(points);
            g.mesh(new THREE.TubeGeometry(curve,16,species==='palm'?.012:.007,5),g.materials.vein,root);
            const count=species==='palm'?14:12;
            for(let i=1;i<count;i++)for(const side of [-1,1]) {
                const t=i/count,p=curve.getPoint(t),span=(species==='palm'?.34:.24)*Math.sin(t*Math.PI)**.6;
                const blade=leaf(species==='palm'?.024:.043,span,new THREE.Vector3(p.x,p.y,p.z));
                blade.rotation.y=side*(1.15+t*.25);blade.rotation.z=side*.15;blade.scale.x=side;
            }
        } else if(species==='monstera') {
            g.beam(root,new THREE.Vector3(),new THREE.Vector3(0,.65,.32),.018,g.materials.vein);
            // Fenestrated/split outline: deep, narrow sinuses between broad lobes.
            const shape=new THREE.Shape();shape.moveTo(0,-.5);
            for(const side of [-1,1]) {
                const points=side===-1?[[0,-.5],[-.26,-.36],[-.43,-.08],[-.17,-.12],[-.48,.13],[-.19,.05],[-.42,.39],[-.13,.22],[-.20,.53],[0,.67]]:
                    [[.20,.53],[.13,.22],[.42,.39],[.19,.05],[.48,.13],[.17,-.12],[.43,-.08],[.26,-.36],[0,-.5]];
                for(const [x,y] of points)shape.lineTo(x,y);
            }
            shape.closePath();
            for(const side of [-1,1]){const hole=new THREE.Path();hole.absellipse(side*.13,-.13,.035,.065,0,Math.PI*2,true);shape.holes.push(hole);}
            const blade=g.mesh(new THREE.ShapeGeometry(shape,12),g.materials.leaf,root,0,.77,.66);blade.rotation.x=-.50;
            g.beam(root,new THREE.Vector3(0,.65,.32),new THREE.Vector3(0,1.24,.9),.008,g.materials.vein);
        } else {
            const blade=leaf(.13,.88,new THREE.Vector3(0,.035,.03),-.45);
            blade.rotation.z=.04*Math.sin(index);blade.scale.x=1.1;
        }
        root.scale.setScalar(size);g.batchMeshes(root);return root;
    }
    plant(species) {
        const g=this.garden,root=new THREE.Group();root.name='tropical-'+species;
        if(species==='palm') {
            g.mesh(new THREE.CylinderGeometry(.07,.13,1.3,12),g.materials.wood,root,0,.65,0);
            for(let i=0;i<8;i++){const frond=this.organ(species,i,.8+i*.02);frond.position.y=1.3;root.add(frond);}
        } else for(let i=0;i<(species==='monstera'?5:9);i++) {
            const organ=this.organ(species,i,.65+i*.045);organ.position.y=species==='monstera'?i*.08:0;root.add(organ);
        }
        return root;
    }
    bud(state,index) {
        const matureIndex=Math.min(index,10),root=this.organ(state.species,matureIndex,.85),targetSize=Math.min(1.2,.35+matureIndex*.09);
        root.rotation.set(0,index*2.39996,0,'YXZ');
        root.userData.leafSequence=index;root.userData.adultLeafSize=targetSize;
        root.position.y=state.species==='palm'?(state.seedling?1.25:1.3)+matureIndex*.015:state.species==='monstera'?matureIndex*.07:0;
        state.plant.add(root);state.lastLeafSize=targetSize;
        return {root,pitcher:null,basePitcherY:0,baseNodeHeight:root.position.y,started:index*state.interval,basePitcherScale:1,targetSize,mature:false};
    }
    bloom(species,root) {
        const g=this.garden,v=g.varieties;
        if(species==='monstera') {
            // A cream spadix sheltered by a cupped ivory spathe.
            const spathe=g.leaf(.42,.17,.02,root);spathe.rotation.x=-.5;spathe.material=v.materials.white;
            g.mesh(new THREE.CylinderGeometry(.035,.05,.32,12),v.materials.pollen,root,0,.13,.10);
        } else if(species==='bromeliad') {
            for(let i=0;i<8;i++) {
                const bract=g.leaf(.20-i*.012,.055,.025,root);bract.position.y=i*.055;bract.rotation.y=i*2.4;bract.rotation.x=-.5;bract.material=v.materials.burgundy;
            }
            for(let i=0;i<3;i++)g.mesh(new THREE.SphereGeometry(.025,7,5),v.materials.purple,root,Math.sin(i*2.4)*.05,.34+i*.04,Math.cos(i*2.4)*.05);
        } else if(species==='palm') {
            for(let i=0;i<8;i++) {
                const a=i*2.4,end=new THREE.Vector3(Math.sin(a)*.18,.05+i*.035,Math.cos(a)*.18);
                g.beam(root,new THREE.Vector3(0,-.2,0),end,.006,g.materials.vein);
                for(let j=0;j<4;j++)g.mesh(new THREE.SphereGeometry(.014,6,4),v.materials.pollen,root,end.x*(j+1)/4,end.y-.08+j*.025,end.z*(j+1)/4);
            }
        }
    }
}
