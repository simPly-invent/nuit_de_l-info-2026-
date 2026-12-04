# Les 33 innovations en 3D

Des modèles 3D animés pour chaque innovation, construits en code avec three.js : il n'y a aucun fichier .glb à télécharger.

## Les fichiers

| Fichier | Contenu |
| --- | --- |
| `innovations3d.js` | Les 33 modèles 3D. Seule dépendance : `three`. |
| `ObjetInnovation.vue` | Un composant TresJS (Vue) prêt à l'emploi qui affiche un modèle et l'anime. |
| `innovations.json` | Les données des 33 innovations : nom, année, inventeurs, description, période (`reel` ou `futur`) et sources. |
| `innovations.sql` | Script pour ajouter les innovations dans la base Supabase du Musée-Train (tables `wagons`, `objets`, `sources`). |

## Utilisation avec TresJS (Vue)

1. Copier `innovations3d.js` et `ObjetInnovation.vue` dans le même dossier du projet, par exemple `src/components/`.
2. Le mettre dans un `<TresCanvas>` :

```vue
<ObjetInnovation nom="Boson de Higgs" :position="[0, 1, 0]" />
```

## Utilisation avec three.js seul

```js
import { creerInnovation, libererInnovation } from './innovations3d.js'

const objet = creerInnovation('Boson de Higgs') // un THREE.Group, ou null si le nom n'est pas reconnu
scene.add(objet)

// à chaque image (t = temps écoulé en secondes)
objet.userData.anime?.(t)

// quand on retire l'objet de la scène
libererInnovation(objet)
```

## Reconnaissance des noms

Le modèle est choisi d'après des mots-clés dans le nom. Les majuscules et les accents sont ignorés. Ainsi, « Boson de Higgs » et « Le boson de Higgs » donnent le même modèle.

Les mots-clés sont dans le tableau `RECONNAISSANCE`, à la fin de `innovations3d.js`. Pour ajouter un nom, il suffit d'y ajouter un mot-clé.

## Modèles et repère

- Chaque modèle fait environ 1 m de haut, et sa base est à y = 0.
- Un mètre vaut une unité.

## Les 33 innovations

Soleil artificiel, boson de Higgs, bison d'Europe, exosquelette, image d'un trou noir, graphène, cellule organique (xénobot), vaccin contre le paludisme, eau sur Mars, robot araignée, vaccin contre le cancer du col de l'utérus, vaccin contre la polio, traitement préventif contre le VIH, séquence génique des protéines, charte du droit humain, sonde Rosetta, 1er iPhone, ornithoptère, récolteur d'eau solaire, burger synthétique, vêtement exosquelette, abeilles robots, organes imprimés, bâtiments vivants, fusion nucléaire, interface cerveau-machine, PC quantique, hibernation humaine, nanorobots dépollueurs, Friday gagne conscience, Friday prend le contrôle du monde, Friday crée le protocole DRN, Humain libre.
