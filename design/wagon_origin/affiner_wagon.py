# Affine le wagon d'exposition (wagon_origin.blend), à lancer dans Blender après build_wagon.py :
#   exec(open("design/wagon_origin/affiner_wagon.py").read())
# - porte arrière (x = -10) identique à la porte avant (x = +10), plus détaillée : chambranle, vantaux
#   à panneaux, vitres dans un cadre doré, plaques de propreté, poignées, applique lumineuse, seuil ;
# - plinthes, cimaise dorée, appuis de fenêtre, nervures de voûte, consoles et rails des porte-bagages,
#   liserés dorés de la bande lumineuse ; chanfreins (bevel) sur les arêtes vives.
# Relançable : tout ce que le script crée est d'abord supprimé.
# Les vitres des fenêtres gardent leur nom "Vitre_*" : le site les rend transparentes (WagonDecor.vue).
import bpy, bmesh, math
from mathutils import Matrix, Vector

coll = bpy.data.collections["Wagon_Expo_A"]
root = bpy.data.objects["WAGON_EXPO_A"]
M = {n: bpy.data.materials[n] for n in ("A_CadreFenetre", "A_Or", "A_Porte", "A_Vitre", "A_Lumiere", "A_Etagere", "A_EtagereBord")}

def moulure():
    m = bpy.data.materials.get("A_Moulure") or bpy.data.materials.new("A_Moulure")
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (0.62, 0.65, 0.70, 1)  # plafond, un ton plus soutenu
    b.inputs["Roughness"].default_value = 0.55
    return m
M["A_Moulure"] = moulure()

PREFIXES = ("Porte_", "PorteAr_", "Entree_cadre", "Plinthe", "Cimaise", "Appui", "Nervure", "Console", "Rail_", "Seuil", "Liseré")
for o in list(coll.all_objects):
    if o.name.startswith(PREFIXES):
        bpy.data.objects.remove(o, do_unlink=True)
for me in list(bpy.data.meshes):
    if me.users == 0:
        bpy.data.meshes.remove(me)

def lier(nom, bm, mat, bevel=0.0):
    me = bpy.data.meshes.new(nom)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(nom, me)
    coll.objects.link(o); o.parent = root
    me.materials.append(M[mat])
    if bevel:
        b = o.modifiers.new("Chanfrein", "BEVEL"); b.width = bevel; b.segments = 2; b.limit_method = "ANGLE"
    return o

def boite(nom, x0, x1, y0, y1, z0, z1, mat, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    sx, sy, sz = abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)
    bmesh.ops.transform(bm, matrix=Matrix.Diagonal((sx, sy, sz, 1)), verts=bm.verts)
    bmesh.ops.translate(bm, vec=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), verts=bm.verts)
    return lier(nom, bm, mat, min(bevel, sx / 3, sy / 3, sz / 3) if bevel else 0)

def cylindre(nom, a, b, r, mat, n=16):
    a, b = Vector(a), Vector(b)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r, depth=(b - a).length)
    rot = (b - a).to_track_quat("Z", "Y").to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=Matrix.Translation((a + b) / 2) @ rot, verts=bm.verts)
    o = lier(nom, bm, mat)
    for p in o.data.polygons:
        p.use_smooth = len(p.vertices) == 4  # flancs lisses, bouts plats
    return o

def prisme(nom, pts_yz, x0, x1, mat):
    """Plaque plane (profil y, z) épaisse de x0 à x1."""
    bm = bmesh.new()
    av = [bm.verts.new((x0, y, z)) for y, z in pts_yz]
    ar = [bm.verts.new((x1, y, z)) for y, z in pts_yz]
    bm.faces.new(av); bm.faces.new(list(reversed(ar)))
    k = len(pts_yz)
    for i in range(k):
        j = (i + 1) % k
        bm.faces.new((av[i], av[j], ar[j], ar[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return lier(nom, bm, mat)

# ---------------------------------------------------------------- paroi arrière pleine (copie miroir du fond)
fond = bpy.data.objects["Paroi_fond"]
ancienne = bpy.data.objects.get("Paroi_entree")
if ancienne:
    bpy.data.objects.remove(ancienne, do_unlink=True)
bm = bmesh.new(); bm.from_mesh(fond.data)
bmesh.ops.transform(bm, matrix=Matrix.Diagonal((-1, 1, 1, 1)), verts=bm.verts)
bmesh.ops.reverse_faces(bm, faces=bm.faces)
me = bpy.data.meshes.new("Paroi_entree"); bm.to_mesh(me); bm.free()
for m in fond.data.materials:
    me.materials.append(m)
o = bpy.data.objects.new("Paroi_entree", me); coll.objects.link(o); o.parent = root
o.matrix_basis = fond.matrix_basis.copy()

# ---------------------------------------------------------------- portes
MUR = 9.97          # face intérieure des parois d'extrémité
LV, HV = 0.7, 2.1   # demi-largeur et hauteur de la baie

def porte(s, nom):
    """s = +1 : porte du fond (x = +10) ; s = -1 : porte arrière (x = -10). u = distance au mur, vers l'intérieur."""
    X = lambda u: s * (MUR - u)
    def b(n, u0, u1, y0, y1, z0, z1, mat, bevel=0.0):
        return boite(f"{nom}_{n}", X(u0), X(u1), y0, y1, z0, z1, mat, bevel)
    # chambranle et liseré doré
    for c in (-1, 1):
        b(f"chambranle_{'G' if c < 0 else 'D'}", 0, 0.07, c * LV, c * (LV + 0.1), 0, HV + 0.1, "A_CadreFenetre", 0.012)
        b(f"filet_{'G' if c < 0 else 'D'}", 0, 0.045, c * (LV + 0.1), c * (LV + 0.115), 0, HV + 0.115, "A_Or", 0.003)
    b("chambranle_haut", 0, 0.07, -LV - 0.1, LV + 0.1, HV, HV + 0.1, "A_CadreFenetre", 0.012)
    b("filet_haut", 0, 0.045, -LV - 0.115, LV + 0.115, HV + 0.1, HV + 0.115, "A_Or", 0.003)
    # vantaux
    for c, cote in ((-1, "G"), (1, "D")):
        yc = c * 0.355
        b(f"vantail_{cote}", 0.015, 0.055, c * 0.01, c * (LV - 0.005), 0, HV, "A_Porte", 0.008)
        b(f"panneau_{cote}", 0.055, 0.068, yc - 0.23, yc + 0.23, 0.32, 0.95, "A_Porte", 0.012)
        b(f"plaque_{cote}", 0.055, 0.059, c * 0.03, c * (LV - 0.03), 0.03, 0.2, "A_Or", 0.002)
        b(f"vitre_{cote}", 0.056, 0.058, yc - 0.2, yc + 0.2, 1.15, 1.9, "A_Vitre")
        for n, y0, y1, z0, z1 in (("g", -0.225, -0.2, 1.125, 1.925), ("d", 0.2, 0.225, 1.125, 1.925),
                                  ("b", -0.225, 0.225, 1.125, 1.15), ("h", -0.225, 0.225, 1.9, 1.925)):
            b(f"cadre_vitre_{cote}_{n}", 0.055, 0.07, yc + y0, yc + y1, z0, z1, "A_Or", 0.004)
        # poignée : barre verticale dorée sur deux pattes
        yp = c * 0.09
        cylindre(f"{nom}_poignee_{cote}", (X(0.11), yp, 0.82), (X(0.11), yp, 1.18), 0.014, "A_Or")
        for z in (0.88, 1.12):
            cylindre(f"{nom}_patte_{cote}_{z}", (X(0.055), yp, z), (X(0.11), yp, z), 0.009, "A_Or", 10)
    # applique au-dessus de la porte, et seuil doré
    b("applique", 0, 0.015, -0.34, 0.34, 2.27, 2.39, "A_Or", 0.004)
    b("lumiere", 0.015, 0.045, -0.27, 0.27, 2.3, 2.36, "A_Lumiere", 0.01)
    b("seuil", 0, 0.14, -LV - 0.1, LV + 0.1, 0, 0.008, "A_Or", 0.002)

porte(1, "Porte")
porte(-1, "PorteAr")

# ---------------------------------------------------------------- parois : plinthes, cimaise, appuis de fenêtre
PAROI = 2.44
for c, cote in ((-1, "G"), (1, "D")):
    y = c * PAROI
    boite(f"Plinthe_{cote}", -MUR, MUR, y, y - c * 0.025, 0, 0.12, "A_CadreFenetre", 0.006)
    boite(f"Plinthe_filet_{cote}", -MUR, MUR, y, y - c * 0.02, 0.12, 0.13, "A_Or", 0.002)
    boite(f"Cimaise_{cote}", -MUR, MUR, y, y - c * 0.015, 0.77, 0.79, "A_Or", 0.003)
    for i, xc in enumerate((-8, -4, 0, 4, 8)):
        boite(f"Appui_{cote}{i}", xc - 1.22, xc + 1.22, y, y - c * 0.05, 0.825, 0.855, "A_CadreFenetre", 0.008)
    for s in (-1, 1):  # plinthes des parois d'extrémité, de part et d'autre de la porte
        x = s * MUR
        boite(f"Plinthe_bout_{cote}{s}", x, x - s * 0.025, c * (LV + 0.115), y - c * 0.025, 0, 0.12, "A_CadreFenetre", 0.006)

# ---------------------------------------------------------------- voûte : nervures tous les 2,5 m
prof = sorted({(round(v.co.y, 4), round(v.co.z, 4)) for v in bpy.data.objects["Voute"].data.vertices if v.co.y >= -1e-6})
prof = [(-y, z) for y, z in reversed(prof[1:])] + prof  # profil complet, de y = -2,5 à 2,5

def decaler(points, d):
    """Décale le profil de d vers l'intérieur de la voûte (normale vers le bas)."""
    res = []
    for i, (y, z) in enumerate(points):
        a = points[max(i - 1, 0)]; b_ = points[min(i + 1, len(points) - 1)]
        t = Vector((b_[0] - a[0], b_[1] - a[1])).normalized()
        n = Vector((t.y, -t.x))
        if n.y > 0: n = -n
        res.append((y + n.x * d, z + n.y * d))
    return res

ext = decaler(prof, 0.05)   # face intérieure de la voûte (coque de 5 cm)
inte = decaler(prof, 0.08)  # 3 cm de relief
for k, x in enumerate((-7.5, -5, -2.5, 0, 2.5, 5, 7.5)):
    bm = bmesh.new()
    anneaux = []
    for (ye, ze), (yi, zi) in zip(ext, inte):
        anneaux.append([bm.verts.new((x + dx, yy, zz)) for dx, yy, zz in
                        ((-0.03, ye, ze), (0.03, ye, ze), (0.03, yi, zi), (-0.03, yi, zi))])
    for a, b_ in zip(anneaux, anneaux[1:]):
        for i in range(4):
            j = (i + 1) % 4
            bm.faces.new((a[i], a[j], b_[j], b_[i]))
    bm.faces.new(anneaux[0]); bm.faces.new(list(reversed(anneaux[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    lier(f"Nervure_{k}", bm, "A_Moulure", 0.006)

# bande lumineuse : deux liserés dorés
for c in (-1, 1):
    boite(f"Liseré_lumiere_{'G' if c < 0 else 'D'}", -9.85, 9.85, c * 0.2, c * 0.225, 2.885, 2.93, "A_Or", 0.003)

# ---------------------------------------------------------------- porte-bagages : consoles et rail
for c, cote in ((-1, "G"), (1, "D")):
    for k, x in enumerate((-8.75, -6.25, -3.75, -1.25, 1.25, 3.75, 6.25, 8.75)):
        prisme(f"Console_{cote}{k}",
               [(c * PAROI, 2.15), (c * 2.2, 2.15), (c * 2.2, 2.135), (c * PAROI, 1.97)], x - 0.008, x + 0.008, "A_EtagereBord")
    cylindre(f"Rail_porte_bagages_{cote}", (-9.9, c * 2.125, 2.215), (9.9, c * 2.125, 2.215), 0.009, "A_Or", 12)

# ---------------------------------------------------------------- chanfreins sur les pièces existantes
for o in coll.all_objects:
    if o.type == "MESH" and o.name.startswith(("CadreF_", "PorteBagages")) and not any(m.type == "BEVEL" for m in o.modifiers):
        b = o.modifiers.new("Chanfrein", "BEVEL"); b.width = 0.006; b.segments = 2; b.limit_method = "ANGLE"

# ---------------------------------------------------------------- éclairage
# Plus de spots sur les côtés (lampe + source). Au milieu, la grande lumière de zone (« Ambiance »)
# devient une ligne de lampes ponctuelles sous toute la bande lumineuse, tous les mètres :
# contrairement aux lumières de zone, elles s'exportent dans le .glb (KHR_lights_punctual).
for o in list(coll.all_objects):
    if o.name.startswith(("Spot_", "SpotLight_", "Lampe_bande_")) or o.name == "Ambiance":
        bpy.data.objects.remove(o, do_unlink=True)
for blocs in (bpy.data.meshes, bpy.data.lights):
    for b_ in list(blocs):
        if b_.users == 0:
            blocs.remove(b_)
LAMPES = 20
for k in range(LAMPES):
    x = -9.5 + k * 19 / (LAMPES - 1)
    ld = bpy.data.lights.new(f"Lampe_bande_{k}", "POINT")
    ld.energy = 30  # W : 20 × 30 W, à peu près la puissance de l'ancienne lumière de zone
    ld.color = (1.0, 0.96, 0.88)  # blanc chaud, comme la bande
    ld.shadow_soft_size = 0.2
    lo = bpy.data.objects.new(f"Lampe_bande_{k}", ld)
    coll.objects.link(lo); lo.parent = root
    lo.location = (x, 0, 2.86)  # juste sous la bande (z = 2,9)

print("ok", len(coll.all_objects), "objets")
