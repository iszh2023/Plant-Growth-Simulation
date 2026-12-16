// Botanical morphology references (not rainforest species):
// RHS Cephalotus follicularis; ANBG Cephalotaceae (six sepals, no petals);
// NC State Extension Darlingtonia californica; UW Burke Herbarium Darlingtonia.
class TemperatePlants {
    constructor(garden) {
        this.g=garden;
        const mat=(color,roughness=.56)=>new THREE.MeshStandardMaterial({color,roughness,side:THREE.DoubleSide});
        this.green=mat(0x71954a);this.rim=mat(0x6d2939,.32);this.tooth=mat(0xc4b887,.4);
        this.pale=mat(0xd9e3bd);this.maroon=mat(0x722d3c);this.dark=mat(0x152019);
        this.ceph=new THREE.MeshStandardMaterial({map:this.texture(false),roughness:.48,side:THREE.DoubleSide});
        this.cobra=new THREE.MeshStandardMaterial({map:this.texture(true),roughness:.4,side:THREE.DoubleSide});
    }

    texture(cobra) {
        const c=document.createElement('canvas');c.width=256;c.height=512;const x=c.getContext('2d');
        const gradient=x.createLinearGradient(0,0,0,512);
        gradient.addColorStop(0,cobra?'#b0c87c':'#819453');gradient.addColorStop(.65,cobra?'#779044':'#805043');
        gradient.addColorStop(1,cobra?'#6b853a':'#53372f');x.fillStyle=gradient;x.fillRect(0,0,256,512);
        let seed=4871;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
        for(let row=0;row<29;row++)for(let col=0;col<13;col++) {
            const px=col*21+(row%2)*10,py=row*18;
            if(cobra&&py>210)continue;
            x.strokeStyle=cobra?'rgba(80,112,51,.5)':'rgba(96,33,48,.65)';x.lineWidth=cobra?1.5:1;
            x.beginPath();
            if(cobra)for(let corner=0;corner<7;corner++) {
                const a=corner/7*Math.PI*2,r=.7+rand()*.55,xx=px+Math.cos(a)*10*r,yy=py+Math.sin(a)*7*r;
                if(corner)x.lineTo(xx,yy);else x.moveTo(xx,yy);
            } else x.ellipse(px,py,8+rand()*2,6+rand()*3,.2,0,Math.PI*2);
            x.closePath();
            if(cobra&&py<180){x.fillStyle='rgba(238,236,186,'+(.45+rand()*.4)+')';x.fill();}x.stroke();
        }
        if(!cobra)for(let i=0;i<32;i++){x.strokeStyle='rgba(202,182,121,.3)';x.beginPath();x.moveTo(i*8,0);x.bezierCurveTo(i*8-12,180,i*8+8,330,i*8,512);x.stroke();}
        else for(let i=0;i<30;i++){x.strokeStyle='rgba(64,94,40,.25)';x.beginPath();x.moveTo(i*9,180);x.bezierCurveTo(i*9-6,280,i*9+3,380,i*9,512);x.stroke();}
        return new THREE.CanvasTexture(c);
    }

    cephalotusOrgan(index=0) {
        const root=new THREE.Group();root.rotation.y=index*2.39996;root.name='cephalotus-ribbed-pitcher';
        if(index%3===0) {
            const leaf=this.g.botanical.blade(root,.28,.105,{rounded:true,arch:.06});
            leaf.rotation.set(-.25,.7,0);leaf.position.y=.035;
        }
        const trap=new THREE.Group();trap.position.set(0,.015,.26);trap.rotation.x=.13;root.add(trap);
        const profile=[[.025,0],[.12,.035],[.165,.13],[.16,.25],[.125,.34],[.14,.37]].map(p=>new THREE.Vector2(...p));
        this.g.mesh(new THREE.LatheGeometry(profile,36),this.ceph,trap);
        const throat=this.g.mesh(new THREE.CircleGeometry(.126,32),this.dark,trap,0,.353,0);throat.rotation.x=-Math.PI/2;
        const ring=this.g.mesh(new THREE.TorusGeometry(.139,.023,8,48),this.rim,trap,0,.372,0);ring.rotation.x=Math.PI/2;
        for(let i=0;i<24;i++) {
            const a=i/24*Math.PI*2,pivot=new THREE.Group();pivot.position.set(Math.cos(a)*.134,.373,Math.sin(a)*.134);pivot.rotation.y=-a;trap.add(pivot);
            const rib=this.g.mesh(new THREE.SphereGeometry(1,7,5),i%3?this.rim:this.tooth,pivot,0,0,0);rib.scale.set(.031,.014,.009);
            const tooth=this.g.mesh(new THREE.ConeGeometry(.009,.044,5),this.tooth,pivot,-.018,-.014,0);tooth.rotation.z=.45;
        }
        // Three hairy external keels, one prominent down the front, not Nepenthes wings.
        for(const a of [-.9,0,.9]) {
            const points=profile.slice(1).map(p=>new THREE.Vector3(Math.sin(a)*p.x,p.y,Math.cos(a)*(p.x+.012)));
            this.g.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),18,.012,5),this.tooth,trap);
            for(let i=0;i<11;i++){const t=i/10,p=points[Math.min(3,Math.floor(t*4))].clone();p.y=.05+t*.27;
                this.g.beam(trap,p,p.clone().add(new THREE.Vector3(Math.sin(a)*.016,.008,Math.cos(a)*.018)),.0018,this.pale);}
        }
        const lid=new THREE.Group();lid.position.set(0,.383,-.13);lid.rotation.x=-.75;trap.add(lid);
        const blade=this.g.mesh(new THREE.SphereGeometry(1,24,12),this.ceph,lid,0,.012,.13);blade.scale.set(.16,.014,.145);
        for(let i=-2;i<=2;i++){
            const spot=this.g.mesh(new THREE.SphereGeometry(1,10,6),this.pale,lid,i*.048,.025,.12);spot.scale.set(.013,.002,.065-Math.abs(i)*.012);
            this.g.beam(lid,new THREE.Vector3(0,.027,0),new THREE.Vector3(i*.06,.027,.23),.0025,this.rim);
        }
        root.temperateParts={lid};return root;
    }

    cobraOrgan(index=0) {
        const root=new THREE.Group();root.name='darlingtonia-cobra-pitcher';root.rotation.y=index*2.39996;
        root.position.set(Math.sin(index*2.4)*.15,0,Math.cos(index*2.4)*.15);
        const curve=new THREE.CatmullRomCurve3([
            new THREE.Vector3(0,0,0),new THREE.Vector3(-.025,.40,.02),new THREE.Vector3(.03,.85,.015),
            new THREE.Vector3(0,1.12,.12),new THREE.Vector3(0,1.17,.27),new THREE.Vector3(0,1.04,.38),new THREE.Vector3(0,.94,.31)]);
        const frames=curve.computeFrenetFrames(52,false),points=curve.getPoints(52),positions=[],uv=[],indices=[];
        const radii=[.024,.06,.09,.15,.224,.20,.119];
        for(let j=0;j<=52;j++) {
            const t=j/52,q=t*(radii.length-1),n=Math.min(5,Math.floor(q));
            const radius=THREE.MathUtils.lerp(radii[n],radii[n+1],q-n);
            for(let i=0;i<=32;i++) {
                const a=i/32*Math.PI*2,p=points[j].clone().addScaledVector(frames.normals[j],Math.cos(a)*radius).addScaledVector(frames.binormals[j],Math.sin(a)*radius);
                positions.push(p.x,p.y,p.z);uv.push(i/32,t);
                if(j<52&&i<32){const v=j*33+i;indices.push(v,v+33,v+1,v+1,v+33,v+34);}
            }
        }
        const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();
        this.g.mesh(geometry,this.cobra,root);
        const mouth=this.g.mesh(new THREE.CircleGeometry(.113,32),this.dark,root,0,.945,.313);mouth.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),curve.getTangent(1));
        // The nectar appendage hangs below the hood and forks into two pointed lobes.
        for(const side of [-1,1]) {
            const shape=new THREE.Shape();shape.moveTo(0,0);shape.bezierCurveTo(side*.06,-.04,side*.16,-.11,side*.17,-.29);
            shape.quadraticCurveTo(side*.075,-.21,0,-.10);shape.closePath();
            const tongue=this.g.mesh(new THREE.ShapeGeometry(shape,16),this.maroon,root,0,.96,.43);tongue.rotation.x=-.15;
            this.g.beam(root,new THREE.Vector3(0,.96,.435),new THREE.Vector3(side*.13,.72,.46),.004,this.green);
        }
        root.scale.setScalar(.68+(index%5)*.085);return root;
    }

    plant(species) {
        const root=new THREE.Group();root.name=species+'-botanical-rosette';
        for(let i=0;i<(species==='cephalotus'?7:5);i++) {
            const organ=this.organ(species,i);
            if(species==='cephalotus')organ.scale.setScalar(.76+i*.045);
            root.add(organ);
        }
        if(species==='cephalotus')for(let i=0;i<6;i++) {
            const leaf=this.g.botanical.blade(root,.31,.12,{rounded:true,arch:.08});
            leaf.rotation.set(-.55,i*2.4,0);leaf.position.y=.30;
        }
        return root;
    }
    organ(species,index) {return species==='cephalotus'?this.cephalotusOrgan(index):this.cobraOrgan(index);}

    bloom(species,parent) {
        if(species==='cephalotus') {
            for(let f=0;f<7;f++) {
                const a=f*2.4,y=-.31+f*.065,end=new THREE.Vector3(Math.sin(a)*.10,y,Math.cos(a)*.10);
                this.g.beam(parent,new THREE.Vector3(0,y-.04,0),end,.003,this.green);
                const flower=new THREE.Group();flower.position.copy(end);flower.rotation.x=.6;flower.name='six-sepalled-petal-less-cephalotus-flower';parent.add(flower);
                for(let s=0;s<6;s++){
                    const angle=s/6*Math.PI*2,sepal=this.g.mesh(new THREE.SphereGeometry(1,9,6),this.pale,flower,Math.sin(angle)*.028,0,Math.cos(angle)*.028);
                    sepal.scale.set(.016,.006,.035);sepal.rotation.y=angle;
                }
                for(let s=0;s<12;s++){const angle=s/12*Math.PI*2;this.g.mesh(new THREE.SphereGeometry(.005,5,4),this.tooth,flower,Math.sin(angle)*.016,.013,Math.cos(angle)*.016);}
                this.g.batchMeshes(flower);
            }
        } else {
            this.g.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0,-.18,0),new THREE.Vector3(0,.04,.08),new THREE.Vector3(0,-.03,.24)]),20,.01,6),this.green,parent);
            const head=new THREE.Group();head.position.set(0,-.05,.24);head.name='nodding-darlingtonia-lantern-flower';parent.add(head);
            for(let p=0;p<5;p++) {
                const a=p/5*Math.PI*2,pivot=new THREE.Group();pivot.rotation.y=a;head.add(pivot);
                const sepal=this.g.mesh(new THREE.SphereGeometry(1,12,8),this.green,pivot,0,-.025,.095);sepal.scale.set(.087,.02,.16);sepal.rotation.x=.4;
                // Notched petals meet as a maroon lantern, rather than a Sarracenia umbrella.
                const shape=new THREE.Shape();shape.moveTo(-.065,0);shape.bezierCurveTo(-.105,-.13,-.07,-.25,-.025,-.29);shape.lineTo(0,-.20);shape.lineTo(.025,-.29);shape.bezierCurveTo(.07,-.25,.105,-.13,.065,0);shape.closePath();
                const petal=this.g.mesh(new THREE.ShapeGeometry(shape,16),this.maroon,pivot,0,-.015,.102);petal.rotation.x=-.18;
                for(const side of [-1,0,1])this.g.beam(pivot,new THREE.Vector3(side*.025,-.025,.108),new THREE.Vector3(side*.04,-.19,.145),.002,this.rim);
            }
            this.g.mesh(new THREE.SphereGeometry(.048,12,8),this.pale,head,0,-.16,0);
            this.g.batchMeshes(head);
        }
    }
}
