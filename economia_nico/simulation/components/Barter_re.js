// Mod economia: il Re. Ogni giocatore umano ha un Re, che lo rappresenta nel gioco: e' un eroe
// della sua civilta', gia' nobile, e la sua borsa e' la cassa. Se muore torna dopo qualche giorno,
// pagando una somma. Funzioni in piu': nominare nobili, convocare i nobili, chiedere un tributo.
// (Il modello e' un eroe che il gioco ha gia' per ogni civilta': nessun modello nuovo.)

const ECONOMIA_RE_EROI = {
	"athen": "hero_pericles", "brit": "hero_cunobelin", "cart": "hero_hannibal", "gaul": "hero_vercingetorix",
	"germ": "hero_teutobod", "han": "hero_liu_bang", "iber": "hero_indibil", "kush": "hero_harsiotef",
	"mace": "hero_philip_ii", "maur": "hero_chandragupta", "pers": "hero_darius_i", "ptol": "hero_ptolemy_i",
	"rome": "hero_scipio", "sele": "hero_seleucus_i", "spart": "hero_leonidas"
};
const ECONOMIA_RE_COMPARE = 3;            // secondi dall'inizio prima che il Re compaia
const ECONOMIA_RE_RITORNO_GIORNI = 3;     // giorni prima che un Re caduto possa tornare
const ECONOMIA_RE_COSTO = 300;            // denari della cassa per farlo tornare
const ECONOMIA_RE_TRIBUTO_QUOTA = 0.25;   // parte della borsa di ogni nobile
const ECONOMIA_RE_TRIBUTO_UMORE = 10;     // contentezza che perde il nobile
const ECONOMIA_RE_TRIBUTO_GIORNI = 2;     // giorni tra un tributo e il successivo
const ECONOMIA_RE_GIORNO = 60;            // secondi di un giorno (come ECONOMIA_SECONDI_AL_GIORNO)
Barter.prototype.ECONOMIA_RE_COSTO = ECONOMIA_RE_COSTO;
Barter.prototype.ECONOMIA_RE_RITORNO_GIORNI = ECONOMIA_RE_RITORNO_GIORNI;

/** Il Re vivo del giocatore, oppure 0. Solo lettura. */
Barter.prototype.EconomiaRe = function(giocatore)
{
	const r = this.economiaRe && this.economiaRe.get(giocatore);
	if (!r || !r.ent)
		return 0;
	const cmpOwnership = Engine.QueryInterface(r.ent, IID_Ownership);
	return Engine.QueryInterface(r.ent, IID_Identity) && cmpOwnership && cmpOwnership.GetOwner() === giocatore ? r.ent : 0;
};

Barter.prototype.EconomiaReModello = function(giocatore)
{
	const civ = QueryPlayerIDInterface(giocatore, IID_Identity)?.GetCiv();
	const eroe = ECONOMIA_RE_EROI[civ];
	const modello = eroe && "units/" + civ + "/" + eroe;
	return modello && Engine.QueryInterface(SYSTEM_ENTITY, IID_TemplateManager).TemplateExists(modello) ? modello : null;
};

/** Il Re compare accanto al primo centro cittadino finito. Restituisce l'entita' o 0. */
Barter.prototype.EconomiaReCrea = function(giocatore, cmpPlayer)
{
	const modello = this.EconomiaReModello(giocatore);
	if (!modello)
		return 0;
	const centro = Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetEntitiesByPlayer(giocatore).find(ent =>
		Engine.QueryInterface(ent, IID_Identity)?.HasClass("CivCentre") && !Engine.QueryInterface(ent, IID_Foundation) &&
		Engine.QueryInterface(ent, IID_Position)?.IsInWorld());
	if (!centro)
		return 0;
	const ent = Engine.AddEntity(modello);
	const cmpNewPosition = Engine.QueryInterface(ent, IID_Position);
	const pos = Engine.QueryInterface(centro, IID_Footprint).PickSpawnPoint(ent);
	if (!cmpNewPosition || pos.y < 0)
	{
		Engine.DestroyEntity(ent);
		return 0;
	}
	cmpNewPosition.JumpTo(pos.x, pos.z);
	Engine.QueryInterface(ent, IID_Ownership).SetOwner(giocatore);
	if (!this.economiaUnita)
		this.economiaUnita = new Map();
	const borsa = Math.floor(cmpPlayer.GetResourceCounts().denari);
	this.economiaUnita.set(ent, {
		"borsa": borsa, "borsaFine": borsa, "borsaVista": borsa, "senzaCibo": 0, "senzaLegna": 0,
		"nome": "King " + this.EconomiaNome(ent, "civile"), "nobile": true, "re": true, "umore": 100
	});
	return ent;
};

/** La corona in testa al Re (variante degli eroi creata da crea_aspetto.py). */
Barter.prototype.EconomiaReCorona = function(ent, scheda)
{
	if (scheda.corona === ent)
		return;
	const cmpVisual = Engine.QueryInterface(ent, IID_Visual);
	if (!cmpVisual)
		return;
	scheda.corona = ent;
	cmpVisual.SetVariant("economiaCorona", "economia_corona");
	this.EconomiaColora(ent, scheda.livello || 0);
};

/** La borsa del Re e' la cassa: cio' che entra o esce dalla sua borsa durante il secondo passa alla cassa. */
Barter.prototype.EconomiaReBorsa = function(cmpPlayer, scheda)
{
	const cassa = Math.floor(cmpPlayer.GetResourceCounts().denari);
	let delta = scheda.borsa - (scheda.borsaVista === undefined ? scheda.borsa : scheda.borsaVista);
	if (delta)
	{
		delta = Math.max(delta, -cassa);
		cmpPlayer.AddResource("denari", delta);
	}
	scheda.borsa = scheda.borsaVista = Math.max(0, cassa + delta);
	scheda.borsaFine = scheda.borsa;
};

/** Una volta al secondo, per ogni giocatore umano. */
Barter.prototype.EconomiaReSecondo = function()
{
	if (!this.economiaRe)
		this.economiaRe = new Map();
	const numeroGiocatori = Engine.QueryInterface(SYSTEM_ENTITY, IID_PlayerManager).GetNumPlayers();
	for (let id = 1; id < numeroGiocatori; ++id)
	{
		const cmpPlayer = QueryPlayerIDInterface(id);
		if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer) || cmpPlayer.GetState() !== "active")
			continue;
		let r = this.economiaRe.get(id);
		if (!r)
		{
			if (this.economiaSecondo < ECONOMIA_RE_COMPARE)
				continue;
			r = { "ent": 0, "ritorno": 0 };
			this.economiaRe.set(id, r);
		}
		const vivo = this.EconomiaRe(id);
		if (vivo)
		{
			const scheda = this.economiaUnita && this.economiaUnita.get(vivo);
			if (scheda)
			{
				this.EconomiaReBorsa(cmpPlayer, scheda);
				this.EconomiaReCorona(vivo, scheda);
			}
			else
				r.ent = 0;
			continue;
		}
		if (r.ent)
		{
			// Il Re non c'e' piu': e' caduto.
			r.ent = 0;
			r.ritorno = this.economiaSecondo + ECONOMIA_RE_RITORNO_GIORNI * ECONOMIA_RE_GIORNO;
			r.caduto = true;
			this.EconomiaAvviso(id, "The King has fallen! He may return in " + ECONOMIA_RE_RITORNO_GIORNI + " days, for " + ECONOMIA_RE_COSTO + " denarii.");
			continue;
		}
		if (this.economiaSecondo < r.ritorno)
			continue;
		if (r.caduto && cmpPlayer.GetResourceCounts().denari < ECONOMIA_RE_COSTO)
		{
			if (this.economiaSecondo % ECONOMIA_RE_GIORNO === 0)
				this.EconomiaAvviso(id, "The King can return, but the treasury needs " + ECONOMIA_RE_COSTO + " denarii.");
			continue;
		}
		const ent = this.EconomiaReCrea(id, cmpPlayer);
		if (!ent)
			continue;
		r.ent = ent;
		if (r.caduto)
		{
			this.EconomiaSegna(cmpPlayer, "sudditi", ECONOMIA_RE_COSTO);
			cmpPlayer.AddResource("denari", -ECONOMIA_RE_COSTO);
			this.EconomiaAvviso(id, "The King has returned (" + ECONOMIA_RE_COSTO + " denarii).");
		}
		else
			this.EconomiaAvviso(id, "Your King is at the city centre: he is a noble and his purse is the treasury.");
		delete r.caduto;
	}
};

/** Dati per l'interfaccia di una persona: e' il Re? C'e' un Re che puo' nominare nobili? Solo lettura. */
Barter.prototype.EconomiaReDati = function(ent)
{
	const scheda = this.economiaUnita && this.economiaUnita.get(ent);
	const cmpOwnership = Engine.QueryInterface(ent, IID_Ownership);
	const giocatore = cmpOwnership ? cmpOwnership.GetOwner() : 0;
	const re = !!(scheda && scheda.re);
	const r = this.economiaRe && this.economiaRe.get(giocatore);
	return {
		"re": re,
		"reVivo": !!this.EconomiaRe(giocatore),
		"reTributo": re && r ? Math.max(0, Math.ceil(((r.tributoFino || 0) - this.economiaSecondo) / ECONOMIA_RE_GIORNO)) : 0,
		"reCosto": ECONOMIA_RE_COSTO
	};
};

/** Il Re nomina nobili, senza prezzo, i notabili scelti che aspirano al titolo. */
Barter.prototype.EconomiaNomina = function(giocatore, unita)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer) || !this.EconomiaRe(giocatore))
		return;
	for (const ent of unita)
	{
		const scheda = this.EconomiaMiaPersona(giocatore, ent);
		if (!scheda || scheda.nobile || scheda.carriera !== "notabile" || !Engine.QueryInterface(ent, IID_Builder))
			continue;
		scheda.nobile = true;
		this.EconomiaUmoreAggiungi(ent, scheda, 10);
		this.EconomiaAvviso(giocatore, "The King makes a noble of " + scheda.nome + ": founds the " +
			this.EconomiaNomeCasata(this.EconomiaCasata(scheda)) + ".");
	}
};

/** I nobili vanno dal Re (le loro guardie li seguono). */
Barter.prototype.EconomiaConvoca = function(giocatore, unita)
{
	const re = this.EconomiaRe(giocatore);
	if (!re || unita.indexOf(re) === -1)
		return;
	let quanti = 0;
	for (const [ent, scheda] of this.economiaUnita)
	{
		const cmpPosition = Engine.QueryInterface(ent, IID_Position);
		const cmpUnitAI = Engine.QueryInterface(ent, IID_UnitAI);
		if (ent === re || !scheda.nobile || scheda.ribelle || !this.EconomiaSignore(giocatore, ent) ||
			!cmpUnitAI || !cmpPosition || !cmpPosition.IsInWorld())
			continue;
		cmpUnitAI.WalkToTarget(re, false);
		++quanti;
	}
	this.EconomiaAvviso(giocatore, quanti ? "The King summons the nobles: " + quanti + "." : "There are no other nobles to summon.");
};

/** Il Re chiede un tributo: un quarto della borsa di ogni nobile va in cassa e il nobile ne e' scontento. */
Barter.prototype.EconomiaTributo = function(giocatore, unita)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	const re = this.EconomiaRe(giocatore);
	const r = this.economiaRe && this.economiaRe.get(giocatore);
	if (!cmpPlayer || !re || !r || unita.indexOf(re) === -1)
		return;
	if (this.economiaSecondo < (r.tributoFino || 0))
		return this.EconomiaAvviso(giocatore, "Tribute can be demanded every " + ECONOMIA_RE_TRIBUTO_GIORNI + " days.");
	let totale = 0;
	let nobili = 0;
	for (const [ent, scheda] of this.economiaUnita)
	{
		if (ent === re || !scheda.nobile || scheda.ribelle || !this.EconomiaSignore(giocatore, ent))
			continue;
		++nobili;
		const importo = Math.floor(scheda.borsa * ECONOMIA_RE_TRIBUTO_QUOTA);
		if (importo > 0)
		{
			scheda.borsa -= importo;
			totale += importo;
		}
		scheda.umore = Math.max(0, this.EconomiaUmoreValore(scheda) - ECONOMIA_RE_TRIBUTO_UMORE);
		this.EconomiaUmoreMostra(ent);
	}
	if (!nobili)
		return this.EconomiaAvviso(giocatore, "There are no other nobles.");
	r.tributoFino = this.economiaSecondo + ECONOMIA_RE_TRIBUTO_GIORNI * ECONOMIA_RE_GIORNO;
	this.EconomiaSegna(cmpPlayer, "prelievi", totale);
	cmpPlayer.AddResource("denari", totale);
	this.EconomiaAvviso(giocatore, "Tribute from the nobles: " + totale + " denarii. They are unhappy (-" + ECONOMIA_RE_TRIBUTO_UMORE + ").");
};
