// Mod economia, fasi 3, 4 e 5: mercenari, corruzione di soldati e bottino.

const ECONOMIA_PREZZO_MERCENARIO = { "piedi": 60, "cavallo": 90 };
const ECONOMIA_MODELLI_MERCENARIO = {
	"piedi": ["infantry_spearman_b", "infantry_swordsman_b", "infantry_pikeman_b", "infantry_javelineer_b", "infantry_archer_b"],
	"cavallo": ["cavalry_javelineer_b", "cavalry_spearman_b", "cavalry_swordsman_b", "cavalry_archer_b"]
};
const ECONOMIA_PAGA_MERCENARIO = 2;          // il mercenario chiede il doppio
const ECONOMIA_GIORNI_SENZA_PAGA = 3;        // dopo tanti giorni senza paga intera se ne va

const ECONOMIA_CORRUZIONE_VALORE = 2;        // volte il costo del soldato, se e' sano
const ECONOMIA_CORRUZIONE_RIUSCITA = 0.75;
const ECONOMIA_CORRUZIONE_PERSO = 0.25;      // parte persa se fallisce
const ECONOMIA_CORRUZIONE_ATTESA = 60000;    // millisecondi tra due tentativi
const ECONOMIA_CORRUTTIBILI = ["fante", "cavaliere", "campione"];

const ECONOMIA_BOTTINO_MERCATO = 100;

Barter.prototype.EconomiaNemici = function(giocatore, altro)
{
	return QueryPlayerIDInterface(giocatore, IID_Diplomacy).IsEnemy(altro);
};

Barter.prototype.EconomiaMoltiplicatorePaga = function(scheda)
{
	return (scheda && scheda.mercenario ? ECONOMIA_PAGA_MERCENARIO : 1) * this.EconomiaFattorePaga(scheda);
};

Barter.prototype.EconomiaModelloMercenario = function(civ, tipo)
{
	const cmpTemplateManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_TemplateManager);
	return ECONOMIA_MODELLI_MERCENARIO[tipo].map(nome => "units/" + civ + "/" + nome)
		.find(modello => cmpTemplateManager.TemplateExists(modello)) || null;
};

/** Chi puo' arruolare: un proprio centro civico o mercato finito. Solo lettura. */
Barter.prototype.EconomiaStatoArruolo = function(giocatore, ent)
{
	const cmpIdentity = Engine.QueryInterface(ent, IID_Identity);
	const cmpOwnership = Engine.QueryInterface(ent, IID_Ownership);
	if (giocatore <= 0 || !cmpIdentity || !cmpOwnership || cmpOwnership.GetOwner() !== giocatore ||
		Engine.QueryInterface(ent, IID_Foundation) || !Engine.QueryInterface(ent, IID_Footprint) ||
		!cmpIdentity.HasClass("CivCentre") && !cmpIdentity.HasClass("Market"))
		return null;
	return ECONOMIA_PREZZO_MERCENARIO;
};

Barter.prototype.EconomiaArruola = function(giocatore, edificio, tipo)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer) || !ECONOMIA_PREZZO_MERCENARIO.hasOwnProperty(tipo) ||
		!this.EconomiaStatoArruolo(giocatore, edificio))
		return;
	const prezzo = ECONOMIA_PREZZO_MERCENARIO[tipo];
	const modello = this.EconomiaModelloMercenario(Engine.QueryInterface(edificio, IID_Identity).GetCiv(), tipo);
	if (!modello)
		return this.EconomiaAvviso(giocatore, "There are no mercenaries of this type here.");
	if (cmpPlayer.GetResourceCounts().denari < prezzo)
		return this.EconomiaAvviso(giocatore, "Not enough denarii: you need " + prezzo + ".");
	if (cmpPlayer.GetPopulationCount() >= cmpPlayer.GetPopulationLimit())
		return this.EconomiaAvviso(giocatore, "No room: build more houses.");

	const ent = Engine.AddEntity(this.EconomiaModelloPronto(giocatore, modello));
	const posto = Engine.QueryInterface(edificio, IID_Footprint).PickSpawnPoint(ent);
	if (posto.y < 0)
	{
		Engine.DestroyEntity(ent);
		return this.EconomiaAvviso(giocatore, "There is no free space around the building.");
	}
	Engine.QueryInterface(ent, IID_Position).JumpTo(posto.x, posto.z);
	Engine.QueryInterface(ent, IID_Ownership).SetOwner(giocatore);

	// L'ingaggio lascia la cassa: va a chi lo porta, fuori citta'.
	this.EconomiaSegna(cmpPlayer, "mercenari", prezzo);
	cmpPlayer.AddResource("denari", -prezzo);
	const scheda = this.EconomiaScheda(cmpPlayer, ent, this.EconomiaCategoria(ent));
	scheda.mercenario = true;
	this.EconomiaAvviso(giocatore, scheda.nome + " is now at your service as a mercenary.");
};

/** Un mercenario non pagato non obbedisce: non combatte e si trascina. */
Barter.prototype.EconomiaEffettiPaga = function(ent, scheda)
{
	const cmpModifiersManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_ModifiersManager);
	const attivo = !!scheda.mercenario && scheda.senzaPaga > 0;
	const presente = cmpModifiersManager.HasAnyModifier("EconomiaSenzaPaga", ent);
	if (attivo && !presente)
	{
		const modifiche = {
			"UnitMotion/WalkSpeed": [{ "affects": ["Unit"], "multiply": 0.25 }],
			"Attack/Capture/Capture": [{ "affects": ["Unit"], "replace": 0 }]
		};
		for (const tipo of ["Melee", "Ranged"])
			for (const danno of ["Hack", "Pierce", "Crush"])
				modifiche["Attack/" + tipo + "/Damage/" + danno] = [{ "affects": ["Unit"], "replace": 0 }];
		cmpModifiersManager.AddModifiers("EconomiaSenzaPaga", modifiche, ent);
	}
	else if (!attivo && presente)
		cmpModifiersManager.RemoveAllModifiers("EconomiaSenzaPaga", ent);
};

/** Dopo la paga del giorno. Restituisce true se il mercenario se n'e' andato. */
Barter.prototype.EconomiaPagaMercenario = function(cmpPlayer, ent, scheda, intera)
{
	if (!scheda.mercenario)
		return false;
	const prima = scheda.senzaPaga || 0;
	scheda.senzaPaga = intera ? 0 : prima + 1;
	this.EconomiaEffettiPaga(ent, scheda);
	if (!prima && scheda.senzaPaga)
		this.EconomiaAvviso(cmpPlayer.GetPlayerID(), scheda.nome + " has not been paid: will not obey.");
	const cmpPosition = Engine.QueryInterface(ent, IID_Position);
	if (scheda.senzaPaga < ECONOMIA_GIORNI_SENZA_PAGA || !cmpPosition || !cmpPosition.IsInWorld())
		return false;
	this.EconomiaAvviso(cmpPlayer.GetPlayerID(), scheda.nome + " has left: was not being paid.");
	this.economiaUnita.delete(ent);
	Engine.DestroyEntity(ent);
	return true;
};

/** Quanto costa corrompere un soldato nemico che si vede; null se non si puo'. Solo lettura. */
Barter.prototype.EconomiaPrezzoCorruzione = function(giocatore, ent)
{
	const cmpPlayer = giocatore > 0 && QueryPlayerIDInterface(giocatore);
	const cmpOwnership = Engine.QueryInterface(ent, IID_Ownership);
	const cmpPosition = Engine.QueryInterface(ent, IID_Position);
	const cmpHealth = Engine.QueryInterface(ent, IID_Health);
	if (!cmpPlayer || !cmpOwnership || !cmpPosition || !cmpPosition.IsInWorld() || !cmpHealth || !cmpHealth.GetHitpoints())
		return null;
	const padrone = cmpOwnership.GetOwner();
	if (padrone <= 0 || !this.EconomiaNemici(giocatore, padrone) || ECONOMIA_CORRUTTIBILI.indexOf(this.EconomiaCategoria(ent)) === -1 ||
		Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetLosVisibility(ent, giocatore) !== "visible")
		return null;
	const cmpTemplateManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_TemplateManager);
	const costo = cmpTemplateManager.GetTemplate(cmpTemplateManager.GetCurrentTemplateName(ent)).Cost;
	let valore = 0;
	for (const risorsa in costo && costo.Resources || {})
		valore += +costo.Resources[risorsa];
	// Ferito costa meno: da meta' prezzo (quasi morto) al prezzo pieno.
	const salute = cmpHealth.GetHitpoints() / cmpHealth.GetMaxHitpoints();
	return Math.ceil(Math.max(valore, 50) * ECONOMIA_CORRUZIONE_VALORE * (0.5 + 0.5 * salute));
};

Barter.prototype.EconomiaCorrompi = function(giocatore, ent)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer))
		return;
	const prezzo = this.EconomiaPrezzoCorruzione(giocatore, ent);
	if (prezzo === null)
		return;
	if (!this.economiaTentativi)
		this.economiaTentativi = new Map();
	const ora = Engine.QueryInterface(SYSTEM_ENTITY, IID_Timer).GetTime();
	const ultimo = this.economiaTentativi.get(giocatore);
	if (ultimo !== undefined && ora - ultimo < ECONOMIA_CORRUZIONE_ATTESA)
		return this.EconomiaAvviso(giocatore, "Your go-betweens are not ready yet: wait " +
			Math.ceil((ECONOMIA_CORRUZIONE_ATTESA - (ora - ultimo)) / 1000) + " seconds.");
	if (cmpPlayer.GetResourceCounts().denari < prezzo)
		return this.EconomiaAvviso(giocatore, "Not enough denarii: you need " + prezzo + ".");
	if (cmpPlayer.GetPopulationCount() >= cmpPlayer.GetPopulationLimit())
		return this.EconomiaAvviso(giocatore, "No room: build more houses.");
	this.economiaTentativi.set(giocatore, ora);

	const riuscito = randBool(ECONOMIA_CORRUZIONE_RIUSCITA);
	const spesa = riuscito ? prezzo : Math.ceil(prezzo * ECONOMIA_CORRUZIONE_PERSO);
	this.EconomiaSegna(cmpPlayer, "corruzione", spesa);
	cmpPlayer.AddResource("denari", -spesa);
	if (!riuscito)
		return this.EconomiaAvviso(giocatore, "Bribe failed: lost " + spesa + " denarii.");
	Engine.QueryInterface(ent, IID_Ownership).SetOwner(giocatore);
	const scheda = this.EconomiaScheda(cmpPlayer, ent, this.EconomiaCategoria(ent));
	this.EconomiaAvviso(giocatore, scheda.nome + " has switched to your side for " + spesa + " denarii.");
};

/**
 * Bottino di chi uccide. La borsa di un proprio uomo passa di mano; il nemico del
 * computer non ha borse: gli si trovano addosso due giorni di paga (denari da fuori).
 */
Barter.prototype.EconomiaBottino = function(cmpPlayer, uccisore, vittima)
{
	const cmpOwnership = Engine.QueryInterface(vittima, IID_Ownership);
	const cmpIdentity = Engine.QueryInterface(vittima, IID_Identity);
	if (!cmpOwnership || !cmpIdentity || uccisore === vittima)
		return;
	const padrone = cmpOwnership.GetOwner();
	const nemico = padrone > 0 && this.EconomiaNemici(cmpPlayer.GetPlayerID(), padrone);
	const scheda = this.economiaUnita && this.economiaUnita.get(vittima);
	let bottino = 0;
	let daFuori = true;
	if (scheda)
	{
		bottino = scheda.borsa;
		scheda.borsa = 0;
		daFuori = false;
	}
	else if (nemico && cmpIdentity.HasClass("Market") && !Engine.QueryInterface(vittima, IID_Foundation))
		bottino = ECONOMIA_BOTTINO_MERCATO;
	else if (nemico)
	{
		const categoria = this.EconomiaCategoria(vittima);
		bottino = categoria ? this.ECONOMIA_CATEGORIE[categoria].paga * 2 : 0;
	}
	if (!bottino)
		return;
	this.EconomiaPosaSacco(vittima);

	// Se chi uccide ha una borsa il bottino e' suo, altrimenti va in cassa.
	const categoria = this.EconomiaCategoria(uccisore);
	const suo = categoria && this.ECONOMIA_CATEGORIE[categoria].paga;
	if (suo)
	{
		const mia = this.EconomiaScheda(cmpPlayer, uccisore, categoria);
		mia.borsa += bottino;
		mia.bottino = (mia.bottino || 0) + bottino;
	}
	else
	{
		this.EconomiaSegna(cmpPlayer, "bottino", bottino);
		cmpPlayer.AddResource("denari", bottino);
	}
	this.EconomiaSegna(cmpPlayer, daFuori ? "bottinoNemico" : "bottinoMio", bottino);
	this.EconomiaAvviso(cmpPlayer.GetPlayerID(),
		(suo ? this.economiaUnita.get(uccisore).nome || "One of your men" : "The treasury") + " took " + bottino + " denarii of loot.");
};
