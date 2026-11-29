# Project Expansion Game Concept

[GDD index](README.md)

**Status:** Initial draft.

## Premise

Project Expansion is a cooperative, semi-idle MMORPG set in a postapocalyptic medieval fantasy world. Humanity begins with one last surviving village on each server. Beyond it lies a broken, randomly generated wilderness infested with monsters and mutated creatures of all kinds.

Players explore this world to find food, artifacts, and resources. By working together, they sustain their community, expand their state, and restore ruined settlements into new footholds for humanity.

## World generation

The world is randomly generated with predefined patches and structures placed within it, similar to Minecraft's approach to structures.

## World time and NPC schedules

One full in-game day lasts roughly a couple of real-world hours. Daytime occupies 75% of the cycle, and nighttime occupies 25%.

NPCs follow daily schedules that include sleeping, working, eating, and leisure activities.

## Player activities

Each player has a single character. Players choose destinations by marking spots on a map. Their characters travel toward those locations, explore along the way, and fight automatically. Players intervene to manage inventory and interact with NPCs, including wandering traders.

Cooperation centers on gathering supplies, developing settlements through land purchases and construction, and helping stranded characters.

## Character progression

Characters are not restricted by class. Players shape their character's build by allocating stat points and choosing skills from any discipline. The maximum level is 20, and each level gained grants stat points. Any character can learn any skill with the required stats and skill points (SP). Slaying monsters earns SP; basic skills are available in the village, while special or high-level skills can be learned through combat, exploration, books, scrolls, and recipes.

Stats also determine skill effectiveness. For example, a warrior can learn Fireball, but it deals little damage without sufficient intellect.

See [Character progression](character-progression.md) for the progression and skill learning design.

## Core loop

1. Prepare for a journey, choose a destination, and set simple behavior rules.
2. Travel, explore, and fight automatically, including while offline.
3. Review discoveries, manage inventory, and interact with NPCs.
4. Bring food, artifacts, and resources back to a settlement to prepare for further journeys and development.
5. Buy land and build on it to develop existing settlements or help restore a ruined village or town.
6. Use these footholds to explore farther into the world.

## Automated adventuring

Characters continue traveling, exploring, and fighting while their players are offline. Players guide their journeys through destination choices and simple rules rather than controlling every movement or attack.

Inventory rules let players choose what happens when their bags are full. Supported behaviors include replacing lower-value items and returning to a village.

## Offline routines and reports

Players can configure offline behavior through macros that describe a sequence of actions for their character to perform. Routines can cover buying supplies, crafting, cooking meals for other players, and selling goods.

For example, a player can set a routine to buy supplies, forge 10 swords, and list the swords on the market. Another player can configure their character to cook meals for other players while offline.

At the next login, the player receives a summary note reporting what their character bought, crafted, and sold, including quantities, spending, sales income, and profit.

If supplies, funds, storage space, or market demand are insufficient to continue an offline routine, the routine stops and the player is notified. The routine takes no further action until the player decides what to do next.

## Dungeons and parties

Players can discover dangerous dungeons while exploring the world. Solo dungeon exploration is doomed to fail. Players can form parties and explore dungeons together, making cooperation essential to tackling these locations.

## Food and starvation

Exploration consumes food, so players need food supplies for their journeys. Low food supplies cause severe debuffs. Prolonged starvation eventually causes death. Revival uses the same rescue process as combat defeat: the body must be carried to the nearest village church.

## Player encounters and assistance

Characters can encounter and help other players during exploration, including while their players are offline. Players can enable a setting named "Share consumables and help others" to let their character share consumables and assist others automatically.

When a stranger helps a character, the helper leaves a contact note identifying them so the recipient can get in touch later. The recipient can thank the helper, share resources or information, or simply ignore the note. Returning the favor is optional.

## Player duels

Players can challenge other players to a nonlethal duel. The first participant reduced to 1 HP loses, and the duel ends. Duel damage cannot reduce a participant below 1 HP or kill them.

## Settlement progression

Each server starts with a single surviving village shared by its players. As players discover the ruins of other villages and towns, they can help restore them by buying land and building on it.

Restored settlements serve as forward bases for exploration. Players can continue their journeys from these footholds instead of repeatedly traveling the entire route from the starting village. The community can therefore grow beyond its initial refuge into a network of settlements.

See [Settlements and housing](settlements.md) for personal housing, population-driven expansion, and abandoned plots.

## Danger and rescue

The intended survival tone is danger with recovery. Exploration can produce setbacks, but players should have a path to recover and continue rebuilding.

A character defeated in combat or dead from starvation remains at their location and needs rescue. Both use the same rescue process during online and offline adventuring.

To rescue a stranded character, another player must travel to their location, pick them up, and carry them back to the nearest village church for revival. The stranded player can declare a reward for the rescue.

Alternatively, the stranded player can pay an NPC to make the same rescue journey and bring them to the nearest village church. NPC rescue is an expensive fallback with a very high cost.

## Crafting

Crafting requires a recipe and resources. Recipes only need to be obtained once and can be reused for later crafts. Equipment up to and including A-grade needs no specific parts; S-grade equipment also requires parts obtained from monsters. Potions and dishes require recipes and resources.

See [Crafting and item grades](crafting.md) for recipe sources and the grade progression from No-grade to Heroic.
