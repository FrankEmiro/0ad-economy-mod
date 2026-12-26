// Mod economia: il fuoco. Si appicca un punto; sull'erba si allarga per qualche metro e poi si spegne da solo.
// Chi e' dentro le fiamme brucia, le cose infiammabili (legno, alberi, campi) prendono fuoco e alla fine vengono distrutte.
// Non si puo' spegnere. Se si continua ad appiccare, le macchie si riuniscono.

Barter.prototype.economiaFuocoDati = {
	"raggio": 3,          // metri: chi sta dentro una macchia brucia
	"viteMin": 30,        // secondi di vita di una macchia sull'erba
	"viteMax": 50,
	"generazioni": 2,     // salti da 2-3 metri: la macchia arriva a 4-6 metri
	"figli": 2,           // ogni macchia ne genera al massimo due
	"massimo": 80,        // macchie contemporanee
	"unione": 4,          // metri: un nuovo appiccare dentro questo raggio rinnova la macchia
	"attesa": 3,          // secondi tra due comandi dello stesso giocatore
	"dannoUnita": 6,      // punti vita al secondo
	"massimoBruciano": 120
};

Barter.prototype.EconomiaFuocoAcqua = function(x, z)
{
	const terreno = Engine.QueryInterface(SYSTEM_ENTITY, IID_Terrain);
	const acqua = Engine.QueryInterface(SYSTEM_ENTITY, IID_WaterManager);
	if (!terreno || !acqua)
		return false;
	return terreno.GetGroundLevel(x, z) < acqua.GetWaterLevel(x, z);
};

Barter.prototype.EconomiaFuocoMacchia = function(x, z, generazione, vita)
{
	const d = this.economiaFuocoDati;
	if (this.economiaFuochi.length >= d.massimo || this.EconomiaFuocoAcqua(x, z))
		return;
	const ent = Engine.AddEntity("special/economia_fuoco");
	Engine.QueryInterface(ent, IID_Position).JumpTo(x, z);
	this.economiaFuochi.push({ "ent": ent, "x": x, "z": z, "gen": generazione, "figli": 0, "scade": this.economiaSecondo + vita });
};

Barter.prototype.EconomiaAppiccaFuoco = function(giocatore, x, z, senzaAttesa)
{
	if (giocatore < 1 || !isFinite(x) || !isFinite(z))
		return;
	const d = this.economiaFuocoDati;
	if (!this.economiaFuochi) this.economiaFuochi = [];
	if (!this.economiaBruciano) this.economiaBruciano = new Map();
	if (!this.economiaFuocoUltimo) this.economiaFuocoUltimo = {};
	if (!senzaAttesa && this.economiaFuocoUltimo[giocatore] !== undefined && this.economiaSecondo - this.economiaFuocoUltimo[giocatore] < d.attesa)
		return;
	this.economiaFuocoUltimo[giocatore] = this.economiaSecondo;
	const vita = randFloat(d.viteMin, d.viteMax);
	let vicino = false;
	for (const m of this.economiaFuochi)
		if (Math.hypot(m.x - x, m.z - z) <= d.unione)
		{
			// Le macchie vicine si riuniscono: il fuoco riparte da capo e puo' allargarsi ancora.
			m.gen = 0;
			m.figli = 0;
			m.scade = Math.max(m.scade, this.economiaSecondo + vita);
			vicino = true;
		}
	if (!vicino)
		this.EconomiaFuocoMacchia(x, z, 0, vita);
	// Appiccare sopra qualcosa di infiammabile lo accende subito.
	this.EconomiaFuocoContatto(x, z, 1.5, 1);
};

/** Da cosa e' fatta una cosa: quanti secondi impiega a bruciare (0 = non brucia). */
Barter.prototype.EconomiaFuocoDurata = function(ent)
{
	const sorgente = Engine.QueryInterface(ent, IID_ResourceSupply);
	if (sorgente)
	{
		const tipo = sorgente.GetType();
		return tipo && (tipo.generic == "wood" || tipo.specific == "fruit" || tipo.specific == "grain") ? 15 : 0;
	}
	if (!Engine.QueryInterface(ent, IID_Health) || !Engine.QueryInterface(ent, IID_Identity))
		return 0;
	const costo = Engine.QueryInterface(ent, IID_Cost)?.GetResourceCosts();
	if (!costo)
		return 0;
	let totale = 0;
	for (const k in costo)
		totale += costo[k];
	const legno = (costo.wood || 0) / (totale || 1);
	return legno > 0.5 ? Math.round(25 + (1 - legno) * 50) : 0;
};

Barter.prototype.EconomiaFuocoAccendi = function(ent)
{
	if (this.economiaBruciano.has(ent) || this.economiaBruciano.size >= this.economiaFuocoDati.massimoBruciano)
		return;
	const durata = this.EconomiaFuocoDurata(ent);
	if (!durata)
		return;
	const cmpPosition = Engine.QueryInterface(ent, IID_Position);
	if (!cmpPosition || !cmpPosition.IsInWorld())
		return;
	const pos = cmpPosition.GetPosition2D();
	const vita = Engine.QueryInterface(ent, IID_Health);
	const fiamma = Engine.AddEntity(Engine.QueryInterface(ent, IID_ResourceSupply) ? "special/economia_fuoco" : "special/economia_fuoco_grande");
	Engine.QueryInterface(fiamma, IID_Position).JumpTo(pos.x, pos.y);
	this.economiaBruciano.set(ent, { "resta": durata, "fiamma": fiamma, "colpo": vita ? Math.ceil(vita.GetMaxHitpoints() / durata) : 0 });
};

/** Chi e' nel raggio brucia; le cose infiammabili prendono fuoco con la probabilita' data. */
Barter.prototype.EconomiaFuocoContatto = function(x, z, raggio, probabilita)
{
	const cmpRange = Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager);
	const giocatori = [];
	for (let i = 0; i <= Engine.QueryInterface(SYSTEM_ENTITY, IID_PlayerManager).GetNumPlayers(); ++i)
		giocatori.push(i);
	for (const ent of cmpRange.ExecuteQueryAroundPos(new Vector2D(x, z), 0, raggio, giocatori, IID_Identity, true))
	{
		const cmpHealth = Engine.QueryInterface(ent, IID_Health);
		if (cmpHealth && Engine.QueryInterface(ent, IID_UnitAI))
		{
			if (cmpHealth.GetHitpoints() > 0)
				cmpHealth.Reduce(this.economiaFuocoDati.dannoUnita);
		}
		else if (randFloat(0, 1) < probabilita)
			this.EconomiaFuocoAccendi(ent);
	}
};

/** Una volta al secondo. */
Barter.prototype.EconomiaFuocoSecondo = function()
{
	if (!this.economiaFuochi || (!this.economiaFuochi.length && !this.economiaBruciano.size))
		return;
	const d = this.economiaFuocoDati;
	const adesso = this.economiaSecondo;
	for (const m of this.economiaFuochi.slice())
	{
		if (adesso >= m.scade)
		{
			Engine.DestroyEntity(m.ent);
			this.economiaFuochi.splice(this.economiaFuochi.indexOf(m), 1);
			continue;
		}
		if (m.gen < d.generazioni && m.figli < d.figli && randFloat(0, 1) < 0.3)
		{
			++m.figli;
			const angolo = randFloat(0, 2 * Math.PI), passo = randFloat(2, 3);
			this.EconomiaFuocoMacchia(m.x + passo * Math.cos(angolo), m.z + passo * Math.sin(angolo), m.gen + 1,
				randFloat(d.viteMin, d.viteMax) * (1 - 0.2 * m.gen));
		}
		this.EconomiaFuocoContatto(m.x, m.z, d.raggio, 0.4);
	}
	for (const [ent, b] of Array.from(this.economiaBruciano))
	{
		const cmpPosition = Engine.QueryInterface(ent, IID_Position);
		const cmpHealth = Engine.QueryInterface(ent, IID_Health);
		if (!Engine.QueryInterface(ent, IID_Identity) || !cmpPosition || !cmpPosition.IsInWorld() || (cmpHealth && cmpHealth.GetHitpoints() <= 0))
		{
			Engine.DestroyEntity(b.fiamma);
			this.economiaBruciano.delete(ent);
			continue;
		}
		const pos = cmpPosition.GetPosition2D();
		--b.resta;
		if (cmpHealth && b.colpo)
			cmpHealth.Reduce(b.colpo);
		if (b.resta <= 0)
		{
			Engine.DestroyEntity(b.fiamma);
			this.economiaBruciano.delete(ent);
			if (cmpHealth && cmpHealth.GetHitpoints() > 0)
				cmpHealth.Kill();
			else if (!cmpHealth)
				Engine.DestroyEntity(ent);
			continue;
		}
		// Il fuoco passa alle cose vicine e brucia chi e' accanto.
		this.EconomiaFuocoContatto(pos.x, pos.y, 4, 0.15);
	}
};

/** Ordine del giocatore: le sue unita' vanno al punto e li' appiccano il fuoco. Solo le unita' possono farlo. */
Barter.prototype.EconomiaOrdineFuoco = function(giocatore, unita, x, z)
{
	if (giocatore < 1 || !isFinite(x) || !isFinite(z))
		return;
	if (!this.economiaOrdiniFuoco) this.economiaOrdiniFuoco = new Map();
	let dati = 0;
	for (const ent of unita.slice(0, 40))
	{
		const cmpUnitAI = Engine.QueryInterface(ent, IID_UnitAI);
		const cmpPosition = Engine.QueryInterface(ent, IID_Position);
		const cmpOwnership = Engine.QueryInterface(ent, IID_Ownership);
		if (!cmpUnitAI || !cmpPosition || !cmpPosition.IsInWorld() || !cmpOwnership || cmpOwnership.GetOwner() != giocatore || this.EconomiaAmbasciatoreInPace(ent))
			continue;
		// Il drago sputa il fuoco da lontano: si ferma 15 metri prima del punto (altrimenti brucerebbe).
		let ax = x, az = z;
		if (this.EconomiaEUnDrago(ent))
		{
			const qui = cmpPosition.GetPosition2D();
			const dist = Math.hypot(x - qui.x, z - qui.y);
			if (dist > 15)
			{
				ax = qui.x + (x - qui.x) * (1 - 15 / dist);
				az = qui.y + (z - qui.y) * (1 - 15 / dist);
			}
			else if (dist > 0.1)
			{
				// Troppo vicino: si allontana fino a 15 metri.
				ax = x + (qui.x - x) * 15 / dist;
				az = z + (qui.y - z) * 15 / dist;
			}
		}
		cmpUnitAI.WalkToPointRange(ax, az, 0, 2, false);
		this.economiaOrdiniFuoco.set(ent, { "giocatore": giocatore, "x": x, "z": z, "ax": ax, "az": az, "scade": this.economiaSecondo + 120 });
		++dati;
	}
	if (dati)
		this.EconomiaAvviso(giocatore, dati == 1 ? "A unit goes to set the fire." : dati + " units go to set the fire.");
};

/** Ogni secondo: chi e' arrivato appicca il fuoco; chi muore o non arriva in due minuti lascia perdere. */
Barter.prototype.EconomiaOrdiniFuocoSecondo = function()
{
	if (!this.economiaOrdiniFuoco || !this.economiaOrdiniFuoco.size)
		return;
	for (const [ent, o] of Array.from(this.economiaOrdiniFuoco))
	{
		const cmpPosition = Engine.QueryInterface(ent, IID_Position);
		if (!cmpPosition || !cmpPosition.IsInWorld() || this.economiaSecondo > o.scade)
		{
			this.economiaOrdiniFuoco.delete(ent);
			continue;
		}
		const p = cmpPosition.GetPosition2D();
		// Arrivato (il drago: al suo punto di sosta), oppure fermo poco prima (davanti a un edificio o a un ostacolo).
		const d = Math.hypot(p.x - (o.ax !== undefined ? o.ax : o.x), p.y - (o.az !== undefined ? o.az : o.z));
		if (d <= 4 || d <= 14 && Engine.QueryInterface(ent, IID_UnitAI)?.IsIdle())
		{
			this.economiaOrdiniFuoco.delete(ent);
			this.EconomiaAppiccaFuoco(o.giocatore, o.x, o.z);
		}
	}
};

/** Una lingua di fuoco: macchie ogni 3 metri dal punto di partenza (la bocca del drago) fino al bersaglio. */
Barter.prototype.EconomiaFuocoLinea = function(giocatore, x0, z0, x1, z1)
{
	const lungo = Math.hypot(x1 - x0, z1 - z0);
	const n = Math.min(10, Math.max(1, Math.round(lungo / 3)));
	for (let i = 0; i <= n; ++i)
		this.EconomiaAppiccaFuoco(giocatore, x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, true);
};
