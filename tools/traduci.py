#!/usr/bin/env python3
"""Estrae e applica le traduzioni (it -> en) ai testi del mod.
  estrai  <cartella_mod> <out.json>   : elenca le stringhe candidate (JS e XML)
  applica <cartella_mod> <dizionario.json> <cartella_uscita> : copia il mod sostituendo le stringhe
Le stringhe non presenti nel dizionario restano come sono."""
import re, sys, os, json, shutil

def token_js(t):
    """restituisce [(inizio, fine, valore, virgolette)] dei letterali stringa, saltando i commenti"""
    i, n, out = 0, len(t), []
    while i < n:
        c = t[i]
        if c == '/' and t[i+1:i+2] == '/':
            j = t.find('\n', i); i = n if j < 0 else j
        elif c == '/' and t[i+1:i+2] == '*':
            j = t.find('*/', i+2); i = n if j < 0 else j+2
        elif c in '"\'':
            j = i+1
            while j < n and t[j] != c and t[j] != '\n':
                j += 2 if t[j] == '\\' else 1
            if j < n and t[j] == c:
                out.append((i, j+1, t[i+1:j], c)); i = j+1
            else:
                i += 1
        else:
            i += 1
    return out

def unesc(s):
    return re.sub(r"\\(.)", lambda m: {'n': '\n', 't': '\t'}.get(m.group(1), m.group(1)), s)

def esc(s, q):
    s = s.replace('\\', '\\\\').replace('\n', '\\n')
    return s.replace(q, '\\' + q)

def candidata(s):
    return re.search(r'[A-Za-zÀ-ÿ]{3}', s) is not None

def mascherato(t):
    """t con commenti e <action>...</action> sostituiti da spazi (stessa lunghezza)"""
    return re.sub(r'<!--.*?-->|<action[^>]*>.*?</action>', lambda m: ' ' * len(m.group(0)), t, flags=re.S)

def xml_pezzi(t):
    """(inizio, fine, valore) di tooltip="" e dei testi degli elementi (anche dei dialoghi GUI)"""
    out = []
    for m in re.finditer(r'>([^<>]*[A-Za-zÀ-ÿ]{3}[^<>]*)<', mascherato(t)):
        if m.group(1).strip():
            a, b = m.start(1), m.end(1)
            out.append((a, b, t[a:b]))
    for m in re.finditer(r'\btooltip="([^"]*)"', t):
        out.append((m.start(1), m.end(1), m.group(1)))
    for m in re.finditer(r'<(Tooltip|SpecificName|GenericName|AttackName|History|Description)>([^<]*)<', t):
        out.append((m.start(2), m.end(2), m.group(2)))
    visti, ris = set(), []
    for a, b, v in out:
        if (a, b) not in visti:
            visti.add((a, b)); ris.append((a, b, v))
    return ris

def file_mod(root):
    for d, _, fs in os.walk(root):
        for f in fs:
            p = os.path.join(d, f)
            yield p, os.path.relpath(p, root)

def estrai(root, out):
    ris = {}
    for p, rel in file_mod(root):
        if rel.startswith('art/') or not rel.endswith(('.js', '.xml')): continue
        t = open(p, encoding='utf8').read()
        if rel.endswith('.js'):
            for a, b, v, q in token_js(t):
                v = unesc(v)
                if candidata(v): ris.setdefault(v, []).append(rel)
        else:
            for a, b, v in xml_pezzi(t):
                if candidata(v): ris.setdefault(v.replace('&amp;', '&'), []).append(rel)
            # anche il codice JS dentro <action>
            for m in re.finditer(r'<action[^>]*>(.*?)</action>', t, re.S):
                for a, b, v, q in token_js(m.group(1)):
                    v = unesc(v)
                    if candidata(v): ris.setdefault(v, []).append(rel)
    json.dump({k: sorted(set(v)) for k, v in ris.items()}, open(out, 'w'), ensure_ascii=False, indent=0)
    print(len(ris), 'stringhe')

def chiave_oggetto(t, a, b):
    """True se il letterale e' la chiave di un oggetto ({ "k": ...  oppure , "k": ...)"""
    i = a - 1
    while i >= 0 and t[i] in ' \t\n\r': i -= 1
    j = b
    while j < len(t) and t[j] in ' \t\n\r': j += 1
    return i >= 0 and t[i] in '{,' and j < len(t) and t[j] == ':'

def applica(root, diz, dest, patch=None):
    D = json.load(open(diz, encoding='utf8'))
    if os.path.exists(dest): shutil.rmtree(dest)
    n = 0
    for p, rel in file_mod(root):
        q = os.path.join(dest, rel); os.makedirs(os.path.dirname(q), exist_ok=True)
        if rel.startswith('art/') or not rel.endswith(('.js', '.xml', '.json')):
            shutil.copy2(p, q); continue
        t = open(p, encoding='utf8').read()
        pezzi = []   # (a, b, nuovo)
        if rel.endswith('.js'):
            for a, b, v, qq in token_js(t):
                k = unesc(v)
                if k in D and not chiave_oggetto(t, a, b): pezzi.append((a, b, qq + esc(D[k], qq) + qq))
        elif rel.endswith('.xml'):
            for a, b, v in xml_pezzi(t):
                k = v.replace('&amp;', '&')
                if k in D: pezzi.append((a, b, D[k].replace('&', '&amp;').replace('"', '&quot;').replace('<', '&lt;') if t[a-1:a] == '"' else D[k].replace('&', '&amp;').replace('<', '&lt;')))
            for m in re.finditer(r'<action[^>]*>(.*?)</action>', t, re.S):
                base = m.start(1)
                for a, b, v, qq in token_js(m.group(1)):
                    k = unesc(v)
                    if k in D: pezzi.append((base+a, base+b, qq + esc(D[k], qq) + qq))
        for a, b, nuovo in sorted(pezzi, reverse=True):
            t = t[:a] + nuovo + t[b:]; n += 1
        for f, vecchio, nuovo in (patch or []):
            if f == rel:
                if vecchio not in t: print('PATCH NON APPLICATA:', f, vecchio[:60])
                t = t.replace(vecchio, nuovo)
        open(q, 'w', encoding='utf8').write(t)
    print('sostituzioni:', n)

if __name__ == '__main__':
    if sys.argv[1] == 'estrai': estrai(sys.argv[2], sys.argv[3])
    else:
        patch = None
        if len(sys.argv) > 5:
            ns = {}; exec(open(sys.argv[5], encoding='utf8').read(), ns); patch = ns['PATCH']
        applica(sys.argv[2], sys.argv[3], sys.argv[4], patch)
