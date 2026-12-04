"""Fabrique un wagon par époque : wagon-1.glb … wagon-8.glb.

Part de wagon_origin.glb et remplace ses 3 images (moquette, mur, rideau) par celles
de textures/epoques/ : wagon0_2006-2010 → wagon-1.glb, wagon1_2011-2015 → wagon-2.glb, etc.
La forme du wagon ne change pas : seules les images changent.

À relancer quand wagon_origin.glb ou les textures changent, puis envoyer les fichiers
dans le bucket Supabase « modeles » (chaque wagon de la base pointe vers le sien : modele_path).

Lancer : python3 exporter_wagons_epoques.py <dossier_de_sortie>
"""
import json
import struct
import sys
from pathlib import Path

ICI = Path(__file__).parent
SOURCE = ICI / 'wagon_origin.glb'
EPOQUES = sorted((ICI / 'textures' / 'epoques').glob('wagon[0-9]_*'))


def lire_glb(chemin):
    """Un .glb = un en-tête, un morceau JSON (la description) et un morceau BIN (les données)."""
    data = chemin.read_bytes()
    taille_json = struct.unpack_from('<I', data, 12)[0]
    gltf = json.loads(data[20:20 + taille_json])
    taille_bin = struct.unpack_from('<I', data, 20 + taille_json)[0]
    debut_bin = 28 + taille_json
    return gltf, data[debut_bin:debut_bin + taille_bin]


def ecrire_glb(chemin, gltf, binaire):
    texte = json.dumps(gltf, separators=(',', ':'), ensure_ascii=False).encode()
    texte += b' ' * (-len(texte) % 4)  # chaque morceau fait un multiple de 4 octets
    binaire += b'\0' * (-len(binaire) % 4)
    total = 12 + 8 + len(texte) + 8 + len(binaire)
    chemin.write_bytes(
        struct.pack('<4sII', b'glTF', 2, total)
        + struct.pack('<I4s', len(texte), b'JSON') + texte
        + struct.pack('<I4s', len(binaire), b'BIN\0') + binaire
    )


def remplacer_images(gltf, binaire, nouvelles):
    """Recolle toutes les données à la suite, avec les nouvelles images à la place des anciennes."""
    images = {image['bufferView']: nouvelles[image['name']] for image in gltf['images']}
    morceaux, position = [], 0
    for numero, vue in enumerate(gltf['bufferViews']):
        debut = vue.get('byteOffset', 0)
        contenu = images.get(numero, binaire[debut:debut + vue['byteLength']])
        bourrage = -position % 4  # les données 3D doivent commencer sur un multiple de 4 octets
        morceaux.append(b'\0' * bourrage + contenu)
        position += bourrage
        vue['byteOffset'] = position
        vue['byteLength'] = len(contenu)
        position += len(contenu)
    gltf['buffers'][0]['byteLength'] = position
    return b''.join(morceaux)


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    sortie = Path(sys.argv[1])
    sortie.mkdir(parents=True, exist_ok=True)
    for numero, dossier in enumerate(EPOQUES, start=1):
        gltf, binaire = lire_glb(SOURCE)
        nouvelles = {nom: (dossier / f'{nom}.png').read_bytes() for nom in ('moquette', 'mur', 'rideau')}
        fichier = sortie / f'wagon-{numero}.glb'
        ecrire_glb(fichier, gltf, remplacer_images(gltf, binaire, nouvelles))
        print(f'{fichier.name} ← {dossier.name} ({fichier.stat().st_size // 1024} Ko)')


if __name__ == '__main__':
    main()
