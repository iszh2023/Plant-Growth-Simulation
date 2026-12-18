// Surface weather, gradual five-minute day/night changes, and a permanently lit lower world.
class WorldAtmosphere {
    constructor(scene, camera, garden, lights, lake, shaftRim, shaft) {
        this.scene = scene;
        this.camera = camera;
        this.garden = garden;
        this.lights = lights;
        this.lake = lake;
        this.shaftRim = shaftRim;
        this.shaft = shaft;
        this.startedAt = performance.now();
        this.halfCycleSeconds = WorldClock.cycleSeconds / 2;
        this.transitionSeconds = 10;
        this.flashlightEnabled = false;
        this.status = document.getElementById('atmosphere-status');
        this.sunStatus = document.getElementById('sun-position');
        this.colors = {
            daySky: new THREE.Color(0x87ceeb),
            nightSky: new THREE.Color(0x243651),
            dayIndoor: new THREE.Color(0xaebbb5),
            nightIndoor: new THREE.Color(0x4b565e),
            lowerSky: new THREE.Color(0x101e1b),
            lowerFog: new THREE.Color(0x29463f),
            jungleFog: new THREE.Color(0x8ca69b)
        };
        this.nightFill = new THREE.DirectionalLight(0xb4c9d0, 0);
        this.nightFill.position.set(-30, 50, 15);
        scene.add(this.nightFill);
        this.lowerFill = new THREE.DirectionalLight(0xffffff, 0);
        this.lowerFill.position.set(50, 50, 25);
        scene.add(this.lowerFill);

        this.sun = new THREE.Mesh(
            new THREE.SphereGeometry(5, 20, 12),
            new THREE.MeshBasicMaterial({ color: 0xffe4ac, fog: false })
        );
        this.sun.name = 'moving-sun';
        scene.add(this.sun);
        const glow = document.createElement('canvas');
        glow.width = glow.height = 128;
        const ctx = glow.getContext('2d');
        const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
        gradient.addColorStop(0, 'rgba(255,231,183,0.65)');
        gradient.addColorStop(0.3, 'rgba(255,222,156,0.22)');
        gradient.addColorStop(1, 'rgba(255,222,156,0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 128, 128);
        this.sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
            map: new THREE.CanvasTexture(glow), transparent: true, depthWrite: false, fog: false
        }));
        this.sunGlow.scale.set(25, 25, 1);
        scene.add(this.sunGlow);

        // This opaque underside hides the surface world at night even if a flashlight is aimed at it.
        const rippleCanvas = document.createElement('canvas');
        rippleCanvas.width = rippleCanvas.height = 256;
        const rippleCtx = rippleCanvas.getContext('2d');
        rippleCtx.fillStyle = '#80b7d3';
        rippleCtx.fillRect(0, 0, 256, 256);
        rippleCtx.strokeStyle = 'rgba(215,246,255,0.4)';
        rippleCtx.lineWidth = 2;
        for (let row = 0; row < 16; row++) {
            rippleCtx.beginPath();
            for (let x = 0; x <= 256; x += 4) {
                const y = row * 17 + Math.sin(x * 0.04 + row * 1.3) * 5;
                if (x === 0) rippleCtx.moveTo(x, y);
                else rippleCtx.lineTo(x, y);
            }
            rippleCtx.stroke();
        }
        this.rippleTexture = new THREE.CanvasTexture(rippleCanvas);
        this.rippleTexture.wrapS = this.rippleTexture.wrapT = THREE.RepeatWrapping;
        this.lakeUnderside = new THREE.Mesh(
            new THREE.CircleGeometry(lake.geometry.parameters.radiusTop * 0.995, 64),
            new THREE.MeshBasicMaterial({
                color: 0x5596c8, map: this.rippleTexture, side: THREE.DoubleSide, fog: false
            })
        );
        this.lakeUnderside.name = 'lake-underside-window';
        this.lakeUnderside.rotation.x = Math.PI / 2;
        this.lakeUnderside.position.set(lake.position.x, -8.42, lake.position.z);
        scene.add(this.lakeUnderside);

        this.flashlight = new THREE.SpotLight(0xfff2d5, 0, 42, Math.PI / 8, 0.5, 1);
        this.flashlight.name = 'player-flashlight';
        this.flashlight.position.set(0.17, -0.16, -0.15);
        const target = new THREE.Object3D();
        target.position.set(0.05, -0.06, -15);
        camera.add(target);
        camera.add(this.flashlight);
        this.flashlight.target = target;
        // A small fill gives nearby leaves a readable edge without washing out the entire scene.
        this.torchFill = new THREE.PointLight(0xffedcd, 0, 5, 1.5);
        this.torchFill.position.set(0, -0.1, -0.3);
        camera.add(this.torchFill);
    }

    stateAt(seconds) {
        const elapsed = Math.max(0, seconds);
        const interval = Math.floor(elapsed / this.halfCycleSeconds);
        const within = elapsed % this.halfCycleSeconds;
        const fade = Math.min(1, within / this.transitionSeconds);
        const smooth = fade * fade * (3 - 2 * fade);
        const isDayInterval = interval % 2 === 0;
        const daylight = interval === 0 ? 1 : isDayInterval ? smooth : 1 - smooth;
        const sunAngle = (isDayInterval ? 0 : Math.PI) + within / this.halfCycleSeconds * Math.PI;
        return {
            daylight,
            dayIndex: Math.floor(elapsed / (this.halfCycleSeconds * 2)),
            cycleSeconds: this.halfCycleSeconds * 2,
            seconds: elapsed,
            coolSeason: Math.floor(elapsed / (this.halfCycleSeconds * 2)) % 6 >= 3,
            transitioning: interval > 0 && within < this.transitionSeconds,
            isDayInterval,
            sunPosition: new THREE.Vector3(Math.cos(sunAngle) * 130, 8 + Math.sin(sunAngle) * 105, -95)
        };
    }

    toggleFlashlight() {
        this.flashlightEnabled = !this.flashlightEnabled;
    }

    update(underground, falling = false, ocean = false, roomSeconds = null, viewPosition = this.camera.position) {
        const seconds = roomSeconds ?? (performance.now() - this.startedAt) / 1000;
        const state = this.stateAt(seconds);
        const daylight = state.daylight;
        const backup=underground&&!ocean&&this.backup?.inside(viewPosition);
        this.state = state;
        const day = state.dayIndex + 1;
        const minutes = WorldClock.minutesAt(seconds);
        const hour = Math.floor(minutes / 60);
        const clockText = 'Day ' + day + ' - ' + (hour % 12 || 12) + ':' + String(minutes % 60).padStart(2,'0') + (hour < 12 ? ' AM' : ' PM');
        document.getElementById('current-time').textContent = clockText;
        const seasonAge = seconds % (state.cycleSeconds * 3);
        const seasonalBlend = THREE.MathUtils.smoothstep(seasonAge, 0, 60);
        const cool = seconds < state.cycleSeconds * 3 ? 0 : state.coolSeason ? seasonalBlend : 1-seasonalBlend;
        const warmTemp = 19 + 3 * Math.cos(seconds / state.cycleSeconds * Math.PI * 2);
        const coolTemp = 14 + 4 * Math.cos(seconds / state.cycleSeconds * Math.PI * 2);
        this.temperature = THREE.MathUtils.lerp(warmTemp, coolTemp, cool);
        document.getElementById('env-temp').textContent = this.temperature.toFixed(1) + '°C';
        if(!ocean)document.getElementById('env-light').textContent = (underground ? '100% · lower world lamps' : Math.round(25 + daylight * 75) + '% · ' + (daylight > .5 ? 'Daylight' : 'Moonlight'));
        document.getElementById('env-humidity').textContent = (underground || this.garden.insideGreenhouse ? '92%' : '65%') + (state.coolSeason ? ' · cool season' : ' · growing season');
        this.sun.position.copy(state.sunPosition);
        this.sunGlow.position.copy(this.sun.position);
        this.sun.visible = !underground && this.sun.position.y > 0 && daylight > 0.001;
        this.sunGlow.visible = this.sun.visible;
        this.sun.material.color.setRGB(1, 0.7 + daylight * 0.23, 0.43 + daylight * 0.32);
        this.lights.sun.position.copy(state.sunPosition);
        this.lights.sun.intensity = underground ? 0 : 0.66 * daylight;
        // The surface sun contributes no underground light; skip its unused shadow pass.
        this.lights.sun.castShadow = !underground;
        this.lights.ambient.color.setHex(backup?0xe5f1e1:underground ? 0x404040 : 0xb3c0b8);
        this.lights.ambient.intensity = backup?.89:underground?.7:THREE.MathUtils.lerp(.34,.7,daylight);
        this.lights.warm.intensity = underground ? 0.5 : 0.05 + daylight * 0.13;
        this.nightFill.intensity = underground ? 0 : (1 - daylight) * 0.23;
        this.lowerFill.intensity = underground ? 1 : 0;

        // Keep a blue lake surface above, with a separate blue-to-black view from below.
        this.lake.material.color.setRGB(0.035 + daylight * 0.23, 0.06 + daylight * 0.38, 0.09 + daylight * 0.58);
        this.lake.material.opacity = 0.9 - daylight * 0.2;
        this.lakeUnderside.material.color.setRGB(daylight * 0.38, daylight * 0.7, daylight * 0.95);
        this.shaft.material.color.setRGB(0.025 + daylight * 0.12, 0.04 + daylight * 0.27, 0.05 + daylight * 0.35);
        this.shaftRim.material.color.setRGB(0.17 + daylight * 0.1, 0.2 + daylight * 0.09, 0.19 + daylight * 0.08);
        this.rippleTexture.offset.set(Math.sin(seconds * 0.035) * 0.025, seconds * 0.008 % 1);

        const inside = Boolean(this.garden.insideGreenhouse);
        const jungleMist = underground && !falling && this.jungle ? this.jungle.fogAmount(viewPosition) : 0;
        if (underground) {
            this.scene.background.copy(this.colors.lowerSky);
            this.scene.fog.color.copy(this.colors.lowerFog);
            this.scene.fog.near = falling ? 12 : 18;
            this.scene.fog.far = falling ? 85 : 180;
            // Only entering the rainforest brings dense mist; the shops remain clear.
            this.scene.background.lerp(this.colors.jungleFog, jungleMist);
            this.scene.fog.color.lerp(this.colors.jungleFog, jungleMist);
            this.scene.fog.near = THREE.MathUtils.lerp(this.scene.fog.near, 0.8, jungleMist);
            this.scene.fog.far = THREE.MathUtils.lerp(this.scene.fog.far, 15, jungleMist);
        } else {
            // The outdoor sky stays blue. Dense gray mist belongs only inside a greenhouse.
            this.scene.background.copy(this.colors.nightSky).lerp(this.colors.daySky, daylight);
            this.scene.fog.color.copy(inside ? this.colors.nightIndoor : this.scene.background);
            if (inside) this.scene.fog.color.lerp(this.colors.dayIndoor, daylight);
            this.scene.fog.near = inside ? 1.2 : 100;
            this.scene.fog.far = inside ? 14 + daylight * 3 : 250;
        }
        this.flashlight.intensity = this.flashlightEnabled ? 7 : 0;
        this.torchFill.intensity = this.flashlightEnabled ? 0.65 : 0;
        if(backup){
            this.scene.fog.color.setHex(0x8ba99a);this.scene.fog.near=55;this.scene.fog.far=115;
            document.getElementById('env-light').textContent='100% · Full-spectrum grow lights';
        }
        const statusText = (backup?'BACKUP GREENHOUSE · FULL-SPECTRUM LIGHTING':underground ? (jungleMist > 0.1 ? 'TROPICAL JUNGLE · DENSE MIST' : 'LOWER MARKET · ALWAYS LIT') :
            state.transitioning ? (state.isDayInterval ? 'SUNRISE' : 'SUNSET') :
                (daylight > 0.5 ? 'DAY' : 'NIGHT') + (inside ? ' · GREENHOUSE MIST' : ' · CLEAR SKY')) +
            '  |  F: FLASHLIGHT ' + (this.flashlightEnabled ? 'ON' : 'OFF');
        if (!ocean && this.status.textContent !== statusText) this.status.textContent = statusText;
        const sunText = state.transitioning ?
            (state.isDayInterval ? 'Sunrise' : 'Sunset') : daylight > 0.5 ? 'Daytime' : 'Nighttime';
        if (this.sunStatus.textContent !== sunText) this.sunStatus.textContent = sunText;
    }
}
