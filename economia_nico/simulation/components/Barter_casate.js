// Mod economia: le casate. Chi compra il titolo di nobile riceve un nome e uno stemma.
// La bandiera della casata sta accanto al feudo del nobile (grande) e accanto agli
// edifici dove ha piu' quote di ogni altro (piccola). Il nobile, le sue guardie, i sudditi
// e gli schiavi portano la fascia della casata; una guardia a piedi porta il vessillo.
// Sono solo segni da vedere.

// L'ordine deve corrispondere a CASATE in strumenti/crea_stendardi.py.
const ECONOMIA_CASATE = [
	"of the Sun", "of the Moon", "of the Star", "of the Lightning", "of the Trident", "of the Laurel",
	"of the Spear", "of the Oak", "of the Wheat", "of the Amphora", "of the Mountain", "of the Wave"
];
const ECONOMIA_STENDARDO_MARGINE = 0.8;   // metri fuori dall'angolo dell'edificio

/** Il numero della casata di un nobile: si assegna la prima volta e resta. */
Barter.prototype.EconomiaCasata = function(scheda)
{
	if (scheda.casata === undefined)
	{
		this.economiaCasateDate = this.economiaCasateDate || 0;
		scheda.casata = this.economiaCasateDate++ % ECONOMIA_CASATE.length;
	}
	return scheda.casata;
};

Barter.prototype.EconomiaNomeCasata = function(numero)
{
	return "casata " + ECONOMIA_CASATE[numero];
};

/** La casata di una persona: la sua se e' nobile, altrimenti quella del signore. Solo lettura. */
Barter.prototype.EconomiaDatiCasata = function(ent)
{
	const scheda = this.economiaUnita && this.economiaUnita.get(ent);
	const signore = scheda && (scheda.nobile ? scheda : scheda.signore !== undefined && this.economiaUnita.get(scheda.signore));
	if (!signore || !signore.nobile || signore.casata === undefined)
		return { "casata": null };
	return { "casata": signore.casata, "casataNome": this.EconomiaNomeCasata(signore.casata) };
};

/** I centri di un nobile che si ribella tengono la sua bandiera. Da chiamare prima di sciogliere i feudi. */
Barter.prototype.EconomiaStendardiRibelli = function(nobile)
{
	const scheda = this.economiaUnita && this.economiaUnita.get(nobile);
	if (!scheda || !this.economiaFeudi)
		return;
	if (!this.economiaCentriRibelli)
		this.economiaCentriRibelli = new Map();
	for (const [centro, signore] of this.economiaFeudi)
		if (signore === nobile)
			this.economiaCentriRibelli.set(centro, this.EconomiaCasata(scheda));
};

/** Quali bandiere ci devono essere adesso: edificio -> casata, misura e colore. */
Barter.prototype.EconomiaStendardiVoluti = function()
{
	const voluti = new Map();
	const aggiungi = (edificio, casata, misura) =>
	{
		const cmpOwnership = Engine.QueryInterface(edificio, IID_Ownership);
		if (cmpOwnership && !Engine.QueryInterface(edificio, IID_Foundation) && !voluti.has(edificio))
			voluti.set(edificio, { "casata": casata, "misura": misura, "giocatore": cmpOwnership.GetOwner() });
	};
	const casataDi = unita =>
	{
		const scheda = this.economiaUnita && this.economiaUnita.get(unita);
		return scheda && scheda.nobile && !scheda.ribelle ? this.EconomiaCasata(scheda) : null;
	};

	if (this.economiaFeudi)
		for (const [centro, nobile] of this.economiaFeudi)
		{
			const casata = casataDi(nobile);
			if (casata !== null)
				aggiungi(centro, casata, "grande");
		}

	// Un centro ribelle tiene la bandiera finche' resta in piedi e nessun giocatore lo riprende.
	if (this.economiaCentriRibelli)
		for (const [centro, casata] of this.economiaCentriRibelli)
		{
			const cmpOwnership = Engine.QueryInterface(centro, IID_Ownership);
			if (!cmpOwnership || cmpOwnership.GetOwner() !== 0)
				this.economiaCentriRibelli.delete(centro);
			else
				aggiungi(centro, casata, "grande");
		}

	if (this.economiaQuote)
		for (const [edificio, dati] of this.economiaQuote)
		{
			const conta = new Map();
			for (const unita of dati.unita)
				conta.set(unita, (conta.get(unita) || 0) + 1);
			const massimo = Math.max(0, ...conta.values());
			for (const [unita, quante] of conta)
			{
				const casata = quante === massimo ? casataDi(unita) : null;
				if (casata !== null)
				{
					aggiungi(edificio, casata, "piccolo");
					break;
				}
			}
		}
	return voluti;
};

/** L'angolo dell'edificio piu' vicino a chi guarda con la visuale di partenza (a sud, poi a sinistra). */
Barter.prototype.EconomiaPostoStendardo = function(edificio)
{
	const cmpPosition = Engine.QueryInterface(edificio, IID_Position);
	if (!cmpPosition || !cmpPosition.IsInWorld())
		return null;
	const centro = cmpPosition.GetPosition2D();
	const cmpFootprint = Engine.QueryInterface(edificio, IID_Footprint);
	const forma = cmpFootprint && cmpFootprint.GetShape();
	const largo = (!forma ? 4 : forma.type === "square" ? forma.width / 2 : forma.radius * 0.7) + ECONOMIA_STENDARDO_MARGINE;
	const fondo = (!forma ? 4 : forma.type === "square" ? forma.depth / 2 : forma.radius * 0.7) + ECONOMIA_STENDARDO_MARGINE;
	const angolo = cmpPosition.GetRotation().y;
	const c = Math.cos(angolo);
	const s = Math.sin(angolo);
	let scelto = null;
	for (const [x, z] of [[-largo, -fondo], [largo, -fondo], [-largo, fondo], [largo, fondo]])
	{
		const punto = { "x": x * c + z * s, "z": -x * s + z * c };
		if (!scelto || punto.z < scelto.z - 0.5 || punto.z < scelto.z + 0.5 && punto.x < scelto.x)
			scelto = punto;
	}
	return { "x": centro.x + scelto.x, "z": centro.y + scelto.z };
};

/** La guardia a piedi che porta il vessillo di un nobile: resta la stessa finche' puo'. */
Barter.prototype.EconomiaVessillifero = function(nobile, signore)
{
	const puo = (ent, scheda) =>
	{
		// La scheda di un morto resta fino a sera: serve che l'unita' esista ancora.
		const cmpIdentity = !!scheda && Engine.QueryInterface(ent, IID_Identity);
		return !!cmpIdentity && !cmpIdentity.HasClass("Cavalry") &&
			!scheda.ribelle && scheda.signore === nobile && scheda.legame === "guardia";
	};
	if (!puo(signore.vessillifero, this.economiaUnita.get(signore.vessillifero)))
	{
		const trovata = this.EconomiaSudditiDi(nobile).find(([ent, scheda]) => puo(ent, scheda));
		signore.vessillifero = trovata && trovata[0];
	}
	return signore.vessillifero;
};

/** Veste fascia e vessillo a chi appartiene a una casata, e li toglie a chi ne esce. */
Barter.prototype.EconomiaInsegne = function()
{
	if (!this.economiaUnita)
		return;
	const portatori = new Set();
	for (const [ent, scheda] of this.economiaUnita)
		if (scheda.nobile && !scheda.ribelle)
			portatori.add(this.EconomiaVessillifero(ent, scheda));
	for (const [ent, scheda] of this.economiaUnita)
	{
		// I ribelli tengono addosso le insegne che avevano.
		if (scheda.ribelle)
			continue;
		const signore = scheda.nobile ? scheda : scheda.signore !== undefined && this.economiaUnita.get(scheda.signore);
		const casata = signore && signore.nobile ? this.EconomiaCasata(signore) : null;
		const vessillo = casata !== null && portatori.has(ent);
		// Si ricorda anche l'unita': una sostituita (promozione) va rivestita.
		const chiave = casata === null ? undefined : ent + ":" + casata + ":" + vessillo + ":" + !!scheda.nobile;
		if (scheda.insegne === chiave)
			continue;
		const cmpVisual = Engine.QueryInterface(ent, IID_Visual);
		if (!cmpVisual)
			continue;
		scheda.insegne = chiave;
		cmpVisual.SetVariant("economiaFascia", casata === null ? "economia_senzafascia" : "economia_fascia_" + casata);
		// Segno a terra dei nobili (come la stella degli eroi), nel colore della casata.
		cmpVisual.SetVariant("economiaAnello", casata !== null && scheda.nobile ? "economia_anello_" + casata : "economia_senzaanello");
		cmpVisual.SetVariant("economiaVessillo", vessillo ? "economia_vessillo_" + casata : "economia_senzavessillo");
		// Cambiare vestito ricostruisce il modello e perde il colore dei ricchi.
		if (scheda.livello)
			this.EconomiaColora(ent, scheda.livello);
	}
};

/** Una volta al secondo: mette, cambia e toglie bandiere e insegne. */
Barter.prototype.EconomiaAggiornaStendardi = function()
{
	// Anche chi era gia' nobile (o lo diventa) riceve subito la sua casata.
	if (this.economiaUnita)
		for (const scheda of this.economiaUnita.values())
			if (scheda.nobile)
				this.EconomiaCasata(scheda);

	this.EconomiaInsegne();

	const voluti = this.EconomiaStendardiVoluti();
	if (!this.economiaStendardi)
		this.economiaStendardi = new Map();
	for (const [edificio, bandiera] of this.economiaStendardi)
	{
		const voluto = voluti.get(edificio);
		if (voluto && voluto.casata === bandiera.casata && voluto.misura === bandiera.misura && voluto.giocatore === bandiera.giocatore)
			continue;
		Engine.DestroyEntity(bandiera.ent);
		this.economiaStendardi.delete(edificio);
	}
	for (const [edificio, voluto] of voluti)
	{
		if (this.economiaStendardi.has(edificio))
			continue;
		const posto = this.EconomiaPostoStendardo(edificio);
		if (!posto)
			continue;
		const ent = Engine.AddEntity("special/economia_stendardo_" + voluto.misura + "_" + voluto.casata);
		Engine.QueryInterface(ent, IID_Ownership).SetOwner(voluto.giocatore);
		Engine.QueryInterface(ent, IID_Position).JumpTo(posto.x, posto.z);
		this.economiaStendardi.set(edificio, { "ent": ent, ...voluto });
	}
};
