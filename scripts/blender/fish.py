# Cá hoạt hình cho trò "Cá lớn cá bé", dựng hoàn toàn bằng script (Blender 4.x/5.x, chạy không giao diện).
# Ba loại (tham số đầu): clown (cá hề của bé, có hàm), tall (cá thân cao tròn, vàng, sọc đen qua mắt),
# plump (cá thân tròn dài, xanh, bụng trắng). Cá khác trong trò được đổi sắc độ màu lúc chạy nên chỉ cần một màu gốc.
# Toạ độ Blender: đầu cá ở -Y, lưng ở +Z, bên trái cá ở +X. Cá dài khoảng 2,1 đơn vị (game tự co lại).
# Thân là hình trứng chia mịn, sọc trắng viền đen cắt đúng mép bằng mặt phẳng; mắt to tròn; vây dẹt viền đen.
# Khung xương: Body, Face (đầu), Jaw (hàm dưới, con của Face), Tail1, Tail2, PecL, PecR. Hoạt cảnh "Swim" lặp.
# Cách tạo lại public/assets/sea/clownfish.glb (tương tự fish-tall.glb, fish-plump.glb với loại tall, plump):
#   1. Cài Blender (hoặc gói Python bpy: pip install bpy) rồi chạy:
#        blender -b -P scripts/blender/fish.py -- clown /tmp/clown.glb
#      hoặc: python scripts/blender/fish.py clown /tmp/clown.glb
#   2. Nối các đỉnh trùng cho file nhẹ hơn:
#        npx @gltf-transform/cli weld /tmp/clown.glb public/assets/sea/clownfish.glb
#      Không dùng "quantize": bản lượng tử hoá làm Babylon.js tính sai khung bao của cá có xương, cá biến mất.
#   3. Cập nhật cỡ file trong src/games/fish/fishAssets.ts (SIZES).
# Code trò (src/games/fish/FishScene.ts) tìm xương tên "Jaw", quay dương quanh trục X của nó là há miệng.
import bpy, bmesh, sys, math
from mathutils import Vector, Matrix, Quaternion

out = sys.argv[-1]
KIND = sys.argv[-2] if len(sys.argv) > 1 and sys.argv[-2] in ('clown', 'tall', 'plump') else 'clown'
# Thông số từng loại. body: bán kính thân (ngang, dọc, cao); bands: (đầu, cuối, màu sọc) dọc thân, viền đen;
# dorsal/anal: (tâm, bán kính, độ nghiêng) của vây lưng, vây hậu môn; res: độ mịn lưới (cá khác nhỏ hơn nên thưa hơn).
KINDS = {
    'clown': dict(body_rgb=(1.0, 0.2, 0.0), fin_rgb=(1.0, 0.27, 0.01), body=(0.31, 0.82, 0.47), res=1.0, jaw=True,
                  bands=[(-0.40, -0.25, 'white'), (0.0, 0.15, 'white'), (0.58, 0.66, 'white')], belly=None,
                  dorsal=[((0, -0.12, 0.40), (0.03, 0.22, 0.17), 0.25), ((0, 0.30, 0.31), (0.03, 0.26, 0.2), 0.45)],
                  anal=[((0, 0.40, -0.27), (0.028, 0.2, 0.15), -0.5)], pelvic_z=-0.38,
                  tail=((0, 0.98, 0), (0.035, 0.27, 0.36))),
    'tall': dict(body_rgb=(1.0, 0.72, 0.02), fin_rgb=(1.0, 0.55, 0.02), body=(0.3, 0.74, 0.6), res=0.75, jaw=False,
                 bands=[(-0.56, -0.44, 'black'), (0.6, 0.66, 'black')], belly=None,
                 dorsal=[((0, 0.12, 0.5), (0.03, 0.42, 0.24), 0.55)],
                 anal=[((0, 0.3, -0.46), (0.028, 0.34, 0.2), -0.6)], pelvic_z=-0.5,
                 tail=((0, 0.94, 0), (0.035, 0.25, 0.4))),
    'plump': dict(body_rgb=(0.05, 0.4, 1.0), fin_rgb=(0.2, 0.6, 1.0), body=(0.3, 0.86, 0.41), res=0.75, jaw=False,
                  bands=[], belly=-0.14,
                  dorsal=[((0, 0.02, 0.36), (0.03, 0.38, 0.15), 0.35)],
                  anal=[((0, 0.42, -0.26), (0.028, 0.22, 0.13), -0.45)], pelvic_z=-0.33,
                  tail=((0, 1.0, 0), (0.035, 0.28, 0.38))),
}
K = KINDS[KIND]
def RES(n):
    return max(6, int(round(n * K['res'] / 2)) * 2)
bpy.ops.wm.read_factory_settings(use_empty=True)

def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)

# ---------- Vật liệu ----------
def mat(name, rgb, rough=0.35, emit=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*rgb, 1)
    p.inputs['Roughness'].default_value = rough
    if emit:
        p.inputs['Emission Color'].default_value = (*emit, 1)
        p.inputs['Emission Strength'].default_value = 1.0
    return m

M = {
    'orange': mat('Orange', K['body_rgb'], 0.32),
    'white': mat('White', (0.95, 0.95, 0.92), 0.3),
    'black': mat('Black', (0.02, 0.02, 0.025), 0.3),
    'fin': mat('Fin', K['fin_rgb'], 0.35),
    'eye': mat('EyeWhite', (1.0, 1.0, 1.0), 0.2),
    'pupil': mat('Pupil', (0.01, 0.01, 0.015), 0.08),
    'shine': mat('Shine', (1, 1, 1), 0.1, emit=(1, 1, 1)),
    'mouth': mat('Mouth', (0.25, 0.02, 0.05), 0.6),
}
ORDER = list(M.keys())

bm = bmesh.new()
layer_part = bm.faces.layers.int.new('part')

def add_ellipsoid(center, radii, seg=None, rings=None, rot=None, shape=None, part=0, matname='orange', axis_y=True):
    """Thêm một hình trứng (ellipsoid) vào bm, trả về danh sách mặt mới. shape(u, v) -> (x, y, z) dùng toạ độ cầu đơn vị
    trục cực là Y (u = toạ độ y đơn vị)."""
    seg, rings = RES(seg or 28), RES(rings or 14)
    tmp = bmesh.new()
    bmesh.ops.create_uvsphere(tmp, u_segments=seg, v_segments=rings, radius=1.0)
    for v in tmp.verts:
        a, b, c = v.co  # cực ở c = ±1 → đổi sang trục Y
        x, y, z = (a, c, b) if axis_y else (a, b, c)
        if shape:
            x, y, z = shape(x, y, z)
        p = Vector((x * radii[0], y * radii[1], z * radii[2]))
        if rot:
            p = rot @ p
        v.co = p + Vector(center)
    me = bpy.data.meshes.new('tmp')
    tmp.to_mesh(me)
    tmp.free()
    n0 = len(bm.faces)
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)
    bm.faces.ensure_lookup_table()
    new = bm.faces[n0:]
    for f in new:
        f[layer_part] = part
        f.material_index = ORDER.index(matname)
    return list(new)

# ---------- Thân ----------
LEN = K['body'][1]  # nửa chiều dài thân
def body_shape(x, y, z):
    t = (y + 1) / 2  # 0 ở mũi, 1 ở cuống đuôi
    k = 1 - 0.58 * smooth(0.3, 1.0, t)
    # Mũi hơi tù, bụng tròn: đẩy phần đầu ra trước một chút.
    return x * k, y, z * k

body = add_ellipsoid((0, 0, 0), K['body'], seg=44, rings=28, shape=body_shape, part=1)

# Sọc viền đen: cắt thân bằng các mặt phẳng y = const để mép sọc thẳng, rồi tô theo tâm mặt. Bụng trắng (nếu có):
# cắt thêm mặt phẳng ngang.
EDGE = 0.028
BANDS = K['bands']
cuts = []
for a, b, _ in BANDS:
    cuts += [(a - EDGE, 'y'), (a, 'y'), (b, 'y'), (b + EDGE, 'y')]
if K['belly'] is not None:
    cuts.append((K['belly'], 'z'))
for yc, ax in cuts:
    geom = [e for f in bm.faces if f[layer_part] == 1 for e in f.edges] + [f for f in bm.faces if f[layer_part] == 1]
    geom = list(dict.fromkeys(geom)) + list({v for f in bm.faces if f[layer_part] == 1 for v in f.verts})
    if ax == 'y':
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, yc, 0), plane_no=(0, 1, 0))
    else:
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, yc), plane_no=(0, 0, 1))

def band_mat(c):
    for a, b, color in BANDS:
        if a <= c.y <= b:
            return color
        if color != 'black' and (a - EDGE <= c.y < a or b < c.y <= b + EDGE):
            return 'black'
    if K['belly'] is not None and c.z < K['belly']:
        return 'white'
    return 'orange'

for f in bm.faces:
    if f[layer_part] == 1:
        f.material_index = ORDER.index(band_mat(f.calc_center_median()))

# ---------- Vây ----------
def fin_mat_by_radius(faces, center, ry, rz, rot_inv=None, rim=0.78):
    c = Vector(center)
    for f in faces:
        p = f.calc_center_median() - c
        if rot_inv:
            p = rot_inv @ p
        r = math.hypot(p.y / ry, p.z / rz)
        f.material_index = ORDER.index('black' if r > rim else 'fin')

def fan(x, y, z):
    # Vây hình quạt: phía trước (y < 0) hẹp lại, phía sau xoè.
    k = 0.35 + 0.65 * smooth(-1, 0.6, y)
    return x, y, z * k

# Đuôi
tail_c, tail_r = K['tail']
tail = add_ellipsoid(tail_c, tail_r, shape=fan, part=2, matname='fin')
fin_mat_by_radius(tail, tail_c, tail_r[1], tail_r[2] * 0.9, rim=0.8)

# Vây lưng (cá hề: hai phần như cá hề thật)
for c, r, tilt in K['dorsal']:
    rot = Matrix.Rotation(-tilt, 3, 'X')
    fs = add_ellipsoid(c, r, rot=rot, part=3, matname='fin')
    fin_mat_by_radius(fs, c, r[1], r[2], rot_inv=rot.inverted(), rim=0.72)

# Vây hậu môn và vây bụng
for c, r, tilt in K['anal']:
    rot = Matrix.Rotation(-tilt, 3, 'X')
    fs = add_ellipsoid(c, r, rot=rot, part=3, matname='fin')
    fin_mat_by_radius(fs, c, r[1], r[2], rot_inv=rot.inverted(), rim=0.72)
for sx in (1, -1):
    c = (0.09 * sx, -0.18, K['pelvic_z'])
    rot = Matrix.Rotation(0.5, 3, 'X') @ Matrix.Rotation(-0.35 * sx, 3, 'Y')
    fs = add_ellipsoid(c, (0.025, 0.13, 0.1), rot=rot, part=3, matname='fin')
    fin_mat_by_radius(fs, c, 0.13, 0.1, rot_inv=rot.inverted(), rim=0.7)

# Vây ngực hai bên (vẫy khi bơi): hình quạt dẹt chĩa ra sau và ra ngoài
PEC = {}
for sx, side in ((1, 'L'), (-1, 'R')):
    base = Vector((0.24 * sx, -0.26, -0.1))
    c = base + Vector((0.1 * sx, 0.1, -0.02))
    rot = Matrix.Rotation(0.55 * sx, 3, 'Z') @ Matrix.Rotation(0.5 * sx, 3, 'Y') @ Matrix.Rotation(math.pi / 2, 3, 'Y')
    fs = add_ellipsoid(c, (0.022, 0.15, 0.11), rot=Matrix.Rotation(0.6 * sx, 3, 'Z') @ Matrix.Rotation(-0.5 * sx, 3, 'Y'),
                       shape=fan, part=10 + (0 if side == 'L' else 1), matname='fin')
    r = Matrix.Rotation(0.6 * sx, 3, 'Z') @ Matrix.Rotation(-0.5 * sx, 3, 'Y')
    fin_mat_by_radius(fs, c, 0.15, 0.11, rot_inv=r.inverted(), rim=0.75)
    PEC[side] = base

# ---------- Mắt ----------
for sx in (1, -1):
    ec = Vector((0.2 * sx, -0.5, 0.11))
    add_ellipsoid(ec, (0.135, 0.135, 0.135), seg=24, rings=12, part=4, matname='eye')
    look = Vector((0.82 * sx, -0.55, 0.12)).normalized()
    pc = ec + look * 0.07
    add_ellipsoid(pc, (0.095, 0.095, 0.095), seg=20, rings=12, part=4, matname='pupil')
    hc = pc + look * 0.06 + Vector((0, -0.02, 0.04))
    add_ellipsoid(hc, (0.024, 0.024, 0.024), seg=12, rings=6, part=4, matname='shine')

# ---------- Miệng: cắt mũi theo đường môi, khoang miệng tối bên trong ----------
LIP_Z = -0.06
HINGE_Y = -0.5
FULL_Y = -0.66
if K['jaw']:
    front = [f for f in bm.faces if f[layer_part] == 1 and all(v.co.y < -0.45 for v in f.verts)]
    geom = list({e for f in front for e in f.edges}) + front + list({v for f in front for v in f.verts})
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, LIP_Z), plane_no=(0, 0, 1))
    cut = [e for e in bm.edges if all(abs(v.co.z - LIP_Z) < 1e-5 and v.co.y < HINGE_Y for v in e.verts)]
    bmesh.ops.split_edges(bm, edges=cut)
    for f in bm.faces:
        if f[layer_part] == 1:
            c = f.calc_center_median()
            if c.y < HINGE_Y + 0.02 and c.z < LIP_Z:
                f[layer_part] = 5  # hàm dưới
    cav = add_ellipsoid((0, -0.6, LIP_Z), (0.17, 0.2, 0.14), seg=24, rings=12, part=6, matname='mouth')
    for f in cav:
        if f.calc_center_median().z < LIP_Z:
            f[layer_part] = 5

# ---------- Lưới ----------
me = bpy.data.meshes.new('Clownfish')
bm.normal_update()
bm.to_mesh(me)
for m in M.values():
    me.materials.append(m)
for p in me.polygons:
    p.use_smooth = True
obj = bpy.data.objects.new('Clownfish', me)
bpy.context.scene.collection.objects.link(obj)

# Phần (part) của từng đỉnh: lấy theo mặt chứa nó.
part_of = {}
pl = me.attributes['part'].data
for p in me.polygons:
    for vi in p.vertices:
        part_of[vi] = pl[p.index].value

# ---------- Khung xương ----------
arm_data = bpy.data.armatures.new('Rig')
arm = bpy.data.objects.new('Rig', arm_data)
bpy.context.scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='EDIT')
eb = arm_data.edit_bones
def bone(name, head, tail, parent=None, roll=0.0):
    b = eb.new(name)
    b.head, b.tail, b.roll = Vector(head), Vector(tail), roll
    if parent:
        b.parent = eb[parent]
    return b
bone('Body', (0, -0.1, 0), (0, 0.3, 0))
bone('Face', (0, -0.1, 0), (0, -0.55, 0), 'Body')
if K['jaw']:
    bone('Jaw', (0, HINGE_Y, LIP_Z), (0, -0.85, LIP_Z), 'Face', roll=math.pi)  # roll π: quay dương quanh trục X của xương là há miệng (như code trò)
bone('Tail1', (0, 0.3, 0), (0, 0.66, 0), 'Body')
bone('Tail2', (0, 0.66, 0), (0, 1.2, 0), 'Tail1')
for side, base in PEC.items():
    sx = 1 if side == 'L' else -1
    bone('Pec' + side, base, base + Vector((0.12 * sx, 0.1, 0)), 'Body')
bpy.ops.object.mode_set(mode='OBJECT')

groups = {n: obj.vertex_groups.new(name=n) for n in ['Body', 'Face', 'Jaw', 'Tail1', 'Tail2', 'PecL', 'PecR'] if n != 'Jaw' or K['jaw']}

def spine_weights(y):
    # Face ← Body ← Tail1 ← Tail2 theo vị trí dọc thân
    w = {}
    f = 1 - smooth(-0.32, -0.05, y)
    t1 = smooth(0.22, 0.42, y)
    t2 = smooth(0.62, 0.8, y)
    w['Face'] = f
    w['Body'] = (1 - f) * (1 - t1)
    w['Tail1'] = t1 * (1 - t2)
    w['Tail2'] = t2
    return w

for v in me.vertices:
    part = part_of.get(v.index, 1)
    y = v.co.y
    if part == 4:
        w = {'Face': 1.0}
    elif part == 10:
        w = {'PecL': 1.0}
    elif part == 11:
        w = {'PecR': 1.0}
    elif part == 5:
        j = 1 - smooth(FULL_Y, HINGE_Y, y)
        w = {'Jaw': j, 'Face': 1 - j}
    elif part == 6:
        w = {'Face': 1.0}
    else:
        w = spine_weights(y)
    for n, val in w.items():
        if val > 1e-4:
            groups[n].add([v.index], val, 'REPLACE')

me.attributes.remove(me.attributes['part'])
obj.parent = arm
mod = obj.modifiers.new('Rig', 'ARMATURE')
mod.object = arm

# ---------- Hoạt cảnh bơi ----------
FR = 32
act = bpy.data.actions.new('Swim')
arm.animation_data_create()
arm.animation_data.action = act
for pb in arm.pose.bones:
    pb.rotation_mode = 'QUATERNION'
amp = {'Body': 0.07, 'Face': -0.05, 'Tail1': 0.22, 'Tail2': 0.38}
lag = {'Body': 0.0, 'Face': 0.0, 'Tail1': 0.9, 'Tail2': 1.8}
for fr in range(0, FR + 1, 2):
    ph = fr / FR * 2 * math.pi
    for n, a in amp.items():
        pb = arm.pose.bones[n]
        # Bone hướng dọc thân: trục Z cục bộ của bone ≈ hướng lên, quay quanh nó là lắc trái phải.
        pb.rotation_quaternion = Quaternion((0, 0, 1), a * math.sin(ph - lag[n]))
        pb.keyframe_insert('rotation_quaternion', frame=fr)
    for side, sgn in (('L', 1), ('R', -1)):
        pb = arm.pose.bones['Pec' + side]
        pb.rotation_quaternion = Quaternion((0, 1, 0), 0.45 * math.sin(2 * ph) * sgn)
        pb.keyframe_insert('rotation_quaternion', frame=fr)
bpy.context.scene.frame_start, bpy.context.scene.frame_end = 0, FR
bpy.context.scene.render.fps = 24

print('verts', len(me.vertices), 'faces', len(me.polygons))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=True, export_skins=True,
                          export_apply=False, export_yup=True)
print('saved', out)
