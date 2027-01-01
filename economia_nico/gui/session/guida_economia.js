// Mod economia: guidare un uomo dal basso. Funziona mentre e' aperta la visuale ravvicinata (tasto I).
// WASD lo muove rispetto a dove guarda la telecamera, Maiuscolo lo fa correre finche' ha fiato.
// Nelle viste "alle spalle" e "con i suoi occhi" il clic sinistro fa l'azione adatta a cio' che sta sotto il mirino
// e il tasto destro tenuto premuto gira lo sguardo (un clic destro breve agisce come sempre).
// Combattimento: clic tenuto su un nemico = colpo caricato (o mira), Spazio = parata. Il Re, il generale e i nobili
// danno ordini ai soldati vicini con i tasti 1-4 o con i bottoni in alto.
// Ogni effetto sulla partita passa dal comando "economia-guida" o dagli ordini normali del gioco.
// Quanti metri avanti sta la meta mentre si tiene premuto il tasto: pochi, cosi' davanti a un ostacolo non fa il giro
// largo, ma abbastanza da non arrivarci prima del rinnovo.
const ECONOMIA_GUIDA_PASSO = 12;
const ECONOMIA_GUIDA_PASSO_CORSA = 20;
const ECONOMIA_GUIDA_PASSO_BLOCCATO = 3;  // davanti a un muro o a un dirupo: resta li' invece di cercare una strada
const ECONOMIA_GUIDA_RINNOVA = 600;       // millisecondi: ogni quanto si sposta in avanti la meta
const ECONOMIA_GUIDA_MINIMO = 200;        // non piu' di un ordine per turno di gioco
const ECONOMIA_GUIDA_CURVA = 0.1;         // radianti: una svolta piu' piccola aspetta il rinnovo
const ECONOMIA_GUIDA_PRESENZA = 20000;    // ogni quanto si ripete al gioco che l'uomo e' guidato
const ECONOMIA_GUIDA_BORDO = 0.03;        // fascia ai lati dello schermo dove il puntatore gira lo sguardo
const ECONOMIA_GUIDA_LONTANO = 150;       // metri: oltre, un clic sul terreno non vale (si sta guardando l'orizzonte)
const ECONOMIA_GUIDA_TRASCINA = 6;        // punti: sotto, il tasto destro conta come un clic
const ECONOMIA_GUIDA_TIENI = 250;         // millisecondi: oltre, il clic su un nemico carica il colpo
const ECONOMIA_GUIDA_PARATA = 400;        // ogni quanto chi para si gira verso dove si guarda
const ECONOMIA_GUIDA_AVANTI = 60;         // metri: dove va l'assalto ordinato con il bottone
const ECONOMIA_GUIDA_ORDINI = ["seguimi", "fermi", "assalto", "ritirata"];

for (const [nome, tasto] of [["avanti", "W"], ["indietro", "S"], ["sinistra", "A"], ["destra", "D"], ["corri", "Shift"], ["esci", "Shift+I"],
	["para", "Space"], ["seguimi", "1"], ["fermi", "2"], ["assalto", "3"], ["ritirata", "4"]])
	if (!Engine.ConfigDB_GetValue("user", "hotkey.economia.guida." + nome))
	{
		Engine.ConfigDB_CreateValue("user", "hotkey.economia.guida." + nome, tasto);
		Engine.ReloadHotkeys();
	}

var g_EconomiaGuida = null;

/** L'uomo si puo' guidare: e' nostro e non stiamo guardando una registrazione. */
function economiaGuidaPuo()
{
	return !g_IsReplay && controlsPlayer(g_ViewedPlayer);
}

function economiaGuidaComando(azione, altro)
{
	if (economiaGuidaPuo())
		Engine.PostNetworkCommand(Object.assign({ "type": "economia-guida", "entities": [g_EconomiaVisuale.ent], "azione": azione }, altro));
}

function economiaGuidaInizia()
{
	g_EconomiaGuida = { "cammina": false, "sospesa": false, "quando": 0, "verso": 0, "corre": false, "presenza": Date.now(), "destro": null, "guardato": 0,
		"tieni": null, "para": 0, "versoParata": 0 };
	economiaGuidaComando("prendi");
}

function economiaGuidaFinisce()
{
	if (g_EconomiaGuida)
		economiaGuidaComando("lascia");
	g_EconomiaGuida = null;
	Engine.GetGUIObjectByName("economiaGuida").hidden = true;
	Engine.GetGUIObjectByName("economiaGuidaOrdini").hidden = true;
}

/** Vero nelle viste in cui il mouse agisce per l'uomo; dall'alto resta quello normale del gioco. */
function economiaGuidaInBasso()
{
	return ECONOMIA_VISUALI[g_EconomiaVisuale.modo].nome !== "alto";
}

/** Dove guarda la telecamera, in radianti (0 = nord, come gli uomini). */
function economiaGuidaSguardo()
{
	return (g_EconomiaVisuale.attuale ? g_EconomiaVisuale.attuale.angolo : 0) + g_EconomiaVisuale.giro;
}

function economiaGuidaTick(stato, millisecondi)
{
	const g = g_EconomiaGuida;
	const ora = Date.now();
	if (!economiaGuidaPuo())
		return;
	if (ora - g.presenza > ECONOMIA_GUIDA_PRESENZA)
	{
		g.presenza = ora;
		economiaGuidaComando("prendi");
	}

	// Il puntatore ai lati dello schermo gira lo sguardo (0,0 = il mouse non si e' ancora mosso).
	if (economiaGuidaInBasso() && !mouseIsOverObject && !g.destro && (mouseX || mouseY))
	{
		const schermo = Engine.GetGUIObjectByName("session").getComputedSize();
		const fascia = schermo.right * ECONOMIA_GUIDA_BORDO;
		const lato = Math.max(0, mouseX - schermo.right + fascia) - Math.max(0, fascia - mouseX);
		if (lato)
			economiaGira(lato / fascia * ECONOMIA_GIRO_TASTI * Math.min(millisecondi, 100) / 1000, 0);
	}

	const premuto = nome => economiaTasto("economia.guida." + nome) ? 1 : 0;
	economiaGuidaCarica(ora);
	if (economiaGuidaParata(stato, ora, !!premuto("para")))
	{
		economiaGuidaSchermo(stato, ora);
		return;
	}
	const avanti = premuto("avanti") - premuto("indietro");
	const fianco = premuto("destra") - premuto("sinistra");
	if (!avanti && !fianco)
	{
		if (g.cammina && !g.sospesa)
			economiaGuidaComando("ferma");
		g.cammina = false;
		g.sospesa = false;
	}
	// Dopo un clic i tasti ancora premuti non cancellano l'ordine: bisogna lasciarli e ripremerli.
	else if (!g.sospesa && stato.unitAI)
	{
		if (!g_EconomiaVisuale.libera)
		{
			// Da qui la telecamera non segue piu' l'uomo: e' l'uomo che va dove si guarda.
			g_EconomiaVisuale.libera = true;
			if (g_EconomiaVisuale.attuale)
			{
				g_EconomiaVisuale.attuale.angolo += g_EconomiaVisuale.giro;
				g_EconomiaVisuale.giro = 0;
			}
		}
		const verso = economiaGuidaSguardo() + Math.atan2(fianco, avanti);
		const corre = !!premuto("corri");
		const passati = ora - g.quando;
		const svolta = Math.abs(Math.atan2(Math.sin(verso - g.verso), Math.cos(verso - g.verso)));
		if (!g.cammina || passati > ECONOMIA_GUIDA_RINNOVA / (Engine.GetSimRate() || 1) ||
			passati > ECONOMIA_GUIDA_MINIMO && (svolta > ECONOMIA_GUIDA_CURVA || corre !== g.corre))
		{
			const qui = stato.position;
			const veloce = stato.speed ? stato.speed[corre ? "run" : "walk"] : 0;
			// Quanto e' avanzato davvero nella direzione voluta dall'ordine prima (il primo non conta: parte in ritardo).
			if (!g.cammina || svolta > ECONOMIA_GUIDA_CURVA)
			{
				g.ordini = 0;
				g.bloccato = false;
			}
			else if (++g.ordini > 1 && passati > ECONOMIA_GUIDA_MINIMO * 2)
				g.bloccato = (qui.x - g.da.x) * Math.sin(g.verso) + (qui.z - g.da.z) * Math.cos(g.verso) <
					(g.bloccato ? ECONOMIA_GUIDA_PASSO_BLOCCATO : veloce * passati / 1000) * 0.3;
			g.da = qui;
			g.cammina = true;
			g.quando = ora;
			g.verso = verso;
			g.corre = corre;
			// Chi e' veloce (cavalli, draghi) ha bisogno di una meta piu' lontana.
			const passo = g.bloccato ? ECONOMIA_GUIDA_PASSO_BLOCCATO :
				Math.max(corre ? ECONOMIA_GUIDA_PASSO_CORSA : ECONOMIA_GUIDA_PASSO, veloce * 1.3);
			economiaGuidaComando("cammina", {
				"x": qui.x + Math.sin(verso) * passo,
				"z": qui.z + Math.cos(verso) * passo,
				"corre": corre
			});
		}
	}
	economiaGuidaSchermo(stato, ora);
}

/** Il punto a tot metri davanti a dove si guarda. */
function economiaGuidaDavanti(stato, metri)
{
	const verso = economiaGuidaSguardo();
	return { "x": stato.position.x + Math.sin(verso) * metri, "z": stato.position.z + Math.cos(verso) * metri };
}

/** L'uomo resta rivolto dove si guarda finche' si tiene il tasto. Restituisce vero se sta parando (e quindi non cammina). */
function economiaGuidaParata(stato, ora, premuto)
{
	const g = g_EconomiaGuida;
	const puo = premuto && stato.economiaGuida && stato.economiaGuida.lotta && economiaGuidaInBasso();
	if (!puo)
	{
		if (g.para)
			economiaGuidaComando("nonpara");
		g.para = 0;
		return false;
	}
	const verso = economiaGuidaSguardo();
	// La guardia ha ceduto (fiato finito): non si rialza da sola, bisogna ripremere il tasto.
	if (!g.para)
	{
		g.tieni = null;
		g.cammina = false;
		g.sospesa = false;
		economiaGuidaComando("para", economiaGuidaDavanti(stato, 10));
	}
	else if (ora - g.para > ECONOMIA_GUIDA_PARATA && Math.abs(Math.atan2(Math.sin(verso - g.versoParata), Math.cos(verso - g.versoParata))) > 0.15 &&
		stato.economiaGuida.para)
		economiaGuidaComando("para", economiaGuidaDavanti(stato, 10));
	else
		return true;
	g.para = ora;
	g.versoParata = verso;
	return true;
}

/** Vero se e' un'unita' nemica, contro cui si puo' caricare il colpo. */
function economiaGuidaNemico(ent)
{
	const altro = ent !== INVALID_ENTITY && GetEntityState(ent);
	return !!altro && altro.player > 0 && altro.hitpoints > 0 && hasClass(altro, "Unit") && !!g_Players[g_ViewedPlayer].isEnemy[altro.player];
}

/** Il clic e' tenuto da un po': da qui il gioco misura la carica. */
function economiaGuidaCarica(ora)
{
	const tieni = g_EconomiaGuida.tieni;
	if (!tieni)
		return;
	if (!economiaGuidaInBasso())
	{
		if (tieni.carica)
			economiaGuidaComando("scarica");
		g_EconomiaGuida.tieni = null;
	}
	else if (!tieni.carica && ora - tieni.quando > ECONOMIA_GUIDA_TIENI)
	{
		tieni.carica = true;
		economiaGuidaComando("carica");
	}
}

/** Il clic e' stato lasciato: colpo caricato su chi sta sotto il mirino, o su chi c'era all'inizio. */
function economiaGuidaColpisci(x, y)
{
	const g = g_EconomiaGuida;
	const tieni = g.tieni;
	g.tieni = null;
	if (!tieni.carica)
	{
		economiaGuidaAgisci(x, y);
		return;
	}
	const sotto = Engine.PickEntityAtPoint(x, y);
	economiaGuidaCedi();
	economiaGuidaComando("colpo", { "bersaglio": economiaGuidaNemico(sotto) ? sotto : tieni.ent });
}

/** Ordine ai soldati vicini. Con il tasto l'assalto va dove punta il mirino, con il bottone dritto davanti. */
function economiaGuidaOrdina(ordine, conMirino)
{
	const g = g_EconomiaGuida;
	const stato = g && GetEntityState(g_EconomiaVisuale.ent);
	if (!stato || !stato.position || !stato.economiaGuida || stato.economiaGuida.seguito === null)
		return;
	if (ordine !== "assalto")
	{
		economiaGuidaComando(ordine);
		return;
	}
	const sotto = conMirino ? Engine.PickEntityAtPoint(mouseX, mouseY) : INVALID_ENTITY;
	const altro = sotto !== INVALID_ENTITY && GetEntityState(sotto);
	const punto = conMirino && Engine.GetTerrainAtScreenPoint(mouseX, mouseY) || economiaGuidaDavanti(stato, ECONOMIA_GUIDA_AVANTI);
	economiaGuidaComando("assalto", {
		"x": punto.x,
		"z": punto.z,
		"bersaglio": altro && altro.player > 0 && g_Players[g_ViewedPlayer].isEnemy[altro.player] ? sotto : 0
	});
}

/** Tasti che dal basso hanno un altro significato: il gioco non li vede. Restituisce vero se l'evento e' stato usato. */
function economiaGuidaTasti(ev)
{
	if (!g_EconomiaGuida || !ev.hotkey || !economiaGuidaInBasso() || !economiaGuidaPuo())
		return false;
	if (ev.type === "hotkeydown")
		for (const ordine of ECONOMIA_GUIDA_ORDINI)
			if (ev.hotkey === "economia.guida." + ordine)
			{
				economiaGuidaOrdina(ordine, true);
				return true;
			}
	return ev.hotkey === "camera.lastattackfocus" || ev.hotkey.indexOf("selection.group.select.") === 0;
}

/** Ora l'uomo fa da solo: i tasti ancora premuti non contano e la telecamera torna a seguirlo da dove si guarda adesso. */
function economiaGuidaCedi()
{
	g_EconomiaGuida.sospesa = true;
	if (g_EconomiaVisuale.libera && g_EconomiaVisuale.attuale)
	{
		g_EconomiaVisuale.attuale.angolo += g_EconomiaVisuale.giro;
		g_EconomiaVisuale.giro = 0;
		g_EconomiaVisuale.libera = false;
	}
}

/** L'azione adatta a cio' che sta sotto il puntatore, decisa dalle regole normali del gioco. */
function economiaGuidaAgisci(x, y)
{
	const ent = g_EconomiaVisuale.ent;
	if (g_Selection.size() !== 1 || g_Selection.getFirstSelected() !== ent)
	{
		g_Selection.reset();
		g_Selection.addList([ent]);
	}
	const stato = GetEntityState(ent);
	const azione = determineAction(x, y);
	const punto = Engine.GetTerrainAtScreenPoint(x, y);
	if (!stato || !stato.position || !azione || azione.type === "none" || !punto)
		return;
	if (azione.type === "move" && Math.euclidDistance2D(punto.x, punto.z, stato.position.x, stato.position.z) > ECONOMIA_GUIDA_LONTANO)
		return;
	economiaGuidaCedi();
	// Senza coda: Maiuscolo qui vuol dire correre.
	g_UnitActions[azione.type].execute(punto, azione, [ent], false, false);
}

/** Mouse nelle viste dal basso. Restituisce vero se l'evento e' stato usato. */
function economiaGuidaMouse(ev, hoveredObject)
{
	const g = g_EconomiaGuida;
	if (!g || !economiaGuidaInBasso() || !economiaGuidaPuo())
		return false;
	if (ev.type === "mousebuttonup" && ev.button === SDL_BUTTON_RIGHT && g.destro)
	{
		const fermo = g.destro.mosso < ECONOMIA_GUIDA_TRASCINA;
		g.destro = null;
		if (fermo && !hoveredObject)
			economiaGuidaAgisci(ev.x, ev.y);
		return true;
	}
	if (ev.type === "mousebuttonup" && ev.button === SDL_BUTTON_LEFT && g.tieni)
	{
		economiaGuidaColpisci(ev.x, ev.y);
		return true;
	}
	if (ev.type === "mousemotion" && g.destro)
	{
		const x = ev.x - g.destro.x, y = ev.y - g.destro.y;
		g.destro.mosso += Math.abs(x) + Math.abs(y);
		g.destro.x = ev.x;
		g.destro.y = ev.y;
		if (g.destro.mosso >= ECONOMIA_GUIDA_TRASCINA)
			economiaGira(x * ECONOMIA_GIRO_MOUSE, y * 0.3);
		return false;
	}
	// Mentre si piazza un edificio o si sceglie un bersaglio dal pannello il mouse e' del gioco.
	if (ev.type !== "mousebuttondown" || hoveredObject || inputState !== INPUT_NORMAL)
		return false;
	if (ev.button === SDL_BUTTON_RIGHT)
	{
		g.destro = { "x": ev.x, "y": ev.y, "mosso": 0 };
		return true;
	}
	if (ev.button !== SDL_BUTTON_LEFT)
		return false;
	// Mentre para il clic non fa niente: prima si abbassa la guardia.
	if (g.para)
		return true;
	const stato = GetEntityState(g_EconomiaVisuale.ent);
	const sotto = Engine.PickEntityAtPoint(ev.x, ev.y);
	if (stato && stato.economiaGuida && stato.economiaGuida.lotta && !economiaTasto("session.garrison") && economiaGuidaNemico(sotto))
		g.tieni = { "ent": sotto, "quando": Date.now(), "carica": false };
	else
		economiaGuidaAgisci(ev.x, ev.y);
	return true;
}

/** Nome di un uomo (quello proprio, se ce l'ha) o di una cosa. */
function economiaGuidaNome(stato)
{
	if (stato.economia && stato.economia.nome)
		return stato.economia.nome;
	const modello = GetTemplateData(stato.template);
	return modello && modello.name ? getEntityNames(modello) : "";
}

function economiaGuidaSchermo(stato, ora)
{
	const g = g_EconomiaGuida;
	Engine.GetGUIObjectByName("economiaGuida").hidden = false;
	const mirino = Engine.GetGUIObjectByName("economiaMirino");
	const testo = Engine.GetGUIObjectByName("economiaMirinoTesto");
	const mostra = economiaGuidaInBasso() && !mouseIsOverObject && !g.destro && inputState === INPUT_NORMAL;
	mirino.hidden = !mostra;
	testo.hidden = !mostra;
	if (mostra)
	{
		mirino.size = (mouseX - 20) + " " + (mouseY - 20) + " " + (mouseX + 20) + " " + (mouseY + 20);
		testo.size = (mouseX - 150) + " " + (mouseY + 30) + " " + (mouseX + 150) + " " + (mouseY + 70);
	}
	// La carica sale piu' volte al secondo: barra sotto il mirino, che intanto si stringe.
	const guida = stato.economiaGuida;
	const carica = mostra && g.tieni && guida ? guida.carica : 0;
	const barra = Engine.GetGUIObjectByName("economiaMirinoCarica");
	barra.hidden = !carica;
	if (carica)
	{
		barra.size = (mouseX - 30) + " " + (mouseY + 23) + " " + (mouseX + 30) + " " + (mouseY + 28);
		const piena = Engine.GetGUIObjectByName("economiaMirinoCaricaPiena");
		piena.size = "0 0 " + Math.round(100 * carica) + "% 100%";
		piena.sprite = carica >= 1 ? "color:250 190 60 255" : "color:235 235 235 255";
	}
	const stringe = Math.round(7 * carica);
	if (stringe !== g.stringe)
	{
		g.stringe = stringe;
		["19 " + stringe + " 21 " + (10 + stringe), "19 " + (30 - stringe) + " 21 " + (40 - stringe),
			stringe + " 19 " + (10 + stringe) + " 21", (30 - stringe) + " 19 " + (40 - stringe) + " 21"].forEach((misura, i) => {
			Engine.GetGUIObjectByName("economiaMirinoTratto[" + i + "]").size = misura;
		});
	}
	// I testi bastano cinque volte al secondo.
	if (ora - g.guardato < 200)
		return;
	g.guardato = ora;

	const e = stato.economia;
	Engine.GetGUIObjectByName("economiaGuidaNome").caption = sprintf(translate("You are controlling %(nome)s"), { "nome": economiaGuidaNome(stato) });
	const voci = [];
	if (stato.hitpoints)
		voci.push(sprintf(translate("Health %(ora)s/%(massimo)s"), { "ora": Math.ceil(stato.hitpoints), "massimo": Math.ceil(stato.maxHitpoints) }));
	if (e)
	{
		voci.push(sprintf(translate("Purse %(denari)s denarii"), { "denari": Math.floor(e.borsa) }));
		if (e.affamato)
			voci.push(translate("Hungry"));
	}
	const comanda = !!guida && guida.seguito !== null;
	if (comanda)
		voci.push(sprintf(translate("Soldiers following %(quanti)s"), { "quanti": guida.seguito }));
	if (guida && guida.para)
		voci.push(setStringTags(translate("On guard"), { "color": "120 190 250" }));
	Engine.GetGUIObjectByName("economiaGuidaStato").caption = voci.join("   ");
	Engine.GetGUIObjectByName("economiaGuidaOrdini").hidden = !comanda;
	const fiato = Engine.GetGUIObjectByName("economiaGuidaFiato");
	fiato.size = "0 0 " + Math.round(100 * (guida ? guida.fiato : 1)) + "% 100%";
	fiato.sprite = guida && guida.stanco ? "color:210 80 60 255" : "color:90 190 90 255";
	Engine.GetGUIObjectByName("economiaGuidaAiuto").caption = economiaGuidaInBasso() ?
		translate("WASD walk, Shift run, click to act, hold right button to look, I next view") +
			(guida && guida.lotta ? "\n" + translate("Space parries, hold click on an enemy: heavy blow or aimed shot") : "") :
		translate("WASD walk, Shift run, I goes lower, Shift+I back to normal view");

	if (!mostra)
		return;
	const sotto = Engine.PickEntityAtPoint(mouseX, mouseY);
	const altro = sotto !== INVALID_ENTITY && sotto !== g_EconomiaVisuale.ent && GetEntityState(sotto);
	let colore = "255 255 255";
	let scritta = "";
	if (altro)
	{
		if (altro.player === g_ViewedPlayer)
			colore = "120 220 120";
		else if (altro.player > 0 && g_Players[g_ViewedPlayer].isEnemy[altro.player])
			colore = "240 80 70";
		else
			colore = "250 215 110";
		scritta = economiaGuidaNome(altro);
		if (altro.hitpoints)
			scritta += "\n" + sprintf(translate("Health %(ora)s/%(massimo)s"), { "ora": Math.ceil(altro.hitpoints), "massimo": Math.ceil(altro.maxHitpoints) });
		else if (altro.resourceSupply)
			scritta += "\n" + sprintf(translate("%(quanti)s left"), { "quanti": Math.ceil(altro.resourceSupply.amount) });
	}
	for (let i = 0; i < 4; ++i)
		Engine.GetGUIObjectByName("economiaMirinoTratto[" + i + "]").sprite = "color:" + colore + " 230";
	testo.caption = setStringTags(scritta, { "color": colore });
}
