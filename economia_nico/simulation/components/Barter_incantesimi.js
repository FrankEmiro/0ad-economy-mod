// Mod economia: i preti incantano gli animali selvatici (uccelli compresi). L'animale incantato passa al giocatore,
// segue il prete come una guardia e combatte come ogni altra unita'; se il prete muore l'incantesimo svanisce.
// In piu' il mod mette in giro qualche uccello volante selvatico (falco, corvo, gabbiano): una volta incantato attacca in picchiata.

Barter.prototype.economiaIncantiDati = {
	"costo": 50,          // denari dalla cassa per ogni incantesimo
	"massimo": 4,         // animali incantati per prete
	"distanza": 10,       // metri: il prete deve arrivare fin qui
	"attesa": 20,         // secondi di riposo del prete tra due incantesimi
	"segui": 10,          // metri: oltre, l'animale ferma torna dal prete
	"quota": 5,           // metri di volo (meno del raggio d attacco: Attack.CanAttack confronta le quote)
	"quotaBassa": 1.2,    // metri in picchiata
	"quotaDrago": 10,     // il drago e' grande: i piedi (5 m sotto il centro del modello) restano 5 m sopra il terreno
	"quotaTerraDrago": 6.6, // drago che cammina: i piedi toccano il terreno
	"quotaBassaDrago": 6.5, // in picchiata i piedi restano sopra il terreno (portata del morso 9 m)
	"discesa": 1.2,       // metri per ogni passo di 0,25 s
	"salita": 0.6
};

/**
 * Danno del morso secondo la taglia (stime mie, da tarare in partita): piccoli 3 (gia' il valore base), medi 6, grossi 10.
 * I pericolosi (lupo, orso, coccodrillo, leone, elefante, cani, ippopotamo, rinoceronte...) tengono il danno che hanno nel gioco.
 */
Barter.prototype.economiaDannoTaglia = [
	{ "nome": /fauna_(deer|gazelle|goat|pig)/, "hack": 6, "base": 3 },
	{ "nome": /fauna_(horse|camel|donkey|zebra|giraffe|muskox|wildebeest|cattle_(cow|sanga|zebu))/, "hack": 10, "base": 3 },
	{ "nome": /fauna_cattle_bull/, "hack": 10, "base": 1 }
];

Barter.prototype.EconomiaDannoTaglia = function(ent)
{
	const nome = Engine.QueryInterface(SYSTEM_ENTITY, IID_TemplateManager).GetCurrentTemplateName(ent) || "";
	const riga = this.economiaDannoTaglia.find(r => r.nome.test(nome));
	const cmpModifiersManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_ModifiersManager);
	if (!riga || !cmpModifiersManager || cmpModifiersManager.HasAnyModifier("EconomiaTaglia", ent))
		return;
	cmpModifiersManager.AddModifiers("EconomiaTaglia", { "Attack/Melee/Damage/Hack": [{ "affects": ["Animal"], "add": riga.hack - riga.base }] }, ent);
};

Barter.prototype.EconomiaCreaUccelli = function()
{
	if (this.economiaUccelli)
		return;
	this.economiaUccelli = [];
	const cmpTerrain = Engine.QueryInterface(SYSTEM_ENTITY, IID_Terrain);
	const giocatori = Engine.QueryInterface(SYSTEM_ENTITY, IID_PlayerManager).GetNumPlayers();
	if (!cmpTerrain)
		return;
	const lato = cmpTerrain.GetMapSize();
	const tipi = ["falco", "falco", "falco", "corvo", "corvo", "gabbiano"];
	const quanti = 6 + 2 * giocatori;
	for (let i = 0; i < quanti; ++i)
	{
		const x = randFloat(0.08, 0.92) * lato, z = randFloat(0.08, 0.92) * lato;
		if (this.EconomiaFuocoAcqua(x, z))
			continue;
		const ent = Engine.AddEntity("gaia/economia_uccello_" + pickRandom(tipi));
		if (!ent)
			continue;
		Engine.QueryInterface(ent, IID_Position).JumpTo(x, z);
		Engine.QueryInterface(ent, IID_Ownership).SetOwner(0);
		this.economiaUccelli.push(ent);
	}
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Timer).SetInterval(SYSTEM_ENTITY, IID_Barter, "EconomiaVolo", 250, 250, null);
};

/** Ogni quarto di secondo: gli uccelli volano alta quota; in combattimento scendono in picchiata sul bersaglio. */
Barter.prototype.EconomiaVolo = function()
{
	if (!this.economiaUccelli)
		return;
	const d = this.economiaIncantiDati;
	for (const ent of this.economiaUccelli.slice())
	{
		const cmpPos = Engine.QueryInterface(ent, IID_Position);
		const cmpAI = Engine.QueryInterface(ent, IID_UnitAI);
		if (!cmpPos || !cmpAI || !cmpPos.IsInWorld())
		{
			if (!cmpPos)
				this.economiaUccelli.splice(this.economiaUccelli.indexOf(ent), 1);
			continue;
		}
		const idD = Engine.QueryInterface(ent, IID_Identity);
		const drago = !!(idD && idD.HasClass("Dragon"));
		const aTerra = drago && !this.EconomiaDragoVola(ent);
		const quotaAlta = aTerra ? d.quotaTerraDrago : drago ? d.quotaDrago : d.quota, quotaBassa = aTerra ? d.quotaTerraDrago : drago ? d.quotaBassaDrago : d.quotaBassa;
		// Cacciatore (modello del gioco): i piedi sono nell origine (non 6,6 m sotto): tutte le quote scendono.
		// La classe DragonGioco indica il distruttore, che dalla 0.0.87 usa il modello nero.
		const sposta = drago && !idD.HasClass("DragonGioco") ? -d.quotaTerraDrago : 0;
		let voglio = quotaAlta;
		const stato = cmpAI.GetCurrentState();
		if (stato.indexOf("COMBAT") !== -1)
		{
			const bersaglio = cmpAI.orderQueue && cmpAI.orderQueue[0] && cmpAI.orderQueue[0].data && cmpAI.orderQueue[0].data.target;
			const cmpBers = bersaglio && Engine.QueryInterface(bersaglio, IID_Position);
			if (cmpBers && cmpBers.IsInWorld())
			{
				const a = cmpPos.GetPosition2D(), b = cmpBers.GetPosition2D();
				const dist = Math.hypot(a.x - b.x, a.y - b.y);
				// Dalla quota piena a 20 metri fino a terra quando e' addosso.
				voglio = Math.min(quotaAlta, quotaBassa + Math.max(0, dist - 3) * 0.25);
			}
		}
		voglio = Math.max(0, voglio + sposta);
		const ora = cmpPos.GetHeightOffset();
		if (Math.abs(ora - voglio) < 0.05)
			continue;
		cmpPos.SetHeightOffset(voglio < ora ? Math.max(voglio, ora - d.discesa) : Math.min(voglio, ora + d.salita));
	}
};

Barter.prototype.EconomiaEAnimale = function(ent)
{
	const id = Engine.QueryInterface(ent, IID_Identity);
	return !!(id && id.HasClass("Animal") && Engine.QueryInterface(ent, IID_UnitAI) && Engine.QueryInterface(ent, IID_Health));
};

Barter.prototype.EconomiaOrdineIncanta = function(giocatore, unita, bersaglio)
{
	if (giocatore < 1 || !this.EconomiaEAnimale(bersaglio))
		return;
	const cmpOwn = Engine.QueryInterface(bersaglio, IID_Ownership);
	const cmpBers = Engine.QueryInterface(bersaglio, IID_Position);
	if (!cmpOwn || cmpOwn.GetOwner() !== 0 || !cmpBers || !cmpBers.IsInWorld())
		return;
	if (!this.economiaIncantiOrdini) this.economiaIncantiOrdini = {};
	if (!this.economiaIncantati) this.economiaIncantati = {};
	const dove = cmpBers.GetPosition2D();
	let migliore = null, minima = Infinity;
	for (const ent of unita.slice(0, 40))
	{
		const id = Engine.QueryInterface(ent, IID_Identity);
		const cmpPos = Engine.QueryInterface(ent, IID_Position);
		const cmpOwnP = Engine.QueryInterface(ent, IID_Ownership);
		if (!id || !id.HasClass("Healer") || !cmpPos || !cmpPos.IsInWorld() || !cmpOwnP || cmpOwnP.GetOwner() != giocatore)
			continue;
		const p = cmpPos.GetPosition2D();
		const dist = Math.hypot(p.x - dove.x, p.y - dove.y);
		if (dist < minima)
		{
			minima = dist;
			migliore = ent;
		}
	}
	if (migliore === null)
		return this.EconomiaAvviso(giocatore, "Only priests can enchant animals.");
	this.economiaIncantiOrdini[migliore] = { "giocatore": giocatore, "bersaglio": bersaglio, "scade": this.economiaSecondo + 60 };
	Engine.QueryInterface(migliore, IID_UnitAI).WalkToTarget(bersaglio, false);
	this.EconomiaAvviso(giocatore, "The priest goes to enchant the animal.");
};

Barter.prototype.EconomiaIncantaFatto = function(mago, o)
{
	const d = this.economiaIncantiDati;
	const cmpPlayer = QueryPlayerIDInterface(o.giocatore);
	const bersaglio = o.bersaglio;
	if (!cmpPlayer || !this.EconomiaEAnimale(bersaglio) || Engine.QueryInterface(bersaglio, IID_Ownership).GetOwner() !== 0)
		return;
	if (!this.economiaIncantiUltimo) this.economiaIncantiUltimo = {};
	if (this.economiaIncantiUltimo[mago] !== undefined && this.economiaSecondo - this.economiaIncantiUltimo[mago] < d.attesa)
		return this.EconomiaAvviso(o.giocatore, "The priest is tired: must rest another " + (d.attesa - (this.economiaSecondo - this.economiaIncantiUltimo[mago])) + " seconds.");
	if (Object.keys(this.economiaIncantati).filter(k => this.economiaIncantati[k].mago == mago).length >= d.massimo)
		return this.EconomiaAvviso(o.giocatore, "A priest controls at most " + d.massimo + " animals.");
	if (cmpPlayer.GetResourceCounts().denari < d.costo)
		return this.EconomiaAvviso(o.giocatore, "Not enough denarii for the spell (" + d.costo + ").");
	this.EconomiaSegna(cmpPlayer, "doni", d.costo);
	cmpPlayer.AddResource("denari", -d.costo);
	this.economiaIncantiUltimo[mago] = this.economiaSecondo;
	Engine.QueryInterface(bersaglio, IID_Ownership).SetOwner(o.giocatore);
	Engine.QueryInterface(bersaglio, IID_UnitAI).SwitchToStance("defensive");
	this.EconomiaDannoTaglia(bersaglio);
	this.economiaIncantati[bersaglio] = { "mago": mago, "giocatore": o.giocatore };
	if (this.economiaUccelli && Engine.QueryInterface(bersaglio, IID_Identity).HasClass("Bird") && this.economiaUccelli.indexOf(bersaglio) === -1)
		this.economiaUccelli.push(bersaglio);
	this.EconomiaAvviso(o.giocatore, "Spell succeeded: the animal now follows the priest and fights for you.");
};

/** Ogni secondo: i preti arrivano e incantano; gli animali incantati seguono il prete; se il prete muore tornano selvatici. */
Barter.prototype.EconomiaIncantiSecondo = function()
{
	if (this.economiaUccelli === undefined)
		this.EconomiaCreaUccelli();
	const d = this.economiaIncantiDati;
	if (this.economiaIncantiOrdini)
		for (const k of Object.keys(this.economiaIncantiOrdini))
		{
			const mago = +k, o = this.economiaIncantiOrdini[k];
			const cmpPos = Engine.QueryInterface(mago, IID_Position);
			const cmpBers = Engine.QueryInterface(o.bersaglio, IID_Position);
			if (!cmpPos || !cmpPos.IsInWorld() || !cmpBers || !cmpBers.IsInWorld() || this.economiaSecondo > o.scade)
			{
				delete this.economiaIncantiOrdini[k];
				continue;
			}
			const a = cmpPos.GetPosition2D(), b = cmpBers.GetPosition2D();
			if (Math.hypot(a.x - b.x, a.y - b.y) <= d.distanza)
			{
				delete this.economiaIncantiOrdini[k];
				this.EconomiaIncantaFatto(mago, o);
			}
			else if (Engine.QueryInterface(mago, IID_UnitAI)?.IsIdle())
				Engine.QueryInterface(mago, IID_UnitAI).WalkToTarget(o.bersaglio, false);
		}
	if (!this.economiaIncantati)
		return;
	for (const k of Object.keys(this.economiaIncantati))
	{
		const animale = +k, inc = this.economiaIncantati[k];
		const cmpVita = Engine.QueryInterface(animale, IID_Health);
		const cmpOwn = Engine.QueryInterface(animale, IID_Ownership);
		if (!cmpVita || cmpVita.GetHitpoints() <= 0 || !cmpOwn || cmpOwn.GetOwner() !== inc.giocatore)
		{
			delete this.economiaIncantati[k];
			continue;
		}
		const cmpMago = Engine.QueryInterface(inc.mago, IID_Health);
		const cmpOwnMago = Engine.QueryInterface(inc.mago, IID_Ownership);
		if (!cmpMago || cmpMago.GetHitpoints() <= 0 || !cmpOwnMago || cmpOwnMago.GetOwner() !== inc.giocatore)
		{
			// Il prete e' morto (o passato ad altri): l'incantesimo svanisce.
			delete this.economiaIncantati[k];
			cmpOwn.SetOwner(0);
			Engine.QueryInterface(animale, IID_UnitAI)?.SwitchToStance("passive");
			this.EconomiaAvviso(inc.giocatore, "The spell fades: an animal goes wild again.");
			continue;
		}
		const cmpAI = Engine.QueryInterface(animale, IID_UnitAI);
		const cmpPos = Engine.QueryInterface(animale, IID_Position);
		const cmpPosMago = Engine.QueryInterface(inc.mago, IID_Position);
		if (cmpAI && cmpAI.IsIdle() && cmpPos && cmpPos.IsInWorld() && cmpPosMago && cmpPosMago.IsInWorld())
		{
			const a = cmpPos.GetPosition2D(), b = cmpPosMago.GetPosition2D();
			if (Math.hypot(a.x - b.x, a.y - b.y) > d.segui)
				cmpAI.WalkToTarget(inc.mago, false);
		}
	}
};
