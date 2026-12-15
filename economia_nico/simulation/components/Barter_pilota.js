// Mod economia: pilota automatico della citta'. Il giocatore lo accende sul centro civico e gli da due limiti
// (lavoratori e guerrieri). Finche' in citta' c'e' un nobile (o il Re), lui la gestisce: fa addestrare uomini nel centro civico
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
	"scortaMinima": 150        // risorsa sotto cui il pilota considera la scorta "finita"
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
				(this.EconomiaPilotaNobile(giocatore, centro) === null ? " It starts when there is a noble in this city." : ""));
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

/** Un posto libero dentro la citta' per un edificio, provando un anello di punti attorno al centro; null se non c'e'. */
Barter.prototype.EconomiaPilotaPosto = function(giocatore, modello, centro)
{
	const c = Engine.QueryInterface(centro, IID_Position).GetPosition2D();
	for (const raggio of [32, 46, 60, 76])
		for (let i = 0; i < 8; ++i)
		{
			const angolo = (i + (raggio / 16) % 2 * 0.5) * Math.PI / 4;
			const x = c.x + raggio * Math.cos(angolo), z = c.y + raggio * Math.sin(angolo);
			const prova = Engine.AddEntity("foundation|" + modello);
			if (prova === INVALID_ENTITY)
				return null;
			const cmpPos = Engine.QueryInterface(prova, IID_Position);
			cmpPos.JumpTo(x, z);
			Engine.QueryInterface(prova, IID_Ownership).SetOwner(giocatore);
			const ok = !!Engine.QueryInterface(prova, IID_BuildRestrictions)?.CheckPlacement().success;
			cmpPos.MoveOutOfWorld();
			Engine.DestroyEntity(prova);
			if (ok)
				return { "x": x, "z": z };
		}
	return null;
};

/** Costruisce un edificio con un lavoratore libero; true se ha dato l'ordine. */
Barter.prototype.EconomiaPilotaCostruisci = function(giocatore, cmpPlayer, nome, costruttore, centro)
{
	const modello = this.EconomiaPilotaModello(Engine.QueryInterface(centro, IID_Identity).GetCiv(), nome);
	const cmpTech = QueryPlayerIDInterface(giocatore, IID_TechnologyManager);
	if (!modello || !cmpTech || !cmpTech.CanProduce(modello))
		return false;
	const posto = this.EconomiaPilotaPosto(giocatore, modello, centro);
	if (!posto)
		return false;
	// Passa dal comando normale di costruzione (come se il giocatore avesse piazzato l'edificio).
	g_Commands["construct"](giocatore, { "type": "construct", "entities": [costruttore], "template": modello,
		"x": posto.x, "z": posto.z, "angle": 0, "autorepair": true, "autocontinue": true, "queued": false },
		{ "cmpPlayer": cmpPlayer, "controlAllUnits": false, "entities": [costruttore] });
	return true;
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
			if (!cmpSupply || !(cmpSupply.GetCurrentAmount() > 0) || !cmpUnitAI.CanGather(r.ent))
				continue;
			scelta = r.ent;
			distanza = r.distanza;
		}
		if (scelta !== null)
			return scelta;
	}
	return null;
};

/** Ogni 5 secondi: ogni citta' con il pilota acceso e un nobile dentro si gestisce da sola. */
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
		if (this.EconomiaPilotaNobile(giocatore, centro) !== null)
			this.EconomiaPilotaCitta(giocatore, cmpPlayer, p, centro, cmpRange);
	}
};

Barter.prototype.EconomiaPilotaCitta = function(giocatore, cmpPlayer, p, centro, cmpRange)
{
	const d = this.economiaPilotaDati;
	const centroPos = Engine.QueryInterface(centro, IID_Position).GetPosition2D();
	const mie = cmpRange.GetEntitiesByPlayer(giocatore);
	const lavoratori = [], guerrieri = [], liberi = [];
	const edifici = { "mercato": 0, "fucina": 0, "casaInCorso": 0, "apribili": [], "aperte": 0, "campi": 0, "campiEnt": [],
		"militari": [], "militariInCorso": 0, "fucine": [] };
	const genere = { "mischia": 0, "tiro": 0, "cavalleria": 0 };
	for (const ent of mie)
	{
		const cmpPos = Engine.QueryInterface(ent, IID_Position);
		if (!cmpPos || !cmpPos.IsInWorld() || this.EconomiaCittaPunto(cmpPos.GetPosition2D(), giocatore) !== centro)
			continue;
		const id = Engine.QueryInterface(ent, IID_Identity);
		if (!id)
			continue;
		if (Engine.QueryInterface(ent, IID_UnitAI))
		{
			const categoria = this.EconomiaCategoria(ent);
			const sch = this.economiaUnita.get(ent);
			if (!sch || sch.nobile || id.HasClass("Trader"))
				continue;
			if (categoria === "civile" && !sch.carriera)
			{
				lavoratori.push(ent);
				const stato = Engine.QueryInterface(ent, IID_UnitAI).GetCurrentState();
				if (!sch.officina && stato.indexOf("IDLE") !== -1 && Engine.QueryInterface(ent, IID_ResourceGatherer))
					liberi.push(ent);
			}
			else if (categoria === "fante" || categoria === "cavaliere" || categoria === "campione")
			{
				guerrieri.push(ent);
				++genere[id.HasClass("Cavalry") ? "cavalleria" : id.HasClass("Ranged") ? "tiro" : "mischia"];
			}
			continue;
		}
		const cantiere = !!Engine.QueryInterface(ent, IID_Foundation);
		const nomeModello = Engine.QueryInterface(SYSTEM_ENTITY, IID_TemplateManager).GetCurrentTemplateName(ent);
		if (id.HasClass("Field"))
		{
			++edifici.campi;
			if (!cantiere)
				edifici.campiEnt.push(ent);
		}
		else if (id.HasClass("Market") || nomeModello.indexOf("market") !== -1 && cantiere)
			++edifici.mercato;
		else if (id.HasClass("Forge") || nomeModello.indexOf("blacksmith") !== -1 && cantiere)
		{
			++edifici.fucina;
			if (!cantiere)
				edifici.fucine.push(ent);
		}
		else if (this.economiaArmateDati.edificiMilitari.some(c => id.HasClass(c)) || cantiere && /barracks|stable|gymnasium/.test(nomeModello))
		{
			if (cantiere)
				++edifici.militariInCorso;
			else
				edifici.militari.push(ent);
		}
		else if (cantiere && nomeModello.indexOf("house") !== -1)
			++edifici.casaInCorso;
		if (!cantiere)
		{
			const apribile = this.EconomiaApribile(ent);
			if (apribile && Engine.QueryInterface(ent, IID_Ownership)?.GetOwner() === giocatore)
				edifici.apribili.push(ent);
			else if (this.EconomiaTipoOfficina(ent))
				++edifici.aperte;
		}
	}
	const pesi = this.EconomiaPilotaPesi(p, cmpPlayer, lavoratori.length, guerrieri.length);
	// 1. Addestra nel centro civico (uno alla volta, fino ai limiti).
	const cmpTrainer = Engine.QueryInterface(centro, IID_Trainer);
	const cmpProduzione = Engine.QueryInterface(centro, IID_ProductionQueue);
	// Caserme e simili: con la priorita' militare addestrano i soldati migliori (il centro civico ci pensa solo se non ce ne sono).
	let mancaMil = p.guer - guerrieri.length;
	if (pesi.mil > 0)
		for (const edificio of edifici.militari)
			mancaMil -= this.EconomiaPilotaAddestraMilitare(cmpPlayer, edificio, genere, mancaMil);
	if (pesi.mil >= 3 && p.guer > 0 && this.economiaSecondo % 30 < 5 && edifici.fucine.length)
		this.EconomiaPilotaMigliora(cmpPlayer, edifici.fucine[0]);
	if (cmpTrainer && cmpProduzione && !cmpProduzione.HasQueuedProduction())
	{
		const mancaL = p.lav - lavoratori.length, mancaG = edifici.militari.length ? 0 : p.guer - guerrieri.length;
		// Chi ha piu' priorita' viene riempito per primo: i guerrieri contano col militare, i lavoratori con le altre tre.
		const pesoL = 1 + (pesi.mat + pesi.cib + pesi.com) / 3, pesoG = 1 + pesi.mil;
		const primaLavoratori = mancaL > 0 && (mancaG <= 0 || lavoratori.length / Math.max(1, p.lav) / pesoL <= guerrieri.length / Math.max(1, p.guer) / pesoG);
		const scelte = primaLavoratori ? ["support_civilian", "support_female_citizen"] :
			mancaG > 0 ? ["infantry_spearman_b", "infantry_javelineer_b", "infantry_slinger_b", "infantry_archer_b"] : [];
		const quanti = Math.min(5, primaLavoratori ? mancaL : mancaG);
		for (const nome of scelte)
		{
			const modello = "units/" + Engine.QueryInterface(centro, IID_Identity).GetCiv() + "/" + nome;
			if (cmpTrainer.CanTrain(modello))
			{
				cmpProduzione.AddItem(modello, "unit", quanti);
				break;
			}
		}
	}
	// 2. Botteghe: apre case e mercati finche' ce n'e' bisogno (una ogni 15 lavoratori, una ogni 5 col commercio al massimo; almeno una).
	const botteghe = edifici.aperte;
	if (edifici.apribili.length && botteghe < 1 + Math.floor(lavoratori.length / Math.max(5, 15 - 2 * pesi.com)))
		this.EconomiaCambiaProdotto(giocatore, edifici.apribili[0]);
	const tipi = ["wood", "metal", "stone", "food"];
	let risorse = null;
	const trovaRisorse = () =>
	{
		if (risorse)
			return risorse;
		risorse = [];
		for (const ent of cmpRange.GetEntitiesByPlayer(0))
		{
			const cmpSupply = Engine.QueryInterface(ent, IID_ResourceSupply);
			const cmpPos = Engine.QueryInterface(ent, IID_Position);
			if (!cmpSupply || !cmpPos || !cmpPos.IsInWorld())
				continue;
			const tipo = cmpSupply.GetType().generic;
			const distanza = cmpPos.GetPosition2D().distanceTo(centroPos);
			if (tipi.indexOf(tipo) !== -1 && distanza <= d.raggioRisorse)
				risorse.push({ "ent": ent, "tipo": tipo, "distanza": distanza });
		}
		// I campi del giocatore sono cibo vicino a casa.
		for (const ent of edifici.campiEnt)
		{
			const cmpPos = Engine.QueryInterface(ent, IID_Position);
			if (Engine.QueryInterface(ent, IID_ResourceSupply) && cmpPos && cmpPos.IsInWorld())
				risorse.push({ "ent": ent, "tipo": "food", "distanza": cmpPos.GetPosition2D().distanceTo(centroPos) });
		}
		return risorse;
	};
	// 3. Costruzioni (un tentativo ogni 30 secondi): mercato, fucina, casa se la popolazione e' al limite.
	// Se nessuno e' libero si prende chi sta raccogliendo (prima i liberi, poi gli altri che non sono artigiani).
	const disponibili = liberi.concat(lavoratori.filter(ent => liberi.indexOf(ent) === -1 && !this.economiaUnita.get(ent).officina));
	const costruttori = disponibili.filter(ent => Engine.QueryInterface(ent, IID_Builder));
	if (costruttori.length && this.economiaSecondo >= (p.attesa || 0))
	{
		const alLimite = cmpPlayer.GetPopulationCount() >= cmpPlayer.GetPopulationLimit() - 4;
		const cmpTech = QueryPlayerIDInterface(giocatore, IID_TechnologyManager);
		const civ = Engine.QueryInterface(centro, IID_Identity).GetCiv();
		const possibili = [];
		if (alLimite && !edifici.casaInCorso)
			possibili.push("house");
		if (!edifici.mercato)
			possibili.push("market");
		if (!edifici.fucina)
			possibili.push("blacksmith");
		// Caserma: con la priorita' militare dal 3 in su e dei guerrieri da addestrare; la seconda a priorita' 5 con molti guerrieri voluti.
		if (pesi.mil >= 3 && p.guer > 0 && edifici.militariInCorso === 0 &&
			edifici.militari.length < (pesi.mil >= 5 && p.guer >= 40 ? 2 : 1))
			possibili.push("barracks");
		// Campi: piu' priorita' al cibo, piu' campi (al massimo 8); senza cibo selvatico vicino almeno uno.
		const selvatico = pesi.cib > 0 && trovaRisorse().some(r => r.tipo === "food" && edifici.campiEnt.indexOf(r.ent) === -1);
		const campiVoluti = pesi.cib > 0 ? Math.min(8, Math.floor(lavoratori.length * pesi.cib / 40) + (selvatico ? 0 : 1)) : 0;
		if (edifici.campi < campiVoluti)
			possibili.push("field");
		// Il primo edificio che le tecnologie permettono (il mercato, per esempio, arriva con la fase di citta').
		const voglio = possibili.find(nome => {
			const modello = this.EconomiaPilotaModello(civ, nome);
			return !!modello && !!cmpTech && cmpTech.CanProduce(modello);
		});
		if (voglio)
		{
			p.attesa = this.economiaSecondo + d.attesaCostruzione;
			if (this.EconomiaPilotaCostruisci(giocatore, cmpPlayer, voglio, costruttori[0], centro))
			{
				liberi.splice(liberi.indexOf(costruttori[0]), 1);
				disponibili.splice(disponibili.indexOf(costruttori[0]), 1);
			}
		}
	}
	// 4. Artigiani: fino a 3 per bottega aperta, ma mai piu' di un quarto dei lavoratori (fino a meta' col commercio al massimo).
	const artigiani = lavoratori.filter(ent => this.economiaUnita.get(ent).officina).length;
	let nuovi = 0;
	if (botteghe && artigiani < Math.min(botteghe * 3, Math.floor(lavoratori.length * (0.25 + 0.05 * pesi.com))))
		for (const ent of disponibili.slice())
		{
			if (nuovi >= 2 || !this.EconomiaPuoArtigiano(ent) || this.EconomiaOfficinaVicina(giocatore, ent) === null)
				continue;
			this.EconomiaOrdineArtigiano(giocatore, [ent], "lavora");
			if (liberi.indexOf(ent) !== -1)
				liberi.splice(liberi.indexOf(ent), 1);
			++nuovi;
		}
	// 5. Chi e' libero va a raccogliere: legna, metallo, pietra e cibo a rotazione (le miniere contano).
	if (!liberi.length)
		return;
	// Ogni libero va dove serve di piu': priorita' della strategia divisa per la scorta (che sale di 80 a ogni uomo mandato).
	const scorte = cmpPlayer.GetResourceCounts();
	const stima = { "food": scorte.food, "wood": scorte.wood, "stone": scorte.stone, "metal": scorte.metal };
	const peso = {
		"food": 1 + pesi.cib,
		"wood": 1 + 0.6 * pesi.mat + 0.4 * pesi.mil + 0.2 * pesi.com,
		"stone": 0.5 + 0.5 * pesi.mat + 0.2 * pesi.mil,
		"metal": 0.5 + 0.5 * pesi.mat + 0.6 * pesi.mil + 0.3 * pesi.com
	};
	const risorseVicine = trovaRisorse();
	for (const ent of liberi.slice(0, d.massimoPerGiro))
	{
		const ordine = tipi.slice().sort((a, b) => peso[b] / (1 + stima[b] / 200) - peso[a] / (1 + stima[a] / 200) || tipi.indexOf(a) - tipi.indexOf(b));
		const bersaglio = this.EconomiaPilotaRisorsa(centroPos, ordine, ent, risorseVicine);
		if (bersaglio !== null)
		{
			Engine.QueryInterface(ent, IID_UnitAI).Gather(bersaglio, false);
			const tipo = Engine.QueryInterface(bersaglio, IID_ResourceSupply).GetType().generic;
			if (tipo in stima)
				stima[tipo] += 80;
		}
	}
};
