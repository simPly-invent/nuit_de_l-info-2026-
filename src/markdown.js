// Petit convertisseur Markdown → HTML, juste ce qu'il faut pour afficher le README (page /readme) :
// titres, paragraphes, listes (imbriquées), tableaux, blocs de code, gras, code, liens.

// Les liens relatifs du README (ex. SUPABASE.md) pointent vers les fichiers du dépôt GitHub
const DEPOT = 'https://github.com/simPly-invent/nuit_de_l-info-2026-/blob/main/'

const echapper = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// "Défi CESI : mascotte" → "defi-cesi-mascotte"
const ancre = (texte) =>
  texte
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

function lien(url, contenu) {
  const interne = url.startsWith('#')
  if (!interne && !/^[a-z]+:/i.test(url)) url = DEPOT + url
  const cible = interne ? '' : ' target="_blank" rel="noopener"'
  return `<a href="${echapper(url)}"${cible}>${contenu}</a>`
}

const gras = (s) => s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')

// Mise en forme dans une ligne. Le code et les liens sont mis de côté pendant le reste du traitement.
function enLigne(texte) {
  const reserve = []
  const garder = (html) => `\u0000${reserve.push(html) - 1}\u0000`

  let s = texte.replace(/`([^`]+)`/g, (_, code) => garder(`<code>${echapper(code)}</code>`))
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, txt, url) => garder(lien(url, gras(echapper(txt)))))
  s = s.replace(/https?:\/\/[^\s<>\u0000]*[^\s<>\u0000.,;:!?)]/g, (url) => garder(lien(url, echapper(url))))
  s = gras(echapper(s))

  // Une réserve peut en contenir une autre (du code dans un lien) : on remet tout en place
  while (s.includes('\u0000')) s = s.replace(/\u0000(\d+)\u0000/g, (_, n) => reserve[n])
  return s
}

const RE_ITEM = /^(\s*)([-*]|\d+\.)\s+(.*)$/
const RE_TITRE = /^(#{1,6})\s+(.*)$/
const indentation = (ligne) => ligne.match(/^\s*/)[0].length
const estTableau = (ligne, suivante) => ligne.trim().startsWith('|') && /^\s*\|?\s*:?-{3,}/.test(suivante ?? '')
const debutDeBloc = (ligne, suivante) =>
  RE_ITEM.test(ligne) || RE_TITRE.test(ligne) || ligne.startsWith('```') || estTableau(ligne, suivante)

// Une liste et ses sous-listes : les lignes plus indentées que la puce appartiennent à l'élément au-dessus
function liste(lignes) {
  const base = indentation(lignes[0])
  const balise = /^\s*\d+\./.test(lignes[0]) ? 'ol' : 'ul'
  const elements = []
  for (const ligne of lignes) {
    const item = ligne.match(RE_ITEM)
    if (item && indentation(ligne) <= base) elements.push({ texte: [item[3]], enfants: [] })
    else if (elements.length && !elements.at(-1).enfants.length && !RE_ITEM.test(ligne)) elements.at(-1).texte.push(ligne.trim())
    else elements.at(-1)?.enfants.push(ligne)
  }
  const html = elements
    .map(({ texte, enfants }) => `<li>${enLigne(texte.join(' '))}${enfants.length ? liste(enfants) : ''}</li>`)
    .join('')
  return `<${balise}>${html}</${balise}>`
}

function tableau(entete, corps) {
  const cellules = (ligne) => ligne.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim())
  const th = cellules(entete).map((c) => `<th scope="col">${enLigne(c)}</th>`).join('')
  const tr = corps.map((l) => `<tr>${cellules(l).map((c) => `<td>${enLigne(c)}</td>`).join('')}</tr>`).join('')
  return `<div class="tableau"><table><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></div>`
}

// Renvoie le HTML, et le sommaire (les titres de niveau 2) pour la navigation
export function markdownEnHtml(md) {
  const lignes = md.replace(/\r/g, '').split('\n')
  const sommaire = []
  const dejaPris = new Set()
  let html = ''
  let i = 0

  while (i < lignes.length) {
    const ligne = lignes[i]

    if (!ligne.trim()) {
      i++
    } else if (ligne.startsWith('```')) {
      const code = []
      i++
      while (i < lignes.length && !lignes[i].startsWith('```')) code.push(lignes[i++])
      i++
      html += `<pre><code>${echapper(code.join('\n'))}</code></pre>`
    } else if (RE_TITRE.test(ligne)) {
      const [, dieses, texte] = ligne.match(RE_TITRE)
      const niveau = dieses.length
      let id = ancre(texte) || 'section'
      for (let n = 2; dejaPris.has(id); n++) id = `${ancre(texte)}-${n}`
      dejaPris.add(id)
      if (niveau === 2) sommaire.push({ id, texte: texte.replace(/[*`]/g, '') })
      html += `<h${niveau} id="${id}" tabindex="-1">${enLigne(texte)}</h${niveau}>`
      i++
    } else if (estTableau(ligne, lignes[i + 1])) {
      const entete = ligne
      const corps = []
      i += 2
      while (i < lignes.length && lignes[i].trim().startsWith('|')) corps.push(lignes[i++])
      html += tableau(entete, corps)
    } else if (RE_ITEM.test(ligne)) {
      const bloc = []
      while (i < lignes.length && lignes[i].trim() && (RE_ITEM.test(lignes[i]) || /^\s+\S/.test(lignes[i]))) bloc.push(lignes[i++])
      html += liste(bloc)
    } else {
      const para = []
      while (i < lignes.length && lignes[i].trim() && !(para.length && debutDeBloc(lignes[i], lignes[i + 1]))) {
        para.push(lignes[i++].trim())
      }
      html += `<p>${enLigne(para.join(' '))}</p>`
    }
  }

  return { html, sommaire }
}
