// Origin is permanent: moving pots, cloning a parent or selling never rerolls it.
class PlantProvenance {
    constructor(garden) {this.garden=garden;this.nextUpdate=0;this.states=new WeakMap();this.decorated=new WeakSet();}
    assign(plant,origin,variegated=false) {
        plant.userData.origin=origin;
        plant.userData.variegated=origin==='harvested'&&Boolean(variegated);
        plant.userData.valueMultiplier=origin==='clone'?.5:origin==='harvested'?(variegated?4:2):1;
        if(plant.userData.variegated)this.decorate(plant);
        return plant;
    }
    decorate(plant) {
        let state=this.states.get(plant);
        if(!state){state={uniform:{value:1},materials:new Map()};this.states.set(plant,state);}
        state.uniform.value=plant.userData.dead||plant.userData.dormant?0:1;
        plant.traverse(object=>{
            if(!object.isMesh||!object.material?.color||object.material.transparent)return;
            for(let parent=object;parent&&parent!==plant;parent=parent.parent)
                if(parent===plant.flower?.root||parent.name==='living-crown'||parent.userData.pitcherDead)return;
            if(this.decorated.has(object.material))return;
            let material=object.material;
            // Season copies must retain their identity so dormancy can restore them.
            if(object.userData.seasonTint?.copy!==material) {
                if(!state.materials.has(material))state.materials.set(material,material.clone());
                material=state.materials.get(material);object.material=material;
            }
            if(this.decorated.has(material))return;
            const previous=material.onBeforeCompile;
            material.onBeforeCompile=shader=>{
                previous.call(material,shader);
                shader.uniforms.variegationAmount=state.uniform;
                shader.vertexShader='varying vec3 nurseryLeafPosition;\n'+shader.vertexShader;
                shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nnurseryLeafPosition=position;');
                shader.fragmentShader='varying vec3 nurseryLeafPosition; uniform float variegationAmount;\n'+shader.fragmentShader;
                shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
                    '#include <color_fragment>\nfloat leafSector=sin(nurseryLeafPosition.x*14.0+sin(nurseryLeafPosition.z*9.0)*2.0+nurseryLeafPosition.y*7.0);\nfloat creamPatch=smoothstep(.34,.72,leafSector)*variegationAmount;\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.82,.63),creamPatch*.93);');
            };
            material.customProgramCacheKey=()=> 'nursery-variegation-1';material.needsUpdate=true;
            material.userData.provenanceMaterial=true;this.decorated.add(material);
        });
    }
    update(now) {
        if(now<this.nextUpdate)return;this.nextUpdate=now+200;
        for(const plant of this.garden.livingPlants)if(plant.userData.variegated)this.decorate(plant);
    }
}
