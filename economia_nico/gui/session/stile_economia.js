// Mod economia: aspetto dei bottoni che restano "scelti" (linguette, filtri, tasse, paga).
// Quello scelto diventa pieno color oro con la scritta scura.

function economiaStileTasto(bottone, scelto)
{
	bottone.sprite = scelto ? "EcoAttivo" : "EcoBottone";
	bottone.sprite_over = scelto ? "EcoAttivo" : "EcoBottoneSopra";
	bottone.textcolor = scelto ? "28 22 10" : "238 227 200";
	bottone.textcolor_over = scelto ? "28 22 10" : "255 255 255";
}
