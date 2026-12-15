// Mod economia: i dati della linguetta Popolo divisa in Guerrieri, Nobili, Lavoratori e Mercanti,
// e l'ordine "Mettili al lavoro" per chi e' fermo.

const ECONOMIA_POPOLO_RAGGIO_LAVORO = 250; // metri: oltre non si manda nessuno a raccogliere
const ECONOMIA_POPOLO_RISORSE = ["wood", "metal", "stone", "food"];
const ECONOMIA_POPOLO_NOMI_RISORSE = { "wood": "Wood", "metal": "Metal", "stone": "Stone", "food": "Food" };

/** Quanto attacco e salute ha in piu' (in %) rispetto al suo tipo appena addestrato. Solo lettura. */
Barter.prototype.EconomiaPopoloForza = function(ent)
{
	const cmpTemplateManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_TemplateManager);
	const nome = cmpTemplateManager.GetCurrentTemplateName(ent);
	const recluta = nome.replace(/_(a|e)$/, "_b");
	const base = cmpTemplateManager.GetTemplate(cmpTemplateManager.TemplateExists(recluta) ? recluta : nome);
	const forza = { "attacco": 0, "salute": 0 };
	const cmpHealth = Engine.QueryInterface(ent, IID_Health);
	if (cmpHealth && base.Health && +base.Health.Max)
		forza.salute = Math.round((cmpHealth.GetMaxHitpoints() / +base.Health.Max - 1) * 100);
	const cmpAttack = Engine.QueryInterface(ent, IID_Attack);
	if (!cmpAttack || !base.Attack)
		return forza;
	let ora = 0, prima = 0;
	for (const tipo of cmpAttack.GetAttackTypes())
	{
		if (!base.Attack[tipo] || !base.Attack[tipo].Damage)
			continue;
		const danni = cmpAttack.GetAttackEffectsData(tipo).Damage;
		for (const genere in base.Attack[tipo].Damage)
		{
			prima += +base.Attack[tipo].Damage[genere];
			ora += +(danni && danni[genere] || 0);
		}
	}
	if (prima)
		forza.attacco = Math.round((ora / prima - 1) * 100);
	return forza;
};

/** Che soldato e', in una o due parole. Solo lettura. */
Barter.prototype.EconomiaPopoloTipo = function(ent)
{
	const cmpIdentity = Engine.QueryInterface(ent, IID_Identity);
	if (!cmpIdentity)
		return "-";
	const arma = [["Siege", "Siege engine"], ["Ship", "Ship"], ["Elephant", "Elephant"], ["Hero", "Hero"], ["Pikeman", "Pikeman"],
		["Spearman", "Spearman"], ["Swordsman", "Swordsman"], ["Archer", "Archer"], ["Javelineer", "Javelineer"], ["Slinger", "Slinger"]]
		.find(([classe]) => cmpIdentity.HasClass(classe));
	const nome = arma ? arma[1] : "Soldier";
	return cmpIdentity.HasClass("Cavalry") ? nome + " on horseback" : nome;
};

/** Cosa sta facendo, in una o due parole. Solo lettura. */
Barter.prototype.EconomiaPopoloLavoro = function(ent, stato)
{
	const cmpPosition = Engine.QueryInterface(ent, IID_Position);
	if (!cmpPosition || !cmpPosition.IsInWorld())
		return { "testo": "Inside a building", "fermo": false };
	if (stato.artigiano)
		return { "testo": "Shop", "fermo": false };
	const cmpUnitAI = Engine.QueryInterface(ent, IID_UnitAI);
	const fase = cmpUnitAI ? cmpUnitAI.GetCurrentState() : "";
	if (fase.indexOf("GATHER") !== -1 || fase.indexOf("RETURNRESOURCE") !== -1)
	{
		const tipo = cmpUnitAI.orderQueue?.[0]?.data?.type?.generic;
		return { "testo": ECONOMIA_POPOLO_NOMI_RISORSE[tipo] || "Gathering", "fermo": false };
	}
	for (const [parte, testo] of [["REPAIR", "Building"], ["COMBAT", "Fighting"], ["GUARD", "On guard"], ["TRADE", "Trading"], ["WALK", "Walking"], ["GARRISON", "Going into a building"]])
		if (fase.indexOf(parte) !== -1)
			return { "testo": testo, "fermo": false };
	return fase.indexOf("IDLE") !== -1 ? { "testo": "IDLE", "fermo": true } : { "testo": "Other", "fermo": false };
};

/** Tutti gli uomini del giocatore con i dati delle quattro categorie. Solo lettura: la chiama l'interfaccia. */
Barter.prototype.EconomiaPopolo = function(giocatore)
{
	const elenco = [];
	if (giocatore <= 0)
		return elenco;
	const cmpTemplateManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_TemplateManager);
	for (const ent of Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetEntitiesByPlayer(giocatore))
	{
		const stato = this.EconomiaStato(ent);
		if (!stato)
			continue;
		const scheda = this.economiaUnita && this.economiaUnita.get(ent) || {};
		const categoria = this.EconomiaCategoria(ent);
		const mercante = !!Engine.QueryInterface(ent, IID_Identity)?.HasClass("Trader");
		const gruppo = stato.nobile || stato.re ? "nobili" : mercante ? "mercanti" :
			categoria === "civile" || categoria === "schiavo" ? "lavoratori" : "guerrieri";
		const uomo = {
			"ent": ent,
			"template": cmpTemplateManager.GetCurrentTemplateName(ent),
			"nome": stato.nome,
			"gruppo": gruppo,
			"re": !!stato.re,
			"nobile": !!stato.nobile,
			"schiavo": !!stato.schiavo,
			"umore": stato.umore,
			"umoreChiave": stato.umoreChiave || "",
			"umoreNome": stato.umoreNome || "",
			"borsa": Math.floor(stato.borsa),
			"paga": stato.schiavo || stato.re ? 0 : stato.paga,
			"quote": stato.quote,
			"prezziQuote": stato.prezziQuote,
			"senzaPaga": !!(scheda.pagaMancata || stato.senzaPaga),
			"carriera": stato.carriera,
			"puoMercante": !!stato.puoMercante,
			"puoNotabile": !!stato.puoNotabile,
			"aspiraTitolo": !!stato.aspiraTitolo && !!stato.reVivo,
			"puoTitolo": !!stato.puoTitolo,
			"artigiano": !!stato.artigiano,
			"puoArtigiano": !!stato.puoArtigiano,
			"legame": stato.legame || "",
			"signore": stato.legame ? stato.signoreNome : "",
			"puoLegame": !!stato.puoLegame,
			"equip": {}
		};
		for (const tipo in stato.equip)
			uomo.equip[tipo] = { "livello": stato.equip[tipo].livello, "puo": !!stato.equip[tipo].puo && !!stato.equip[tipo].prossima };
		if (gruppo === "guerrieri")
		{
			Object.assign(uomo, this.EconomiaPopoloForza(ent));
			uomo.tipo = this.EconomiaPopoloTipo(ent);
		}
		else if (gruppo === "nobili")
		{
			const sudditi = stato.sudditi || { "guardie": 0, "liberi": 0, "schiavi": 0, "idGuardie": [], "idSchiavi": [] };
			uomo.sudditi = sudditi.guardie + sudditi.liberi + sudditi.schiavi;
			uomo.idGuardie = sudditi.idGuardie;
			uomo.idSchiavi = sudditi.idSchiavi;
			uomo.puoSchiavo = !!stato.puoSchiavo;
			uomo.tributoFatto = !!stato.reTributo;
			uomo.carica = this.EconomiaCaricaDi(giocatore, ent) || "";
			uomo.ville = this.EconomiaPossedimentiDi(ent, "villa");
		}
		else if (gruppo === "lavoratori")
		{
			const lavoro = this.EconomiaPopoloLavoro(ent, stato);
			uomo.lavoro = lavoro.testo;
			uomo.fermo = lavoro.fermo && !!Engine.QueryInterface(ent, IID_ResourceGatherer);
			uomo.reso = Math.round((scheda.cottimoIeri || 0) + (scheda.renditaIeri || 0));
		}
		else
		{
			const rotta = this.EconomiaStatoRotta(ent);
			uomo.rottaAuto = !!rotta && rotta.auto;
			const carico = this.EconomiaCaricoDati(ent).carico;
			uomo.carico = carico ? carico.quanti + " " + carico.nome : "";
			uomo.verso = carico ? carico.verso : "";
		}
		elenco.push(uomo);
	}
	return elenco.sort((a, b) => a.ent - b.ent);
};

/** Ordine del giocatore: chi tra le persone scelte e' fermo va a raccogliere la risorsa piu' vicina. */
Barter.prototype.EconomiaMettiAlLavoro = function(giocatore, unita)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer))
		return;
	const cmpRange = Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager);
	// Alberi, miniere e cespugli sono di Gaia; i campi sono del giocatore.
	const risorse = cmpRange.GetEntitiesByPlayer(0).concat(cmpRange.GetEntitiesByPlayer(giocatore)).filter(ent =>
		Engine.QueryInterface(ent, IID_ResourceSupply) && Engine.QueryInterface(ent, IID_Position)?.IsInWorld());
	let mandati = 0, senzaRisorse = 0;
	for (const ent of unita)
	{
		const cmpUnitAI = Engine.QueryInterface(ent, IID_UnitAI);
		const cmpPosition = Engine.QueryInterface(ent, IID_Position);
		if (!this.EconomiaMiaPersona(giocatore, ent) || !cmpUnitAI || !cmpPosition || !cmpPosition.IsInWorld() ||
			!Engine.QueryInterface(ent, IID_ResourceGatherer) || cmpUnitAI.GetCurrentState().indexOf("IDLE") === -1)
			continue;
		const qui = cmpPosition.GetPosition2D();
		const vicine = [];
		for (const r of risorse)
		{
			const distanza = Engine.QueryInterface(r, IID_Position).GetPosition2D().distanceTo(qui);
			if (distanza <= ECONOMIA_POPOLO_RAGGIO_LAVORO)
				vicine.push({ "ent": r, "tipo": Engine.QueryInterface(r, IID_ResourceSupply).GetType().generic, "distanza": distanza });
		}
		// A rotazione, cosi' non vanno tutti sulla stessa risorsa.
		const primo = mandati % ECONOMIA_POPOLO_RISORSE.length;
		const ordine = ECONOMIA_POPOLO_RISORSE.slice(primo).concat(ECONOMIA_POPOLO_RISORSE.slice(0, primo));
		const bersaglio = this.EconomiaPilotaRisorsa(qui, ordine, ent, vicine);
		if (bersaglio === null)
		{
			++senzaRisorse;
			continue;
		}
		cmpUnitAI.Gather(bersaglio, false);
		++mandati;
	}
	this.EconomiaAvviso(giocatore, "Working: " + mandati + (senzaRisorse ? ". With nothing to gather nearby: " + senzaRisorse : "") + ".");
};
