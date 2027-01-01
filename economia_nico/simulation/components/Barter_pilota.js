// Mod economia: pilota automatico della citta'. Il giocatore lo accende sul centro civico e gli da due limiti
// (lavoratori e guerrieri). Con un nobile (o il Re) in citta' va a pieno ritmo, senza va piu' piano: fa addestrare uomini nel centro civico
// fino ai limiti, apre le botteghe, costruisce mercato, fucina e case, manda i disoccupati al lavoro (anche nelle miniere).
// Il giocatore lo spegne quando vuole. Tutto avviene nella simulazione (uguale su tutti i computer, niente Math.random).

Barter.prototype.economiaPilotaDati = {
	"lavoratoriInizio": 20,
	"guerrieriInizio": 10,
	"passo": 10,
	"massimo": 300,
	"ogniSecondi": 5,
	"attesaCostruzione": 30,   // secondi fra due tentativi di costruire
	"raggioRisorse": 250,      // metri dal centro in cui cerca miniere, alberi e cibo
	"massimoPerGiro": 5,       // uomini a cui da' un ordine per volta
	// Strategia: quattro priorita' da 0 a 5 (militare, commercio, materie prime, cibo). Il quinto preset e' "Auto": segue le scorte.
	"preset": [
		{ "nome": "Balanced", "corto": "Bal", "mil": 2, "com": 2, "mat": 2, "cib": 2 },
		{ "nome": "War", "corto": "Mil.", "mil": 5, "com": 1, "mat": 3, "cib": 2 },
		{ "nome": "Market", "corto": "Trade", "mil": 1, "com": 5, "mat": 2, "cib": 2 },
		{ "nome": "Resources", "corto": "Res", "mil": 1, "com": 1, "mat": 5, "cib": 4 },
		{ "nome": "Auto", "corto": "Auto", "mil": 2, "com": 2, "mat": 2, "cib": 2 }
	],
	"scortaMinima": 150,       // risorsa sotto cui il pilota considera la scorta "finita"
	"attesaCasa": 10,          // secondi fra due tentativi quando mancano i posti per gli abitanti
	"massimoCase": 3,          // cantieri di case aperti insieme (uno finche' la citta' e' piccola)
	"massimoCostruttori": 3,   // lavoratori mandati su un cantiere
	"raccoglitoriMinimi": 2,   // lavoratori che il pilota non fa mai diventare artigiani
	"ogniRiordino": 20,        // secondi fra due spostamenti di chi raccoglie
	"spostatiPerGiro": 2,      // quanti ne sposta per volta
	"distanzaMagazzino": 40,   // metri: con le risorse piu' lontane di cosi' da un deposito ne costruisce uno vicino
	"raggioFuori": 300,        // metri: chi lavora fuori dal confine entro questa distanza conta ancora nella citta'
	"ciboPerAbitante": 5,      // cibo che resta sempre da parte per ogni abitante: i lavoratori nuovi si addestrano solo con quello in piu'
	"ciboPerSoldati": 15,      // lo stesso per fare altri soldati: sotto i 5 giorni di scorta il cibo rincara e chi e' in armi non riesce a comprarlo
	"ciboPerGuerra": 12,       // al posto di ciboPerSoldati con militare 4-5, ma solo quando ci sono almeno lavoratoriGuerra lavoratori
	"lavoratoriGuerra": 25,
	"ciboCittaGrande": 10,     // al posto di ciboPerAbitante quando i lavoratori sono almeno lavoratoriPrima
	"denariPerSoldati": 5,     // denari in cassa per abitante sotto cui non si fanno altri soldati (vanno pagati ogni giorno); 3 con militare 4-5
	"lavoratoriPrima": 12,     // sotto questo numero i lavoratori vengono sempre prima dei soldati
	"lavoratoriArtigiani": 10, // sotto questo numero nessuno va in bottega: prima cibo e legno
	"attesaAvviso": 180        // secondi fra due avvisi sul perche' il pilota e' fermo
};

/** I nomi delle risorse e degli edifici nei messaggi del pilota. */
Barter.prototype.economiaPilotaNomi = {
	"food": "food", "wood": "wood", "stone": "stone", "metal": "metal", "denari": "money in the treasury",
	"house": "houses", "market": "the market", "forge": "the forge", "barracks": "the barracks", "field": "a field",
	"temple": "the temple", "defense_tower": "a tower", "storehouse": "a storehouse", "farmstead": "a farmstead"
};

/** Le priorita' del pilota di una citta' (anche per partite salvate prima della strategia). */
Barter.prototype.EconomiaPilotaStrategia = function(p)
{
	if (!p.strat)
	{
		p.preset = 0;
		p.strat = { "mil": 2, "com": 2, "mat": 2, "cib": 2 };
	}
	return p.strat;
};

/**
 * Le priorita' che il pilota usa davvero. Con "Auto" partono da 2 e salgono dove la citta' e' scoperta:
 * cibo o materie quasi finiti, pochi guerrieri rispetto al limite, cassa piena per il commercio.
 */
Barter.prototype.EconomiaPilotaPesi = function(p, cmpPlayer, nLavoratori, nGuerrieri)
{
	const s = this.EconomiaPilotaStrategia(p);
	if (p.preset !== this.economiaPilotaDati.preset.length - 1)
		return s;
	const r = cmpPlayer.GetResourceCounts();
	const minimo = this.economiaPilotaDati.scortaMinima;
	const pesi = { "mil": 2, "com": 2, "mat": 2, "cib": 2 };
	if (r.food < 2 * minimo)
		pesi.cib = 5;
	else if (r.food < 5 * minimo)
		pesi.cib = 3;
	const materie = Math.min(r.wood, r.stone + 300, r.metal + 300);
	if (materie < minimo)
		pesi.mat = 5;
	else if (materie < 3 * minimo)
		pesi.mat = 3;
	if (nGuerrieri < p.guer / 2)
		pesi.mil = 4;
	else if (nGuerrieri >= p.guer)
		pesi.mil = 1;
	if (r.denari > 500 && nLavoratori >= 10)
		pesi.com = 4;
	return pesi;
};

/** Ordine del giocatore sui centri civici scelti: "on", "off", "lav" o "guer" (con delta positivo o negativo). */
Barter.prototype.EconomiaOrdinePilota = function(giocatore, scelti, azione, delta)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer) || typeof azione !== "string")
		return;
	const d = this.economiaPilotaDati;
	const miei = this.EconomiaCentri(giocatore);
	if (!this.economiaPiloti)
		this.economiaPiloti = new Map();
	for (const centro of scelti.slice(0, 40))
	{
		if (miei.indexOf(centro) === -1)
			continue;
		const p = this.economiaPiloti.get(centro);
		if (azione === "on" && !p)
		{
			this.economiaPiloti.set(centro, { "lav": d.lavoratoriInizio, "guer": d.guerrieriInizio, "attesa": 0, "preset": 0,
					"strat": { "mil": d.preset[0].mil, "com": d.preset[0].com, "mat": d.preset[0].mat, "cib": d.preset[0].cib } });
			this.EconomiaAvviso(giocatore, "Autopilot on: workers at most " + d.lavoratoriInizio + ", warriors at most " + d.guerrieriInizio + "." +
				(this.EconomiaPilotaNobile(giocatore, centro) === null ? " Without a noble in the city it runs more slowly." : ""));
			this.EconomiaBottegheAlPilota(giocatore, centro);
		}
		else if (azione === "off" && p)
		{
			this.economiaPiloti.delete(centro);
			this.EconomiaAvviso(giocatore, "Autopilot off: the city goes back to your orders.");
		}
		else if (p && azione === "preset")
		{
			this.EconomiaPilotaStrategia(p);
			p.preset = (p.preset + 1) % d.preset.length;
			const nuovo = d.preset[p.preset];
			p.strat = { "mil": nuovo.mil, "com": nuovo.com, "mat": nuovo.mat, "cib": nuovo.cib };
			this.EconomiaAvviso(giocatore, "Autopilot: strategy " + nuovo.nome + (nuovo.nome === "Auto" ? " (follows the stocks)." : "."));
		}
		else if (p && azione.indexOf("peso_") === 0)
		{
			const chi = azione.substring(5), s = this.EconomiaPilotaStrategia(p);
			const n = Math.round(+delta);
			if (!Object.prototype.hasOwnProperty.call(s, chi) || !Number.isFinite(n))
				continue;
			s[chi] = Math.max(0, Math.min(5, s[chi] + Math.max(-1, Math.min(1, n))));
			p.preset = -1;
		}
		else if ((azione === "lav" || azione === "guer") && p)
		{
			const n = Math.round(+delta);
			if (!Number.isFinite(n))
				continue;
			p[azione] = Math.max(0, Math.min(d.massimo, p[azione] + n));
			this.EconomiaAvviso(giocatore, "Autopilot: workers at most " + p.lav + ", warriors at most " + p.guer + ".");
		}
	}
};

/** I dati del pilota per i bottoni del centro civico; null se non e' un tuo centro. Solo lettura. */
Barter.prototype.EconomiaStatoPilota = function(giocatore, ent)
{
	if (!(giocatore > 0) || Engine.QueryInterface(ent, IID_Ownership)?.GetOwner() !== giocatore ||
		!Engine.QueryInterface(ent, IID_Identity)?.HasClass("CivilCentre") || Engine.QueryInterface(ent, IID_Foundation))
		return null;
	const p = this.economiaPiloti && this.economiaPiloti.get(ent);
	const nobile = this.EconomiaPilotaNobile(giocatore, ent);
	return {
		"acceso": !!p,
		"lav": p ? p.lav : 0,
		"guer": p ? p.guer : 0,
		"passo": this.economiaPilotaDati.passo,
		"nobile": nobile === null ? "" : this.economiaUnita.get(nobile).nome,
		"motivi": p && p.motivi ? p.motivi.slice() : [],
		"note": p && p.note ? p.note.slice() : [],
		"mil": p ? (p.strat || this.economiaPilotaDati.preset[0]).mil : 0,
		"com": p ? (p.strat || this.economiaPilotaDati.preset[0]).com : 0,
		"mat": p ? (p.strat || this.economiaPilotaDati.preset[0]).mat : 0,
		"cib": p ? (p.strat || this.economiaPilotaDati.preset[0]).cib : 0,
		"preset": p ? (p.preset >= 0 || p.preset === undefined ? this.economiaPilotaDati.preset[p.preset || 0].nome : "Custom") : "",
		"presetCorto": p ? (p.preset >= 0 || p.preset === undefined ? this.economiaPilotaDati.preset[p.preset || 0].corto : "Own") : ""
	};
};

/** La citta' (centro civico) in cui si trova il nobile; null se e' fuori da ogni citta' sua. Solo lettura. */
Barter.prototype.EconomiaPilotaCentro = function(giocatore, nobile)
{
	const pos = Engine.QueryInterface(nobile, IID_Position);
	if (!pos || !pos.IsInWorld())
		return null;
	return this.EconomiaCittaPunto(pos.GetPosition2D(), giocatore);
};

/** Un nobile vivo del giocatore che si trova nella citta' di quel centro; null se non c'e'. Solo lettura. */
Barter.prototype.EconomiaPilotaNobile = function(giocatore, centro)
{
	if (!this.economiaUnita)
		return null;
	for (const [ent, scheda] of this.economiaUnita)
		if (scheda.nobile && !scheda.ribelle && Engine.QueryInterface(ent, IID_Ownership)?.GetOwner() === giocatore &&
			Engine.QueryInterface(ent, IID_Health)?.GetHitpoints() && this.EconomiaPilotaCentro(giocatore, ent) === centro)
			return ent;
	return null;
};

Barter.prototype.EconomiaPilotaModello = function(civ, nome)
{
	const modello = "structures/" + civ + "/" + nome;
	return Engine.QueryInterface(SYSTEM_ENTITY, IID_TemplateManager).TemplateExists(modello) ? modello : null;
};

/** Se l'edificio si puo' mettere in quel punto (prova un cantiere finto e lo toglie subito). */
Barter.prototype.EconomiaPilotaLibero = function(giocatore, modello, x, z)
{
	const prova = Engine.AddEntity("foundation|" + modello);
	if (prova === INVALID_ENTITY)
		return false;
	const cmpPos = Engine.QueryInterface(prova, IID_Position);
	cmpPos.JumpTo(x, z);
	Engine.QueryInterface(prova, IID_Ownership).SetOwner(giocatore);
	const ok = !!Engine.QueryInterface(prova, IID_BuildRestrictions)?.CheckPlacement().success;
	cmpPos.MoveOutOfWorld();
	Engine.DestroyEntity(prova);
	return ok;
};

/**
 * Un posto libero per un edificio, provando anelli di punti attorno a "c" (il centro civico, oppure una miniera o un bosco);
 * il punto deve stare nella citta' di quel centro. null se non c'e'.
 */
Barter.prototype.EconomiaPilotaPosto = function(giocatore, modello, centro, c, anelli)
{
	for (const raggio of anelli)
	{
		const punti = raggio > 36 ? 16 : 8;
		for (let i = 0; i < punti; ++i)
		{
			const angolo = (i + (raggio / 16) % 2 * 0.5) * 2 * Math.PI / punti;
			const x = c.x + raggio * Math.cos(angolo), z = c.y + raggio * Math.sin(angolo);
			if (this.EconomiaCittaPunto(new Vector2D(x, z), giocatore) === centro && this.EconomiaPilotaLibero(giocatore, modello, x, z))
				return { "x": x, "z": z };
		}
	}
	return null;
};

/** Un posto per un campo: attorno al centro civico, poi attorno alle fattorie, poi piu' lontano. null se non c'e'. */
Barter.prototype.EconomiaPilotaPostoCampo = function(giocatore, modello, centro, centroPos, c)
{
	let posto = this.EconomiaPilotaPosto(giocatore, modello, centro, centroPos, [32, 38, 44, 50]);
	for (const x of c.depositi)
		if (!posto && x.tipi.indexOf("food") !== -1 && x.pos.distanceTo(centroPos) > 1)
			posto = this.EconomiaPilotaPosto(giocatore, modello, centro, x.pos, [24, 30, 38]);
	return posto || this.EconomiaPilotaPosto(giocatore, modello, centro, centroPos, [62, 76, 90]);
};

/** Quanto costa un modello a questo giocatore, tecnologie comprese (solo le risorse che servono davvero). Solo lettura. */
Barter.prototype.EconomiaPilotaCosto = function(giocatore, modello)
{
	const t = Engine.QueryInterface(SYSTEM_ENTITY, IID_TemplateManager).GetTemplate(modello);
	const costo = {};
	const risorse = t && t.Cost && t.Cost.Resources || {};
	for (const r in risorse)
	{
		const n = ApplyValueModificationsToTemplate("Cost/Resources/" + r, +risorse[r], giocatore, t);
		if (n > 0)
			costo[r] = n;
	}
	return costo;
};

/** Le risorse che mancano per una spesa. Solo lettura. */
Barter.prototype.EconomiaPilotaManca = function(cmpPlayer, costo)
{
	const scorte = cmpPlayer.GetResourceCounts();
	return Object.keys(costo).filter(r => (scorte[r] || 0) < costo[r]);
};

/** Quanti abitanti in piu' da' una casa di questo modello. Solo lettura. */
Barter.prototype.EconomiaPilotaPostiCasa = function(giocatore, modello)
{
	const t = Engine.QueryInterface(SYSTEM_ENTITY, IID_TemplateManager).GetTemplate(modello);
	return t && t.Population ? ApplyValueModificationsToTemplate("Population/Bonus", +t.Population.Bonus, giocatore, t) : 0;
};

/** Costruisce un edificio in un punto gia' provato, con i lavoratori dati; true solo se il cantiere e' nato davvero. */
Barter.prototype.EconomiaPilotaCostruisci = function(giocatore, cmpPlayer, modello, costruttori, posto)
{
	if (this.EconomiaPilotaManca(cmpPlayer, this.EconomiaPilotaCosto(giocatore, modello)).length)
		return false;
	// Passa dal comando normale di costruzione (come se il giocatore avesse piazzato l'edificio).
	const cantieri = () => Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetEntitiesByPlayer(giocatore)
		.filter(e => Engine.QueryInterface(e, IID_Foundation)).length;
	const prima = cantieri();
	g_Commands["construct"](giocatore, { "type": "construct", "entities": costruttori, "template": modello,
		"x": posto.x, "z": posto.z, "angle": 0, "autorepair": true, "autocontinue": true, "queued": false },
		{ "cmpPlayer": cmpPlayer, "controlAllUnits": false, "entities": costruttori });
	return cantieri() > prima;
};

/**
 * Dove costruire un magazzino (legno, pietra, metallo) o una fattoria (bacche): accanto alla risorsa piu' vicina al centro
 * che non ha un deposito vicino. "tipi" in ordine di bisogno. null se non serve.
 */
Barter.prototype.EconomiaPilotaPostoDeposito = function(giocatore, modello, centro, tipi, risorse)
{
	const d = this.economiaPilotaDati;
	for (const tipo of tipi)
	{
		const buone = risorse.filter(r => r.tipo === tipo && !r.carne && !r.campo).sort((a, b) => a.distanza - b.distanza || a.ent - b.ent);
		// Se ce n'e' abbastanza vicino a un deposito non serve.
		if (!buone.length || buone.filter(r => r.deposito <= d.distanzaMagazzino).length >= (tipo === "wood" ? 8 : 1))
			continue;
		let provati = 0;
		for (const r of buone)
		{
			if (r.deposito <= d.distanzaMagazzino || this.EconomiaCittaPunto(r.pos, giocatore) !== centro)
				continue;
			// Un albero solo non vale un magazzino.
			if (tipo === "wood" && buone.filter(x => x.pos.distanceTo(r.pos) < 25).length < 5)
				continue;
			if (++provati > 4)
				break;
			const posto = this.EconomiaPilotaPosto(giocatore, modello, centro, r.pos, [12, 18, 24]);
			if (posto)
				return posto;
		}
	}
	return null;
};

/** La risorsa piu' vicina al centro di un tipo ("wood", "metal", "stone", "food") che il lavoratore sa raccogliere; null se non c'e'. */
Barter.prototype.EconomiaPilotaRisorsa = function(centroPos, tipi, ent, risorse)
{
	const cmpUnitAI = Engine.QueryInterface(ent, IID_UnitAI);
	for (const tipo of tipi)
	{
		let scelta = null, distanza = Infinity;
		for (const r of risorse)
		{
			if (r.tipo !== tipo || r.distanza >= distanza)
				continue;
			const cmpSupply = Engine.QueryInterface(r.ent, IID_ResourceSupply);
			if (!cmpSupply || !(cmpSupply.GetCurrentAmount() > 0) || !cmpSupply.IsAvailable() || !cmpUnitAI.CanGather(r.ent))
				continue;
			scelta = r.ent;
			distanza = r.distanza;
		}
		if (scelta !== null)
			return scelta;
	}
	return null;
};

/** Ogni 5 secondi (15 senza un nobile): ogni citta' con il pilota acceso si gestisce da sola. */
Barter.prototype.EconomiaPilotaSecondo = function()
{
	const d = this.economiaPilotaDati;
	if (!this.economiaUnita || this.economiaSecondo % d.ogniSecondi !== 0)
		return;
	// Partite salvate con la versione di prima, dove il pilota stava sul nobile: passa alla sua citta'.
	for (const [ent, scheda] of this.economiaUnita)
	{
		if (!scheda.pilota)
			continue;
		const giocatore = Engine.QueryInterface(ent, IID_Ownership)?.GetOwner();
		const centro = giocatore > 0 ? this.EconomiaPilotaCentro(giocatore, ent) : null;
		if (centro !== null)
		{
			if (!this.economiaPiloti)
				this.economiaPiloti = new Map();
			this.economiaPiloti.set(centro, scheda.pilota);
		}
		delete scheda.pilota;
	}
	if (!this.economiaPiloti || !this.economiaPiloti.size)
		return;
	const cmpRange = Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager);
	for (const [centro, p] of this.economiaPiloti)
	{
		const giocatore = Engine.QueryInterface(centro, IID_Ownership)?.GetOwner();
		const cmpPlayer = giocatore > 0 && QueryPlayerIDInterface(giocatore);
		// Il centro distrutto o conquistato perde il pilota.
		if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer) || this.EconomiaCentri(giocatore).indexOf(centro) === -1)
		{
			this.economiaPiloti.delete(centro);
			continue;
		}
		// Senza un nobile (o il Re) la citta' non si ferma: va tre volte piu' piano, e non studia niente di nuovo.
		const nobile = this.EconomiaPilotaNobile(giocatore, centro) !== null;
		if (!nobile && !p.senzaNobile)
			this.EconomiaAvviso(giocatore, (this.economiaCitta?.get(centro)?.nome || "A city") + " has no noble: the autopilot goes on, but more slowly.");
		p.senzaNobile = !nobile;
		if (nobile || this.economiaSecondo % (d.ogniSecondi * this.economiaSviluppoDati.senzaNobile) === 0)
			this.EconomiaPilotaCitta(giocatore, cmpPlayer, p, centro, cmpRange);
	}
};

/** Vero se in questo punto comanda un pilota acceso (allora ai liberi ci pensa lui). Solo lettura. */
Barter.prototype.EconomiaPilotaComanda = function(giocatore, pos)
{
	if (!this.economiaPiloti || !this.economiaPiloti.size)
		return false;
	const centro = this.EconomiaCittaPunto(pos, giocatore);
	return centro !== null && this.economiaPiloti.has(centro);
};

/** Tutto quello che serve sapere della citta': chi lavora e cosa fa, i soldati, gli edifici, i cantieri, i depositi. Solo lettura. */
Barter.prototype.EconomiaPilotaConta = function(giocatore, centro, cmpRange)
{
	const d = this.economiaPilotaDati;
	const centroPos = Engine.QueryInterface(centro, IID_Position).GetPosition2D();
	const cmpTemplateManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_TemplateManager);
	const centri = this.EconomiaCentri(giocatore);
	const armata = this.economiaArmate && this.economiaArmate.get(centro) || [];
	const c = { "lavoratori": [], "guerrieri": 0, "genere": { "mischia": 0, "tiro": 0, "cavalleria": 0 },
		"case": 0, "postiInCorso": 0, "mercato": 0, "fucina": 0, "fucine": [], "apribili": [], "aperte": 0, "botteghe": [], "studi": [], "templi": 0, "torri": 0, "campi": 0, "campiEnt": [],
		"militari": [], "militariInCorso": 0, "magazzini": 0, "fattorie": 0, "depositoInCorso": 0, "depositi": [], "cantieri": [] };
	for (const ent of cmpRange.GetEntitiesByPlayer(giocatore))
	{
		const cmpPos = Engine.QueryInterface(ent, IID_Position);
		const id = Engine.QueryInterface(ent, IID_Identity);
		if (!id || !cmpPos || !cmpPos.IsInWorld())
			continue;
		const pos = cmpPos.GetPosition2D();
		const cmpUnitAI = Engine.QueryInterface(ent, IID_UnitAI);
		const cantiere = !cmpUnitAI && !!Engine.QueryInterface(ent, IID_Foundation);
		const nome = cantiere ? cmpTemplateManager.GetCurrentTemplateName(ent).replace(/^foundation\|/, "") : "";
		// La popolazione e' di tutto il regno: contano le case in costruzione di ogni citta'.
		if (cantiere && nome.indexOf("house") !== -1)
		{
			++c.case;
			c.postiInCorso += this.EconomiaPilotaPostiCasa(giocatore, nome);
		}
		const citta = this.EconomiaCittaPunto(pos, giocatore);
		if (cmpUnitAI)
		{
			const sch = this.economiaUnita.get(ent);
			if (!sch || sch.nobile || id.HasClass("Trader") || this.EconomiaGuidato(ent))
				continue;
			const categoria = this.EconomiaCategoria(ent);
			if (categoria === "civile" && !sch.carriera)
			{
				// Chi taglia legna appena fuori dal confine lavora ancora per la citta' piu' vicina.
				if (citta !== centro && !(citta === null && pos.distanceTo(centroPos) <= d.raggioFuori &&
					centri.every(e => e === centro || Engine.QueryInterface(e, IID_Position).GetPosition2D().distanceTo(pos) >= pos.distanceTo(centroPos))))
					continue;
				const ordini = cmpUnitAI.GetOrders();
				const raccolta = ordini.find(o => o.data && o.data.type && o.data.type.generic);
				c.lavoratori.push({
					"ent": ent, "pos": pos, "artigiano": !!sch.officina,
					"fermo": !sch.officina && cmpUnitAI.GetCurrentState().indexOf("IDLE") !== -1,
					"cantiere": ordini.length && ordini[0].type === "Repair" ? ordini[0].data.target : null,
					"raccoglie": raccolta ? raccolta.data.type.generic : "",
					"saRaccogliere": !!Engine.QueryInterface(ent, IID_ResourceGatherer), "saCostruire": !!Engine.QueryInterface(ent, IID_Builder)
				});
			}
			else if ((categoria === "fante" || categoria === "cavaliere" || categoria === "campione") &&
				(citta === centro || armata.indexOf(ent) !== -1))
			{
				++c.guerrieri;
				++c.genere[id.HasClass("Cavalry") ? "cavalleria" : id.HasClass("Ranged") ? "tiro" : "mischia"];
			}
			continue;
		}
		if (citta !== centro)
			continue;
		if (cantiere && !id.HasClass("Wall"))
			c.cantieri.push({ "ent": ent, "pos": pos });
		if (id.HasClass("Field"))
		{
			++c.campi;
			if (!cantiere)
				c.campiEnt.push(ent);
		}
		else if (id.HasClass("Market") || /market/.test(nome))
			++c.mercato;
		else if (id.HasClass("Forge") || /forge/.test(nome))
		{
			++c.fucina;
			if (!cantiere)
				c.fucine.push(ent);
		}
		else if (this.economiaArmateDati.edificiMilitari.some(x => id.HasClass(x)) || /barracks|stable|gymnasium/.test(nome))
		{
			if (cantiere)
				++c.militariInCorso;
			else
				c.militari.push(ent);
		}
		else if (id.HasClass("Storehouse") || /storehouse/.test(nome))
		{
			++c.magazzini;
			c.depositoInCorso += cantiere ? 1 : 0;
		}
		else if (id.HasClass("Farmstead") || /farmstead/.test(nome))
		{
			++c.fattorie;
			c.depositoInCorso += cantiere ? 1 : 0;
		}
		if (id.HasClass("Temple") || /temple/.test(nome))
			++c.templi;
		else if (id.HasClass("StoneTower") || /defense_tower/.test(nome))
			++c.torri;
		if (cantiere)
			continue;
		if (id.HasClass("Storehouse") || id.HasClass("Farmstead"))
			c.studi.push(ent);
		const cmpDeposito = Engine.QueryInterface(ent, IID_ResourceDropsite);
		if (cmpDeposito)
			c.depositi.push({ "pos": pos, "tipi": cmpDeposito.GetTypes() });
		if (this.EconomiaApribile(ent))
		{
			if (this.EconomiaBottegaScelta(ent) !== "chiudi")
				c.apribili.push(ent);
		}
		else if (this.EconomiaTipoOfficina(ent))
		{
			++c.aperte;
			c.botteghe.push(ent);
		}
	}
	return c;
};

/** Le risorse attorno al centro, con la distanza dal deposito piu' vicino che le accetta. Solo lettura. */
Barter.prototype.EconomiaPilotaRisorse = function(centroPos, c, cmpRange)
{
	const risorse = [];
	const aggiungi = (ent, campo) =>
	{
		const cmpSupply = Engine.QueryInterface(ent, IID_ResourceSupply);
		const cmpPos = Engine.QueryInterface(ent, IID_Position);
		if (!cmpSupply || !cmpPos || !cmpPos.IsInWorld() || !(cmpSupply.GetCurrentAmount() > 0))
			return;
		const tipo = cmpSupply.GetType();
		if (["food", "wood", "stone", "metal"].indexOf(tipo.generic) === -1)
			return;
		const pos = cmpPos.GetPosition2D();
		const distanza = pos.distanceTo(centroPos);
		let deposito = Infinity;
		for (const x of c.depositi)
			if (x.tipi.indexOf(tipo.generic) !== -1)
				deposito = Math.min(deposito, x.pos.distanceTo(pos));
		risorse.push({ "ent": ent, "tipo": tipo.generic, "pos": pos, "distanza": distanza, "deposito": deposito, "campo": campo,
			"carne": tipo.specific === "meat" || tipo.specific === "fish", "libera": cmpSupply.IsAvailable(), "posti": cmpSupply.GetMaxGatherers() });
	};
	for (const ent of cmpRange.ExecuteQueryAroundPos(centroPos, 0, this.economiaPilotaDati.raggioRisorse, [0], IID_ResourceSupply, false))
		aggiungi(ent, false);
	// I campi del giocatore sono cibo vicino a casa.
	for (const ent of c.campiEnt)
		aggiungi(ent, true);
	return risorse;
};

Barter.prototype.EconomiaPilotaCitta = function(giocatore, cmpPlayer, p, centro, cmpRange)
{
	const d = this.economiaPilotaDati;
	const nomi = this.economiaPilotaNomi;
	const tipi = ["wood", "metal", "stone", "food"];
	const ora = this.economiaSecondo;
	const centroPos = Engine.QueryInterface(centro, IID_Position).GetPosition2D();
	const civ = Engine.QueryInterface(centro, IID_Identity).GetCiv();
	const cmpTech = QueryPlayerIDInterface(giocatore, IID_TechnologyManager);
	const c = this.EconomiaPilotaConta(giocatore, centro, cmpRange);
	const nLav = c.lavoratori.length;
	const pesi = this.EconomiaPilotaPesi(p, cmpPlayer, nLav, c.guerrieri);
	// Perche' il pilota e' fermo (si legge sul bottone) e quali risorse servono subito (chi raccoglie ci va per primo).
	const motivi = [], gravi = [], note = [], servono = new Set();
	const manca = (cosa, risorse, grave) =>
	{
		const testo = cosa + ": not enough " + risorse.map(r => nomi[r] || r).join(", ");
		if (motivi.indexOf(testo) === -1)
			motivi.push(testo);
		if (grave && gravi.indexOf(testo) === -1)
			gravi.push(testo);
		for (const r of risorse)
			servono.add(r);
	};
	const permesso = nome =>
	{
		const modello = this.EconomiaPilotaModello(civ, nome);
		return modello && cmpTech && cmpTech.CanProduce(modello) ? modello : null;
	};

	// 1. Case: prima che i posti finiscano, piu' cantieri insieme quando la citta' e' grande, nessuna al tetto massimo.
	const pop = cmpPlayer.GetPopulationCount(), limite = cmpPlayer.GetPopulationLimit(), massimo = cmpPlayer.GetMaxPopulation();
	const mancaLav = Math.max(0, p.lav - nLav), mancaGuer = Math.max(0, p.guer - c.guerrieri);
	const posti = Math.max(0, limite - pop);
	const casa = permesso("house");
	const serveCasa = !!casa && mancaLav + mancaGuer > 0 && limite + c.postiInCorso < massimo &&
		c.case < Math.min(d.massimoCase, 1 + Math.floor(pop / 40)) &&
		posti + c.postiInCorso < Math.min(mancaLav + mancaGuer, 5 + Math.floor(pop / 5));
	const costoCasa = serveCasa ? this.EconomiaPilotaCosto(giocatore, casa) : {};
	if (mancaLav + mancaGuer > 0 && !posti)
	{
		const testo = pop >= massimo ? "maximum population reached" : c.case ? "houses needed: being built" : "houses needed";
		motivi.push(testo);
		if (!c.case && pop < massimo)
			gravi.push(testo);
	}

	// La fase di citta' apre il mercato: quando i lavoratori bastano il pilota mette da parte il costo e la ricerca da solo.
	const cmpProduzione = Engine.QueryInterface(centro, IID_ProductionQueue);
	const fase = !c.mercato && !permesso("market") ? this.EconomiaPilotaFase(cmpPlayer, cmpTech, centro, nLav, p.lav) : null;
	const costoFase = fase && !fase.edifici ? fase.costo : {};
	if (fase && !fase.edifici)
	{
		if (fase.manca.length)
			manca("research the town phase", fase.manca);
		else if (cmpProduzione && !cmpProduzione.HasQueuedProduction() && cmpProduzione.AddItem(fase.tech, "technology", 1))
			this.EconomiaAvviso(giocatore, "The autopilot is researching the town phase: then it can build the market.");
	}
	else if (fase)
		note.push("town phase: more village buildings are needed (houses, storehouses, barracks)");

	// 2. Addestra: caserme e simili fanno i soldati migliori (il centro civico ci pensa solo se non ce ne sono).
	const cibo = cmpPlayer.GetResourceCounts().food;
	const affamati = cibo < pop * d.ciboPerAbitante, viveri = pop * (pesi.mil >= 4 && nLav >= d.lavoratoriGuerra ? d.ciboPerGuerra : d.ciboPerSoldati), pochiViveri = cibo < viveri + (costoFase.food || 0);
	const cassaBassa = cmpPlayer.GetResourceCounts().denari < pop * (pesi.mil >= 4 ? 3 : d.denariPerSoldati);
	let mancaMil = mancaGuer;
	if (mancaGuer > 0 && nLav >= Math.min(p.lav, d.lavoratoriPrima) && (pochiViveri || cassaBassa))
		manca("training warriors", pochiViveri && cassaBassa ? ["food", "denari"] : pochiViveri ? ["food"] : ["denari"]);
	else if (pesi.mil > 0 && nLav >= Math.min(p.lav, d.lavoratoriPrima))
		for (const edificio of c.militari)
			mancaMil -= this.EconomiaPilotaAddestraMilitare(cmpPlayer, edificio, c.genere, mancaMil);
	if (pesi.mil >= 3 && p.guer > 0 && ora % 30 < 5 && c.fucine.length)
		this.EconomiaPilotaMigliora(cmpPlayer, c.fucine[0]);
	const cmpTrainer = Engine.QueryInterface(centro, IID_Trainer);
	if (cmpTrainer && cmpProduzione && !cmpProduzione.HasQueuedProduction() && posti)
	{
		const mancaG = c.militari.length || pochiViveri || cassaBassa ? 0 : mancaGuer;
		// Chi ha piu' priorita' viene riempito per primo: i guerrieri contano col militare, i lavoratori con le altre tre.
		const pesoL = 1 + (pesi.mat + pesi.cib + pesi.com) / 3, pesoG = 1 + pesi.mil;
		const primaLavoratori = mancaLav > 0 && (mancaG <= 0 || nLav < d.lavoratoriPrima || nLav / Math.max(1, p.lav) / pesoL <= c.guerrieri / Math.max(1, p.guer) / pesoG);
		const gruppi = [
			{ "chi": "lavoratori", "testo": "training workers", "quanti": mancaLav, "nomi": ["support_civilian", "support_female_citizen"] },
			{ "chi": "guerrieri", "testo": "training warriors", "quanti": mancaG, "nomi": ["infantry_spearman_b", "infantry_pikeman_b", "infantry_swordsman_b",
				"infantry_javelineer_b", "infantry_slinger_b", "infantry_archer_b"] }
		];
		if (!primaLavoratori)
			gruppi.reverse();
		// La citta' mangia: una scorta di cibo resta per chi c'e' gia', altrimenti gli uomini nuovi la affamano.
		const scorte = cmpPlayer.GetResourceCounts();
		const daParte = { "food": pop * (nLav < d.lavoratoriPrima ? d.ciboPerAbitante : d.ciboCittaGrande) };
		for (const r in costoCasa)
			daParte[r] = (daParte[r] || 0) + costoCasa[r];
		for (const r in costoFase)
			daParte[r] = (daParte[r] || 0) + costoFase[r];
		for (const g of gruppi)
		{
			if (g.quanti <= 0 || g.chi === "guerrieri" && mancaLav > 0 && nLav < d.lavoratoriPrima)
				continue;
			const modello = g.nomi.map(n => "units/" + civ + "/" + n).find(m => cmpTrainer.CanTrain(m));
			if (!modello)
				continue;
			// Anche meno di 5 alla volta, se le scorte non bastano; il costo della prossima casa resta da parte.
			const costo = this.EconomiaPilotaCosto(giocatore, modello);
			let quanti = Math.min(5, g.quanti, posti);
			const riserva = r => r === "food" && g.chi === "guerrieri" ? viveri + (costoFase.food || 0) : daParte[r] || 0;
			for (const r in costo)
				quanti = Math.min(quanti, Math.floor(((scorte[r] || 0) - riserva(r)) / costo[r]));
			if (quanti > 0)
			{
				cmpProduzione.AddItem(modello, "unit", quanti);
				break;
			}
			manca(g.testo, Object.keys(costo).filter(r => (scorte[r] || 0) - riserva(r) < costo[r]), true);
		}
	}

	// I mercanti si addestrano al mercato, uno per volta, quando ci sono due citta' fra cui commerciare.
	if (c.mercato && nLav >= Math.min(p.lav, d.lavoratoriPrima))
	{
		const esito = this.EconomiaPilotaMercanti(giocatore, cmpPlayer, centro, pesi.com, cmpPlayer.GetPopulationLimit() - cmpPlayer.GetPopulationCount());
		if (esito && esito.manca)
			manca("train merchants", esito.manca);
		else if (esito && esito.nota)
			note.push(esito.nota);
	}

	// 3. Botteghe: apre case e mercati finche' ce n'e' bisogno (una ogni 15 lavoratori, una ogni 5 col commercio al massimo; almeno una).
	if (c.apribili.length && c.aperte < 1 + Math.floor(nLav / Math.max(5, 15 - 2 * pesi.com)))
		this.EconomiaCambiaProdotto(giocatore, c.apribili[0]);
	this.EconomiaPilotaProdotti(giocatore, cmpPlayer, centro, c.botteghe, pesi);

	this.EconomiaPilotaAcquisti(giocatore, cmpPlayer, centro, pesi, servono);
	if (!p.senzaNobile)
		this.EconomiaPilotaStudia(giocatore, cmpPlayer, cmpTech, centro, c, nLav);

	// 4. Quanti lavoratori servono su ogni risorsa: priorita' della strategia divisa per la scorta; il triplo dove manca qualcosa.
	const risorse = this.EconomiaPilotaRisorse(centroPos, c, cmpRange);
	const raccolgono = { "wood": 0, "metal": 0, "stone": 0, "food": 0 };
	const liberi = [], altri = [];
	for (const u of c.lavoratori)
	{
		if (u.artigiano)
			continue;
		if (u.fermo)
			liberi.push(u);
		else
		{
			altri.push(u);
			if (u.cantiere === null && u.raccoglie)
				++raccolgono[u.raccoglie];
		}
	}
	const vogliono = () =>
	{
		// Una COPIA: GetResourceCounts restituisce le scorte vere del giocatore, che non vanno toccate.
		const scorte = Object.assign({}, cmpPlayer.GetResourceCounts());
		scorte.food = Math.max(0, scorte.food - pop * d.ciboPerSoldati);
		const peso = {
			"food": 1 + pesi.cib,
			"wood": 1 + 0.6 * pesi.mat + 0.4 * pesi.mil + 0.2 * pesi.com,
			"stone": 0.5 + 0.5 * pesi.mat + 0.2 * pesi.mil,
			"metal": 0.5 + 0.5 * pesi.mat + 0.6 * pesi.mil + 0.3 * pesi.com
		};
		const quota = {};
		let somma = 0, uomini = liberi.length;
		for (const t of tipi)
		{
			quota[t] = risorse.some(r => r.tipo === t) ? peso[t] * (servono.has(t) ? 3 : 1) / (1 + scorte[t] / 200) : 0;
			somma += quota[t];
			uomini += raccolgono[t];
		}
		for (const t of tipi)
			quota[t] = somma > 0 ? quota[t] / somma * uomini : 0;
		return quota;
	};

	// 5. Costruttori: prima i liberi, poi i piu' vicini fra chi raccoglie. Se sono tutti artigiani, uno lascia la bottega.
	const squadra = Math.max(1, Math.min(d.massimoCostruttori, Math.floor(nLav / 8)));
	const chiama = (pos, quanti) =>
	{
		const vicini = (a, b) => a.pos.distanceTo(pos) - b.pos.distanceTo(pos) || a.ent - b.ent;
		let scelti = liberi.filter(u => u.saCostruire).sort(vicini)
			.concat(altri.filter(u => u.saCostruire && u.cantiere === null).sort(vicini)).slice(0, quanti);
		if (!scelti.length && !liberi.length && !altri.length)
		{
			scelti = c.lavoratori.filter(u => u.saCostruire && u.artigiano).sort(vicini).slice(0, 1);
			this.EconomiaOrdineArtigiano(giocatore, scelti.map(u => u.ent), "smetti");
		}
		return scelti;
	};
	const occupa = (scelti, cantiere) =>
	{
		for (const u of scelti)
		{
			if (liberi.indexOf(u) !== -1)
			{
				liberi.splice(liberi.indexOf(u), 1);
				altri.push(u);
			}
			else if (u.raccoglie && !u.artigiano)
				--raccolgono[u.raccoglie];
			u.cantiere = cantiere;
			u.fermo = u.artigiano = false;
		}
	};
	// Un cantiere rimasto senza nessuno riceve una squadra (uno per giro).
	const abbandonato = c.cantieri.find(x => !c.lavoratori.some(u => u.cantiere === x.ent));
	if (abbandonato)
	{
		const scelti = chiama(abbandonato.pos, squadra);
		for (const u of scelti)
			Engine.QueryInterface(u.ent, IID_UnitAI).Repair(abbandonato.ent, true, false);
		occupa(scelti, abbandonato.ent);
	}

	// 6. Costruzioni in ordine di bisogno. Chi non si puo' pagare aspetta e nessun altro consuma la risorsa che gli manca.
	const voglio = [];
	// Una casa in piu' anche quando i posti bastano, se alla fase di citta' mancano edifici.
	if (serveCasa || fase && fase.edifici && casa && !c.case && !c.depositoInCorso)
		voglio.push("house");
	const quote = vogliono();
	const selvatico = risorse.filter(r => r.tipo === "food" && !r.campo && !r.carne && r.deposito <= 60).reduce((n, r) => n + r.posti, 0);
	const campiVoluti = pesi.cib > 0 && nLav >= 5 ? Math.max(selvatico ? 0 : 1, Math.min(8, Math.ceil((quote.food - selvatico) / 5))) : 0;
	if (c.campi < campiVoluti)
		voglio.push("field");
	const bisogno = ["wood", "metal", "stone"].sort((a, b) => quote[b] - quote[a]);
	if (!c.depositoInCorso && ora >= (p.attesaDeposito || 0) && nLav >= 8)
	{
		if (c.magazzini < 1 + Math.floor(nLav / 12))
			voglio.push("storehouse");
		if (c.fattorie < 1)
			voglio.push("farmstead");
	}
	// Caserma: con la priorita' militare dal 3 in su, dei guerrieri da addestrare e abbastanza lavoratori; la seconda a priorita' 5 con molti guerrieri voluti.
	if (pesi.mil >= 3 && p.guer > 0 && nLav >= Math.min(p.lav, d.lavoratoriPrima) && !c.militariInCorso && c.militari.length < (pesi.mil >= 5 && p.guer >= 40 ? 2 : 1))
		voglio.push("barracks");
	if (!c.mercato)
		voglio.push("market");
	if (!c.fucina)
		voglio.push("forge");
	// Una citta' grande continua a crescere: tempio, torri, seconda fucina e una caserma. Uno solo per volta, e mai prima delle case.
	if (c.mercato && c.fucina && nLav >= 30 && !c.cantieri.length)
	{
		if (!c.templi)
			voglio.push("temple");
		else if (c.torri < Math.min(3, Math.floor(nLav / 25)))
			voglio.push("defense_tower");
		else if (nLav >= 50 && c.fucina < 2 && pesi.com >= 2)
			voglio.push("forge");
		if (nLav >= 40 && p.guer >= 20 && pesi.mil === 2 && !c.militari.length)
			voglio.push("barracks");
	}
	const bloccate = new Set();
	// Mentre si risparmia per la fase di citta' si costruiscono solo case, campi e depositi.
	if (fase && !fase.edifici)
		for (const nome of ["barracks", "forge", "temple", "defense_tower"])
			if (voglio.indexOf(nome) !== -1)
				voglio.splice(voglio.indexOf(nome), 1);
	for (const nome of voglio)
	{
		const modello = permesso(nome);
		if (!modello)
			continue;
		const attesa = nome === "house" ? "attesaCasa" : nome === "storehouse" || nome === "farmstead" ? "attesaDeposito" : "attesa";
		if (ora < (p[attesa] || 0))
			continue;
		const costo = this.EconomiaPilotaCosto(giocatore, modello);
		if (Object.keys(costo).some(r => bloccate.has(r)))
			continue;
		const mancano = this.EconomiaPilotaManca(cmpPlayer, costo);
		// Il deposito si cerca solo quando si puo' pagare: e' utile, ma non deve fermare il resto.
		if (mancano.length)
		{
			if (attesa !== "attesaDeposito")
			{
				manca("building " + nomi[nome], mancano, nome === "house" && !posti);
				mancano.forEach(r => bloccate.add(r));
			}
			continue;
		}
		p[attesa] = ora + (nome === "house" ? d.attesaCasa : d.attesaCostruzione);
		const posto = nome === "storehouse" ? this.EconomiaPilotaPostoDeposito(giocatore, modello, centro, bisogno, risorse) :
			nome === "farmstead" ? this.EconomiaPilotaPostoDeposito(giocatore, modello, centro, ["food"], risorse) :
			nome === "field" ? this.EconomiaPilotaPostoCampo(giocatore, modello, centro, centroPos, c) :
			// Vicino al centro resta lo spazio per i campi.
			this.EconomiaPilotaPosto(giocatore, modello, centro, centroPos, [68, 80, 92, 104, 120, 56, 46]);
		if (!posto)
		{
			if (attesa !== "attesaDeposito")
			{
				// Senza spazio non riprova subito: cercare un posto costa tempo al computer.
				p[attesa] = ora + 2 * d.attesaCostruzione;
				p.senzaPosto = { "nome": nome, "fino": ora + 2 * d.attesaCostruzione };
			}
			continue;
		}
		const scelti = chiama(new Vector2D(posto.x, posto.z), squadra);
		if (!scelti.length)
		{
			p[attesa] = 0;
			break;
		}
		if (this.EconomiaPilotaCostruisci(giocatore, cmpPlayer, modello, scelti.map(u => u.ent), posto))
			occupa(scelti, -1);
		break;
	}
	if (p.senzaPosto && ora < p.senzaPosto.fino)
		motivi.push("no free spot for " + nomi[p.senzaPosto.nome]);

	// 7. Artigiani: fino a 3 per bottega aperta, al massimo un quarto dei lavoratori oltre i primi 8 (meta' col commercio al massimo),
	// e almeno due restano sempre fuori dalle botteghe per costruire e raccogliere.
	let artigiani = c.lavoratori.filter(u => u.artigiano).length;
	const faArtigiano = u =>
	{
		if (nLav - artigiani <= d.raccoglitoriMinimi || !this.EconomiaPuoArtigiano(u.ent) || this.EconomiaOfficinaVicina(giocatore, u.ent) === null)
			return false;
		this.EconomiaOrdineArtigiano(giocatore, [u.ent], "lavora");
		++artigiani;
		u.artigiano = true;
		if (liberi.indexOf(u) !== -1)
			liberi.splice(liberi.indexOf(u), 1);
		else if (u.raccoglie)
			--raccolgono[u.raccoglie];
		return true;
	};
	// Con il cibo quasi finito nessuno entra in bottega, e ogni 20 secondi due artigiani tornano a raccogliere; lo stesso se in bottega sono piu' di due terzi.
	if ((cmpPlayer.GetResourceCounts().food < pop * 2 || artigiani > nLav * 2 / 3) && ora % d.ogniRiordino < d.ogniSecondi)
		for (const u of c.lavoratori.filter(x => x.artigiano && x.saRaccogliere).slice(0, 2))
		{
			this.EconomiaOrdineArtigiano(giocatore, [u.ent], "smetti");
			u.artigiano = false;
			--artigiani;
			liberi.push(u);
		}
	// Col legno o la pietra finiti le botteghe si fermano: meta' degli artigiani torna a raccogliere.
	const scarse = cmpPlayer.GetResourceCounts().wood < this.economiaSviluppoDati.riservaMaterie.wood || cmpPlayer.GetResourceCounts().stone < this.economiaSviluppoDati.riservaMaterie.stone;
	const massimoArtigiani = (scarse ? 0.5 : 1) * this.EconomiaPilotaMassimoArtigiani(c, nLav, pesi, affamati);
	if (scarse && artigiani > massimoArtigiani + 2 && ora % d.ogniRiordino < d.ogniSecondi)
		for (const u of c.lavoratori.filter(x => x.artigiano && x.saRaccogliere).slice(0, 2))
		{
			this.EconomiaOrdineArtigiano(giocatore, [u.ent], "smetti");
			u.artigiano = false;
			--artigiani;
			liberi.push(u);
		}
	const troppi = vogliono();
	// Prima i liberi, poi chi raccoglie dove ce n'e' piu' del necessario.
	const candidati = liberi.concat(altri.filter(u => u.cantiere === null && u.raccoglie)
		.sort((a, b) => (raccolgono[b.raccoglie] - troppi[b.raccoglie]) - (raccolgono[a.raccoglie] - troppi[a.raccoglie]) || a.ent - b.ent));
	for (let i = 0, nuovi = 0; i < candidati.length && nuovi < 2 && artigiani < massimoArtigiani; ++i)
		if (faArtigiano(candidati[i]))
			++nuovi;

	// 8. Raccolta: i liberi vanno dove mancano piu' uomini; ogni 20 secondi un paio passano dalla risorsa abbondante a quella che scarseggia.
	const vicine = risorse.map(r => ({ "ent": r.ent, "tipo": r.tipo, "distanza": r.deposito + 0.15 * r.distanza }));
	const voluti = vogliono();
	const ordinati = () => tipi.slice().sort((a, b) => (voluti[b] - raccolgono[b]) - (voluti[a] - raccolgono[a]) || tipi.indexOf(a) - tipi.indexOf(b));
	const tipoDi = ent => Engine.QueryInterface(ent, IID_ResourceSupply).GetType().generic;
	for (const u of liberi.filter(x => x.saRaccogliere).slice(0, d.massimoPerGiro))
	{
		const bersaglio = this.EconomiaPilotaRisorsa(centroPos, ordinati(), u.ent, vicine);
		if (bersaglio !== null)
		{
			Engine.QueryInterface(u.ent, IID_UnitAI).Gather(bersaglio, false);
			++raccolgono[tipoDi(bersaglio)];
		}
		else if (faArtigiano(u))
			continue;
		else if (motivi.indexOf("nothing to gather near the city") === -1)
			motivi.push("nothing to gather near the city");
	}
	if (ora % d.ogniRiordino < d.ogniSecondi)
		for (let i = 0; i < d.spostatiPerGiro; ++i)
		{
			const ordine = ordinati();
			const verso = ordine[0], da = ordine[ordine.length - 1];
			if (voluti[verso] - raccolgono[verso] < 1 || raccolgono[da] - voluti[da] < 1)
				break;
			// Chi ha le mani piu' vuote; quello che porta lo consegna prima di cambiare lavoro.
			const carico = u => Engine.QueryInterface(u.ent, IID_ResourceGatherer).GetCarryingStatus().reduce((n, x) => n + x.amount, 0);
			const chi = altri.filter(u => !u.artigiano && u.cantiere === null && u.raccoglie === da && u.saRaccogliere)
				.sort((a, b) => carico(a) - carico(b) || a.ent - b.ent)[0];
			const bersaglio = chi ? this.EconomiaPilotaRisorsa(centroPos, [verso], chi.ent, vicine) : null;
			if (bersaglio === null)
				break;
			const cmpUnitAI = Engine.QueryInterface(chi.ent, IID_UnitAI);
			const deposito = carico(chi) > 0 ? cmpUnitAI.FindNearestDropsite(da) : undefined;
			if (deposito)
				cmpUnitAI.ReturnResource(deposito, false);
			cmpUnitAI.Gather(bersaglio, !!deposito);
			--raccolgono[da];
			++raccolgono[verso];
			chi.raccoglie = verso;
		}
	if (cassaBassa && !c.mercato)
		motivi.unshift("the treasury is running dry: a market is needed to sell" + (permesso("market") ? "" : " (town phase first)"));
	for (const t of servono)
		if (t in raccolgono && !risorse.some(r => r.tipo === t))
			motivi.push("not found near the city: " + nomi[t]);

	// 9. Spiega: i motivi stanno sul bottone; quello che blocca la crescita per 30 secondi di fila diventa anche un avviso, ogni tanto.
	p.motivi = motivi.slice(0, 4);
	p.note = note;
	p.fermo = gravi.length ? (p.fermo || 0) + d.ogniSecondi : 0;
	if (p.fermo >= 30 && ora >= (p.prossimoAvviso || 0))
	{
		p.prossimoAvviso = ora + d.attesaAvviso;
		this.EconomiaAvviso(giocatore, "Autopilot waiting: " + gravi.join("; ") + ".");
	}
};

/** Quanti artigiani al massimo in questa citta'. Solo lettura. */
Barter.prototype.EconomiaPilotaMassimoArtigiani = function(c, nLav, pesi, affamati)
{
	const d = this.economiaPilotaDati;
	return affamati || nLav < d.lavoratoriArtigiani ? 0 : Math.min(c.aperte * 3, Math.floor((nLav - d.lavoratoriArtigiani + 2) * (0.25 + 0.05 * pesi.com)));
};
