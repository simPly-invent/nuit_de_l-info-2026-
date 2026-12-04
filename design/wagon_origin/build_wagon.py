# Build the exhibition wagon in Blender.
# Length along +X (entrance at x=-L/2, far door at x=+L/2), width along Y, origin = floor centre.
# Materials are taken from the scene property "wagon_state" (look currently applied) with fallbacks.
import bpy, bmesh, math, json
from mathutils import Matrix, Vector

L, HW, H = 20.0, 2.5, 3.0          # length, half width, total height
WH = 2.2                           # straight wall height (vault above)
RISE, T = H - WH, 0.06
NWIN, WW, WZ0, WZ1 = 5, 2.2, 0.9, 2.0
# The site places the driver (Conducteur.vue) and the exhibited objects (Supabase) itself:
# the wagon file only holds the empty structure. Set to True for a standalone preview.
PEDESTALS = False                  # 14 placeholder pedestals + dummy objects along the walls

state = json.loads(bpy.context.scene.get("wagon_state", "{}"))
MAT = bpy.data.materials
def sm(name, fallback):
    s = state.get(name)
    return MAT[s["mats"][0]] if s and s["mats"] and s["mats"][0] in MAT else MAT[fallback]
R = dict(sol=MAT["A_Sol"], mur=sm("Paroi_G", "A_PapierPeint"), rideau=sm("Rideau_G0_1", "A_RideauVelours"),
         moq_or=sm("Moquette_or", "A_Or"), moq_bord=MAT["A_MoquetteBord"], moq=MAT["A_Moquette"],
         vitre=MAT["A_Vitre"], cadre=MAT["A_CadreFenetre"], plafond=MAT["A_Plafond"], lum=MAT["A_Lumiere"],
         porte=MAT["A_Porte"], etag=MAT["A_Etagere"], etag_b=MAT["A_EtagereBord"], gold=MAT["A_Or"],
         socle=MAT["A_Socle"], objet=MAT["A_Objet"])

coll = bpy.data.collections["Wagon_Expo_A"]
for o in list(coll.all_objects):   # driver included: the site adds its own
    bpy.data.objects.remove(o, do_unlink=True)
for blocks in (bpy.data.meshes, bpy.data.lights):
    for b in list(blocks):
        if b.users == 0:
            blocks.remove(b)

root = bpy.data.objects.new("WAGON_EXPO_A", None); coll.objects.link(root)
root.empty_display_type = "PLAIN_AXES"; root.empty_display_size = 1
built = []

def link(o, m=None, smooth=False):
    coll.objects.link(o); o.parent = root; built.append(o)
    if m is not None: o.data.materials.append(m)
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
    return o
def mesh_from(bm, name):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return me
def box(name, x0, x1, y0, y1, z0, z1, m, bevel=0.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co.x = x0 if v.co.x < 0 else x1; v.co.y = y0 if v.co.y < 0 else y1; v.co.z = z0 if v.co.z < 0 else z1
    o = link(bpy.data.objects.new(name, mesh_from(bm, name)), m)
    if bevel:
        b = o.modifiers.new("Bevel", "BEVEL"); b.width = bevel; b.segments = 2
    return o
def lathe(name, prof, m, n=40):
    bm = bmesh.new(); rings = []
    for r, z in prof:
        rings.append([bm.verts.new((r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), z)) for k in range(n)])
    for i in range(len(rings) - 1):
        for k in range(n):
            bm.faces.new((rings[i][k], rings[i][(k + 1) % n], rings[i + 1][(k + 1) % n], rings[i + 1][k]))
    bm.faces.new(list(reversed(rings[0]))); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return link(bpy.data.objects.new(name, mesh_from(bm, name)), m, smooth=True)
def sphere(name, loc, r, m):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=16, radius=r)
    o = link(bpy.data.objects.new(name, mesh_from(bm, name)), m, smooth=True); o.location = loc; return o
def torus(name, loc, R_, r_, m, rot=(0, 0, 0), scale=(1, 1, 1)):
    bm = bmesh.new(); n1, n2 = 32, 12; rings = []
    for i in range(n1):
        a = 2 * math.pi * i / n1
        rings.append([bm.verts.new(((R_ + r_ * math.cos(2 * math.pi * j / n2)) * math.cos(a),
                                    (R_ + r_ * math.cos(2 * math.pi * j / n2)) * math.sin(a),
                                    r_ * math.sin(2 * math.pi * j / n2))) for j in range(n2)])
    for i in range(n1):
        for j in range(n2):
            bm.faces.new((rings[i][j], rings[(i + 1) % n1][j], rings[(i + 1) % n1][(j + 1) % n2], rings[i][(j + 1) % n2]))
    o = link(bpy.data.objects.new(name, mesh_from(bm, name)), m, smooth=True)
    o.location = loc; o.rotation_euler = rot; o.scale = scale; return o
def cut(target, x0, x1, y0, y1, z0, z1):
    c = box("cut", x0, x1, y0, y1, z0, z1, None); built.remove(c)
    b = target.modifiers.new("cut", "BOOLEAN"); b.operation = "DIFFERENCE"; b.object = c
    bpy.context.view_layer.objects.active = target; bpy.ops.object.modifier_apply(modifier=b.name)
    bpy.data.objects.remove(c, do_unlink=True)
def uv_project(o, fn):
    me = o.data; uv = me.uv_layers.get("UVMap") or me.uv_layers.new(name="UVMap")
    for p in me.polygons:
        ax = max(range(3), key=lambda i: abs(p.normal[i]))
        for li in p.loop_indices:
            uv.data[li].uv = fn(me.vertices[me.loops[li].vertex_index].co, ax)
def wall_uv(co, ax):
    if ax == 0: return (co.y / 0.5, co.z / 0.5)
    if ax == 1: return (co.x / 0.5, co.z / 0.5)
    return (co.x / 0.5, co.y / 0.5)

# ---- build frame: x = width, y = 0 (entrance) .. -L (far), z up
box("Plancher", -HW, HW, -L, 0, -0.05, 0, R["sol"])
mo = box("Moquette_or", -0.65, 0.65, -L + 0.25, 0, 0, 0.006, R["moq_or"])
uv_project(mo, lambda co, ax: ((co.x + 0.65) / 1.3, co.y / 2.6))
box("Moquette_bord", -0.6, 0.6, -L + 0.25, 0, 0.006, 0.010, R["moq_bord"])
box("Moquette", -0.55, 0.55, -L + 0.25, 0, 0.010, 0.014, R["moq"])

WIN_Y = [-L * (i + 0.5) / NWIN for i in range(NWIN)]
for side in (-1, 1):
    s = "G" if side < 0 else "D"
    x0, x1 = sorted((side * (HW - T), side * HW))
    w = box(f"Paroi_{s}", x0, x1, -L, 0, 0, WH, R["mur"])
    for i, y in enumerate(WIN_Y):
        cut(w, x0 - 0.1, x1 + 0.1, y - WW / 2, y + WW / 2, WZ0, WZ1)
        xg = side * (HW - 0.03)
        box(f"Vitre_{s}{i}", xg - 0.005, xg + 0.005, y - WW / 2, y + WW / 2, WZ0, WZ1, R["vitre"])
        f = 0.05; a, b = sorted((side * (HW - T - 0.035), side * (HW - T)))
        box(f"CadreF_{s}{i}_bas", a, b, y - WW / 2 - f, y + WW / 2 + f, WZ0 - f, WZ0, R["cadre"])
        box(f"CadreF_{s}{i}_haut", a, b, y - WW / 2 - f, y + WW / 2 + f, WZ1, WZ1 + f, R["cadre"])
        box(f"CadreF_{s}{i}_av", a, b, y + WW / 2, y + WW / 2 + f, WZ0, WZ1, R["cadre"])
        box(f"CadreF_{s}{i}_ar", a, b, y - WW / 2 - f, y - WW / 2, WZ0, WZ1, R["cadre"])
    uv_project(w, wall_uv)

N = 28
prof = [(HW * math.cos(math.pi * k / N), WH + RISE * math.sin(math.pi * k / N)) for k in range(N + 1)]
bm = bmesh.new()
a = [bm.verts.new((x, 0, z)) for x, z in prof]; b_ = [bm.verts.new((x, -L, z)) for x, z in prof]
for k in range(N): bm.faces.new((a[k], a[k + 1], b_[k + 1], b_[k]))
v = link(bpy.data.objects.new("Voute", mesh_from(bm, "Voute")), R["plafond"], smooth=True)
so = v.modifiers.new("Solid", "SOLIDIFY"); so.thickness = 0.05
box("Bande_lumineuse", -0.2, 0.2, -L + 0.15, -0.15, H - 0.1, H - 0.08, R["lum"])

def end_wall(name, y):
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, z)) for x, z in [(-HW, 0), (HW, 0)] + prof]; bm.faces.new(vs)
    o = link(bpy.data.objects.new(name, mesh_from(bm, name)), R["mur"])
    bpy.context.view_layer.objects.active = o
    s = o.modifiers.new("Solid", "SOLIDIFY"); s.thickness = 0.06; s.offset = 0
    bpy.ops.object.modifier_apply(modifier=s.name)
    return o
fond = end_wall("Paroi_fond", -L)
entree = end_wall("Paroi_entree", 0)
DW, DH = 0.7, 2.1
cut(entree, -DW, DW, -0.5, 0.5, -0.1, DH)
for o in (fond, entree): uv_project(o, wall_uv)
for n_, x0, x1, z0, z1 in (("G", -DW - 0.08, -DW, 0, DH + 0.08), ("D", DW, DW + 0.08, 0, DH + 0.08), ("haut", -DW - 0.08, DW + 0.08, DH, DH + 0.08)):
    box(f"Entree_cadre_{n_}", x0, x1, -0.05, 0.05, z0, z1, R["cadre"])
yd = -L + 0.035
for sgn in (-1, 1):
    s = "G" if sgn < 0 else "D"
    x0, x1 = sorted((sgn * 0.01, sgn * DW))
    box(f"Porte_vantail_{s}", x0, x1, yd, yd + 0.04, 0, DH, R["porte"], bevel=0.008)
    gx0, gx1 = sorted((sgn * 0.14, sgn * (DW - 0.12)))
    box(f"Porte_vitre_{s}", gx0, gx1, yd + 0.04, yd + 0.045, 1.1, 1.9, R["vitre"])
box("Porte_cadre", -DW - 0.06, DW + 0.06, yd - 0.01, yd + 0.02, 0, DH + 0.06, R["cadre"])
box("Porte_lumiere", -0.25, 0.25, yd, yd + 0.03, DH + 0.12, DH + 0.18, R["lum"])

ROD_Z, CUR_TOP, CUR_BOT, TIE_Z = 2.06, 2.04, 0.7, 1.35
for side in (-1, 1):
    s = "G" if side < 0 else "D"
    a, b = sorted((side * (HW - 0.36), side * (HW - T))); box(f"PorteBagages_{s}", a, b, -L + 0.05, -0.05, 2.15, 2.18, R["etag"])
    a, b = sorted((side * (HW - 0.39), side * (HW - 0.36))); box(f"PorteBagages_bord_{s}", a, b, -L + 0.05, -0.05, 2.09, 2.19, R["etag_b"])
    xr = side * (HW - 0.15)
    for i, y in enumerate(WIN_Y):
        rod = lathe(f"Tringle_{s}{i}", [(0.013, 0), (0.013, WW + 0.6)], R["gold"], 16)
        rod.rotation_euler = (math.radians(90), 0, 0); rod.location = (xr, y + WW / 2 + 0.3, ROD_Z)
        for e in (-1, 1):
            sphere(f"Tringle_embout_{s}{i}_{e}", (xr, y + e * (WW / 2 + 0.32), ROD_Z), 0.034, R["gold"])
            for k in range(4):
                torus(f"Anneau_{s}{i}_{e}{k}", (xr, y + e * (WW / 2 + 0.24 - k * 0.07), ROD_Z), 0.024, 0.0055, R["gold"], rot=(math.radians(90), 0, 0))
            edge = y + e * (WW / 2 + 0.26)
            NU, NV = 14, 26
            bm = bmesh.new(); grid = []
            for vi in range(NV + 1):
                z = CUR_TOP - (CUR_TOP - CUR_BOT) * vi / NV
                if z >= TIE_Z: wdt = 0.14 + (0.62 - 0.14) * ((z - TIE_Z) / (CUR_TOP - TIE_Z)) ** 1.3
                else:          wdt = 0.14 + (0.34 - 0.14) * ((TIE_Z - z) / (TIE_Z - CUR_BOT)) ** 0.8
                row = []
                for ui in range(NU + 1):
                    u = ui / NU; fold = 0.028 * math.sin(u * math.pi * 6) * (wdt / 0.3)
                    row.append(bm.verts.new((xr - side * (0.04 + fold), edge - e * u * wdt, z)))
                grid.append(row)
            for vi in range(NV):
                for ui in range(NU):
                    bm.faces.new((grid[vi][ui], grid[vi][ui + 1], grid[vi + 1][ui + 1], grid[vi + 1][ui]))
            r = link(bpy.data.objects.new(f"Rideau_{s}{i}_{e}", mesh_from(bm, "Rideau")), R["rideau"], smooth=True)
            uv_project(r, lambda co, ax: (co.y / 0.4, (co.z - CUR_BOT) / (CUR_TOP - CUR_BOT)))
            sol = r.modifiers.new("Solid", "SOLIDIFY"); sol.thickness = 0.015
            torus(f"Embrasse_{s}{i}_{e}", (xr - side * 0.045, edge - e * 0.07, TIE_Z), 0.085, 0.013, R["gold"], scale=(0.6, 1, 0.35))

vase = [(0.0, 0), (0.08, 0), (0.115, 0.07), (0.14, 0.18), (0.115, 0.3), (0.06, 0.38), (0.045, 0.44), (0.08, 0.5), (0.075, 0.51)]
kinds = ["sphere", "cube", "vase"]; idx = 0
PX, PR, NP, STEP = HW - 0.6, 0.28, 7, 2.5
for side, y0 in ((-1, -2.0), (1, -3.25)):
    for k in range(NP):
        y = y0 - STEP * k; x = side * PX
        h = (1.0, 0.85, 1.15)[(k + (side > 0)) % 3]
        kd = kinds[idx % 3] if PEDESTALS else None
        if kd:
            p = lathe(f"Socle_{idx}", [(0, 0), (PR, 0), (PR, h - 0.02), (PR - 0.02, h), (0, h)], R["socle"], 40); p.location = (x, y, 0)
        if kd == "sphere":
            sphere(f"Objet_{idx}_sphere", (x, y, h + 0.19), 0.19, R["objet"])
        elif kd == "cube":
            c = box(f"Objet_{idx}_cube", -0.15, 0.15, -0.15, 0.15, 0, 0.3, R["objet"], bevel=0.012)
            c.location = (x, y, h); c.rotation_euler = (0, 0, math.radians(20 * side))
        elif kd == "vase":
            vv = lathe(f"Objet_{idx}_vase", vase, R["objet"]); vv.location = (x, y, h)
        zc = WH + RISE * math.sin(math.acos(min(abs(x) / HW, 1)))
        fx = lathe(f"Spot_{idx}", [(0, 0), (0.055, 0), (0.065, 0.09), (0, 0.09)], R["lum"], 20); fx.location = (x * 0.97, y, zc - 0.12)
        ld = bpy.data.lights.new(f"Spot_{idx}", "SPOT"); ld.energy = 60; ld.spot_size = math.radians(32); ld.spot_blend = 0.5; ld.shadow_soft_size = 0.05
        lo = bpy.data.objects.new(f"SpotLight_{idx}", ld); link(lo); lo.location = (x * 0.97, y, zc - 0.14)
        idx += 1
ld = bpy.data.lights.new("Ambiance", "AREA"); ld.shape = "RECTANGLE"; ld.size = 1.4; ld.size_y = L - 2; ld.energy = 420
amb = bpy.data.objects.new("Ambiance", ld); link(amb); amb.location = (0, -L / 2, H - 0.15)

for o in built:
    s_ = state.get(o.name)
    if s_ and s_["hide"]:
        o.hide_render = True; o.hide_set(True)

# ---- re-orient: build (x, y, z) -> world (-y - L/2, x, z); bake meshes, props get their own centre as origin
M = Matrix(((0, -1, 0, -L / 2), (1, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))
structural = ("Plancher", "Moquette", "Paroi_", "Voute", "Bande_lumineuse", "PorteBagages", "Porte_", "Entree_cadre")
props = []
for o in built:
    o.matrix_basis = M @ o.matrix_basis          # parent (root) is identity -> basis == world
    if o.type == "MESH":
        o.data.transform(o.matrix_basis); o.matrix_basis = Matrix.Identity(4)
        if not o.name.startswith(structural): props.append(o)
bpy.ops.object.select_all(action="DESELECT")
for o in props: o.select_set(True)
bpy.context.view_layer.objects.active = props[0]
bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")
bpy.ops.object.select_all(action="DESELECT")

cam = bpy.data.objects.get("Camera")
if cam:
    cam.location = (-L / 2 + 0.45, 0, 1.6)
    cam.rotation_euler = (Vector((L / 2, 0, 1.35)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 16
print("built", len(built), "objects")
