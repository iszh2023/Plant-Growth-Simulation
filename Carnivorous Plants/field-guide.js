// Player-facing reference content for the H menu.
const FIELD_GUIDE_CHAPTERS = [
    {
        id: 'first-day',
        title: 'Your first day',
        body: `
            <p>City Life Sim gives you a greenhouse district, a working nursery, and a city to explore. Start a collection if you want to keep your progress. A collection name, starting budget, and care difficulty are enough to get started.</p>
            <ol>
                <li><strong>Get your bearings.</strong> Click the world to look around. Open Travel with <kbd>T</kbd> and choose <strong>Greenhouse gardens</strong> to see the surface district or <strong>Below-lake plaza</strong> to explore the lower market.</li>
                <li><strong>Start with free seeds.</strong> Choose <strong>Your nursery</strong>, then press <kbd>E</kbd> at the seed drawer to collect a tray. Aim at the matching labeled bench and press <kbd>E</kbd> to sow.</li>
                <li><strong>Go shopping.</strong> Visit <strong>Root &amp; Trap</strong> for plants you can take home. Pick one up with <kbd>G</kbd>, then pay with <kbd>E</kbd> at the checkout.</li>
                <li><strong>Earn your next purchase.</strong> Check the daily jobs board outside the nursery. Grow plants for the sales counter, fill an order for a visitor, or explore the lower world for coins.</li>
                <li><strong>Explore the city.</strong> Stop by <strong>Home</strong>, grab something to eat at <strong>Corner Café</strong>, or spend a few coins on a visit to <strong>Lantern Pier</strong>.</li>
            </ol>
            <p>Read the prompt in the middle of the screen before interacting. <kbd>E</kbd> has different uses at a door, a shop counter, a seed tray, and a ride entrance. Move closer and aim directly at the object if the prompt doesn’t appear.</p>
        `
    },
    {
        id: 'controls',
        title: 'Controls',
        body: `
            <table class="field-guide-table" aria-label="Control reference">
                <thead><tr><th scope="col">Control</th><th scope="col">Action</th></tr></thead>
                <tbody>
                    <tr><th scope="row">Mouse</th><td>Click the world to capture the pointer, then move the mouse to look. <kbd>Esc</kbd> releases the pointer.</td></tr>
                    <tr><th scope="row"><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd></th><td>Move forward, left, backward, and right. Arrow keys also move you on foot. Tap <kbd>D</kbd> to drop a held item or balloon. Hold it, or use <kbd>→</kbd>, to move right.</td></tr>
                    <tr><th scope="row"><kbd>Shift</kbd> / <kbd>C</kbd> / <kbd>V</kbd></th><td>Hold Shift to sprint. Press <kbd>C</kbd> to crouch or stand up on land and to dive in water. Press <kbd>V</kbd> in a clear spot to summon your car nearby. Look at the car and press <kbd>E</kbd> to drive with the chase camera.</td></tr>
                    <tr><th scope="row"><kbd>Space</kbd> / <kbd>Caps Lock</kbd></th><td>Jump on land. Caps Lock toggles flight on the surface. In flight, Space gains altitude. In the ocean, Space returns you to the tunnel entrance.</td></tr>
                    <tr><th scope="row"><kbd>E</kbd></th><td>Use the prompt you’re aiming at. Open a door, buy or sell, talk, sow or harvest seeds, feed a bug to a plant, pick up dropped gear, enter a vehicle, or join a ride. Look at a beanbag and press E to sit. Press E again to get up. When holding food or a drink, E consumes it.</td></tr>
                    <tr><th scope="row"><kbd>G</kbd></th><td>Pick up a pot, place a paid plant, catch bugs, or use a propagation station. From the driver’s seat near the garden gate, G operates the gate.</td></tr>
                    <tr><th scope="row"><kbd>Z</kbd> / <kbd>Y</kbd> / <kbd>K</kbd></th><td>Stow a carried item or open your backpack with Z. Y switches the watering tool between can and gun when held, or opens your car trunk. Inspect your keyring with K.</td></tr>
                    <tr><th scope="row">Watering tool</th><td>Buy it for 50 coins next to the shovel at Root &amp; Trap. Aim at a plant and press <kbd>E</kbd> for 1.1× growth for three seconds. In gun mode you can also spray people, and they can splash you back.</td></tr>
                    <tr><th scope="row"><kbd>R</kbd></th><td>While driving, switch between looking behind the car and the normal driving camera.</td></tr>
                    <tr><th scope="row"><kbd>Q</kbd></th><td>Take out the bat, then press Q to swing. Put it away with Z. Anyone you hit can get back up and shove you. Aim at glass to shatter it, furniture to send it tumbling, or water to make ripples. Breaking someone else’s car or building windows can start a police chase with a 10-coin fine for each broken pane if caught.</td></tr>
                    <tr><th scope="row"><kbd>F</kbd> / <kbd>T</kbd> / <kbd>H</kbd></th><td>Toggle the flashlight, open Travel, or open this guide. The fullscreen control is in the game window.</td></tr>
                </tbody>
            </table>
            <p>Flight is a surface movement option. Keep an eye on your height when switching it off. On foot in the ocean, look in the direction you want to swim, then hold <kbd>W</kbd>. Vehicle controls and underwater routes have separate chapters below.</p>
            <p>When the sandbox toolbar is available, <strong>Player jump height</strong> adjusts ordinary Space jumps. At 0× jumping is disabled. At 12× you can jump from ground level to above the roof of Whiteglass. Move the slider to choose a height and use the adjacent <strong>Reset</strong> button for the normal 1× jump.</p>
        `
    },
    {
        id: 'items',
        title: 'Hands, backpack, and drops',
        body: `
            <p>Your hands generally carry one thing at a time. Read the item’s prompt to see whether it’s a paid plant, a seed tray, a beetle, a tool, or a tray of clones. A balloon can be carried alongside the item in your hands.</p>
            <h3>Backpack and trunk</h3>
            <p>Press <kbd>Z</kbd> to stow a carried item. With empty hands, press <kbd>Z</kbd> to open the 25-slot backpack and select something to retrieve. Stow the complimentary first-class suitcase to expand that to 35 slots. Stowed plants and clone trays pause their growth. Pay for shop plants before storing them. Near your own vehicle, <kbd>Y</kbd> opens the trunk for plant and seed cargo.</p>
            <h3>Set something down</h3>
            <p>Look at a clear spot and tap <kbd>D</kbd> to drop what you’re holding. Aim at a dropped tool, seed tray, bug, or balloon and use <kbd>E</kbd> to pick it up. Use <kbd>G</kbd> for a potted plant. If you’re carrying an item and a balloon, the held item drops first. Unpaid shop stock goes back to its shelf.</p>
            <p>Use <kbd>G</kbd> when you want to place a plant deliberately on a nursery bench. For permanent disposal, bring the item you want to discard to a labeled trash bin and follow its <kbd>E</kbd> prompt.</p>
        `
    },
    {
        id: 'travel',
        title: 'Map and Travel destinations',
        body: `
            <p>Press <kbd>T</kbd> or click <strong>Travel</strong>. On foot, you arrive at an entrance or trailhead. From your own driver’s seat, your car and its cargo travel with you. Pay for shop stock before leaving and sow or return any complimentary seed tray at the nursery before traveling.</p>
            <h3>Surface destinations</h3>
            <ul>
                <li><strong>Greenhouse gardens</strong> and <strong>Sunlit lake shore</strong> lead to the plant houses and the lake. The marked east path connects the gardens to the city gate.</li>
                <li><strong>Market Street</strong> lands outside that gate. <strong>Home</strong> arrives at your porch, and <strong>Market Street Auto</strong> brings you to the garage and service bay.</li>
                <li><strong>Market Street Supermarket</strong> and <strong>Corner Café</strong> take you to the shop entrances.</li>
                <li><strong>Lantern Pier</strong> arrives outside the ticket gate. <strong>Lantern City Airport</strong> arrives at the departures building.</li>
            </ul>
            <h3>Below the lake</h3>
            <ul>
                <li><strong>Below-lake plaza</strong> is the lower world’s crossroads. Find the market, nursery, and paths out to the rainforest from here.</li>
                <li><strong>Root &amp; Trap</strong> is the botanical department store. <strong>Your nursery</strong> has the daily jobs board, growing benches, seed drawer, and propagation equipment. <strong>Backup greenhouse</strong> takes you to the overflow benches directly.</li>
                <li><strong>Rainforest trail</strong> reaches the jungle entrance. <strong>Rock tunnel approach</strong> puts you near the walking route into the ocean. <strong>Blue ocean</strong> arrives in the swimming area.</li>
            </ul>
            <p>The lake is also a physical route between the gardens and the lower world. For the return trip, choose a surface destination in Travel. Use the airport for travel between the city and Meadow Airport.</p>
        `
    },
    {
        id: 'plant-care',
        title: 'Greenhouses, plant families, and seasons',
        body: `
            <p>The garden’s greenhouses show what different plants look like as they grow. Find <strong>Cephalotus</strong> and <strong>Darlingtonia</strong> in the cool-bog greenhouse as well as at the store and seed drawer. Nepenthes grow pitchers and may develop long vines. Sarracenia and cobra lilies grow upright traps. Venus flytraps snap shut, while sundews and butterworts catch food on sticky leaves.</p>
            <p>Tropical fern, monstera, rainforest palm, and bromeliad are ornamental plants. Grow them and make room for their foliage. Save beetles for carnivorous plants.</p>
            <h3>Read the environment display</h3>
            <p>The game shows the day, time, temperature, light, and humidity. A game day is about ten minutes of active play. The growing and cool seasons each last three game days. Nights reduce surface daylight, while the lower world has its own lighting.</p>
            <p>In the cool season, many temperate plants slow down and shed old foliage. A living crown can stay behind through dormancy and grow again when conditions change. Nepenthes, sundews, Cephalotus, and tropical foliage follow their own growth rules. Hamata seedlings grow more slowly and carry the seedling loss risk shown in your difficulty settings.</p>
        `
    },
    {
        id: 'plant-shop',
        title: 'Root & Trap department store',
        body: `
            <h3>How to buy a plant</h3>
            <ol>
                <li>Read the section signs and aim at the pot you want. Press <kbd>G</kbd> to pick it up and see the price.</li>
                <li>Take it to the checkout and press <kbd>E</kbd> to pay. To change your mind, press <kbd>G</kbd> while holding the unpaid plant.</li>
                <li>Carry the paid plant to a growing space, store it with <kbd>Z</kbd>, or load it into your car if you’re transporting several items.</li>
            </ol>
            <h3>What the twelve departments stock</h3>
            <ul>
                <li><strong>Venus flytraps, Nepenthes Hamata, and Cephalotus.</strong> Look in these rooms for their named species.</li>
                <li><strong>Cool Bog &amp; Cobra Lilies</strong> has purpurea, other Sarracenia, and Darlingtonia. <strong>Butterworts &amp; Sundews</strong> has sticky-leaved species.</li>
                <li><strong>Vines &amp; Large Mature Plants</strong> carries larger Nepenthes. <strong>Baby Plants</strong> has seedlings you can raise yourself.</li>
                <li><strong>Flowering</strong> stock carries a 15-coin premium. <strong>Seed Grown</strong> stock carries a 5-coin premium and gets one 50% roll for permanent 1.5× growth. <strong>Variegated</strong> stock has patterned foliage.</li>
                <li><strong>Pest Rescue</strong> stocks infested plants at a reduced base price. <strong>Tropical Foliage</strong> carries fern, monstera, palm, and bromeliad.</li>
            </ul>
            <p>Most shop stock is cloned unless the label says <strong>Seed Grown</strong>. The glowing mystery gift offers a 15-coin plant when you have empty hands. Prices shown at checkout reflect your care difficulty and the individual plant’s traits.</p>
        `
    },
    {
        id: 'nursery',
        title: 'Nursery benches, overflow, and sales',
        body: `
            <p>Take a paid pot to the main nursery. Aim at an empty marked spot on its matching bench and press <kbd>G</kbd>. Inspect the sign if the prompt asks you to use a different bench. You can lift the same pot again with <kbd>G</kbd> to move it or bring it to the sales counter.</p>
            <h3>Backup greenhouse</h3>
            <p>Take the marked stairs at the back of the main nursery or use the <strong>Backup greenhouse</strong> destination. It has full-spectrum lighting and 126 slots that accept different species. When more than 63 overflow spots are occupied, the largest plants are sold automatically. Watch the overflow notices before moving a large batch of prized plants there.</p>
            <h3>What a plant sells for</h3>
            <p>Bring a living, mature plant to the nursery sales counter and press <kbd>E</kbd>. Adult plants gain one coin of value for every 30 seconds they spend in either nursery. An open flower adds 15 coins before the sale cap. Provenance, growth, and health also affect value.</p>
            <table class="field-guide-table" aria-label="Normal resale caps">
                <thead><tr><th scope="col">Plant</th><th scope="col">Normal cap</th></tr></thead>
                <tbody>
                    <tr><th scope="row">Hamata</th><td>300 coins</td></tr>
                    <tr><th scope="row">Miranda or Darlingtonia</th><td>100 coins</td></tr>
                    <tr><th scope="row">St Gaya, Sarracenia, or Sarracenia purpurea</th><td>75 coins</td></tr>
                    <tr><th scope="row">Nepenthes pitcher</th><td>50 coins</td></tr>
                    <tr><th scope="row">Cape sundew</th><td>45 coins</td></tr>
                    <tr><th scope="row">Venus flytrap</th><td>25 coins</td></tr>
                </tbody>
            </table>
            <p>Read the live value when you lift a pot for sale. Nursery bonuses take time to accumulate, and a collector’s offer or an auction uses its own pricing.</p>
        `
    },
    {
        id: 'feeding',
        title: 'Bugs, flowers, and mature plants',
        body: `
            <p>Look for beetles on the lower-world trails. Free your hands, aim at a nearby beetle, and press <kbd>G</kbd> to catch it. A large beetle moves faster, so close the distance before trying to grab it.</p>
            <p>Carry the beetle to an appropriate carnivorous plant, aim at its trap or leaves, and press <kbd>E</kbd>. Feeding gives a temporary growth boost. A large beetle gives a stronger boost than a small one. Keep watching the interaction prompt if a plant still has a bug caught on its sticky leaves or in its trap.</p>
            <h3>Getting a flower</h3>
            <p>One large beetle or three small beetles fed to the same plant within five minutes can earn a bloom. Adulthood and the growing season can affect when the flower actually opens. For seed collecting, watch the flower after it opens and harvest when it turns black.</p>
            <p>About one in ten eligible adults blooms naturally per breeding cycle. Earn a bloom by feeding when you want seeds from a specific plant, or look for a plant in the shop’s Flowering department.</p>
            <p>Established plants continue replacing old leaves. Owned adults can also produce offsets over time, even in cycles when they don’t flower. Give the parent room or a free nearby growing spot so a baby has somewhere to appear. Lift a baby with <kbd>G</kbd> when you’re ready to move it.</p>
        `
    },
    {
        id: 'seeds',
        title: 'Sowing and harvesting seeds',
        body: `
            <h3>Complimentary trays</h3>
            <p>At the nursery seed drawer, use <kbd>E</kbd> to take a tray of three seeds. Sow with <kbd>E</kbd> on that species’ matching table. To exchange an unused tray, return it at the drawer and take another. Complimentary seeds stay inside the nursery.</p>
            <h3>Harvested trays</h3>
            <ol>
                <li>Find a black flower that is ready to harvest. Free your hands, aim at it, and press <kbd>E</kbd> before the harvest window closes.</li>
                <li>Carry the six viable seeds to a safe growing surface or compatible bench. Aim with enough space for the whole group and press <kbd>E</kbd> to scatter them.</li>
                <li>Watch for sprouts in about five seconds. Growth to adulthood takes active time and depends on species, the season, and your difficulty.</li>
            </ol>
            <p>Harvested seed plants get twice the base sale value. Each seed also has a 25% chance of variegation, which gives four times the base value. Normal species sale caps still apply. Organize different trays or plantings by leaving room between batches on your benches.</p>
        `
    },
    {
        id: 'propagation',
        title: 'Propagation lab and clones',
        body: `
            <p>The propagation equipment in your main nursery lets you make several new plants from a mature one you own. Check the tube, collection points, humidity tent, and growing bench before starting so you know where to take the tray.</p>
            <ol>
                <li>Carry a living, mature plant to the cloning tube and press <kbd>G</kbd>.</li>
                <li>After about five seconds the robot tweezers begin returning the parent and baby plants. Most batches yield five clones, with a 10% chance of four.</li>
                <li>Collect the parent separately. Pick up the baby tray and use <kbd>G</kbd> at the humidity tent to acclimate it at 90% humidity for about 30 seconds.</li>
                <li>Each clone has a 50% chance of surviving acclimation. Retrieve the finished tray and use <kbd>G</kbd> at a growing table with enough free spots for the survivors.</li>
            </ol>
            <p>Home-grown clones have half the normal base resale value, rounded down to whole coins. Cloning does not create new variegation. Keep the parent if you plan to start another batch.</p>
        `
    },
    {
        id: 'pests',
        title: 'Pest rescue and treatments',
        body: `
            <p>Pest Rescue plants cost half their ordinary base price, rounded up to a whole coin, and grow more slowly while infested. Flowering, seed-grown, and adult nursery premiums are handled separately. Budget for treatment when you compare a rescue plant with a healthy one.</p>
            <ol>
                <li>At Root &amp; Trap, use <kbd>E</kbd> at the pest-care counter. Choose the treatment for the exact species you own. Two uses cost 15 coins and four cost 20 coins.</li>
                <li>Go to the infested plant and aim at it. Press <kbd>E</kbd> when the treatment prompt appears. Each application consumes one matching use.</li>
                <li>Watch the notification after treating. Healthy growth and value return. If pests recur on a previously treated plant, apply another matching dose.</li>
            </ol>
            <p>Earlier treatments can be followed by recurrence. The third treatment protects that plant from future recurrence. The collection saves your remaining uses and the treatment history.</p>
        `
    },
    {
        id: 'money',
        title: 'Coins, collectors, auctions, and jobs',
        body: `
            <p>The wallet pays for nursery purchases, food, repairs, and tickets. Grow plants for the sales counter, complete collector orders, or use the auction table when you want to earn coins from your nursery.</p>
            <h3>Visitor orders and auctions</h3>
            <p>Speak to a nursery visitor with <kbd>E</kbd> to learn what they want. Bring back a matching plant you own and interact again to sell it for the quoted price. Check several visitors if you have a plant ready to sell.</p>
            <p>At the auction table by the nursery entrance, hold an eligible plant and use <kbd>E</kbd> to list it. Five visitors place bids over time. Inspect the table again to see the leading bid. The highest bidder wins, with bids reaching up to twice the usual resale value.</p>
            <h3>Daily jobs board</h3>
            <p>Read the board outside the nursery with <kbd>E</kbd> at the start of the game day to activate the day’s jobs.</p>
            <ul>
                <li>Feed three beetles to the <strong>same plant</strong> for 150 coins.</li>
                <li>Fill two nursery visitor orders for 75 coins.</li>
                <li>Complete an auction for 60 coins.</li>
            </ul>
            <p>The board shows what you have completed and refreshes on the next game day. The lower world also has silver coins worth one coin and gold coins worth five. Walk into them to collect them. A roaming glowing egg in the jungle pays 15 coins if you catch it.</p>
        `
    },
    {
        id: 'city',
        title: 'The city, your house, and public services',
        body: `
            <h3>Getting around</h3>
            <p>Follow the eastern garden path to the perimeter gate and use <kbd>E</kbd> to open it. Shops, the library, homes, public services, and the construction site are laid out along city streets. During the day there are more pedestrians. At night most residents are indoors and roads are quieter. Cars yield to someone in the roadway. After five seconds, a stopped driver may get out and ask you to move or shove you onto the sidewalk.</p>
            <h3>Your house and the keyring</h3>
            <p>Choose <strong>Home</strong> in Travel to reach your own porch across from Market Street Auto. Use <kbd>E</kbd> at the front door. The living-room TV has a plant ordering menu. Pick an item, then return to the porch and press <kbd>E</kbd> at the parcel once it arrives.</p>
            <p>The keyring lists keys you’ve picked up around the neighborhood. Open it with <kbd>K</kbd>. Choose <strong>Show route</strong> for directions to the matching address. Read the confirmation carefully before choosing to give up a key permanently.</p>
            <h3>Police, fire station, and construction</h3>
            <p>Watch for the signed police station and fire station as city landmarks. Every five game days the fire crew responds to a fire at the construction site. You can watch the fire engine arrive and hose it down. When the crew finishes, the site returns to normal. The construction area has a partially built structure and two cranes.</p>
        `
    },
    {
        id: 'food',
        title: 'Hunger, health, groceries, and the café',
        body: `
            <p>The hunger meter is in the corner of the game window. A full bar lasts about three in-game days. When it reaches zero, you lose up to 100 coins and the bar refills to 100%. If your wallet has less than 100 coins, the charge takes the remaining balance. You can buy food before then to top up the bar.</p>
            <p>Every food or drink restores 10 health and has its own handheld model. If your health reaches zero, you lose up to 150 coins and health refills to 100%. Food and drinks you buy go into your hands. Press <kbd>E</kbd> to eat or drink, <kbd>Z</kbd> to stow the item in your backpack, or tap <kbd>D</kbd> to drop it.</p>
            <h3>Where to eat</h3>
            <ul>
                <li><strong>Market Street Supermarket.</strong> Aim at the counter and press <kbd>E</kbd>. Sandwiches, apples, spring water, and orange juice cost 5 coins each and restore 10 percentage points of hunger.</li>
                <li><strong>Corner Café.</strong> Every menu item costs 5 coins and restores 10 percentage points. The café has iced coffee, mocha, Frappuccino, cappuccino, decaf, milk tea, and iced water. Snacks include glazed donuts, chocolate donuts, vanilla ice cream, and cookies.</li>
                <li><strong>Lantern Pier.</strong> Food and drinks at the stalls cost 5 coins and restore 15 percentage points. A balloon is a separate purchase you can carry, drop with <kbd>D</kbd>, and pick up with <kbd>E</kbd>.</li>
                <li><strong>Airliners.</strong> Economy snacks cost 5 coins. Business snacks cost 1 coin and the meal is included. First class has unlimited included meals and can raise health to 150% until you get off.</li>
            </ul>
        `
    },
    {
        id: 'pier',
        title: 'Lantern Pier rides and food stalls',
        body: `
            <p>Take Travel to <strong>Lantern Pier</strong>. Press <kbd>E</kbd> at the entrance or ticket booth. A single visit costs 5 coins and ends when you leave the park. A lifetime pass costs 50 coins and includes access to all rides on later visits.</p>
            <p>Aim at a ride entrance and press <kbd>E</kbd> to join its line. Stay nearby until you board. Use <kbd>E</kbd> to leave the line early or get off a ride. Each ride ends at its exit.</p>
            <h3>Rides to look for</h3>
            <ul>
                <li><strong>Roller coasters.</strong> Skyline Coaster, Timber Run, The Loop, Copper Comet, Harbor Dash, and Pier Switchback.</li>
                <li><strong>Other attractions.</strong> Lantern Wheel, Whirligig, Harbor Carousel, Cloud Drop, Sky Swings, Copper Twister, Tadpole Express, and Midnight Observatory.</li>
            </ul>
            <p>Find snacks and drinks at Pier Snacks, Blue Ribbon Lemonade, the Churro Stand, and Lantern Scoops. The Balloon Cart also sells balloons. Take a break at a bench or visit the Lunch Garden’s round umbrella tables. The park has daytime guests in the queues and on the paths, and a worker collects litter with a grabber around the dining area.</p>
        `
    },
    {
        id: 'pets',
        title: 'Pets and care kits',
        body: `
            <h3>Pet Store</h3>
            <p>Open Travel with <kbd>T</kbd> and choose <strong>Pet Store</strong>. Each pet comes with its care kit. Choose a name when you buy your pet. Biting Hamatas come with their species name.</p>
            <p>Find caged pets at <strong>Your pet yard</strong>. Dogs, cats, and parrots have kits in your house. Press <kbd>E</kbd> at a kit to call your pet to your side, then press it again at the kit to send your pet home. Your cat roams indoors. Your parrot flies around the house or perches on your shoulder. Following pets tuck away in the car and reappear when you get out. They follow you in the airplane, pool, and ocean.</p>
            <p>Press <kbd>G</kbd> to fill a feeder. For dogs and cats, use <kbd>G</kbd> at their kits or look down near them to put food on the ground. Hunger starts at 100% and falls one point per minute of active play. It pauses offline, when you leave the game window, and after 30 seconds without input. At 0%, the pet leaves and a kit space opens for a replacement.</p>
            <h3>Horses</h3>
            <p>First buy a plot of land in Meadow City. Your horse kit includes a stable and saddle. Choose <strong>Your stable</strong> in Travel, approach your horse, and press <kbd>E</kbd> to mount. Ride with <kbd>W</kbd>, <kbd>A</kbd>, <kbd>S</kbd>, and <kbd>D</kbd>, hold <kbd>Shift</kbd> to gallop, and press <kbd>E</kbd> to dismount.</p>
        `
    },
    {
        id: 'cars',
        title: 'Driving, cargo, and the garage',
        body: `
            <h3>On the road</h3>
            <p>Approach your own car and press <kbd>E</kbd> to get in. <kbd>W</kbd> accelerates, <kbd>S</kbd> brakes and reverses, and <kbd>A</kbd> and <kbd>D</kbd> steer. Press <kbd>R</kbd> to look behind the car and press it again to face forward. Stop in an open place before using <kbd>E</kbd> to get out. Near the gardens gate, use <kbd>G</kbd> from the driver’s seat to open it. Watch for parked cars, pedestrians, and traffic.</p>
            <p>Hold <kbd>S</kbd> to light the red brake bar. Press <kbd>F</kbd> while driving or select <strong>Car lights</strong> in the Market Street Auto customizer to toggle the headlights and taillights. The lights turn on automatically at 8:00 PM and off at 8:00 AM.</p>
            <p>Use <kbd>Y</kbd> near your car or while seated to open the trunk. Load plants, seed packets, or clone trays from your hands. Cargo plants pause their growth while transported. Empty your hands to unload a selected item. Press <kbd>T</kbd> while seated to take the car and its cargo with you. On foot, Travel leaves your parked car where you left it.</p>
            <h3>Market Street Auto</h3>
            <p>Park at the garage and press <kbd>G</kbd> to open the customizer. Use <strong>Control Sensitivity</strong> to change how sharply <kbd>A</kbd> and <kbd>D</kbd> steer. This setting is free. Preview the body style, color, size, speed, acceleration, deceleration, grip, and strength. Most upgrades cost 10 coins. Stock takes 10–30 damage per crash, reinforced takes 5–20, and the 30-coin heavy-duty body takes 1. The 100-coin lifetime warranty halves future repair bills.</p>
            <p>Your default plate uses your local join time in six digits. Use <strong>License Plate</strong> to change it for 5 coins per character.</p>
            <p>A collision can damage the car and reduce its speed. Park in the marked service bay, then use <kbd>E</kbd> at the service counter to request a repair. The mechanic walks over and completes the work. Stay clear of the bay until the repair is done.</p>
            <h3>Driving underwater</h3>
            <p>Your own car is amphibious. Drive into the gardens lake and wait until the descent finishes. Underwater, look where you want to go and hold <kbd>W</kbd> to hover in that direction. <kbd>S</kbd> backs away, and <kbd>A</kbd> and <kbd>D</kbd> shift you sideways. Follow the rock tunnel to the ocean. The white roof portal takes you back to the lower lake, and the lake shaft leads back to the gardens. At the rear of the main greenhouse, line up with the marked ramp and hold <kbd>W</kbd> to drive down into backup greenhouse.</p>
        `
    },
    {
        id: 'wilds',
        title: 'Rainforest and ocean exploration',
        body: `
            <h3>Rainforest trails</h3>
            <p>Use <strong>Rainforest trail</strong> in Travel or follow the paths out of the lower plaza. The rainforest has beetles, dense vegetation, and wildlife. Use <kbd>F</kbd> where the path gets dark. Press <kbd>C</kbd> to crouch when a tiger pounces. A hit costs 20 health. If the tiger knocks you down, wait until you recover before moving or traveling.</p>
            <h3>Entering and leaving the ocean</h3>
            <p>Start at <strong>Rock tunnel approach</strong> and follow the tunnel into the blue water, or pick <strong>Blue ocean</strong> in Travel. Swim around coral and watch the schools of fish. The depth readout is useful when you’re moving between the reef floor and the ceiling.</p>
            <p>Look up, down, or diagonally and hold <kbd>W</kbd> to swim that way. Release movement to drift upward, or hold <kbd>Shift</kbd>+<kbd>C</kbd> to descend. If a shark pushes you down to the sand, wait for the shove to end, then swim away. Swim through the white roof circle to return to the tunnel entrance, or press <kbd>Space</kbd> to return from any depth on foot.</p>
        `
    },
    {
        id: 'airport',
        title: 'Airport and flights to the meadow',
        body: `
            <p>Choose <strong>Lantern City Airport</strong> with <kbd>T</kbd>. Pick a fare with <kbd>E</kbd> at security, then follow Terminal A or B to board. Flights go both ways. Use the rear exit after landing. While in Meadow City, <kbd>T</kbd> can get you back to <strong>Meadow Airport</strong>.</p>
            <ul>
                <li><strong>Economy, 10 coins.</strong> Three minutes. Snacks cost 5 coins. You can look out fixed windows.</li>
                <li><strong>Business, 25 coins.</strong> One minute. Use <kbd>E</kbd> at a window to raise or lower its shade. Snacks cost 1 coin, and the included meal restores 10 health.</li>
                <li><strong>First class, 150 coins.</strong> Choose 10 seconds, 30 seconds, one minute, or three minutes with the butler. The suite has a bed, wide window, curtains, a brightness slider, and TV room service. Unlimited gourmet meals are included and restore 10 health each. The 150% health limit lasts until you exit the aircraft. Plants on the TV cost 5 coins. Take the complimentary suitcase and stow it with <kbd>Z</kbd> for 10 extra backpack slots.</li>
            </ul>
            <p>For first-class car travel, drive your car to the signed VIP tunnel on the left side as you face either airport’s front entrance. The gate stops your car at the booth without damage. Stop there, use <kbd>E</kbd> for the pass, and drive through to the aircraft garage. There is space for one car. Step out to enter the private suite, then exit the aircraft after landing. Your car comes with you.</p>
            <h3>Living in Meadow City</h3>
            <p>Explore individual cottages priced from 100 to 5,000 coins, or visit the high-rise condos. Use <kbd>E</kbd> at a cottage’s front door to see its price or open the door after buying it. The cottages have furnished living areas and sit-ready beanbags. Buy a signed plot for 50 coins to plant seeds and place pots there. Property, suitcase capacity, and flights are saved with your collection.</p>
            <h3>Whiteglass Hotel</h3>
            <p>Use <kbd>E</kbd> at the revolving glass door to enter the atrium. If you arrive by car, follow the signed ramp underground. The garage stairs and parking elevator lead to the lobby. Book one or more nights at reception. Use <kbd>E</kbd> at the glass elevator on the east side, choose a floor, then walk out when the doors open. Look out through the glass as you ride, or use the outdoor call button to watch the empty cab descend. Find your reserved room and press <kbd>E</kbd> at its door. Basic rooms cost 10 coins per night, upgraded rooms cost 25, and the VIP suite costs 50. Leave your room by checkout to avoid another night’s charge. Check out or extend your reservation at reception. Parkview Hotel still rents rooms for 10 coins per game day.</p>
            <p>Every Whiteglass room opens onto a private outdoor balcony. Aim at the glass doors and press <kbd>E</kbd>, then walk outside. The VIP suite is entered on floor 9. Upstairs has the full kitchen, bathroom, and a large terrace with a fireplace, fountain, pool, and spa. Take the private staircase down to the lounge and return upstairs to leave. Use the VIP suite TV to call or dismiss the butler.</p>
            <p>Walk or jump into the terrace pool or spa. The pool has a sandy bottom, a coral reef, and tropical fish. Look and use <kbd>WASD</kbd> to swim, press <kbd>C</kbd> to dive, and press <kbd>Space</kbd> to rise. Swim to a ladder and press <kbd>E</kbd> to climb out.</p>
        `
    },
    {
        id: 'saves',
        title: 'Difficulty, autosaves, and resuming',
        body: `
            <p>Choose Easy, Normal, or Hard when you create a collection. Difficulty changes plant growth speed, plant shop pricing, ordinary Hamata seedling risk, and the time between small and large beetle encounters.</p>
            <p class="difficulty-summary"></p>
            <p>The game autosaves a named collection about every five seconds and after many purchases and actions. Click <strong>Save</strong> and wait for the saved message before closing the tab if you want to make sure your latest work has been written. Your plants, inventory, coins, day cycle, propagation batches, and car cargo stay with that collection. Plant growth and the game day resume from the save without offline aging.</p>
            <p>Return to the same game address in the same browser and select your collection. The collection menu reads a small index and loads the full world only when you open its slot. A spinner stays visible while the world loads. If it takes longer than 30 seconds, return to the menu and try opening the collection again. Quick play is useful for practicing before committing to a collection.</p>
        `
    }
];
