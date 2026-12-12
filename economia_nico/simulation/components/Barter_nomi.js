// Mod economia: ogni persona ha un nome proprio; chi si arricchisce si colora d'oro e indossa un mantello.

const ECONOMIA_NOMI = {
	"greci": {
		"male": ["Nikias", "Lysandros", "Kallias", "Demetrios", "Philon", "Theron", "Alkibiades", "Menon", "Xanthos", "Iason", "Kleon", "Dion", "Pyrrhos", "Stephanos", "Andreas", "Hermon", "Leandros", "Timon", "Nikanor", "Aristos", "Phaidon", "Kimon", "Eudoros", "Sosias", "Glaukon", "Myron", "Damon", "Agathon", "Linos", "Herakleides", "Polybos", "Zenon"],
		"female": ["Kallisto", "Myrrine", "Theano", "Aspasia", "Lysandra", "Phoibe", "Ismene", "Chloe", "Daphne", "Eirene", "Korinna", "Melitta", "Nikarete", "Xanthippe", "Doris", "Helike"]
	},
	"romani": {
		"male": ["Marcus", "Lucius", "Gaius", "Titus", "Publius", "Quintus", "Aulus", "Decimus", "Sextus", "Gnaeus", "Servius", "Manius", "Flavius", "Cassius", "Valerius", "Aemilius", "Horatius", "Fabius", "Junius", "Claudius", "Livius", "Cornelius", "Octavius", "Septimus"],
		"female": ["Livia", "Claudia", "Cornelia", "Aemilia", "Octavia", "Julia", "Tullia", "Valeria", "Fulvia", "Porcia", "Marcia", "Lucretia"]
	},
	"celti": {
		"male": ["Brennos", "Cadoc", "Maelgwn", "Orgetorix", "Dumnorix", "Caratacos", "Vindex", "Ambiorix", "Litaviccos", "Boduoc", "Taran", "Cunobelin", "Segovax", "Lugotorix", "Epos", "Comux", "Andecom", "Tasciovan"],
		"female": ["Brigid", "Epona", "Cartimandua", "Boudica", "Camma", "Chiomara", "Rhiannon", "Nerys", "Aife", "Onomaris"]
	},
	"iberi": {
		"male": ["Indibil", "Mandonius", "Edeco", "Istolatios", "Indortes", "Orison", "Allucius", "Tautamos", "Punicus", "Caisaros", "Corocuta", "Retogenes", "Olyndicus", "Megaravicus"],
		"female": ["Himilce", "Tanit", "Neitin", "Sicounin", "Ausa", "Galduria", "Bilbilis", "Urcetis"]
	},
	"punici": {
		"male": ["Hanno", "Mago", "Bomilcar", "Hasdrubal", "Himilco", "Gisco", "Adherbal", "Maharbal", "Carthalo", "Bostar", "Sakarbaal", "Eshmun", "Baalyaton", "Azmelqart"],
		"female": ["Elissa", "Sophonisba", "Arishat", "Batnoam", "Tanith", "Germelqart", "Shibboleth", "Amotmilqart"]
	},
	"persiani": {
		"male": ["Cyrus", "Darius", "Ardashir", "Bahram", "Mithradates", "Artabanos", "Tissaphernes", "Pharnabazos", "Gobryas", "Hydarnes", "Megabyzos", "Orontes", "Otanes", "Bagoas", "Arsames", "Ariobarzanes"],
		"female": ["Atossa", "Parysatis", "Roxana", "Amestris", "Artystone", "Mandane", "Stateira", "Irdabama"]
	},
	"indiani": {
		"male": ["Arjuna", "Bhima", "Vikram", "Chanakya", "Ashoka", "Kunala", "Samprati", "Dasharatha", "Rudra", "Vasu", "Devadatta", "Nanda", "Surya", "Kirti", "Bhadra", "Jivaka"],
		"female": ["Devi", "Charumati", "Tishya", "Padmavati", "Sanghamitta", "Amrapali", "Madhavi", "Lila"]
	},
	"cinesi": {
		"male": ["Wei", "Liang", "Zhang Min", "Li Guang", "Chen Ping", "Wang Yi", "Zhao Yun", "Liu An", "Sun Bo", "Han Xin", "Zhou Bo", "Gao Zu", "Xu Feng", "Ma Teng", "Deng Yu", "Ban Chao"],
		"female": ["Mei", "Lan", "Xiu", "Ying", "Zhao Jun", "Ban Zhao", "Wen Jun", "Li Hua"]
	},
	"kushiti": {
		"male": ["Arkamani", "Tanyidamani", "Natakamani", "Piankhi", "Shabaka", "Taharqa", "Aspelta", "Harsiotef", "Nastasen", "Irike", "Anlamani", "Senkamanisken", "Talakhamani", "Amanislo"],
		"female": ["Amanirenas", "Amanishakheto", "Shanakdakhete", "Nawidemak", "Amanitore", "Bartare", "Qalhata", "Abar"]
	},
	"germani": {
		"male": ["Arminius", "Ariovist", "Maroboduus", "Segestes", "Inguiomer", "Sigimer", "Chariovalda", "Gannascus", "Italicus", "Vannius", "Catualda", "Malorix", "Verritus", "Boiocalus"],
		"female": ["Thusnelda", "Veleda", "Ganna", "Aurinia", "Waluburg", "Ramis", "Albruna", "Hildur"]
	}
};
const ECONOMIA_CULTURE = {
"athen": "greci", "spart": "greci", "mace": "greci", "sele": "greci", "ptol": "greci", "rome": "romani", "gaul": "celti", "brit": "celti", "iber": "iberi", "cart": "punici", "pers": "persiani", "maur": "indiani", "han": "cinesi", "kush": "kushiti", "germ": "germani"
};
const ECONOMIA_CON_NOME = ["civile", "fante", "cavaliere", "campione", "schiavo"];

// Patrimonio = borsa + prezzo pagato per le quote. Il colore moltiplica quello della figura intera.
const ECONOMIA_LIVELLI = [
	{ "nome": "Common", "veste": "economia_comune", "da": 0, "colore": [1, 1, 1] },
	{ "nome": "Well-off", "veste": "economia_comune", "da": 50, "colore": [1.25, 1.12, 0.8] },
	{ "nome": "Rich", "veste": "economia_ricco", "da": 100, "colore": [1.6, 1.32, 0.6] },
	{ "nome": "Very rich", "veste": "economia_moltoricco", "da": 180, "colore": [2.1, 1.65, 0.35] }
];
const ECONOMIA_MARGINE = 10;   // per non cambiare colore avanti e indietro vicino a una soglia

/** Il nome dell'unita': unico nella partita (se finiscono si aggiunge un numero). */
Barter.prototype.EconomiaNome = function(ent, categoria)
{
	const cmpIdentity = Engine.QueryInterface(ent, IID_Identity);
	if (ECONOMIA_CON_NOME.indexOf(categoria) === -1 || !cmpIdentity)
		return "";
	const cultura = ECONOMIA_CULTURE[cmpIdentity.GetCiv()] || "greci";
	const genere = cmpIdentity.GetPhenotype() === "female" ? "female" : "male";
	const nomi = ECONOMIA_NOMI[cultura][genere];
	if (!this.economiaNomiDati)
		this.economiaNomiDati = new Map();
	const chiave = cultura + genere;
	const n = this.economiaNomiDati.get(chiave) || 0;
	this.economiaNomiDati.set(chiave, n + 1);
	const giro = Math.floor(n / nomi.length);
	return nomi[n % nomi.length] + (giro ? " " + (giro + 1) : "");
};

Barter.prototype.EconomiaLivello = function(patrimonio, attuale)
{
	let livello = 0;
	for (let i = 1; i < ECONOMIA_LIVELLI.length; ++i)
		if (patrimonio >= ECONOMIA_LIVELLI[i].da - (i <= attuale ? ECONOMIA_MARGINE : 0))
			livello = i;
	return livello;
};

/** Aggiorna il colore dell'unita' secondo quanto possiede. */
Barter.prototype.EconomiaAspetto = function(ent)
{
	const scheda = this.economiaUnita && this.economiaUnita.get(ent);
	const categoria = scheda && this.EconomiaCategoria(ent);
	if (!categoria || !this.ECONOMIA_CATEGORIE[categoria].paga)
		return;
	const attuale = scheda.livello || 0;
	const livello = this.EconomiaLivello(scheda.borsa + this.EconomiaValoreQuote(ent), attuale);
	scheda.livello = livello;
	this.EconomiaVesti(ent, scheda);
	// Cambiare vestito (o salute) ricostruisce il modello e perde il colore: si ridà ogni volta.
	if (livello || attuale)
		this.EconomiaColora(ent, livello);
};

/** Mantello ai ricchi, mantello lungo e alloro ai nobili (varianti dei modelli create nel mod). */
Barter.prototype.EconomiaVesti = function(ent, scheda)
{
	const veste = scheda.nobile ? "economia_nobile" : ECONOMIA_LIVELLI[scheda.livello || 0].veste;
	if (veste === (scheda.veste || ECONOMIA_LIVELLI[0].veste))
		return;
	const cmpVisual = Engine.QueryInterface(ent, IID_Visual);
	if (!cmpVisual)
		return;
	scheda.veste = veste;
	cmpVisual.SetVariant("economia", veste);
};

Barter.prototype.EconomiaColora = function(ent, livello)
{
	const cmpVisual = Engine.QueryInterface(ent, IID_Visual);
	if (cmpVisual)
	{
		// Il Re e chi ha una carica tengono i colori veri: la tinta dorata coprirebbe corona e vestiti.
		const scheda = this.economiaUnita && this.economiaUnita.get(ent);
		const veri = scheda && (scheda.re || scheda.caricaVista);
		cmpVisual.SetShadingColor(...(veri ? [1, 1, 1] : ECONOMIA_LIVELLI[livello].colore), 1);
	}
};

Barter.prototype.EconomiaNomeLivello = function(livello)
{
	return ECONOMIA_LIVELLI[livello || 0].nome;
};
