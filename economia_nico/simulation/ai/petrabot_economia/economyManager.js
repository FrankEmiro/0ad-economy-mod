import * as filters from "simulation/ai/common-api/filters.js";
import { aiWarn } from "simulation/ai/common-api/utils.js";
import { AttackPlan } from "simulation/ai/petrabot_economia/attackPlan.js";
import { ConstructionPlan } from "simulation/ai/petrabot_economia/queueplanBuilding.js";

/**
 * Economy manager: the bridge between Petra and the Economy Mod (denarii).
 * The Economy Mod is not modified: the bot only sends the same commands as the mod's buttons,
 * and reads its treasury (the resource "denari"). If the mod changes, only this file changes.
 *
 * Every unit costs a daily wage. The bot checks how many days of wages
 * its treasury can pay, and follows four simple rules:
 *
 *   POOR  (less than 2 days of wages): taxes 25 %, stop training new soldiers.
 *   NORMAL:                            taxes 10 %, train normally.
 *   RICH  (more than 4 days of wages): no taxes, buy missing resources at the market.
 *   WAR   (enemies at home, or an attack on the march): no taxes on warriors, hire mercenaries if money allows.
 *
 * Food comes first: people eat every day, so the bot keeps a reserve, builds farms early,
 * stops training when food is short, reaches the town phase early and sells its surplus.
 *
 * And three strategic habits:
 *   - attacks aim at the enemy market first (it is the enemy's income);
 *   - a second market is built once the bot has two civic centres;
 *   - when rich, the bot bribes wounded enemy soldiers inside its territory.
 *
 * Like a human, the bot cannot swap one resource directly for another:
 * Petra's bartering always goes through denarii (see sellThroughMoney).
 *
 * Set DEBUG to true to follow every decision in interestinglog.html.
 */
const DEBUG = false;

/** The Economy Mod lets a bot in only if it announces itself at the start of the match. */
const ANNOUNCE_COMMAND = { "type": "economia-bot" };

/** The money of the Economy Mod. */
export const MONEY = "denari";

// Thresholds, in days of wages.
const POOR_DAYS = 2;
const RICH_DAYS = 4;
const RESERVE_DAYS = 3;  // always kept before hiring a mercenary or bribing

// Food and wood eaten or burnt in one day (from the mod, Barter_vita.js). First matching class wins.
const FOOD = [
	["Hero", 8], ["Elephant", 15], ["Ship", 8], ["Champion", 6],
	["Siege", 4], ["Cavalry", 6], ["Infantry", 4], ["Human", 3]
];
const FOOD_DAYS = 6;       // food reserve we aim at, in days
// From the town phase on somebody is always on stone and metal while the stock is low (they pay for the phases, the upgrades, the champions and the siege engines).
const MINE_SHARE = { "stone": 0.08, "metal": 0.14 };
const MINE_STOCK = 400;    // below this stock the minimum share of miners applies
const FOOD_DAYS_MIN = 2;   // below this we stop training: with a small stock food costs more than a wage
const SELL_KEEP = 300;     // never sell below this stock
const SELL_AMOUNT = 100;
const SELL_DAYS = 8;       // sell surplus while the treasury is below this many days of wages

// Daily wage of each kind of unit (from the mod, Barter_vita.js). First matching class wins.
const WAGES = [
	["Hero", 25], ["Elephant", 16], ["Ship", 14], ["Champion", 14],
	["Siege", 10], ["Cavalry", 10], ["Infantry", 7], ["Human", 5]
];

// Values the mod accepts.
const TAX_GROUPS = ["lavoratori", "mercanti", "guerrieri"];  // workers, merchants, warriors
const MERCENARY = "piedi";        // infantry mercenary
const MERCENARY_PRICE = 60;
const BUY_AMOUNT = 100;
const GOODS = ["food", "wood", "stone", "metal"];
const BRIBE_WAIT = 60;            // seconds between two bribes (rule of the mod)
const BRIBE_MAX_HEALTH = 0.5;     // only soldiers below half health (they are cheaper)
const BRIBABLE = ["Infantry", "Cavalry", "Champion"];

/** Writes a line in interestinglog.html when DEBUG is true. */
function debug(gameState, text)
{
	if (DEBUG)
		aiWarn("[Economy P" + PlayerID + " " + Math.round(gameState.ai.elapsedTime) + "s] " + text);
}

/**
 * Barter for a player inside the economy: sell `amount` of `sell` for denarii,
 * then spend the same amount of denarii on `buy`. Used by tradeManager.js.
 */
export function sellThroughMoney(gameState, market, buy, sell, amount)
{
	market.barter(MONEY, sell, amount);
	market.barter(buy, MONEY, amount);
	debug(gameState, "barter through denarii: " + amount + " " + sell + " -> denarii -> " + buy);
}

export function EconomyManager(config)
{
	this.Config = config;
	this.announced = false;    // announced to the Economy Mod once
	this.saleOn = false;       // automatic sale switched on once
	this.taxes = {};           // last tax sent for each group
	this.held = {};            // training queues on hold
	this.lastBribe = -BRIBE_WAIT;
	this.situation = "";       // last situation written in the log
	aimAttacksAtMarkets();
}

EconomyManager.prototype.update = function(gameState, queues)
{
	if (gameState.ai.playedTurn % 5 != 0)
		return;

	const treasury = gameState.getResources()[MONEY];
	if (treasury === undefined)
		return;  // the Economy Mod is not active

	const wages = Math.max(this.dailyWages(gameState), 1);
	const days = treasury / wages;
	const poor = days < POOR_DAYS;
	const rich = days > RICH_DAYS;
	const war = this.atWar(gameState);
	const market = gameState.ai.HQ.canBarter && this.findBuilding(gameState, "Barter");
	this.logSituation(gameState, treasury, wages, days, poor, rich, war);

	this.announce(gameState);
	this.turnSaleOn(gameState);
	this.setTaxes(gameState, poor, rich, war);
	this.holdTraining(gameState, treasury, wages);
	if (market && days < SELL_DAYS)
		this.sellSurplus(gameState, market);

	// Food first: a hungry worker is slow and a hungry soldier deserts.
	if (market && days > POOR_DAYS)
		this.buyFood(gameState, market, treasury - wages * POOR_DAYS);

	if (!poor)
		this.buildSecondMarket(gameState, queues);

	// Mercenaries cost money at once and every day: only with a market behind us and a real attack to stop.
	if (market && (gameState.ai.HQ.defenseManager.armies.length || rich && war) && treasury > wages * RESERVE_DAYS + MERCENARY_PRICE)
		this.hireMercenary(gameState);
	else if (rich)
		this.buyMissingResource(gameState);

	if (rich)
		this.bribeWoundedEnemy(gameState, treasury - wages * RESERVE_DAYS);
};

/** What all our units earn in one day. */
EconomyManager.prototype.dailyWages = function(gameState)
{
	let total = 0;
	for (const ent of gameState.getOwnUnits().values())
	{
		const wage = WAGES.find(([unitClass]) => ent.hasClass(unitClass));
		if (wage)
			total += wage[1];
	}
	return total;
};

/** True if enemies are at home or one of our armies is on the march (a plan still in preparation is not war). */
EconomyManager.prototype.atWar = function(gameState)
{
	const HQ = gameState.ai.HQ;
	if (HQ.defenseManager.armies.length)
		return true;
	return Object.values(HQ.attackManager.startedAttacks).some(attacks => attacks.length > 0);
};

/** Logs the situation only when it changes (poor / normal / rich, at war or not). */
EconomyManager.prototype.logSituation = function(gameState, treasury, wages, days, poor, rich, war)
{
	const situation = (poor ? "POOR" : rich ? "RICH" : "NORMAL") + (war ? " + WAR" : "");
	if (situation == this.situation)
		return;
	this.situation = situation;
	debug(gameState, situation + ": treasury " + Math.round(treasury) + ", wages " + wages +
		"/day, " + days.toFixed(1) + " days of wages");
};

/** Tell the Economy Mod that this bot knows the economy. */
EconomyManager.prototype.announce = function(gameState)
{
	if (this.announced)
		return;
	this.announced = true;
	if (!ANNOUNCE_COMMAND)
	{
		debug(gameState, "no announce command yet: the Economy Mod may ignore this bot");
		return;
	}
	Engine.PostCommand(PlayerID, ANNOUNCE_COMMAND);
	debug(gameState, "announced to the Economy Mod");
};

EconomyManager.prototype.turnSaleOn = function(gameState)
{
	if (this.saleOn)
		return;
	Engine.PostCommand(PlayerID, { "type": "economia-vendita", "attiva": true });
	this.saleOn = true;
	debug(gameState, "automatic sale of surplus: on");
};

EconomyManager.prototype.setTaxes = function(gameState, poor, rich, war)
{
	let rate = 0.1;
	if (poor)
		rate = 0.25;
	else if (rich)
		rate = 0;
	// Taxes are paid on food and wood: when food is scarce (and dear) a tax means hunger.
	if (gameState.getResources().food < this.dailyConsumption(gameState).food * 3)
		rate = 0;

	for (const group of TAX_GROUPS)
	{
		// At war, untaxed warriors have better morale and fight better.
		const groupRate = war && group == "guerrieri" ? 0 : rate;
		if (this.taxes[group] === groupRate)
			continue;
		Engine.PostCommand(PlayerID, { "type": "economia-tassa", "gruppo": group, "aliquota": groupRate });
		this.taxes[group] = groupRate;
		debug(gameState, "tax " + group + ": " + Math.round(groupRate * 100) + " %");
	}
};

/** What our people consume in one day. */
EconomyManager.prototype.dailyConsumption = function(gameState)
{
	const total = { "food": 0, "wood": 0 };
	for (const ent of gameState.getOwnUnits().values())
	{
		const food = FOOD.find(([unitClass]) => ent.hasClass(unitClass));
		if (!food)
			continue;
		total.food += food[1];
		++total.wood;
	}
	return total;
};

/** Petra does not know that people eat: add the consumption and the missing reserve to the wanted rates. */
EconomyManager.prototype.addConsumption = function(gameState, rates)
{
	const stock = gameState.getResources();
	if (stock[MONEY] === undefined)
		return;
	const day = this.dailyConsumption(gameState);
	rates.food += day.food / 60 + Math.max(0, day.food * FOOD_DAYS - stock.food) / 40;
	rates.wood += day.wood / 60;
	rates[MONEY] = 0;  // nobody can gather denarii

	// In the village phase the starting stock is enough, and food decides how fast we grow.
	if (gameState.currentPhase() < 2)
		return;
	// The missing food reserve is worth more than everything else together: without a minimum nobody would ever mine.
	const scarce = stock.food < day.food * RESERVE_DAYS;
	const total = rates.food + rates.wood + rates.stone + rates.metal;
	for (const res in MINE_SHARE)
		if (stock[res] < MINE_STOCK)
			rates[res] = Math.max(rates[res], total * MINE_SHARE[res] * (scarce ? 0.5 : 1));
};

/**
 * No new mouths while food is short, no new soldiers while money is short.
 * Without food people buy it abroad (the money is lost), then they starve and desert.
 */
EconomyManager.prototype.holdTraining = function(gameState, treasury, wages)
{
	const day = this.dailyConsumption(gameState);
	const hungry = gameState.getPopulation() > 15 && gameState.getResources().food < day.food * FOOD_DAYS_MIN;
	// The town phase opens the market: while we save for it the soldiers wait.
	const saving = gameState.currentPhase() == 1 && !!gameState.ai.HQ.phasing && !gameState.ai.HQ.defenseManager.armies.length &&
		!gameState.isResearching(gameState.getPhaseName(2));
	const hold = {
		"villager": hungry || treasury < wages * 0.5,
		"citizenSoldier": hungry || saving || treasury < wages * POOR_DAYS
	};
	for (const name in hold)
	{
		if (!!this.held[name] !== hold[name])
			debug(gameState, name + (hold[name] ? " training held" : " training resumed"));
		this.held[name] = hold[name];  // read by QueueManager.checkPausedQueues, which pauses the queue
	}
};

/** With a market: buy food when the stock is short, at most three lots at a time. */
EconomyManager.prototype.buyFood = function(gameState, market, money)
{
	let missing = this.dailyConsumption(gameState).food * 3 - gameState.getResources().food;
	for (let i = 0; i < 3 && missing > 0 && money >= BUY_AMOUNT; ++i)
	{
		market.barter("food", MONEY, BUY_AMOUNT);
		missing -= BUY_AMOUNT;
		money -= BUY_AMOUNT;
		debug(gameState, "bought food with " + BUY_AMOUNT + " denarii");
	}
};

/** With a market: turn what we do not need into denarii, the biggest stock first. */
EconomyManager.prototype.sellSurplus = function(gameState, market)
{
	const stock = gameState.getResources();
	const needs = gameState.ai.queueManager.currentNeeds(gameState);
	const foodKeep = this.dailyConsumption(gameState).food * FOOD_DAYS;
	let best;
	let bestSurplus = SELL_AMOUNT;
	for (const res of GOODS)
	{
		if (needs[res] > 0)
			continue;
		const surplus = stock[res] - (res == "food" ? Math.max(foodKeep, SELL_KEEP) : SELL_KEEP);
		if (surplus < bestSurplus)
			continue;
		best = res;
		bestSurplus = surplus;
	}
	if (!best)
		return;
	market.barter(MONEY, best, SELL_AMOUNT);
	debug(gameState, "sold " + SELL_AMOUNT + " " + best);
};

/** Two civic centres or more: a second market (more income, and trade between the two). */
EconomyManager.prototype.buildSecondMarket = function(gameState, queues)
{
	if (gameState.getOwnEntitiesByClass("CivCentre", true).length < 2 ||
		gameState.getOwnEntitiesByClass("Market", true).length != 1 ||
		queues.economicBuilding.hasQueuedUnitsWithClass("Market") ||
		!gameState.ai.HQ.canBuild(gameState, "structures/{civ}/market"))
		return;
	queues.economicBuilding.addPlan(new ConstructionPlan(gameState, "structures/{civ}/market"));
	debug(gameState, "second market queued");
};

/** One infantry mercenary from a civic centre or a market. */
EconomyManager.prototype.hireMercenary = function(gameState)
{
	if (gameState.getPopulation() >= gameState.getPopulationMax())
		return;
	const building = this.findBuilding(gameState, "CivCentre") || this.findBuilding(gameState, "Market");
	if (!building)
		return;
	Engine.PostCommand(PlayerID, { "type": "economia-arruola", "entities": [building.id()], "tipo": MERCENARY });
	debug(gameState, "mercenary hired at building " + building.id());
};

/** Sell denarii at the market for the resource our queues need most. */
EconomyManager.prototype.buyMissingResource = function(gameState)
{
	if (!gameState.ai.HQ.canBarter)
		return;
	const market = this.findBuilding(gameState, "Barter");
	if (!market)
		return;

	const needs = gameState.ai.queueManager.currentNeeds(gameState);
	let mostNeeded;
	for (const res of GOODS)
		if (needs[res] > 0 && (!mostNeeded || needs[res] > needs[mostNeeded]))
			mostNeeded = res;
	if (!mostNeeded)
		return;

	market.barter(mostNeeded, MONEY, BUY_AMOUNT);
	debug(gameState, "bought " + mostNeeded + " with " + BUY_AMOUNT + " denarii");
};

/** Pay a wounded enemy soldier in our territory to change sides. */
EconomyManager.prototype.bribeWoundedEnemy = function(gameState, money)
{
	if (gameState.ai.elapsedTime < this.lastBribe + BRIBE_WAIT)
		return;
	if (gameState.getPopulation() >= gameState.getPopulationMax())
		return;

	for (let player = 1; player < gameState.sharedScript.playersData.length; ++player)
	{
		if (!gameState.isPlayerEnemy(player))
			continue;
		for (const ent of gameState.getEnemyUnits(player).values())
		{
			if (!ent.position() || !ent.hasClasses(BRIBABLE) || ent.hasClass("Hero"))
				continue;
			if (gameState.ai.HQ.territoryMap.getOwner(ent.position()) != PlayerID)
				continue;
			const health = ent.hitpoints() / ent.maxHitpoints();
			if (health > BRIBE_MAX_HEALTH)
				continue;
			// Same price formula as the mod: twice the unit cost, cheaper when wounded.
			const price = Math.ceil(Math.max(ent.costSum(), 50) * 2 * (0.5 + 0.5 * health));
			if (price > money)
				continue;
			Engine.PostCommand(PlayerID, { "type": "economia-corrompi", "target": ent.id() });
			this.lastBribe = gameState.ai.elapsedTime;
			debug(gameState, "bribe sent: enemy unit " + ent.id() + " of player " + player + " for about " + price + " denarii");
			return;
		}
	}
};

/** Our first finished building with this class, or undefined. */
EconomyManager.prototype.findBuilding = function(gameState, buildingClass)
{
	return gameState.getOwnEntitiesByClass(buildingClass, true).filter(filters.isBuilt()).toEntityArray()[0];
};

/**
 * Attacks aim at the enemy market first: without it, the enemy has no income.
 * This changes how Petra picks its target, only for normal (conquest) games.
 * It is installed once, when the first bot starts.
 */
let attacksAimedAtMarkets = false;
function aimAttacksAtMarkets()
{
	if (attacksAimedAtMarkets)
		return;
	attacksAimedAtMarkets = true;

	const petraTargetFinder = AttackPlan.prototype.defaultTargetFinder;
	AttackPlan.prototype.defaultTargetFinder = function(gameState, playerEnemy)
	{
		const victory = gameState.getVictoryConditions();
		if (!victory.has("wonder") && !victory.has("regicide") && !victory.has("capture_the_relic"))
		{
			const markets = gameState.getEnemyStructures(playerEnemy).filter(filters.byClass("Market"))
				.filter(this.isValidTarget, this);
			if (markets.hasEntities())
			{
				debug(gameState, "attack target: market of player " + playerEnemy);
				return markets;
			}
		}
		return petraTargetFinder.call(this, gameState, playerEnemy);
	};
}

/** Saved with the match: without it a player who rejoins would compute different orders (out of sync). */
EconomyManager.prototype.Serialize = function()
{
	return {
		"announced": this.announced,
		"saleOn": this.saleOn,
		"taxes": this.taxes,
		"held": this.held,
		"lastBribe": this.lastBribe,
		"situation": this.situation
	};
};

EconomyManager.prototype.Deserialize = function(data)
{
	for (const key in data)
		this[key] = data[key];
};
