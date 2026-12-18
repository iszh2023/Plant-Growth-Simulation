const WorldClock = {
    cycleSeconds: 600,
    startMinutes: 8 * 60,

    minutesAt(seconds) {
        return Math.floor(this.startMinutes + seconds / this.cycleSeconds * 1440 + .000001) % 1440;
    },

    atTime(seconds, minutes) {
        const day = Math.floor(seconds / this.cycleSeconds);
        const fraction = ((minutes - this.startMinutes + 1440) % 1440) / 1440;
        return (day + fraction) * this.cycleSeconds;
    }
};

if (typeof module !== 'undefined') module.exports = WorldClock;
