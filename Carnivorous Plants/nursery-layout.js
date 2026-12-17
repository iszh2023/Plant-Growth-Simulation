// Keep the in-game nursery footprints and the multiplayer privacy rule in sync.
const NurseryLayout = {
    market: { x: -25, y: -18, z: 0 },
    workplace: { x: 30, z: -34, width: 34, depth: 42, eaveHeight: 5.5, roofRise: 1.8 },
    overflow: { x: -3.6, z: -90.5, width: 44, depth: 50, roofHeight: 7.5 },
    privateAt([x, y, z]) {
        const { market, workplace, overflow } = this;
        const height = y - market.y;
        if (height < -.6 || height >= overflow.roofHeight) return false;
        const within = (room, dx, dz) => dx <= room.width / 2 + .12 && dz <= room.depth / 2 + .12;
        const nurseryX = Math.abs(x - (market.x + workplace.x));
        const nurseryZ = Math.abs(z - (market.z + workplace.z));
        const roofHeight = workplace.eaveHeight + workplace.roofRise * (1 - nurseryX / (workplace.width / 2));
        return (height < roofHeight && within(workplace, nurseryX, nurseryZ)) ||
            within(overflow, Math.abs(x - overflow.x), Math.abs(z - overflow.z));
    }
};

if (typeof module !== 'undefined') module.exports = NurseryLayout;
