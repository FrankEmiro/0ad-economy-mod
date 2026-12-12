// Mod economia: alberi piantati dalle unita'. Un lavoratore (contadino, boscaiolo...) va al punto, lavora qualche secondo,
// paga pochi denari dalla cassa e pianta una piantina. In 5 minuti diventa un albero vero (quercia) da tagliare.

Barter.prototype.economiaAlberiDati = {
	"costo": 10,             // denari dalla cassa
	"lavoro": 8,             // secondi di lavoro sul posto
	"crescita": 300,         // secondi: dalla piantina all'albero
	"stadi": [0, 100],       // dopo quanti secondi la piantina passa al modello successivo
	"massimo": 60,           // piantine ancora in crescita per giocatore
	"distanza": 2.5          // metri liberi attorno
};

/** Solo i lavoratori civili piantano (non i soldati). */
Barter.prototype.EconomiaPuoPiantare = function(ent)
{
	const id = Engine.QueryInterface(ent, IID_Identity);
	return !!(id && id.HasClass("Support") && Engine.QueryInterface(ent, IID_ResourceGatherer) && Engine.QueryInterface(ent, IID_UnitAI));
};

Barter.prototype.EconomiaPostoLibero = function(x, z)
{
	if (this.EconomiaFuocoAcqua(x, z))
		return false;
	const cmpRange = Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager);
	const giocatori = [];
	for (let i = 0; i <= Engine.QueryInterface(SYSTEM_ENTITY, IID_PlayerManager).GetNumPlayers(); ++i)
		giocatori.push(i);
	for (const ent of cmpRange.ExecuteQueryAroundPos(new Vector2D(x, z), 0, this.economiaAlberiDati.distanza, giocatori, IID_Identity, true))
		if (!Engine.QueryInterface(ent, IID_UnitAI))
			return false;
	return true;
};

/** Piantina subito visibile (come la fondazione di un edificio): si paga al clic; cresce solo dopo il lavoro. */
Barter.prototype.EconomiaPiantinaPrenota = function(giocatore, x, z)
{
	const d = this.economiaAlberiDati;
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer)
		return null;
	if (this.economiaAlberi.filter(a => a.giocatore == giocatore).length >= d.massimo)
		return "Too many saplings growing: wait until they become trees.";
	if (!this.EconomiaPostoLibero(x, z))
		return "You cannot plant here: the spot is occupied or it is water.";
	if (cmpPlayer.GetResourceCounts().denari < d.costo)
		return "Not enough denarii to plant a tree (" + d.costo + ").";
	this.EconomiaSegna(cmpPlayer, "doni", d.costo);
	cmpPlayer.AddResource("denari", -d.costo);
	const ent = Engine.AddEntity("special/economia_albero_0");
	const cmpPos = Engine.QueryInterface(ent, IID_Position);
	cmpPos.JumpTo(x, z);
	cmpPos.SetYRotation(randFloat(0, 2 * Math.PI));
	const albero = { "ent": ent, "x": x, "z": z, "giocatore": giocatore, "nato": null, "stadio": 0 };
	this.economiaAlberi.push(albero);
	return albero;
};

/** Piantina annullata prima del lavoro: sparisce e i denari tornano in cassa. */
Barter.prototype.EconomiaPiantinaAnnulla = function(o)
{
	const i = this.economiaAlberi.indexOf(o.albero);
	if (i < 0 || o.albero.nato !== null)
		return;
	this.economiaAlberi.splice(i, 1);
	Engine.DestroyEntity(o.albero.ent);
	QueryPlayerIDInterface(o.giocatore)?.AddResource("denari", this.economiaAlberiDati.costo);
};

Barter.prototype.EconomiaOrdinePianta = function(giocatore, unita, x, z, coda)
{
	if (giocatore < 1 || !isFinite(x) || !isFinite(z))
		return;
	if (!this.economiaOrdiniAlbero) this.economiaOrdiniAlbero = {};
	if (!this.economiaAlberi) this.economiaAlberi = [];
	let dati = 0, errore = "";
	for (const ent of unita.slice(0, 40))
	{
		const cmpUnitAI = Engine.QueryInterface(ent, IID_UnitAI);
		const cmpPosition = Engine.QueryInterface(ent, IID_Position);
		const cmpOwnership = Engine.QueryInterface(ent, IID_Ownership);
		if (!cmpUnitAI || !cmpPosition || !cmpPosition.IsInWorld() || !cmpOwnership || cmpOwnership.GetOwner() != giocatore || !this.EconomiaPuoPiantare(ent))
			continue;
		// Piu' lavoratori scelti: ognuno pianta accanto agli altri (uno ogni 3 metri su una fila).
		const px = x + 3 * dati, pz = z;
		const albero = this.EconomiaPiantinaPrenota(giocatore, px, pz);
		if (typeof albero == "string")
		{
			errore = albero;
			break;
		}
		if (!albero)
			continue;
		let lista = this.economiaOrdiniAlbero[ent];
		if (!coda && lista)
		{
			for (const vecchio of lista)
				this.EconomiaPiantinaAnnulla(vecchio);
			lista = null;
		}
		if (!lista)
			lista = this.economiaOrdiniAlbero[ent] = [];
		lista.push({ "giocatore": giocatore, "x": px, "z": pz, "scade": 0, "inizio": null, "partito": false, "albero": albero });
		++dati;
	}
	if (dati)
		this.EconomiaAvviso(giocatore, dati == 1 ? "A worker goes to plant a tree." : dati + " workers go to plant trees.");
	else
		this.EconomiaAvviso(giocatore, errore || "Only civilian workers (farmers, woodcutters...) plant trees.");
};

Barter.prototype.EconomiaPiantaFinito = function(o)
{
	// La piantina esiste gia' (messa al clic): ora comincia a crescere.
	if (this.economiaAlberi.indexOf(o.albero) >= 0)
		o.albero.nato = this.economiaSecondo;
};

/** Ogni secondo: chi e' arrivato lavora e pianta; le piantine crescono. */
Barter.prototype.EconomiaAlberiSecondo = function()
{
	const d = this.economiaAlberiDati;
	if (this.economiaOrdiniAlbero)
		for (const k of Object.keys(this.economiaOrdiniAlbero))
		{
			const ent = +k, lista = this.economiaOrdiniAlbero[k];
			if (!Array.isArray(lista) || !lista.length)
			{
				delete this.economiaOrdiniAlbero[k];
				continue;
			}
			const o = lista[0];
			const cmpPosition = Engine.QueryInterface(ent, IID_Position);
			if (!cmpPosition || !cmpPosition.IsInWorld())
			{
				for (const v of lista)
					this.EconomiaPiantinaAnnulla(v);
				delete this.economiaOrdiniAlbero[k];
				continue;
			}
			if (!o.partito)
			{
				o.partito = true;
				o.scade = this.economiaSecondo + 120;
				Engine.QueryInterface(ent, IID_UnitAI)?.WalkToPointRange(o.x, o.z, 0, 1.5, false);
			}
			if (this.economiaSecondo > o.scade)
			{
				this.EconomiaPiantinaAnnulla(o);
				lista.shift();
				if (!lista.length)
					delete this.economiaOrdiniAlbero[k];
				continue;
			}
			if (o.inizio === null)
			{
				const p = cmpPosition.GetPosition2D();
				const dist = Math.hypot(p.x - o.x, p.y - o.z);
				if (dist <= 4 || dist <= 12 && Engine.QueryInterface(ent, IID_UnitAI)?.IsIdle())
					o.inizio = this.economiaSecondo;
			}
			else if (this.economiaSecondo - o.inizio >= d.lavoro)
			{
				lista.shift();
				if (!lista.length)
					delete this.economiaOrdiniAlbero[k];
				this.EconomiaPiantaFinito(o);
			}
		}
	if (!this.economiaAlberi || !this.economiaAlberi.length)
		return;
	for (const a of this.economiaAlberi.slice())
	{
		if (a.nato === null)
			continue;
		const eta = this.economiaSecondo - a.nato;
		if (eta >= d.crescita)
		{
			Engine.DestroyEntity(a.ent);
			this.economiaAlberi.splice(this.economiaAlberi.indexOf(a), 1);
			const albero = Engine.AddEntity("gaia/tree/oak_new");
			// Come ogni albero del gioco appartiene alla natura (giocatore 0): senza proprietario i calcoli danno NaN.
			Engine.QueryInterface(albero, IID_Ownership)?.SetOwner(0);
			const cmpPos = Engine.QueryInterface(albero, IID_Position);
			cmpPos.JumpTo(a.x, a.z);
			cmpPos.SetYRotation(randFloat(0, 2 * Math.PI));
			continue;
		}
		const stadio = eta >= d.stadi[1] ? 1 : 0;
		if (stadio != a.stadio)
		{
			Engine.DestroyEntity(a.ent);
			a.stadio = stadio;
			a.ent = Engine.AddEntity("special/economia_albero_" + stadio);
			const cmpPos = Engine.QueryInterface(a.ent, IID_Position);
			cmpPos.JumpTo(a.x, a.z);
			cmpPos.SetYRotation(randFloat(0, 2 * Math.PI));
		}
	}
};
