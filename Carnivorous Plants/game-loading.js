const GAME_LOADING_TIPS = [
    ['Did you know?', 'Press G at Market Street Auto to customize your car.'],
    ['Tip', 'Earn coins by growing and selling plants.'],
    ['Did you know:', 'Holding shift makes you faster!'],
    ['Did you know?', 'There are hidden tricks all around the city.'],
    ['HACK:', "You can get into the amusement park without paying! It's something to do with pressing V..."],
    ['Tip:', "Stay on the admins' good side or something will happen..."],
    ['Did you know?', 'Room admins can control other players and kick them from the server.'],
    ['Tip', 'Order plants on your TV at home. A courier will deliver them to your porch.'],
    ['Why not?', 'Try driving your car into the underground lake.'],
    ['Why not?', 'Try teleporting while you’re in your car.'],
    ['Did you know?', 'There’s another city aboveground. Can you figure out how to get there?'],
    ['Why not?', 'Try exploring the ocean.'],
    ['Have you ever wondered?', 'Why is there a shovel at the back of the plant shop?'],
    ['Why not?', 'Try parkour on the rooftops.'],
    ['Did you know?', 'There’s a luxury hotel somewhere in the game. See if you can find it.'],
    ['Tip:', "Don't crash into civilians!"],
    ['Tip:', "Don't park your car in the middle of the road!"],
    ['Tip:', 'Fullscreen for a better experience!'],
    ['Did you know:', 'Your license plate number is based on the time you joined the server!'],
    ['Did you know:', 'New updates every week!'],
    ['Did you know:', "If you join an admin's server, you're in luck!"],
    ['Did you know:', 'Share this game for free money!'],
    ['Tip:', 'Earn up to 10,000 coins with a secret pitcher plant...'],
    ['Did you know:', "You can change your car's sensitivity at Market Street Auto!"],
    ['Did you know:', 'R to look back in your car!'],
    ['Did you know:', "You can steal people's cars and houses with keys! They're just waiting for you on the sidewalk!"],
    ['Why not:', "Try to gain access to you neighbor's house with a key, then put a plant on their floor! Wait until nitghttime for something to happen..."],
    ['Why not:', 'Try to find all the ways to ragebait an NPC! >:D']
];

const GameLoading = {
    current: null,
    deadlineKey: 'cp_loading_deadline',
    tipIndex: Math.floor(Math.random() * GAME_LOADING_TIPS.length),

    async run(task, deadline = Date.now() + 30000) {
        if (this.current) return false;
        const overlay = document.getElementById('game-loading');
        const loading = {
            deadline,
            error: null,
            reloading: false,
            check() {
                if (this.error) throw this.error;
                if (Date.now() >= this.deadline) throw new Error('Game loading timed out');
            },
            async checkpoint() {
                this.check();
                await new Promise(resolve => setTimeout(resolve, 0));
                this.check();
            }
        };
        this.current = loading;
        const priorFocus = document.activeElement;
        const screens = document.querySelectorAll('body > .screen:not([inert]), #load-game-dialog:not([inert])');
        for (const screen of screens) screen.inert = true;
        const [label, text] = GAME_LOADING_TIPS[this.tipIndex];
        this.tipIndex = (this.tipIndex + 1) % GAME_LOADING_TIPS.length;
        const tip = overlay.querySelector('.game-load-tip');
        tip.querySelector('strong').textContent = label;
        tip.querySelector('p').textContent = text;
        overlay.hidden = false;
        overlay.focus();
        overlay.classList.remove('load-failed');
        const failure = overlay.querySelector('.game-load-failure');
        failure.hidden = true;
        const menu = overlay.querySelector('button');
        menu.onclick = () => {
            sessionStorage.removeItem('cp_pending_collection');
            sessionStorage.removeItem(this.deadlineKey);
            location.reload();
        };

        let timer;
        try {
            const timeout = new Promise((_, reject) => {
                timer = setTimeout(() => reject(new Error('Game loading timed out')), Math.max(0, deadline - Date.now()));
            });
            return await Promise.race([timeout, (async () => {
                // Let the browser paint before starting the synchronous scene-building work.
                loading.check();
                await new Promise(resolve => setTimeout(resolve, 32));
                loading.check();
                return task(loading);
            })()]);
        } catch (error) {
            loading.error = error;
            console.error('Game load failed:', error);
            overlay.classList.add('load-failed');
            failure.hidden = false;
            menu.focus();
            return false;
        } finally {
            clearTimeout(timer);
            if (!loading.error && !loading.reloading) {
                this.current = null;
                overlay.hidden = true;
                for (const screen of screens) screen.inert = false;
                if (priorFocus?.getClientRects().length) priorFocus.focus();
            }
        }
    }
};
