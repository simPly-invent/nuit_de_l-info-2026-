# Piédestal colonne grecque (≈ 1 m) + petit projecteur au plafond qui éclaire son dessus.
# Collection à part "Piedestal_Colonne" ; racine PIEDESTAL à la base de la colonne (origine = sol).
import bpy, bmesh, math
from mathutils import Matrix, Vector

NOM = "Piedestal_Colonne"
POS = Vector((-5.0, 1.6, 0.0))      # emplacement d'un objet exposé (x = -5, contre la paroi)
PLAFOND = 2.86                      # face intérieure de la voûte au-dessus de l'allée (y ≈ 1,15)

# ---- nettoyage (relançable)
coll = bpy.data.collections.get(NOM)
if coll:
    for o in list(coll.objects):
        bpy.data.objects.remove(o, do_unlink=True)
else:
    coll = bpy.data.collections.new(NOM); bpy.context.scene.collection.children.link(coll)
for blocs in (bpy.data.meshes, bpy.data.lights):
    for b in list(blocs):
        if b.users == 0: blocs.remove(b)

def materiau(nom, couleur, rugosite, metal=0.0, emission=0.0):
    m = bpy.data.materials.get(nom) or bpy.data.materials.new(nom)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*couleur, 1)
    b.inputs["Roughness"].default_value = rugosite
    b.inputs["Metallic"].default_value = metal
    if emission:
        b.inputs["Emission Color"].default_value = (*couleur, 1)
        b.inputs["Emission Strength"].default_value = emission
    return m

MARBRE = materiau("P_Marbre", (0.86, 0.84, 0.80), 0.32)
NOIR = materiau("P_ProjecteurCorps", (0.03, 0.03, 0.035), 0.4, 0.7)
OR = bpy.data.materials.get("A_Or") or materiau("A_Or", (0.694, 0.371, 0.053), 0.3, 1.0)
LENTILLE = materiau("P_Lentille", (1.0, 0.95, 0.85), 0.1, 0, 8.0)

racine = bpy.data.objects.new("PIEDESTAL", None)
coll.objects.link(racine); racine.location = POS; racine.empty_display_size = 0.3

def lier(nom, bm, mat, lisse=True, bevel=0.0):
    me = bpy.data.meshes.new(nom); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = lisse
    o = bpy.data.objects.new(nom, me); coll.objects.link(o); o.parent = racine
    me.materials.append(mat)
    if bevel:
        m = o.modifiers.new("Chanfrein", "BEVEL"); m.width = bevel; m.segments = 3; m.limit_method = "ANGLE"
    return o

def tour(nom, profil, mat, n=64):
    """Solide de révolution : profil [(rayon, z)] de bas en haut, fermé en haut et en bas."""
    bm = bmesh.new()
    anneaux = [[bm.verts.new((r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z)) for i in range(n)]
               for r, z in profil]
    for a, b in zip(anneaux, anneaux[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(list(reversed(anneaux[0]))); bm.faces.new(anneaux[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return lier(nom, bm, mat)

def dalle(nom, cote, z0, z1, mat):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.transform(bm, matrix=Matrix.Translation((0, 0, (z0 + z1) / 2)) @ Matrix.Diagonal((cote, cote, z1 - z0, 1)), verts=bm.verts)
    return lier(nom, bm, mat, lisse=False, bevel=0.006)

def arc(r0, r1, z0, z1, n=8, bombe=1):
    """Moulure arrondie (tore ou scotie) de (r0, z0) à (r1, z1)."""
    return [(r0 + (r1 - r0) * t + bombe * 0.5 * abs(z1 - z0) * math.sin(math.pi * t), z0 + (z1 - z0) * t)
            for t in (k / n for k in range(n + 1))]

# ---- base attique : plinthe carrée, tore, scotie, tore
K = 1.25  # élargissement de la colonne (diamètres seulement, la hauteur reste 1 m)
dalle("Plinthe", 0.50 * K, 0.0, 0.05, MARBRE)
base = [(0.215 * K, 0.05)] + arc(0.215 * K, 0.205 * K, 0.05, 0.095)[1:] + arc(0.19 * K, 0.19 * K, 0.098, 0.12, bombe=-0.9) + arc(0.19 * K, 0.18 * K, 0.12, 0.145)[1:]
tour("Base", base, MARBRE)

# ---- fût cannelé (20 cannelures, comme le dorique) avec un léger galbe (entasis)
Z0, Z1, RB, RH = 0.145, 0.85, 0.165 * K, 0.145 * K
CAN, PAR_CAN, PROF = 20, 8, 0.012 * K
bm = bmesh.new()
N = CAN * PAR_CAN
anneaux = []
for k in range(25):
    t = k / 24
    z = Z0 + (Z1 - Z0) * t
    R = RB + (RH - RB) * t + 0.006 * math.sin(math.pi * t)
    ring = []
    for i in range(N):
        th = 2 * math.pi * i / N
        u = (i % PAR_CAN) / PAR_CAN  # position dans la cannelure : 0 = arête vive
        r = R - PROF * math.sqrt(max(0.0, 1 - (2 * u - 1) ** 2))
        ring.append(bm.verts.new((r * math.cos(th), r * math.sin(th), z)))
    anneaux.append(ring)
for a, b in zip(anneaux, anneaux[1:]):
    for i in range(N):
        j = (i + 1) % N
        bm.faces.new((a[i], a[j], b[j], b[i]))
bm.faces.new(list(reversed(anneaux[0]))); bm.faces.new(anneaux[-1])
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
lier("Fut", bm, MARBRE)

# ---- chapiteau : astragale, échine évasée, abaque carré (dessus plat à z = 1,00 m : on y pose l'objet)
tour("Astragale", arc(0.15 * K, 0.15 * K, 0.845, 0.87, bombe=1.2), MARBRE)
echine = [(0.145 * K, 0.87)] + [((0.145 + 0.075 * (1 - (1 - t) ** 2.2)) * K, 0.87 + 0.08 * t) for t in (k / 10 for k in range(1, 11))]
tour("Echine", echine, MARBRE)
dalle("Abaque", 0.46 * K, 0.95, 1.0, MARBRE)

# ---- projecteur au plafond, côté allée, orienté vers le dessus du piédestal
CIBLE = Vector((0, 0, 1.0))                     # centre du dessus, en coordonnées de la racine
ACCROCHE = Vector((0.3, -0.45, PLAFOND + 0.01))  # 45 cm vers l allée, 30 cm à côté des nervures de voûte (x = -5, 0, 5)
CORPS = ACCROCHE + Vector((0, 0, -0.16))         # pivot de la lyre
axe = (CIBLE - CORPS).normalized()

def cylindre(nom, a, b, r, mat, n=24, lisse=True):
    a, b = Vector(a), Vector(b)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r, depth=(b - a).length)
    rot = (b - a).to_track_quat("Z", "Y").to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=Matrix.Translation((a + b) / 2) @ rot, verts=bm.verts)
    o = lier(nom, bm, mat, lisse=False)
    for p in o.data.polygons: p.use_smooth = lisse and len(p.vertices) == 4
    return o

cylindre("Projecteur_platine", ACCROCHE, ACCROCHE + Vector((0, 0, -0.02)), 0.065, NOIR)
cylindre("Projecteur_tige", ACCROCHE + Vector((0, 0, -0.02)), CORPS, 0.01, NOIR, 12)
cylindre("Projecteur_rotule", CORPS + Vector((-0.04, 0, 0)), CORPS + Vector((0.04, 0, 0)), 0.014, OR, 12)  # axe de la lyre
arriere, avant = CORPS - axe * 0.07, CORPS + axe * 0.09
cylindre("Projecteur_corps", arriere, avant, 0.048, NOIR)
cylindre("Projecteur_bague", avant - axe * 0.012, avant + axe * 0.004, 0.052, OR)
cylindre("Projecteur_lentille", avant, avant + axe * 0.006, 0.04, LENTILLE)

ld = bpy.data.lights.new("Projecteur_lumiere", "SPOT")
ld.energy = 120; ld.spot_size = math.radians(24); ld.spot_blend = 0.35; ld.shadow_soft_size = 0.03
ld.color = (1.0, 0.94, 0.84)
lum = bpy.data.objects.new("Projecteur_lumiere", ld); coll.objects.link(lum); lum.parent = racine
lum.location = avant + axe * 0.01
lum.rotation_euler = axe.to_track_quat("-Z", "Y").to_euler()

print("piédestal :", len(coll.objects), "objets")
